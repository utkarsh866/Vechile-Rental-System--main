import json
import math
import sqlite3
import threading
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from guard import sanitize_prompt_preview

DB_PATH = Path(__file__).resolve().parent / "ai_telemetry.db"
IST = timezone(timedelta(hours=5, minutes=30))
_DB_LOCK = threading.Lock()


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=5.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with _DB_LOCK:
        with _connect() as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS ai_requests (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_at TEXT NOT NULL,
                    endpoint TEXT NOT NULL,
                    user_id TEXT,
                    username TEXT,
                    route TEXT,
                    intent TEXT,
                    guard_status TEXT NOT NULL,
                    guard_category TEXT,
                    guard_layer TEXT,
                    guard_risk_score REAL DEFAULT 0.0,
                    blocked_reason TEXT,
                    prompt_preview TEXT,
                    tools_used TEXT DEFAULT '[]',
                    hitl_triggered INTEGER DEFAULT 0,
                    output_redacted INTEGER DEFAULT 0,
                    latency_ms INTEGER DEFAULT 0,
                    success INTEGER DEFAULT 1,
                    error_message TEXT
                )
                """
            )
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS hitl_events (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    created_at TEXT NOT NULL,
                    user_id TEXT,
                    username TEXT,
                    action_type TEXT NOT NULL,
                    decision TEXT NOT NULL,
                    total_amount REAL DEFAULT 0
                )
                """
            )
            conn.commit()


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _format_ist_timestamp(raw_iso: str) -> str:
    if not raw_iso:
        return ""
    try:
        dt = datetime.fromisoformat(raw_iso.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        ist_dt = dt.astimezone(IST)
        time_part = ist_dt.strftime("%I:%M:%S %p").lstrip("0")
        return f"{ist_dt.day} {ist_dt.strftime('%b')}, {time_part}"
    except ValueError:
        return raw_iso


def log_ai_request(
    *,
    endpoint: str,
    user_id: Optional[str] = None,
    username: Optional[str] = None,
    route: str = "/",
    intent: str = "unknown",
    guard_status: str = "passed",
    guard_category: str = "safe",
    guard_layer: str = "L1+L2",
    guard_risk_score: float = 0.0,
    blocked_reason: str = "",
    prompt_text: str = "",
    tools_used: Optional[List[str]] = None,
    hitl_triggered: bool = False,
    output_redacted: bool = False,
    latency_ms: int = 0,
    success: bool = True,
    error_message: Optional[str] = None,
) -> None:
    preview = sanitize_prompt_preview(prompt_text) if prompt_text else ""
    tools_json = json.dumps(tools_used or [])
    with _DB_LOCK:
        with _connect() as conn:
            conn.execute(
                """
                INSERT INTO ai_requests (
                    created_at, endpoint, user_id, username, route, intent,
                    guard_status, guard_category, guard_layer, guard_risk_score,
                    blocked_reason, prompt_preview, tools_used, hitl_triggered,
                    output_redacted, latency_ms, success, error_message
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    _utc_now_iso(),
                    endpoint,
                    user_id,
                    username or "Guest",
                    route,
                    intent or "unknown",
                    guard_status,
                    guard_category or "safe",
                    guard_layer,
                    float(guard_risk_score or 0.0),
                    blocked_reason or "",
                    preview,
                    tools_json,
                    1 if hitl_triggered else 0,
                    1 if output_redacted else 0,
                    max(0, int(latency_ms or 0)),
                    1 if success else 0,
                    error_message or "",
                ),
            )
            conn.commit()


def log_hitl_event(
    *,
    action_type: str,
    decision: str,
    user_id: Optional[str] = None,
    username: Optional[str] = None,
    total_amount: float = 0.0,
) -> None:
    with _DB_LOCK:
        with _connect() as conn:
            conn.execute(
                """
                INSERT INTO hitl_events (
                    created_at, user_id, username, action_type, decision, total_amount
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    _utc_now_iso(),
                    user_id,
                    username or "Guest",
                    action_type,
                    decision,
                    float(total_amount or 0.0),
                ),
            )
            conn.commit()


def _percentile(sorted_vals: List[int], pct: float) -> int:
    if not sorted_vals:
        return 0
    idx = min(len(sorted_vals) - 1, max(0, math.ceil(pct * len(sorted_vals)) - 1))
    return int(sorted_vals[idx])


def get_analytics_summary(limit_traces: int = 25, limit_security: int = 20) -> Dict[str, Any]:
    with _DB_LOCK:
        with _connect() as conn:
            rows = conn.execute(
                "SELECT * FROM ai_requests ORDER BY id DESC"
            ).fetchall()
            hitl_rows = conn.execute(
                "SELECT * FROM hitl_events ORDER BY id DESC"
            ).fetchall()

    total_requests = len(rows)
    chat_requests = sum(1 for r in rows if r["endpoint"] in ("/chat/stream", "/chat"))
    voice_transcriptions = sum(1 for r in rows if r["endpoint"] == "/transcribe")
    guard_test_scans = sum(1 for r in rows if r["endpoint"] == "/admin/guard-test")
    success_count = sum(1 for r in rows if r["success"] == 1)

    latencies = sorted(
        int(r["latency_ms"] or 0)
        for r in rows
        if r["endpoint"]
        in ("/chat/stream", "/chat", "/transcribe", "/vision/verify-dl", "/vision/inspect-damage")
        and int(r["latency_ms"] or 0) > 0
    )
    avg_latency_ms = round(sum(latencies) / len(latencies)) if latencies else 0
    p95_latency_ms = _percentile(latencies, 0.95)

    guard_rows = [
        r for r in rows if r["endpoint"] in ("/chat/stream", "/chat", "/admin/guard-test")
    ]
    guard_total_scans = len(guard_rows)
    guard_blocked = sum(1 for r in guard_rows if r["guard_status"] == "blocked")
    guard_passed = guard_total_scans - guard_blocked
    guard_pass_rate = round((guard_passed / guard_total_scans) * 100, 1) if guard_total_scans else 100.0
    redacted_outputs = sum(1 for r in rows if r["output_redacted"] == 1)

    hitl_proposed = sum(1 for h in hitl_rows if h["decision"] == "proposed")
    hitl_confirmed = sum(1 for h in hitl_rows if h["decision"] == "confirmed")
    hitl_dismissed = sum(1 for h in hitl_rows if h["decision"] == "dismissed")
    hitl_conversion_rate = (
        round((hitl_confirmed / hitl_proposed) * 100, 1) if hitl_proposed else 0.0
    )
    ai_assisted_revenue = round(
        sum(
            float(h["total_amount"] or 0)
            for h in hitl_rows
            if h["decision"] == "confirmed" and h["action_type"] == "CONFIRM_BOOKING"
        ),
        2,
    )

    intent_counts = Counter(
        r["intent"] or "unknown"
        for r in rows
        if r["endpoint"] in ("/chat/stream", "/chat")
    )
    intent_total = sum(intent_counts.values()) or 1
    intent_breakdown = [
        {
            "intent": intent,
            "count": count,
            "percentage": round((count / intent_total) * 100, 1),
        }
        for intent, count in intent_counts.most_common()
    ]

    tool_counts: Counter[str] = Counter()
    for r in rows:
        try:
            tools_list = json.loads(r["tools_used"] or "[]")
            for t in tools_list:
                tool_counts[str(t)] += 1
        except Exception:
            continue
    tool_usage = [{"tool": tool, "count": count} for tool, count in tool_counts.most_common()]

    blocked_cat_counts = Counter(
        r["guard_category"] or "unknown"
        for r in guard_rows
        if r["guard_status"] == "blocked"
    )
    guard_category_breakdown = [
        {"category": cat, "count": count} for cat, count in blocked_cat_counts.most_common()
    ]

    security_logs = []
    for r in guard_rows:
        if r["guard_status"] == "blocked":
            security_logs.append(
                {
                    "id": r["id"],
                    "time": _format_ist_timestamp(r["created_at"]),
                    "username": r["username"] or "Guest",
                    "source": "Simulator" if r["endpoint"] == "/admin/guard-test" else "Live Chat",
                    "category": r["guard_category"] or "blocked",
                    "layer": r["guard_layer"] or "L1+L2",
                    "risk_score": round(float(r["guard_risk_score"] or 0.0), 2),
                    "reason": r["blocked_reason"] or "Blocked by Prompt Guard",
                    "prompt_preview": r["prompt_preview"] or "",
                }
            )
            if len(security_logs) >= limit_security:
                break

    recent_traces = []
    for r in rows[:limit_traces]:
        try:
            parsed_tools = json.loads(r["tools_used"] or "[]")
        except Exception:
            parsed_tools = []
        recent_traces.append(
            {
                "id": r["id"],
                "time": _format_ist_timestamp(r["created_at"]),
                "endpoint": r["endpoint"],
                "username": r["username"] or "Guest",
                "intent": r["intent"] or "unknown",
                "tools": parsed_tools,
                "guard_status": r["guard_status"],
                "risk_score": round(float(r["guard_risk_score"] or 0.0), 2),
                "latency_ms": int(r["latency_ms"] or 0),
                "success": bool(r["success"]),
            }
        )

    return {
        "summary": {
            "total_requests": total_requests,
            "chat_requests": chat_requests,
            "voice_transcriptions": voice_transcriptions,
            "guard_test_scans": guard_test_scans,
            "success_rate": round((success_count / total_requests) * 100, 1) if total_requests else 100.0,
            "avg_latency_ms": avg_latency_ms,
            "p95_latency_ms": p95_latency_ms,
            "guard_total_scans": guard_total_scans,
            "guard_blocked": guard_blocked,
            "guard_passed": guard_passed,
            "guard_pass_rate": guard_pass_rate,
            "redacted_outputs": redacted_outputs,
            "hitl_proposed": hitl_proposed,
            "hitl_confirmed": hitl_confirmed,
            "hitl_dismissed": hitl_dismissed,
            "hitl_conversion_rate": hitl_conversion_rate,
            "ai_assisted_revenue": ai_assisted_revenue,
        },
        "intent_breakdown": intent_breakdown,
        "tool_usage": tool_usage,
        "guard_category_breakdown": guard_category_breakdown,
        "security_logs": security_logs,
        "recent_traces": recent_traces,
    }


init_db()
