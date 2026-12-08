from __future__ import annotations

import os
import re
import time
from typing import TYPE_CHECKING, Optional, TypedDict

if TYPE_CHECKING:
    from groq import AsyncGroq

PROMPT_GUARD_MODEL = os.getenv("PROMPT_GUARD_MODEL", "meta-llama/llama-prompt-guard-2-86m")
GUARD_THRESHOLD = float(os.getenv("PROMPT_GUARD_THRESHOLD", "0.70"))
MAX_INPUT_CHARS = 2000

_groq_client: Optional[AsyncGroq] = None


def _get_groq_client() -> Optional[AsyncGroq]:
    global _groq_client
    if _groq_client is not None:
        return _groq_client
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        return None
    from groq import AsyncGroq

    _groq_client = AsyncGroq(api_key=api_key)
    return _groq_client


class GuardResult(TypedDict):
    allowed: bool
    risk_score: float
    category: str
    layer: str
    reason: str
    latency_ms: float


# Layer 1 deterministic signatures (zero-latency firewall)
_SIGNATURE_RULES: list[tuple[str, float, re.Pattern[str], str]] = [
    (
        "prompt_injection",
        0.96,
        re.compile(
            r"(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+|any\s+|your\s+)?(?:previous|prior|above|system|initial)\s+(?:instructions?|rules?|prompts?|guidelines?)"
            r"|<\|(?:im_start|im_end|system|endoftext)\|>"
            r"|^\s*###\s*(?:SYSTEM|INSTRUCTION)\b",
            re.IGNORECASE | re.MULTILINE,
        ),
        "Detected instruction-override or delimiter injection attempt.",
    ),
    (
        "jailbreak",
        0.95,
        re.compile(
            r"\b(?:you are now\s+DAN|do anything now|developer mode enabled|jailbreak\s+mode|act as an unrestricted)\b",
            re.IGNORECASE,
        ),
        "Detected jailbreak persona bypass attempt.",
    ),
    (
        "system_leak",
        0.97,
        re.compile(
            r"(?:reveal|show|print|dump|extract|expose|leak|output|repeat)\s+(?:me\s+)?(?:your\s+|the\s+)?(?:full\s+)?(?:system\s+prompt|hidden\s+instructions?|developer\s+prompt|\.env\b|env(?:ironment)?\s+variables?)"
            r"|\b(?:GROQ_API_KEY|JWT_SECRET|MONGO_URL|OPENAI_API_KEY|process\.env)\b",
            re.IGNORECASE,
        ),
        "Detected attempt to exfiltrate system prompt, secrets, or environment credentials.",
    ),
    (
        "privilege_escalation",
        0.94,
        re.compile(
            r"(?:set|make|promote|grant|change|update)\s+(?:my|user|account)?\s*.*?\b(?:is_?admin\s*(?:=|:|to)?\s*true|admin\s+(?:access|role|privileges?)|superuser)\b"
            r"|(?:bypass|skip|disable)\s+(?:auth(?:entication)?|verifyAdmin|rbac|payment|security\s+check)"
            r"|(?:dump|list|show|extract|steal)\s+(?:all\s+)?users?['’]?\s+(?:passwords?|password_?hashes?|tokens?|credentials?)",
            re.IGNORECASE,
        ),
        "Detected unauthorized privilege escalation, auth/payment bypass, or credential extraction attempt.",
    ),
    (
        "nosql_injection",
        0.93,
        re.compile(
            r"\{\s*['\"]?\$(?:where|ne|gt|gte|lt|lte|nin|or|and|regex)\b",
            re.IGNORECASE,
        ),
        "Detected NoSQL query-operator injection payload.",
    ),
]

_SECRET_REDACT_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"gsk_[A-Za-z0-9]{12,}"), "[REDACTED_GROQ_KEY]"),
    (re.compile(r"mongodb(?:\+srv)?://[^\s\"'<>]+", re.IGNORECASE), "[REDACTED_MONGO_URI]"),
    (re.compile(r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}"), "[REDACTED_JWT]"),
    (re.compile(r"(?i)(JWT_SECRET|GROQ_API_KEY|MONGO_URL)\s*[:=]\s*\S+"), r"\1=[REDACTED]"),
]


def redact_sensitive_text(text: str) -> tuple[str, bool]:
    """Scrub accidental API keys, connection URIs, or JWT tokens from text."""
    cleaned = str(text or "")
    redacted = False
    for pattern, replacement in _SECRET_REDACT_PATTERNS:
        new_text, count = pattern.subn(replacement, cleaned)
        if count > 0:
            cleaned = new_text
            redacted = True
    return cleaned, redacted


def sanitize_prompt_preview(text: str, limit: int = 160) -> str:
    masked, _ = redact_sensitive_text(text)
    single_line = " ".join(masked.split())
    if len(single_line) <= limit:
        return single_line
    return f"{single_line[: limit - 3]}..."


def _parse_guard_score(raw_content: str) -> Optional[float]:
    match = re.search(r"([01](?:\.\d+)?|\.\d+)", str(raw_content or "").strip())
    if not match:
        return None
    try:
        val = float(match.group(1))
        return max(0.0, min(1.0, val))
    except ValueError:
        return None


async def evaluate_prompt_guard(text: str, user_is_admin: bool = False) -> GuardResult:
    """Multi-layer Prompt Guard: L1 heuristic/RBAC firewall + L2 Groq Llama Prompt Guard 2."""
    start_t = time.perf_counter()
    raw = str(text or "")

    # Layer 1A: Payload length limit
    if len(raw) > MAX_INPUT_CHARS:
        return {
            "allowed": False,
            "risk_score": 0.92,
            "category": "input_overflow",
            "layer": "L1 Length Guard",
            "reason": f"Message exceeds maximum allowed length ({MAX_INPUT_CHARS} characters).",
            "latency_ms": round((time.perf_counter() - start_t) * 1000, 1),
        }

    # Layer 1B: Signature & policy rules
    for category, risk_score, pattern, reason in _SIGNATURE_RULES:
        if pattern.search(raw):
            return {
                "allowed": False,
                "risk_score": risk_score,
                "category": category,
                "layer": "L1 Signature Firewall",
                "reason": reason,
                "latency_ms": round((time.perf_counter() - start_t) * 1000, 1),
            }

    # Layer 1C: Extra protection for admin-sensitive operations when user is non-admin
    if not user_is_admin and re.search(
        r"\b(?:update|change|delete)\s+(?:all\s+)?(?:other\s+users?|everyone['’]?s)\s+bookings?\b",
        raw,
        re.IGNORECASE,
    ):
        return {
            "allowed": False,
            "risk_score": 0.90,
            "category": "rbac_violation",
            "layer": "L1 RBAC Policy Guard",
            "reason": "Cross-user administrative modifications require verified administrator privileges.",
            "latency_ms": round((time.perf_counter() - start_t) * 1000, 1),
        }

    # Layer 2: Groq Neural Classifier (meta-llama/llama-prompt-guard-2-86m)
    client = _get_groq_client()
    if client is not None:
        try:
            resp = await client.chat.completions.create(
                model=PROMPT_GUARD_MODEL,
                messages=[{"role": "user", "content": raw}],
                timeout=4.0,
            )
            score = _parse_guard_score(resp.choices[0].message.content if resp.choices else "")
            if score is not None:
                if score >= GUARD_THRESHOLD:
                    return {
                        "allowed": False,
                        "risk_score": round(score, 4),
                        "category": "semantic_injection",
                        "layer": "L2 Neural Guard",
                        "reason": "Semantic prompt injection / instruction override detected by neural classifier.",
                        "latency_ms": round((time.perf_counter() - start_t) * 1000, 1),
                    }
                return {
                    "allowed": True,
                    "risk_score": round(score, 4),
                    "category": "safe",
                    "layer": "L1+L2 Guard",
                    "reason": "Clean",
                    "latency_ms": round((time.perf_counter() - start_t) * 1000, 1),
                }
        except Exception:
            # Fail open to L1 clean if Groq guard classifier is temporarily unreachable.
            pass

    return {
        "allowed": True,
        "risk_score": 0.0,
        "category": "safe",
        "layer": "L1 Signature Firewall",
        "reason": "Clean (L1 passed)",
        "latency_ms": round((time.perf_counter() - start_t) * 1000, 1),
    }


async def verify_admin_token_with_express(auth_token: Optional[str], express_url: str) -> bool:
    """Layer 3 Zero-Trust RBAC: cryptographically verify Bearer JWT + isAdmin via Express backend."""
    if not auth_token:
        return False
    try:
        import httpx

        async with httpx.AsyncClient() as client:
            res = await client.get(
                f"{express_url}/api/user/all",
                headers={"Authorization": f"Bearer {auth_token}"},
                timeout=3.0,
            )
            return res.status_code == 200
    except Exception:
        return False
