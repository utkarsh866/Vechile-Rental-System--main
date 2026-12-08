from __future__ import annotations

import base64
import hashlib
import io
import json
import os
import re
import time
from typing import TYPE_CHECKING, Any, Dict, Optional

if TYPE_CHECKING:
    from groq import AsyncGroq

VISION_MODEL = os.getenv("VISION_MODEL", "qwen/qwen3.8-27b")
MAX_IMAGE_SIDE = 1280

_vision_client: Optional[AsyncGroq] = None


def _get_vision_client() -> AsyncGroq:
    global _vision_client
    if _vision_client is None:
        api_key = os.getenv("GROQ_API_KEY")
        if not api_key:
            raise RuntimeError("GROQ_API_KEY is not configured for Vision AI.")
        from groq import AsyncGroq

        _vision_client = AsyncGroq(api_key=api_key)
    return _vision_client


def preprocess_image(image_base64: str) -> tuple[str, Dict[str, Any]]:
    """Decode, validate, orient, resize, and normalize image to compact base64 JPEG."""
    if not image_base64 or not isinstance(image_base64, str):
        raise ValueError("Image payload is required.")

    raw_b64 = image_base64.split(",", 1)[-1].strip()
    try:
        raw_bytes = base64.b64decode(raw_b64, validate=False)
    except Exception as exc:
        raise ValueError(f"Invalid base64 image data: {exc}") from exc

    if not raw_bytes:
        raise ValueError("Uploaded image file is empty.")

    from PIL import Image, ImageOps

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            orig_w, orig_h = img.size
            if orig_w < 32 or orig_h < 32:
                raise ValueError("Image resolution is too small (minimum 32x32 pixels required).")

            if img.mode not in ("RGB", "L"):
                img = img.convert("RGB")
            elif img.mode == "L":
                img = img.convert("RGB")

            if max(orig_w, orig_h) > MAX_IMAGE_SIDE:
                img.thumbnail((MAX_IMAGE_SIDE, MAX_IMAGE_SIDE), Image.Resampling.LANCZOS)

            proc_w, proc_h = img.size
            out_buf = io.BytesIO()
            img.save(out_buf, format="JPEG", quality=85, optimize=True)
            processed_bytes = out_buf.getvalue()
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError(f"Could not process uploaded image: {exc}") from exc

    encoded = base64.b64encode(processed_bytes).decode("ascii")
    meta = {
        "original_size": f"{orig_w}x{orig_h}",
        "processed_size": f"{proc_w}x{proc_h}",
        "kb": round(len(processed_bytes) / 1024, 1),
        "sha256_prefix": hashlib.sha256(processed_bytes).hexdigest()[:12],
    }
    return f"data:image/jpeg;base64,{encoded}", meta


def _parse_json_response(raw_text: str) -> Dict[str, Any]:
    """Strip <think> blocks or markdown code fences and parse JSON cleanly."""
    cleaned = re.sub(r"<think>.*?</think>", "", str(raw_text or ""), flags=re.DOTALL).strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned).strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if not match:
            raise ValueError("Vision model returned unreadable response format.")
        return json.loads(match.group(0))


async def verify_driving_license(
    *,
    image_base64: str,
    expected_name: Optional[str] = None,
    expected_vehicle_type: Optional[str] = None,
) -> Dict[str, Any]:
    """Analyze an uploaded Driving License image via Vision AI for KYC authenticity & field extraction."""
    t0 = time.perf_counter()
    data_uri, img_meta = preprocess_image(image_base64)
    client = _get_vision_client()

    hints = []
    if expected_name:
        hints.append(f"Account username to cross-check (approximate match allowed): {expected_name}")
    if expected_vehicle_type:
        hints.append(
            f"Vehicle category being rented: {expected_vehicle_type} "
            "(note MCWG/MCWOG covers bikes/scooters, LMV covers cars)."
        )
    hints_block = "\n".join(hints) if hints else "No extra user hints provided."

    prompt = f"""You are a strict AI Driving License KYC & Document Verification Inspector for an Indian Vehicle Rental platform.
Inspect the provided image carefully. Determine whether it is genuinely a Driving License document, read visible details accurately without fabricating anything unreadable, and evaluate document clarity.

{hints_block}

Respond ONLY with valid raw JSON (no markdown fences) matching this exact schema:
{{
  "is_valid_dl": true/false,
  "verdict": "verified" | "needs_review" | "rejected",
  "confidence": 0-100,
  "license_number": "string or null",
  "holder_name": "string or null",
  "expiry_date": "string or null",
  "is_expired": true/false/null,
  "vehicle_classes": ["MCWG", "LMV"],
  "image_quality": "clear" | "blurry" | "glare" | "partial" | "invalid_document",
  "name_match": "matched" | "mismatch" | "unknown",
  "issues": ["list of short concrete issues, empty if clean"],
  "summary": "1-2 crisp sentences explaining the KYC verification result."
}}

Rules:
- If the image is NOT a driving license (e.g., selfie, random object, car photo, blank screen, meme), set is_valid_dl=false, verdict="rejected", image_quality="invalid_document".
- NEVER guess or hallucinate a license_number or expiry_date that is not clearly visible; set null if obscured.
- Set verdict="verified" only when is_valid_dl=true, key text is legible, and is_expired is not true."""

    resp = await client.chat.completions.create(
        model=VISION_MODEL,
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": data_uri}},
                ],
            }
        ],
        temperature=0.1,
        max_tokens=900,
        timeout=30.0,
    )

    raw_reply = resp.choices[0].message.content if resp.choices else ""
    parsed = _parse_json_response(raw_reply)
    latency_ms = round((time.perf_counter() - t0) * 1000)

    is_valid = bool(parsed.get("is_valid_dl", False))
    verdict = str(parsed.get("verdict") or ("verified" if is_valid else "rejected")).lower()
    if verdict not in ("verified", "needs_review", "rejected"):
        verdict = "needs_review"

    return {
        "is_valid_dl": is_valid,
        "verdict": verdict,
        "confidence": max(0, min(100, int(parsed.get("confidence") or 0))),
        "license_number": parsed.get("license_number"),
        "holder_name": parsed.get("holder_name"),
        "expiry_date": parsed.get("expiry_date"),
        "is_expired": parsed.get("is_expired"),
        "vehicle_classes": parsed.get("vehicle_classes") if isinstance(parsed.get("vehicle_classes"), list) else [],
        "image_quality": str(parsed.get("image_quality") or "unknown"),
        "name_match": str(parsed.get("name_match") or "unknown"),
        "issues": parsed.get("issues") if isinstance(parsed.get("issues"), list) else [],
        "summary": str(parsed.get("summary") or "Document inspection completed."),
        "model": VISION_MODEL,
        "latency_ms": latency_ms,
        "image_meta": img_meta,
    }


async def inspect_vehicle_damage(
    *,
    image_base64: str,
    before_image_base64: Optional[str] = None,
    stage: str = "single",
    vehicle_name: Optional[str] = None,
) -> Dict[str, Any]:
    """Inspect vehicle exterior photo(s) for scratches, dents, broken glass/lights, or before-vs-after new ride damage."""
    t0 = time.perf_counter()
    after_uri, after_meta = preprocess_image(image_base64)
    has_before = bool(before_image_base64 and str(before_image_base64).strip())
    before_uri = None
    before_meta = None
    if has_before:
        before_uri, before_meta = preprocess_image(before_image_base64)

    client = _get_vision_client()
    vehicle_hint = f"Expected vehicle: {vehicle_name}." if vehicle_name else ""

    if has_before:
        prompt = f"""You are a precise AI Automotive Damage Adjuster for a Vehicle Rental System.
Image 1 is the PRE-RIDE (pickup) baseline photo.
Image 2 is the POST-RIDE (return) photo of the vehicle.
{vehicle_hint}

Compare Image 1 and Image 2 carefully to identify any NEW damage on Image 2 (dents, scratches, cracked glass/mirrors/lights, flat tyres, missing parts) vs pre-existing condition.

Respond ONLY with valid raw JSON matching this schema:
{{
  "is_vehicle_image": true/false,
  "comparison_mode": true,
  "vehicle_detected": "car" | "bike" | "scooter" | "unknown",
  "condition_score": 0-100,
  "damage_detected": true/false,
  "new_damage_detected": true/false,
  "overall_severity": "none" | "minor" | "moderate" | "severe",
  "verdict": "cleared" | "minor_notes" | "flagged_for_review" | "invalid_image",
  "damages": [
    {{
      "part": "e.g. Front Bumper / Left Fairing / Headlamp",
      "issue": "e.g. Deep scratch / Dent / Cracked lens",
      "severity": "minor" | "moderate" | "severe",
      "location": "left | right | front | rear | center",
      "is_new_damage": true/false
    }}
  ],
  "estimated_repair_inr": "e.g. ₹0 or ₹1,500 - ₹3,500",
  "summary": "2 crisp sentences summarizing condition and any new return damage.",
  "recommendations": ["1-2 short actionable next steps"]
}}"""
        content_blocks = [
            {"type": "text", "text": prompt},
            {"type": "image_url", "image_url": {"url": before_uri}},
            {"type": "image_url", "image_url": {"url": after_uri}},
        ]
    else:
        prompt = f"""You are a precise AI Vehicle Damage Inspector for a Vehicle Rental System ({stage} inspection).
{vehicle_hint}

Inspect the vehicle photo carefully for visible exterior damage: scratches, scuffs, dents, bumper/body misalignment, cracked lights/mirrors/windshield, or tyre damage.

Respond ONLY with valid raw JSON matching this schema:
{{
  "is_vehicle_image": true/false,
  "comparison_mode": false,
  "vehicle_detected": "car" | "bike" | "scooter" | "unknown",
  "condition_score": 0-100,
  "damage_detected": true/false,
  "new_damage_detected": false,
  "overall_severity": "none" | "minor" | "moderate" | "severe",
  "verdict": "cleared" | "minor_notes" | "flagged_for_review" | "invalid_image",
  "damages": [
    {{
      "part": "e.g. Front Bumper / Side Panel / Mirror",
      "issue": "e.g. Surface scratch / Dent",
      "severity": "minor" | "moderate" | "severe",
      "location": "front | rear | left | right | top",
      "is_new_damage": false
    }}
  ],
  "estimated_repair_inr": "e.g. ₹0 or ₹1,200 - ₹2,500",
  "summary": "2 crisp sentences describing the vehicle condition.",
  "recommendations": ["1-2 short actionable next steps"]
}}

Rules:
- If the image does NOT contain a vehicle (car, bike, scooter, etc.), set is_vehicle_image=false, verdict="invalid_image", condition_score=0.
- Do not exaggerate reflections/shadows as damage; only list genuine visible marks/dents/breakage."""
        content_blocks = [
            {"type": "text", "text": prompt},
            {"type": "image_url", "image_url": {"url": after_uri}},
        ]

    resp = await client.chat.completions.create(
        model=VISION_MODEL,
        messages=[{"role": "user", "content": content_blocks}],
        temperature=0.1,
        max_tokens=1100,
        timeout=35.0,
    )

    raw_reply = resp.choices[0].message.content if resp.choices else ""
    parsed = _parse_json_response(raw_reply)
    latency_ms = round((time.perf_counter() - t0) * 1000)

    is_vehicle = bool(parsed.get("is_vehicle_image", False))
    damages = parsed.get("damages") if isinstance(parsed.get("damages"), list) else []
    verdict = str(parsed.get("verdict") or ("cleared" if is_vehicle else "invalid_image")).lower()
    if verdict not in ("cleared", "minor_notes", "flagged_for_review", "invalid_image"):
        verdict = "minor_notes"

    return {
        "is_vehicle_image": is_vehicle,
        "comparison_mode": has_before,
        "stage": stage,
        "vehicle_detected": str(parsed.get("vehicle_detected") or "unknown"),
        "condition_score": max(0, min(100, int(parsed.get("condition_score") or (0 if not is_vehicle else 90)))),
        "damage_detected": bool(parsed.get("damage_detected", len(damages) > 0)),
        "new_damage_detected": bool(parsed.get("new_damage_detected", False)),
        "overall_severity": str(parsed.get("overall_severity") or "none"),
        "verdict": verdict,
        "damages": damages,
        "estimated_repair_inr": str(parsed.get("estimated_repair_inr") or "₹0"),
        "summary": str(parsed.get("summary") or "Vehicle inspection completed."),
        "recommendations": parsed.get("recommendations") if isinstance(parsed.get("recommendations"), list) else [],
        "model": VISION_MODEL,
        "latency_ms": latency_ms,
        "image_meta": after_meta,
        "before_image_meta": before_meta,
    }
