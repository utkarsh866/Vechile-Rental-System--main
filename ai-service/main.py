import os
import subprocess
import sys
from pathlib import Path


def _ensure_venv() -> None:
    """If launched with system python while .venv exists, re-exec inside .venv."""
    if sys.prefix != sys.base_prefix:
        return
    venv_python = Path(__file__).resolve().parent / ".venv" / "Scripts" / "python.exe"
    if not venv_python.exists():
        venv_python = Path(__file__).resolve().parent / ".venv" / "bin" / "python"
    if venv_python.exists() and Path(sys.executable).resolve() != venv_python.resolve():
        result = subprocess.run([str(venv_python), *sys.argv], check=False)
        sys.exit(result.returncode)


_ensure_venv()

from dotenv import load_dotenv

load_dotenv()

import asyncio
import base64
from contextlib import asynccontextmanager
import json
import threading
import time
from typing import Any, Dict, Optional
import uvicorn
from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from graph import get_graph
from guard import (
    GUARD_THRESHOLD,
    PROMPT_GUARD_MODEL,
    evaluate_prompt_guard,
    redact_sensitive_text,
    verify_admin_token_with_express,
)
from telemetry import get_analytics_summary, log_ai_request, log_hitl_event
from vision import VISION_MODEL, inspect_vehicle_damage, verify_driving_license

EXPRESS_URL = os.getenv("EXPRESS_BASE_URL", "http://localhost:5000")
_groq_audio_client = None


def _get_groq_audio_client():
    global _groq_audio_client
    if _groq_audio_client is None:
        from groq import AsyncGroq

        _groq_audio_client = AsyncGroq(api_key=os.getenv("GROQ_API_KEY"))
    return _groq_audio_client


def _warmup_ai_background() -> None:
    """Warm up RAG embeddings and LangGraph after Uvicorn starts accepting traffic."""
    try:
        from rag import rag_store

        rag_store.start_background_init()
        get_graph()
    except Exception:
        # Leave lazy initialization on-demand if warm-up encounters transient issues.
        pass


@asynccontextmanager
async def lifespan(_app: FastAPI):
    threading.Thread(
        target=_warmup_ai_background,
        name="ai-service-warmup",
        daemon=True,
    ).start()
    yield


_default_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
_extra_origins = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "").split(",")
    if origin.strip()
]

app = FastAPI(
    title="Vehicle Rental System AI Assistant",
    version="2.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[*_default_origins, *_extra_origins],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str
    thread_id: str = "guest-session"
    user_id: Optional[str] = None
    username: Optional[str] = None
    is_admin: bool = False
    auth_token: Optional[str] = None
    current_route: str = "/"


class TranscribeRequest(BaseModel):
    audio_base64: str
    filename: str = "voice.webm"
    mime_type: str = "audio/webm"


class ConfirmActionRequest(BaseModel):
    action_type: str
    payload: Dict[str, Any]
    user_id: Optional[str] = None
    username: Optional[str] = None
    is_admin: bool = False
    auth_token: Optional[str] = None


class HitlDismissRequest(BaseModel):
    action_type: str
    user_id: Optional[str] = None
    username: Optional[str] = None


class GuardTestRequest(BaseModel):
    prompt: str


class VerifyDlRequest(BaseModel):
    image_base64: str
    user_id: Optional[str] = None
    username: Optional[str] = None
    vehicle_type: Optional[str] = None


class InspectDamageRequest(BaseModel):
    image_base64: str
    before_image_base64: Optional[str] = None
    stage: str = "single"
    vehicle_name: Optional[str] = None
    user_id: Optional[str] = None
    username: Optional[str] = None


async def _resolve_verified_admin(requested_admin: bool, auth_token: Optional[str]) -> bool:
    if not requested_admin or not auth_token:
        return False
    return await verify_admin_token_with_express(auth_token, EXPRESS_URL)


async def _require_admin_header(authorization: Optional[str]) -> None:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Administrator authorization token required.")
    token = authorization[7:].strip()
    is_verified = await verify_admin_token_with_express(token, EXPRESS_URL)
    if not is_verified:
        raise HTTPException(status_code=403, detail="Forbidden: verified administrator privileges required.")


def _build_run_config(req: ChatRequest, verified_admin: bool) -> dict:
    return {
        "configurable": {
            "thread_id": req.thread_id,
            "user_id": req.user_id,
            "is_admin": verified_admin,
            "auth_token": req.auth_token,
        }
    }


def _build_initial_input(req: ChatRequest, verified_admin: bool) -> dict:
    return {
        "messages": [("human", req.message)],
        "user_id": req.user_id,
        "username": req.username,
        "is_admin": verified_admin,
        "current_route": req.current_route,
    }


def _sse_event(event_type: str, data: dict) -> str:
    return f"event: {event_type}\ndata: {json.dumps(data)}\n\n"


def _log_proposed_hitl(hitl_action: Optional[dict], user_id: Optional[str], username: Optional[str]) -> None:
    if not isinstance(hitl_action, dict):
        return
    action_type = hitl_action.get("type")
    if not action_type:
        return
    summary = hitl_action.get("summary") or {}
    log_hitl_event(
        action_type=str(action_type),
        decision="proposed",
        user_id=user_id,
        username=username,
        total_amount=float(summary.get("totalAmount") or 0),
    )


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "vehicle-rental-langgraph-ai",
        "prompt_guard_model": PROMPT_GUARD_MODEL,
    }


@app.post("/transcribe")
async def transcribe_audio(req: TranscribeRequest):
    """Transcribe voice input via Groq Whisper (supports English, Hindi, Hinglish)."""
    if not req.audio_base64:
        raise HTTPException(status_code=400, detail="Audio payload is required.")

    t0 = time.perf_counter()
    try:
        raw_b64 = req.audio_base64.split(",", 1)[-1]
        audio_bytes = base64.b64decode(raw_b64)
        transcription = await _get_groq_audio_client().audio.transcriptions.create(
            file=(req.filename, audio_bytes, req.mime_type),
            model="whisper-large-v3-turbo",
            prompt="Vehicle rental booking request about cars, bikes, dates, pickup time, and bookings.",
            response_format="json",
        )
        text = (getattr(transcription, "text", "") or "").strip()
        latency_ms = round((time.perf_counter() - t0) * 1000)
        log_ai_request(
            endpoint="/transcribe",
            intent="voice_stt",
            guard_status="passed",
            guard_category="safe",
            guard_layer="Whisper STT",
            prompt_text=text,
            latency_ms=latency_ms,
            success=True,
        )
        return {"text": text}
    except Exception as exc:
        latency_ms = round((time.perf_counter() - t0) * 1000)
        log_ai_request(
            endpoint="/transcribe",
            intent="voice_stt",
            guard_status="passed",
            guard_category="safe",
            guard_layer="Whisper STT",
            latency_ms=latency_ms,
            success=False,
            error_message=str(exc),
        )
        raise HTTPException(status_code=500, detail=f"Voice transcription failed: {exc}") from exc


@app.post("/chat")
async def chat(req: ChatRequest):
    if not req.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    t0 = time.perf_counter()
    verified_admin = await _resolve_verified_admin(req.is_admin, req.auth_token)
    try:
        compiled_graph = await asyncio.to_thread(get_graph)
        result = await compiled_graph.ainvoke(
            _build_initial_input(req, verified_admin),
            config=_build_run_config(req, verified_admin),
        )
        final_msg = result["messages"][-1]
        clean_reply, was_redacted = redact_sensitive_text(final_msg.content)
        latency_ms = round((time.perf_counter() - t0) * 1000)
        guard_blocked = bool(result.get("guard_blocked", False))
        hitl_action = result.get("hitl_action")
        tools_used = result.get("tools_used") or []

        log_ai_request(
            endpoint="/chat",
            user_id=req.user_id,
            username=req.username,
            route=req.current_route,
            intent=result.get("intent") or "unknown",
            guard_status="blocked" if guard_blocked else "passed",
            guard_category=result.get("guard_category") or "safe",
            guard_layer=result.get("guard_layer") or "L1+L2",
            guard_risk_score=float(result.get("guard_risk_score") or 0.0),
            blocked_reason=result.get("guard_reason") or "",
            prompt_text=req.message,
            tools_used=tools_used,
            hitl_triggered=bool(hitl_action),
            output_redacted=was_redacted,
            latency_ms=latency_ms,
            success=True,
        )
        _log_proposed_hitl(hitl_action, req.user_id, req.username)

        return {
            "reply": clean_reply,
            "intent": result.get("intent"),
            "ui_action": result.get("ui_action"),
            "hitl_action": hitl_action,
            "vehicles": result.get("vehicles_payload"),
            "guard": {
                "blocked": guard_blocked,
                "category": result.get("guard_category") or "safe",
                "risk_score": result.get("guard_risk_score") or 0.0,
                "layer": result.get("guard_layer") or "L1+L2",
            },
        }
    except Exception as exc:
        latency_ms = round((time.perf_counter() - t0) * 1000)
        log_ai_request(
            endpoint="/chat",
            user_id=req.user_id,
            username=req.username,
            route=req.current_route,
            intent="error",
            guard_status="passed",
            prompt_text=req.message,
            latency_ms=latency_ms,
            success=False,
            error_message=str(exc),
        )
        raise HTTPException(status_code=500, detail=f"AI agent error: {exc}") from exc


@app.post("/chat/stream")
async def chat_stream(req: ChatRequest):
    """Stream live Prompt Guard, LangGraph steps, and structured response over SSE."""
    if not req.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    t0 = time.perf_counter()
    verified_admin = await _resolve_verified_admin(req.is_admin, req.auth_token)

    async def event_generator():
        final_reply = ""
        intent = None
        ui_action = None
        hitl_action = None
        vehicles = None
        tools_used = []
        guard_blocked = False
        guard_category = "safe"
        guard_risk_score = 0.0
        guard_layer = "L1+L2"
        guard_reason = ""

        try:
            compiled_graph = await asyncio.to_thread(get_graph)
            async for chunk in compiled_graph.astream(
                _build_initial_input(req, verified_admin),
                config=_build_run_config(req, verified_admin),
                stream_mode="updates",
            ):
                for node_name, update in chunk.items():
                    if node_name == "guard":
                        guard_blocked = bool(update.get("guard_blocked", False))
                        guard_category = update.get("guard_category") or "safe"
                        guard_risk_score = float(update.get("guard_risk_score") or 0.0)
                        guard_layer = update.get("guard_layer") or "L1+L2"
                        guard_reason = update.get("guard_reason") or ""
                        if guard_blocked:
                            intent = "guard_blocked"
                            msgs = update.get("messages", [])
                            if msgs and getattr(msgs[-1], "content", None):
                                final_reply = msgs[-1].content
                            yield _sse_event(
                                "step",
                                {
                                    "label": f"🛡️ Prompt Guard blocked threat ({guard_category}, risk {guard_risk_score:.2f})"
                                },
                            )
                        else:
                            yield _sse_event(
                                "step",
                                {"label": f"🛡️ Prompt Guard verified safe (risk {guard_risk_score:.2f})"},
                            )
                    elif node_name == "rewrite":
                        intent = update.get("intent")
                        yield _sse_event("step", {"label": "Understanding request & route context..."})
                    elif node_name == "rag":
                        yield _sse_event("step", {"label": "Searching website & policy docs (RAG)..."})
                    elif node_name == "agent":
                        msgs = update.get("messages", [])
                        last = msgs[-1] if msgs else None
                        tool_calls = getattr(last, "tool_calls", None) or []
                        if tool_calls:
                            names = ", ".join(tc.get("name", "tool") for tc in tool_calls)
                            yield _sse_event("step", {"label": f"Calling tool: {names}..."})
                        elif last and getattr(last, "content", None):
                            final_reply = last.content
                    elif node_name == "tools":
                        yield _sse_event("step", {"label": "Processing live fleet & booking data..."})
                    elif node_name == "extract_ui":
                        ui_action = update.get("ui_action")
                        hitl_action = update.get("hitl_action")
                        vehicles = update.get("vehicles_payload")
                        tools_used = update.get("tools_used") or []

            clean_reply, was_redacted = redact_sensitive_text(final_reply or "Done.")
            latency_ms = round((time.perf_counter() - t0) * 1000)
            log_ai_request(
                endpoint="/chat/stream",
                user_id=req.user_id,
                username=req.username,
                route=req.current_route,
                intent=intent or "unknown",
                guard_status="blocked" if guard_blocked else "passed",
                guard_category=guard_category,
                guard_layer=guard_layer,
                guard_risk_score=guard_risk_score,
                blocked_reason=guard_reason,
                prompt_text=req.message,
                tools_used=tools_used,
                hitl_triggered=bool(hitl_action),
                output_redacted=was_redacted,
                latency_ms=latency_ms,
                success=True,
            )
            _log_proposed_hitl(hitl_action, req.user_id, req.username)

            yield _sse_event(
                "done",
                {
                    "reply": clean_reply,
                    "intent": intent,
                    "ui_action": ui_action,
                    "hitl_action": hitl_action,
                    "vehicles": vehicles,
                    "guard": {
                        "blocked": guard_blocked,
                        "category": guard_category,
                        "risk_score": guard_risk_score,
                        "layer": guard_layer,
                    },
                },
            )
        except Exception as exc:
            latency_ms = round((time.perf_counter() - t0) * 1000)
            log_ai_request(
                endpoint="/chat/stream",
                user_id=req.user_id,
                username=req.username,
                route=req.current_route,
                intent=intent or "error",
                guard_status="blocked" if guard_blocked else "passed",
                guard_category=guard_category,
                guard_layer=guard_layer,
                guard_risk_score=guard_risk_score,
                blocked_reason=guard_reason,
                prompt_text=req.message,
                tools_used=tools_used,
                latency_ms=latency_ms,
                success=False,
                error_message=str(exc),
            )
            yield _sse_event("error", {"detail": f"AI agent error: {exc}"})

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@app.post("/chat/confirm")
async def confirm_hitl_action(req: ConfirmActionRequest):
    """Execute a Human-in-the-Loop confirmed booking or cancellation."""
    t0 = time.perf_counter()
    verified_admin = await _resolve_verified_admin(req.is_admin, req.auth_token)
    run_cfg = {
        "configurable": {
            "user_id": req.user_id,
            "is_admin": verified_admin,
            "auth_token": req.auth_token,
        }
    }

    if req.action_type == "CONFIRM_BOOKING":
        from tools import create_booking

        res = await create_booking.ainvoke(req.payload, config=run_cfg)
        latency_ms = round((time.perf_counter() - t0) * 1000)
        if "error" in res:
            log_ai_request(
                endpoint="/chat/confirm",
                user_id=req.user_id,
                username=req.username,
                intent="hitl_confirm_booking",
                tools_used=["create_booking"],
                latency_ms=latency_ms,
                success=False,
                error_message=res["error"],
            )
            raise HTTPException(status_code=400, detail=res["error"])

        total_amount = float(res.get("totalAmount") or 0)
        log_hitl_event(
            action_type="CONFIRM_BOOKING",
            decision="confirmed",
            user_id=req.user_id,
            username=req.username,
            total_amount=total_amount,
        )
        log_ai_request(
            endpoint="/chat/confirm",
            user_id=req.user_id,
            username=req.username,
            intent="hitl_confirm_booking",
            tools_used=["create_booking"],
            hitl_triggered=True,
            latency_ms=latency_ms,
            success=True,
        )
        return {
            "reply": f"Booking created for {res.get('vehicleDetails')} (₹{res.get('totalAmount')}). Redirecting to payment...",
            "ui_action": res.get("ui_action"),
        }

    if req.action_type == "CONFIRM_CANCEL":
        from tools import cancel_booking

        res = await cancel_booking.ainvoke(req.payload, config=run_cfg)
        latency_ms = round((time.perf_counter() - t0) * 1000)
        if "error" in res:
            log_ai_request(
                endpoint="/chat/confirm",
                user_id=req.user_id,
                username=req.username,
                intent="hitl_confirm_cancel",
                tools_used=["cancel_booking"],
                latency_ms=latency_ms,
                success=False,
                error_message=res["error"],
            )
            raise HTTPException(status_code=400, detail=res["error"])

        log_hitl_event(
            action_type="CONFIRM_CANCEL",
            decision="confirmed",
            user_id=req.user_id,
            username=req.username,
        )
        log_ai_request(
            endpoint="/chat/confirm",
            user_id=req.user_id,
            username=req.username,
            intent="hitl_confirm_cancel",
            tools_used=["cancel_booking"],
            hitl_triggered=True,
            latency_ms=latency_ms,
            success=True,
        )
        return {
            "reply": "Your booking has been cancelled and the vehicle is now available again.",
            "ui_action": {"type": "NAVIGATE", "path": "/my-bookings"},
        }

    raise HTTPException(status_code=400, detail=f"Unsupported HITL action: {req.action_type}")


@app.post("/chat/hitl-dismiss")
async def dismiss_hitl_action(req: HitlDismissRequest):
    """Record when a user dismisses a HITL confirmation card for conversion analytics."""
    log_hitl_event(
        action_type=req.action_type,
        decision="dismissed",
        user_id=req.user_id,
        username=req.username,
    )
    return {"ok": True}


@app.post("/vision/verify-dl")
async def vision_verify_dl(req: VerifyDlRequest):
    """Verify a Driving License photo via multimodal Vision AI (Qwen 3.8 27B) + Pillow preprocessing."""
    t0 = time.perf_counter()
    try:
        result = await verify_driving_license(
            image_base64=req.image_base64,
            expected_name=req.username,
            expected_vehicle_type=req.vehicle_type,
        )
        log_ai_request(
            endpoint="/vision/verify-dl",
            user_id=req.user_id,
            username=req.username,
            route="/ai-inspection",
            intent="vision_dl_verify",
            guard_status="passed",
            guard_layer="AI Vision",
            prompt_text=f"DL KYC verdict={result['verdict']} quality={result['image_quality']}",
            tools_used=["verify_driving_license"],
            latency_ms=int(result["latency_ms"]),
            success=True,
        )
        return result
    except ValueError as exc:
        latency_ms = round((time.perf_counter() - t0) * 1000)
        log_ai_request(
            endpoint="/vision/verify-dl",
            user_id=req.user_id,
            username=req.username,
            intent="vision_dl_verify",
            latency_ms=latency_ms,
            success=False,
            error_message=str(exc),
        )
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        latency_ms = round((time.perf_counter() - t0) * 1000)
        log_ai_request(
            endpoint="/vision/verify-dl",
            user_id=req.user_id,
            username=req.username,
            intent="vision_dl_verify",
            latency_ms=latency_ms,
            success=False,
            error_message=str(exc),
        )
        raise HTTPException(status_code=500, detail=f"Vision DL verification failed: {exc}") from exc


@app.post("/vision/inspect-damage")
async def vision_inspect_damage(
    req: InspectDamageRequest,
    authorization: Optional[str] = Header(default=None),
):
    """Admin-only: Inspect single vehicle photo or compare pickup vs return photos for ride damage via Vision AI."""
    await _require_admin_header(authorization)
    t0 = time.perf_counter()
    try:
        result = await inspect_vehicle_damage(
            image_base64=req.image_base64,
            before_image_base64=req.before_image_base64,
            stage=req.stage,
            vehicle_name=req.vehicle_name,
        )
        log_ai_request(
            endpoint="/vision/inspect-damage",
            user_id=req.user_id,
            username=req.username,
            route="/admin?tab=inspections",
            intent="vision_damage_inspect",
            guard_status="passed",
            guard_layer="AI Vision",
            prompt_text=(
                f"Damage inspect ({'compare' if result['comparison_mode'] else req.stage}): "
                f"verdict={result['verdict']} score={result['condition_score']}"
            ),
            tools_used=["inspect_vehicle_damage"],
            latency_ms=int(result["latency_ms"]),
            success=True,
        )
        return result
    except ValueError as exc:
        latency_ms = round((time.perf_counter() - t0) * 1000)
        log_ai_request(
            endpoint="/vision/inspect-damage",
            user_id=req.user_id,
            username=req.username,
            intent="vision_damage_inspect",
            latency_ms=latency_ms,
            success=False,
            error_message=str(exc),
        )
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        latency_ms = round((time.perf_counter() - t0) * 1000)
        log_ai_request(
            endpoint="/vision/inspect-damage",
            user_id=req.user_id,
            username=req.username,
            intent="vision_damage_inspect",
            latency_ms=latency_ms,
            success=False,
            error_message=str(exc),
        )
        raise HTTPException(status_code=500, detail=f"Vision damage inspection failed: {exc}") from exc


@app.get("/admin/ai-analytics")
async def get_ai_analytics(authorization: Optional[str] = Header(default=None)):
    """Admin-only telemetry, Prompt Guard audit log, latency metrics, and intent analytics."""
    await _require_admin_header(authorization)
    analytics = get_analytics_summary()
    analytics["security_config"] = {
        "threshold": GUARD_THRESHOLD,
        "layers": [
            "L1 Signature & NoSQL Firewall",
            "L2 Neural Prompt Classifier",
            "L3 Zero-Trust JWT RBAC & Output Redaction",
        ],
    }
    return analytics


@app.post("/admin/prompt-guard/test")
async def test_prompt_guard(req: GuardTestRequest, authorization: Optional[str] = Header(default=None)):
    """Admin-only live Prompt Guard test bench to inspect and log threat classification."""
    await _require_admin_header(authorization)
    if not req.prompt.strip():
        raise HTTPException(status_code=400, detail="Prompt text cannot be empty.")

    result = await evaluate_prompt_guard(req.prompt, user_is_admin=True)
    log_ai_request(
        endpoint="/admin/guard-test",
        username="Admin Simulator",
        route="/admin",
        intent="security_scan",
        guard_status="passed" if result["allowed"] else "blocked",
        guard_category=result["category"],
        guard_layer=result["layer"],
        guard_risk_score=result["risk_score"],
        blocked_reason=result["reason"],
        prompt_text=req.prompt,
        latency_ms=int(result["latency_ms"]),
        success=True,
    )
    return result


if __name__ == "__main__":
    port = int(os.getenv("PORT", "8000"))
    use_reload = os.getenv("UVICORN_RELOAD", "false").lower() in ("1", "true", "yes")
    if use_reload:
        uvicorn.run(
            "main:app",
            host="0.0.0.0",
            port=port,
            reload=True,
            reload_excludes=[".venv", ".venv/**", "__pycache__", "*.db"],
        )
    else:
        uvicorn.run(app, host="0.0.0.0", port=port)
