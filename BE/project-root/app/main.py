from fastapi import FastAPI, HTTPException, status, Query
from fastapi.middleware.cors import CORSMiddleware
from langchain_community.llms import OpenAI
from pwdlib import PasswordHash
from pwdlib.hashers.bcrypt import BcryptHasher
from datetime import datetime
from typing import Dict, Any, List
from app.models import UserCreate, LoginRequest
from app.db import db

from app.schemas import QueryRequest
from app.llm_agent import generate_sql_json
from app.validator import validate_query

from app.notifications import (
    seed_hr_notification_for_leave,
    list_notifications_for_hr,
    list_notifications_for_user,
    act_on_leave_request,
    mark_notification_read,
)

pwd_context = PasswordHash((BcryptHasher(),))
app = FastAPI(title="Natural Language Leave Management (MongoDB)")

# CORS
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------
# Auth
# -------------------------
@app.post("/signup")
async def signup(user: UserCreate):
    if not user.username or not user.password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username and password are required.")
    
    if not user.empId or not user.employeeName:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Employee ID and Name are required.")
    
    # Check if empId is unique
    existing_emp = await db.users.find_one({"empId": user.empId})
    if existing_emp:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Employee ID already exists.")
    
    # Check if username is unique
    existing_user = await db.users.find_one({"username": user.username})
    if existing_user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username already exists.")
    
    hashed_pw = pwd_context.hash(user.password)
    user_doc = {
        "empId": user.empId,
        "employeeName": user.employeeName,
        "username": user.username,
        "password": hashed_pw,
        "role": user.role,
    }
    await db.users.insert_one(user_doc)
    return {"status": "success", "message": "User created successfully."}


@app.post("/login")
async def login(user: LoginRequest):
    if not user.username or not user.password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username and password are required.")
    db_user = await db.users.find_one({"username": user.username})
    if not db_user or not pwd_context.verify(user.password, db_user["password"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid username or password.")
    return {
        "status": "success",
        "username": db_user["username"],
        "empId": db_user.get("empId"),
        "employeeName": db_user.get("employeeName") or db_user["username"],
        "role": db_user.get("role", "employee"),
    }


# -------------------------
# Helpers
# -------------------------
def normalize_insert_keys(doc: Dict[str, Any]) -> Dict[str, Any]:
    out = dict(doc)
    if "employee_name" in out and "employeeName" not in out:
        out["employeeName"] = out.pop("employee_name")
    if "start_date" in out and "startDate" not in out:
        out["startDate"] = out.pop("start_date")
    if "end_date" in out and "endDate" not in out:
        out["endDate"] = out.pop("end_date")
    if "leave_type" in out and "leaveType" not in out:
        out["leaveType"] = out.pop("leave_type")
    return out


def parse_iso_when_present(doc: Dict[str, Any], keys: List[str]) -> Dict[str, Any]:
    for k in keys:
        if k in doc and doc[k]:
            if isinstance(doc[k], str):
                try:
                    doc[k] = datetime.fromisoformat(doc[k])
                except ValueError:
                    raise HTTPException(status_code=400, detail=f"Invalid date format for {k}")
    return doc


# -------------------------
# Natural language query
# -------------------------
@app.post("/process_query/")
async def process_query(request: QueryRequest):
    user_query = request.query

    # Robustly get role and employee name regardless of key casing
    role = getattr(request, "role", None) or "employee"
    logged_in_employee = (
        getattr(request, "employee_name", None)
        or getattr(request, "employeeName", None)
    )

    # Call LLM with employee context and role
    try:
        query_json = generate_sql_json(user_query, logged_in_employee or "", role)
    except TypeError:
        # Fallback for older signature (2 args only)
        try:
            query_json = generate_sql_json(user_query, logged_in_employee or "")
        except Exception as e:
            return {"error": f"Error processing query: {str(e)}"}

    # Check for LLM errors first (these may be clarification requests)
    if not isinstance(query_json, dict):
        return {"error": "Please clarify: specify dates/reason/type"}
    
    if "error" in query_json:
        # Return the LLM's error message (may be a clarification request)
        return {"error": query_json["error"]}
    
    if not validate_query(query_json):
        return {"error": "Please clarify: specify dates/reason/type"}

    action = query_json.get("action")
    table = query_json.get("table")
    columns = (query_json.get("columns", []) or [])
    values = (query_json.get("values", []) or [])

    if action == "insert" and table == "employees":
        doc = dict(zip(columns, values))
        doc = normalize_insert_keys(doc)

        # HARD INJECTION: ensure employeeName exists
        if not doc.get("employeeName") and not doc.get("employee_name"):
            if not logged_in_employee:
                return {"error": "Employee name missing. Please re-login and try again."}
            doc["employeeName"] = logged_in_employee
        elif not doc.get("employeeName"):
            doc["employeeName"] = doc.get("employee_name") or logged_in_employee

        doc = parse_iso_when_present(doc, ["startDate", "endDate"])
        doc.setdefault("status", "pending")
        
        # Ensure leave_type is uppercase if present
        if "leaveType" in doc and doc["leaveType"]:
            doc["leaveType"] = str(doc["leaveType"]).upper().strip()
        if "leave_type" in doc and doc["leave_type"]:
            doc["leave_type"] = str(doc["leave_type"]).upper().strip()

        # legacy snake_case
        doc.setdefault("employee_name", doc["employeeName"])
        if "startDate" in doc and "start_date" not in doc:
            doc["start_date"] = doc["startDate"]
        if "endDate" in doc and "end_date" not in doc:
            doc["end_date"] = doc["EndDate"] if "EndDate" in doc else doc["endDate"]

        result = await db.employees.insert_one(doc)
        doc["_id"] = str(result.inserted_id)

        # Seed HR notification with the actual persisted name
        await seed_hr_notification_for_leave(doc)

        return {"status": "success", "data": doc}

    if action == "select" and table == "employees":
        filter_dict: Dict[str, Any] = {}
        
        # Only apply employee filter if columns/values are non-empty AND user query is NOT "show all"
        should_filter_by_employee = (
            len(columns) > 0 
            and len(values) > 0 
            and len(values) == len(columns)
            and user_query.lower() not in ["show all leave requests", "show all requests", "all leave requests", "all requests", "list all", "show all"]
        )
        
        if should_filter_by_employee:
            if "employee_name" in columns:
                idx = columns.index("employee_name")
                emp_val = values[idx]
                # Don't filter if value is "hr" or "all" or empty
                if emp_val and emp_val.lower() not in ["hr", "all", ""]:
                    # Match both old and new field formats
                    filter_dict["$or"] = [
                        {"employee_name": emp_val},
                        {"employeeName": emp_val}
                    ]
            elif "employeeName" in columns:
                idx = columns.index("employeeName")
                emp_val = values[idx]
                # Don't filter if value is "hr" or "all" or empty
                if emp_val and emp_val.lower() not in ["hr", "all", ""]:
                    # Match both old and new field formats
                    filter_dict["$or"] = [
                        {"employee_name": emp_val},
                        {"employeeName": emp_val}
                    ]

        cursor = db.employees.find(filter_dict)
        data: List[Dict[str, Any]] = []
        async for d in cursor:
            d["_id"] = str(d["_id"])
            # Normalize employee_name/employeeName (support both formats)
            if "employee_name" in d and "employeeName" not in d:
                d["employeeName"] = d["employee_name"]
            elif "employeeName" in d and "employee_name" not in d:
                d["employee_name"] = d["employeeName"]
            # Normalize start_date/startDate (support both formats)
            if "start_date" in d and "startDate" not in d:
                v = d["start_date"]
                d["startDate"] = v.isoformat() if isinstance(v, datetime) else v
            elif "startDate" in d and "start_date" not in d:
                v = d["startDate"]
                d["start_date"] = v.isoformat() if isinstance(v, datetime) else v
            # Normalize end_date/endDate (support both formats)
            if "end_date" in d and "endDate" not in d:
                v = d["end_date"]
                d["endDate"] = v.isoformat() if isinstance(v, datetime) else v
            elif "endDate" in d and "end_date" not in d:
                v = d["endDate"]
                d["end_date"] = v.isoformat() if isinstance(v, datetime) else v
            # Normalize leave_type/leaveType (support both formats, allow missing)
            if "leave_type" in d and "leaveType" not in d:
                d["leaveType"] = d["leave_type"]
            elif "leaveType" in d and "leave_type" not in d:
                d["leave_type"] = d["leaveType"]
            # Ensure status field exists
            if "status" not in d:
                d["status"] = "pending"
            data.append(d)
        return {"status": "success", "data": data}

    return {"error": "Action not supported yet"}




# -------------------------
# Collections helpers (kept for backward compatibility but not used in new HR dashboard)
# -------------------------
@app.get("/collections_with_docs/")
async def collections_with_docs(limit: int = Query(5, ge=1, le=100)):
    collections = await db.list_collection_names()
    result = {}
    for col in collections:
        docs_cursor = db[col].find().limit(limit)
        docs = []
        async for doc in docs_cursor:
            doc["_id"] = str(doc["_id"])
            for k, v in list(doc.items()):
                if isinstance(v, datetime):
                    doc[k] = v.isoformat()
            docs.append(doc)
        result[col] = docs
    return {"collections": result}


@app.get("/collections-with-docs")
async def collections_with_docs_alias(limit: int = Query(5, ge=1, le=100)):
    return await collections_with_docs(limit)


# -------------------------
# Notifications API
# -------------------------
@app.get("/notifications/hr")
async def get_notifications_for_hr():
    return await list_notifications_for_hr()


@app.get("/notifications/me")
async def get_notifications_for_me(username: str = Query(..., min_length=1)):
    return await list_notifications_for_user(username)


@app.post("/notifications/act")
async def post_notification_action(payload: dict):
    notification_id = payload.get("notificationId")
    action = payload.get("action")
    if not notification_id or action not in ("approve", "reject"):
        raise HTTPException(status_code=400, detail="Invalid payload")
    return await act_on_leave_request(notification_id, action, hr_actor="hr")


@app.post("/notifications/read")
async def post_notification_read(payload: dict):
    notification_id = payload.get("notificationId")
    read = bool(payload.get("read", True))
    if not notification_id:
        raise HTTPException(status_code=400, detail="notificationId required")
    return await mark_notification_read(notification_id, read)
