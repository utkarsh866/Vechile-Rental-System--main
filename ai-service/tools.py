import math
import os
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

import httpx
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import tool

EXPRESS_URL = os.getenv("EXPRESS_BASE_URL", "http://localhost:5000")
IST = timezone(timedelta(hours=5, minutes=30))


def _clean_number(value: float) -> int | float:
    rounded = round(float(value or 0), 2)
    return int(rounded) if rounded.is_integer() else rounded


def _has_explicit_time(raw_dt: str | None) -> bool:
    cleaned = str(raw_dt or "").strip()
    return ("T" in cleaned or " " in cleaned) and ":" in cleaned


def _parse_dt_ist(value: str | datetime | None) -> Optional[datetime]:
    if not value:
        return None
    if isinstance(value, datetime):
        dt = value
    else:
        text = str(value).strip()
        if not text:
            return None
        try:
            dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
        except ValueError:
            return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=IST)
    return dt.astimezone(IST)


def _format_ist(value: str | datetime | None) -> Optional[str]:
    dt = _parse_dt_ist(value)
    if not dt:
        return None
    time_part = dt.strftime("%I:%M %p").lstrip("0")
    return f"{dt.day} {dt.strftime('%b %Y')}, {time_part} IST"


def _format_duration_label(diff_seconds: float) -> str:
    total_minutes = max(0, round(diff_seconds / 60))
    days = total_minutes // (24 * 60)
    hours = (total_minutes % (24 * 60)) // 60
    mins = total_minutes % 60
    parts = []
    if days > 0:
        parts.append(f"{days} {'day' if days == 1 else 'days'}")
    if hours > 0:
        parts.append(f"{hours} {'hr' if hours == 1 else 'hrs'}")
    if mins > 0 and days == 0:
        parts.append(f"{mins} min")
    return " ".join(parts) or "0 min"


def _format_booking_summary(booking: dict, include_user: bool = False) -> dict:
    veh = booking.get("vehicleId") if isinstance(booking.get("vehicleId"), dict) else {}
    summary = {
        "bookingId": booking.get("_id"),
        "vehicle": veh.get("description") or "Vehicle",
        "rcNumber": veh.get("detail") or "",
        "status": booking.get("status"),
        "paymentStatus": booking.get("paymentStatus"),
        "from": _format_ist(booking.get("startDate")) or booking.get("startDate"),
        "to": _format_ist(booking.get("endDate")) or booking.get("endDate"),
        "totalAmount": _clean_number(booking.get("totalAmount") or 0),
        "feedback": booking.get("feedback"),
    }
    if include_user:
        user = booking.get("userId") if isinstance(booking.get("userId"), dict) else {}
        summary["user"] = user.get("username") or user.get("email") or ""
    return summary


def _auth_ctx(config: RunnableConfig) -> tuple[Optional[str], bool]:
    cfg = config.get("configurable", {}) if config else {}
    return cfg.get("user_id"), bool(cfg.get("is_admin", False))


def _auth_headers(config: RunnableConfig) -> dict:
    cfg = config.get("configurable", {}) if config else {}
    token = cfg.get("auth_token")
    return {"Authorization": f"Bearer {token}"} if token else {}


async def _ensure_dl_verified(user_id: str, is_admin: bool, config: RunnableConfig) -> Optional[dict]:
    """Return a redirect error payload if a non-admin customer lacks verified Profile DL KYC."""
    if is_admin:
        return None
    try:
        async with httpx.AsyncClient() as client:
            user_res = await client.get(
                f"{EXPRESS_URL}/api/user/{user_id}",
                headers=_auth_headers(config),
                timeout=10,
            )
            if user_res.status_code == 200:
                dl_info = user_res.json().get("dlVerification") or {}
                if not dl_info.get("verified"):
                    return {
                        "error": "Your Driving License is not verified yet. Please verify your Driving License at /ai-inspection first.",
                        "ui_action": {"type": "NAVIGATE", "path": "/ai-inspection"},
                    }
    except Exception:
        return None
    return None


@tool
async def list_vehicles(
    vehicle_type: Literal["all", "car", "bike"] = "all",
    availability: Literal["all", "available", "booked"] = "all",
    max_price: Optional[float] = None,
    search_query: Optional[str] = None,
) -> dict:
    """List cars and bikes in the rental fleet filtered by type, availability, max daily price, or keyword."""
    try:
        async with httpx.AsyncClient() as client:
            res = await client.get(f"{EXPRESS_URL}/getImage", timeout=10)
            res.raise_for_status()
            vehicles = res.json().get("data", [])
    except Exception as exc:
        return {"error": f"Could not reach vehicle backend ({EXPRESS_URL}): {exc}"}

    query_lower = (search_query or "").strip().lower()
    results = []
    for v in vehicles:
        v_type = v.get("vehicleType", "car")
        if vehicle_type != "all" and v_type != vehicle_type:
            continue

        is_avail = bool(v.get("isAvailable", True))
        if availability == "available" and not is_avail:
            continue
        if availability == "booked" and is_avail:
            continue

        price = float(v.get("price") or 0)
        if max_price is not None and price > max_price:
            continue

        desc = str(v.get("description") or "")
        detail = str(v.get("detail") or "")
        if query_lower and query_lower not in desc.lower() and query_lower not in detail.lower():
            continue

        item = {
            "id": v.get("_id"),
            "description": desc,
            "vehicleType": v_type,
            "pricePerDay": _clean_number(price),
            "rcNumber": detail,
            "isAvailable": is_avail,
            "availability": "Available now" if is_avail else "Currently booked",
            "image": v.get("image"),
        }
        if not is_avail:
            avail_ist = _format_ist(v.get("availableFrom"))
            if avail_ist:
                item["availableAfter"] = avail_ist
        results.append(item)

    return {"count": len(results), "vehicles": results}


@tool
async def calculate_booking_quote(vehicle_id: str, start_date: str, end_date: str) -> dict:
    """Calculate rental days, duration, and totalAmount (INR) for a vehicle. Requires explicit date AND time in both start_date and end_date (e.g. '2026-12-06T10:30:00'); no default time is assumed."""
    start_iso = str(start_date or "").strip()
    end_iso = str(end_date or "").strip()
    if not _has_explicit_time(start_iso) or not _has_explicit_time(end_iso):
        return {
            "error": "Pickup and return times are required (no default time is set). Please ask the user for exact pickup date & time and return date & time."
        }
    start = _parse_dt_ist(start_iso)
    end = _parse_dt_ist(end_iso)
    if not start or not end:
        return {"error": "Invalid date/time format. Use full ISO timestamp YYYY-MM-DDTHH:MM:SS (e.g., 2026-12-06T10:30:00)."}

    if end <= start:
        return {"error": "Return date/time must be after pickup date/time."}

    try:
        async with httpx.AsyncClient() as client:
            res = await client.get(f"{EXPRESS_URL}/getImage", timeout=10)
            res.raise_for_status()
            vehicles = res.json().get("data", [])
    except Exception as exc:
        return {"error": f"Could not fetch vehicle info: {exc}"}

    vehicle = next((v for v in vehicles if v.get("_id") == vehicle_id), None)
    if not vehicle:
        return {"error": f"Vehicle '{vehicle_id}' not found."}

    diff_seconds = (end - start).total_seconds()
    days = max(1, math.ceil(diff_seconds / 86400))
    price = float(vehicle.get("price") or 0)
    total_amount = days * price
    is_avail = bool(vehicle.get("isAvailable", True))

    quote = {
        "vehicleId": vehicle_id,
        "description": vehicle.get("description"),
        "vehicleType": vehicle.get("vehicleType", "car"),
        "isAvailable": is_avail,
        "from": _format_ist(start),
        "to": _format_ist(end),
        "startDateIso": start_iso,
        "endDateIso": end_iso,
        "duration": _format_duration_label(diff_seconds),
        "days": days,
        "pricePerDay": _clean_number(price),
        "totalAmount": _clean_number(total_amount),
    }
    if not is_avail:
        avail_ist = _format_ist(vehicle.get("availableFrom"))
        if avail_ist:
            quote["availableAfter"] = avail_ist
    return quote


@tool
async def propose_booking_confirmation(
    vehicle_id: str,
    start_date: str,
    end_date: str,
    config: RunnableConfig,
) -> dict:
    """Prepare a Human-in-the-Loop confirmation card for booking a vehicle. Both start_date and end_date MUST include explicit user-provided dates and times (e.g. '2026-12-06T10:30:00')."""
    user_id, is_admin = _auth_ctx(config)
    if not user_id:
        return {
            "error": "User must be signed in to book a vehicle.",
            "ui_action": {"type": "NAVIGATE", "path": "/sign-in"},
        }

    dl_err = await _ensure_dl_verified(user_id, is_admin, config)
    if dl_err:
        return dl_err

    start_iso = str(start_date or "").strip()
    end_iso = str(end_date or "").strip()
    quote = await calculate_booking_quote.ainvoke(
        {"vehicle_id": vehicle_id, "start_date": start_iso, "end_date": end_iso}
    )
    if "error" in quote:
        return quote

    if not quote.get("isAvailable"):
        avail_after = quote.get("availableAfter")
        suffix = f" until {avail_after}" if avail_after else ""
        return {
            "error": f"{quote.get('description')} is currently booked{suffix}."
        }

    return {
        "status": "awaiting_confirmation",
        "hitl_action": {
            "type": "CONFIRM_BOOKING",
            "title": "Confirm Vehicle Booking",
            "summary": {
                "vehicle": quote.get("description"),
                "vehicleType": quote.get("vehicleType"),
                "from": quote.get("from"),
                "to": quote.get("to"),
                "duration": quote.get("duration"),
                "days": quote.get("days"),
                "totalAmount": quote.get("totalAmount"),
            },
            "payload": {
                "vehicle_id": vehicle_id,
                "start_date": start_iso,
                "end_date": end_iso,
            },
        },
    }


@tool
async def propose_cancel_confirmation(booking_id: str, config: RunnableConfig) -> dict:
    """Prepare a Human-in-the-Loop confirmation card before cancelling a booking."""
    user_id, is_admin = _auth_ctx(config)
    if not user_id and not is_admin:
        return {
            "error": "User must be signed in to cancel a booking.",
            "ui_action": {"type": "NAVIGATE", "path": "/sign-in"},
        }

    return {
        "status": "awaiting_confirmation",
        "hitl_action": {
            "type": "CONFIRM_CANCEL",
            "title": "Confirm Booking Cancellation",
            "summary": {
                "bookingId": booking_id,
            },
            "payload": {
                "booking_id": booking_id,
            },
        },
    }


@tool
async def create_booking(
    vehicle_id: str,
    start_date: str,
    end_date: str,
    config: RunnableConfig,
) -> dict:
    """Create a booking for the logged-in user and return a payment navigation action. Always confirm dates and price with the user first."""
    user_id, is_admin = _auth_ctx(config)
    if not user_id:
        return {
            "error": "User must be signed in to book a vehicle.",
            "ui_action": {"type": "NAVIGATE", "path": "/sign-in"},
        }

    dl_err = await _ensure_dl_verified(user_id, is_admin, config)
    if dl_err:
        return dl_err

    quote = await calculate_booking_quote.ainvoke(
        {"vehicle_id": vehicle_id, "start_date": start_date, "end_date": end_date}
    )
    if "error" in quote:
        return quote

    payload = {
        "userId": user_id,
        "vehicleId": vehicle_id,
        "startDate": quote.get("startDateIso", start_date),
        "endDate": quote.get("endDateIso", end_date),
        "totalAmount": quote["totalAmount"],
    }

    try:
        async with httpx.AsyncClient() as client:
            res = await client.post(
                f"{EXPRESS_URL}/api/booking/create",
                json=payload,
                headers=_auth_headers(config),
                timeout=10,
            )
            if res.status_code != 201:
                err_msg = res.json().get("message", "Booking creation failed")
                return {"error": err_msg}
            booking = res.json()
    except Exception as exc:
        return {"error": f"Booking API failed: {exc}"}

    return {
        "status": "created",
        "bookingId": booking.get("_id"),
        "totalAmount": quote["totalAmount"],
        "vehicleDetails": quote["description"],
        "ui_action": {
            "type": "NAVIGATE",
            "path": "/payment",
            "state": {
                "bookingId": booking.get("_id"),
                "totalAmount": quote["totalAmount"],
                "vehicleDetails": quote["description"],
            },
        },
    }


@tool
async def get_user_bookings(config: RunnableConfig) -> dict:
    """Fetch all bookings for the currently logged-in user (same data as My Bookings page)."""
    user_id, _ = _auth_ctx(config)
    if not user_id:
        return {
            "error": "User must be signed in to view bookings.",
            "ui_action": {"type": "NAVIGATE", "path": "/sign-in"},
        }

    try:
        async with httpx.AsyncClient() as client:
            res = await client.get(
                f"{EXPRESS_URL}/api/booking/user/{user_id}",
                headers=_auth_headers(config),
                timeout=10,
            )
            res.raise_for_status()
            bookings = res.json()
    except Exception as exc:
        return {"error": f"Could not fetch user bookings: {exc}"}

    formatted = [_format_booking_summary(b) for b in bookings]
    return {"count": len(formatted), "bookings": formatted}


@tool
async def cancel_booking(booking_id: str, config: RunnableConfig) -> dict:
    """Cancel a pending or confirmed booking by its booking_id. Always ask the user to confirm before cancelling."""
    user_id, is_admin = _auth_ctx(config)
    if not user_id and not is_admin:
        return {
            "error": "User must be signed in to cancel a booking.",
            "ui_action": {"type": "NAVIGATE", "path": "/sign-in"},
        }

    try:
        async with httpx.AsyncClient() as client:
            res = await client.put(
                f"{EXPRESS_URL}/api/booking/{booking_id}/cancel",
                headers=_auth_headers(config),
                timeout=10,
            )
            data = res.json()
            if res.status_code >= 400:
                return {"error": data.get("message", "Unable to cancel booking")}
            return {"status": "cancelled", "booking": data}
    except Exception as exc:
        return {"error": f"Cancel API failed: {exc}"}


@tool
async def submit_feedback(
    booking_id: str,
    rating: int,
    comment: str,
    config: RunnableConfig,
) -> dict:
    """Submit a 1-5 star rating and feedback comment for a user's booking."""
    user_id, _ = _auth_ctx(config)
    if not user_id:
        return {"error": "User must be signed in to submit feedback."}

    clamped_rating = max(1, min(5, int(rating)))
    try:
        async with httpx.AsyncClient() as client:
            res = await client.put(
                f"{EXPRESS_URL}/api/booking/{booking_id}/feedback",
                json={"rating": clamped_rating, "comment": comment},
                headers=_auth_headers(config),
                timeout=10,
            )
            data = res.json()
            if res.status_code >= 400:
                return {"error": data.get("message", "Unable to submit feedback")}
            return {"status": "feedback_saved", "booking": data}
    except Exception as exc:
        return {"error": f"Feedback API failed: {exc}"}


@tool
async def admin_list_overview(
    target: Literal["bookings", "users"],
    status_filter: Literal["all", "pending", "confirmed", "ongoing", "completed", "cancelled"] = "all",
    config: RunnableConfig = None,
) -> dict:
    """Admin-only tool to view all bookings (optionally filtered by status) or all registered users."""
    _, is_admin = _auth_ctx(config)
    if not is_admin:
        return {"error": "Unauthorized: only administrators can view all users or all bookings."}

    try:
        headers = _auth_headers(config)
        async with httpx.AsyncClient() as client:
            if target == "users":
                res = await client.get(f"{EXPRESS_URL}/api/user/all", headers=headers, timeout=10)
                res.raise_for_status()
                users = res.json()
                return {"count": len(users), "users": users}

            res = await client.get(f"{EXPRESS_URL}/api/booking/all", headers=headers, timeout=10)
            res.raise_for_status()
            bookings = res.json()
            if status_filter != "all":
                bookings = [b for b in bookings if b.get("status") == status_filter]
            formatted = [_format_booking_summary(b, include_user=True) for b in bookings]
            return {"count": len(formatted), "bookings": formatted}
    except Exception as exc:
        return {"error": f"Admin API failed: {exc}"}


@tool
async def admin_update_booking_status(
    booking_id: str,
    status: Literal["pending", "confirmed", "ongoing", "completed", "cancelled"],
    config: RunnableConfig,
) -> dict:
    """Admin-only tool to update a booking's status. Setting 'completed' marks the vehicle available again."""
    _, is_admin = _auth_ctx(config)
    if not is_admin:
        return {"error": "Unauthorized: only administrators can update booking status."}

    try:
        async with httpx.AsyncClient() as client:
            res = await client.put(
                f"{EXPRESS_URL}/api/booking/{booking_id}/status",
                json={"status": status},
                headers=_auth_headers(config),
                timeout=10,
            )
            data = res.json()
            if res.status_code >= 400:
                return {"error": data.get("message", "Unable to update status")}
            return {"status": "updated", "booking": data}
    except Exception as exc:
        return {"error": f"Admin update failed: {exc}"}


@tool
def navigate_to_page(path: str) -> dict:
    """Navigate the user's browser to a website route such as '/', '/About', '/Contact', '/Terms', '/vehicles', '/vehicles?type=car', '/vehicles?type=bike', '/createpost', '/my-bookings', '/userDetails', '/edit-profile', '/ai-inspection', '/admin', '/sign-in', '/sign-up', or '/booking/<vehicleId>'."""
    allowed_prefixes = (
        "/",
        "/About",
        "/Contact",
        "/Terms",
        "/vehicles",
        "/createpost",
        "/my-bookings",
        "/userDetails",
        "/edit-profile",
        "/ai-inspection",
        "/admin",
        "/sign-in",
        "/sign-up",
        "/booking/",
    )
    if path != "/" and not any(path.startswith(prefix) for prefix in allowed_prefixes if prefix != "/"):
        return {"error": f"Unknown route '{path}'."}
    return {"navigated": path, "ui_action": {"type": "NAVIGATE", "path": path}}
