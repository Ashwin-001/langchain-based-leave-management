from fastapi import FastAPI, HTTPException, status, Query
from fastapi.middleware.cors import CORSMiddleware
from langchain import OpenAI
from passlib.context import CryptContext
from datetime import datetime
from app.db import db  # async MongoDB connection
from app.models import UserCreate
from app.schemas import QueryRequest
from app.llm_agent import generate_sql_json
from app.validator import validate_query

# Configure bcrypt correctly
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

app = FastAPI(title="Natural Language Leave Management (MongoDB)")

# ✅ Updated CORS configuration
origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,      # For development, can temporarily set ["*"]
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ✅ SIGNUP Endpoint
@app.post("/signup")
async def signup(user: UserCreate):
    if not user.username or not user.password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username and password are required.",
        )

    existing = await db.users.find_one({"username": user.username})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already exists.",
        )

    # ✅ Ensure password truncation before encoding (bcrypt limit = 72 bytes)
    password = user.password[:72]
    hashed_pw = pwd_context.hash(password)

    user_doc = {
        "username": user.username,
        "password": hashed_pw,
        "role": user.role,
    }

    await db.users.insert_one(user_doc)
    return {"status": "success", "message": "User created successfully."}

# ✅ LOGIN Endpoint
@app.post("/login")
async def login(user: UserCreate):
    if not user.username or not user.password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username and password are required.",
        )

    db_user = await db.users.find_one({"username": user.username})
    if not db_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )

    password = user.password[:72]

    try:
        valid = pwd_context.verify(password, db_user["password"])
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid password format.",
        )

    if not valid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )

    return {
        "status": "success",
        "username": db_user["username"],
        "role": db_user.get("role", "employee"),
    }

# ✅ Query Processing Endpoint
@app.post("/process_query/")
async def process_query(request: QueryRequest):
    user_query = request.query
    query_json = generate_sql_json(user_query)

    if "error" in query_json or not validate_query(query_json):
        return {"error": "Query could not be validated. Please check input."}

    action = query_json.get("action")
    table = query_json.get("table")
    columns = query_json.get("columns", [])
    values = query_json.get("values", [])

    if action == "insert" and table == "employees":
        doc = dict(zip(columns, values))
        for key in ["start_date", "end_date"]:
            if key in doc and doc[key]:
                try:
                    doc[key] = datetime.fromisoformat(doc[key])
                except ValueError:
                    return {"error": f"Invalid date format for {key}"}
        result = await db.employees.insert_one(doc)
        doc["_id"] = str(result.inserted_id)
        return {"status": "success", "data": doc}

    if action == "select" and table == "employees":
        filter_dict = {}
        if "employee_name" in columns and len(values) == len(columns):
            idx = columns.index("employee_name")
            filter_dict["employee_name"] = values[idx]
        cursor = db.employees.find(filter_dict)
        data = []
        async for doc in cursor:
            doc["_id"] = str(doc["_id"])
            data.append(doc)
        return {"status": "success", "data": data}

    return {"error": "Action not supported yet"}

# ✅ Retrieve small datasets
@app.get("/collections_with_docs/")
async def collections_with_docs(limit: int = Query(5, ge=1, le=100)):
    collections = await db.list_collection_names()
    result = {}
    for col in collections:
        docs_cursor = db[col].find().limit(limit)
        docs = []
        async for doc in docs_cursor:
            doc["_id"] = str(doc["_id"])
            docs.append(doc)
        result[col] = docs
    return {"collections": result}
