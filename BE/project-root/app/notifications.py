from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, status
from bson import ObjectId

from app.db import db

EMPLOYEES_COL = "employees"
NOTIFS_COL = "notifications"

def _utcnow() -> datetime:
    return datetime.now(timezone.utc)

def _ensure_status_field(doc: Dict[str, Any]) -> Dict[str, Any]:
    if "status" not in doc or not doc.get("status"):
        doc["status"] = "pending"
    return doc

async def insert_notification(
    notif_type: str,
    recipient_role: str,
    payload: Dict[str, Any],
    recipient_name: Optional[str] = None,
    actionable: bool = False,
) -> str:
    if recipient_role not in ("hr", "employee"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid recipient role"
        )

    if recipient_role == "employee" and not recipient_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="recipientName required for employee notifications",
        )

    doc = {
        "type": notif_type,
        "recipientRole": recipient_role,
        "recipientName": recipient_name,  # None for HR
        "payload": payload or {},
        "createdAt": _utcnow(),
        "read": False,
        "handled": False if actionable else True,
    }
    res = await db[NOTIFS_COL].insert_one(doc)
    return str(res.inserted_id)

async def list_notifications_for_hr(limit: int = 50, include_handled: bool = False) -> Dict[str, Any]:
    query: Dict[str, Any] = {"recipientRole": "hr"}
    if not include_handled:
        query["handled"] = False

    cursor = db[NOTIFS_COL].find(query).sort("createdAt", -1).limit(limit)

    items: List[Dict[str, Any]] = []
    async for n in cursor:
        n["id"] = str(n.pop("_id"))
        items.append(n)

    unread_count = await db[NOTIFS_COL].count_documents({"recipientRole": "hr", "read": False})
    pending_count = await db[NOTIFS_COL].count_documents({"recipientRole": "hr", "handled": False})
    return {"items": items, "unread": unread_count, "pending": pending_count}

async def list_notifications_for_user(username: str, limit: int = 50) -> Dict[str, Any]:
    cursor = (
        db[NOTIFS_COL]
        .find({"recipientRole": "employee", "recipientName": username})
        .sort("createdAt", -1)
        .limit(limit)
    )

    items: List[Dict[str, Any]] = []
    async for n in cursor:
        n["id"] = str(n.pop("_id"))
        items.append(n)

    unread_count = await db[NOTIFS_COL].count_documents(
        {"recipientRole": "employee", "recipientName": username, "read": False}
    )
    return {"items": items, "unread": unread_count}

async def mark_notification_read(notification_id: str, read: bool = True) -> Dict[str, Any]:
    try:
        oid = ObjectId(notification_id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid notification id")

    res = await db[NOTIFS_COL].update_one({"_id": oid}, {"$set": {"read": bool(read)}})
    if res.matched_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    return {"status": "success"}

async def act_on_leave_request(
    notification_id: str,
    action: str,
    hr_actor: str,
) -> Dict[str, Any]:
    if action not in ("approve", "reject"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Action must be approve or reject"
        )

    try:
        oid = ObjectId(notification_id)
    except Exception:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid notification id")

    notif = await db[NOTIFS_COL].find_one({"_id": oid, "recipientRole": "hr"})
    if not notif:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    if notif.get("handled") is True:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Already handled")

    payload = notif.get("payload") or {}
    employee_name = payload.get("employeeName")
    leave_id = payload.get("leaveId")
    reason = payload.get("reason")
    start_iso = payload.get("startDate")
    end_iso = payload.get("endDate")

    if not employee_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Notification payload missing employeeName",
        )

    # Build tolerant selector for leave doc
    selector: Dict[str, Any] = {
        "$or": [
            {"employeeName": employee_name},
            {"employee_name": employee_name},
        ]
    }
    if leave_id:
        try:
            selector["_id"] = ObjectId(leave_id)
        except Exception:
            pass
    if reason:
        selector["reason"] = reason
    # Accept either camelCase or snake_case date fields
    try:
        if start_iso:
            parsed_start = datetime.fromisoformat(start_iso)
            selector["$or"].extend([{"startDate": parsed_start}, {"start_date": parsed_start}])
        if end_iso:
            parsed_end = datetime.fromisoformat(end_iso)
            selector["$or"].extend([{"endDate": parsed_end}, {"end_date": parsed_end}])
    except Exception:
        pass

    new_status = "approved" if action == "approve" else "rejected"

    leave_update = await db[EMPLOYEES_COL].find_one_and_update(
        selector,
        {"$set": {"status": new_status, "decidedBy": hr_actor, "decidedAt": _utcnow()}},
        return_document=True,
    )

    if not leave_update:
        leave_update = await db[EMPLOYEES_COL].find_one_and_update(
            {
                "$or": [{"employeeName": employee_name}, {"employee_name": employee_name}],
                "status": {"$in": [None, "pending"]},
            },
            {"$set": {"status": new_status, "decidedBy": hr_actor, "decidedAt": _utcnow()}},
            sort=[("startDate", -1)],
            return_document=True,
        )

    if not leave_update:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Leave document not found to update")

    # Mark HR notification handled + read
    await db[NOTIFS_COL].update_one(
        {"_id": oid},
        {"$set": {"handled": True, "read": True, "handledAt": _utcnow(), "handledBy": hr_actor}},
    )

    actual_employee_name = leave_update.get("employeeName") or leave_update.get("employee_name")

    # Fan out notification to employee
    start_val = leave_update.get("startDate") or leave_update.get("start_date")
    end_val = leave_update.get("endDate") or leave_update.get("end_date")
    start_str = start_val.isoformat() if isinstance(start_val, datetime) else start_val
    end_str = end_val.isoformat() if isinstance(end_val, datetime) else end_val

    await insert_notification(
        notif_type="leave_status_change",
        recipient_role="employee",
        recipient_name=actual_employee_name,
        payload={
            "employeeName": actual_employee_name,
            "action": new_status,
            "reason": leave_update.get("reason"),
            "startDate": start_str,
            "endDate": end_str,
            "status": new_status,
        },
        actionable=False,
    )

    return {"status": "success", "newStatus": new_status}

async def seed_hr_notification_for_leave(leave_doc: Dict[str, Any]) -> None:
    leave_doc = _ensure_status_field(leave_doc)

    emp = leave_doc.get("employeeName") or leave_doc.get("employee_name")
    start_val = leave_doc.get("startDate") or leave_doc.get("start_date")
    end_val = leave_doc.get("endDate") or leave_doc.get("end_date")

    # Stringify if datetime
    start_str = start_val.isoformat() if isinstance(start_val, datetime) else start_val
    end_str = end_val.isoformat() if isinstance(end_val, datetime) else end_val

    payload = {
        "employeeName": emp,
        "reason": leave_doc.get("reason"),
        "startDate": start_str,
        "endDate": end_str,
        # Optionally stash leaveId if available upstream:
        # "leaveId": str(leave_doc.get("_id")) if leave_doc.get("_id") else None,
    }

    await insert_notification(
        notif_type="leave_request",
        recipient_role="hr",
        payload=payload,
        actionable=True,
    )
