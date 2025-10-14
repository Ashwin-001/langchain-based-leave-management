from fastapi import FastAPI
from app.db import db  # async MongoDB connection
from app.llm_agent import generate_sql_json
from app.validator import validate_query
from datetime import datetime
from app.schemas import QueryRequest
from fastapi.middleware.cors import CORSMiddleware
from fastapi import Query
from passlib.context import CryptContext
from app.models import UserCreate

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

app = FastAPI(title="Natural Language Leave Management (MongoDB)")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],  # Or "*" for all, but restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/process_query/")
async def process_query(request: QueryRequest):
    user_query = request.query

    query_json = generate_sql_json(user_query)
    print("LLM Output:", query_json)

    if "error" in query_json or not validate_query(query_json):
        return {"error": "Query could not be validated. Please check input."}

    action = query_json.get("action")
    table = query_json.get("table")
    columns = query_json.get("columns", [])
    values = query_json.get("values", [])

    # INSERT logic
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

    try:
        if action == "select" and table == "employees":
            # If employee_name is in the query, filter by it, else return all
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
    except Exception as e:
        return {"error": f"Database error: {e}"}

    return {"error": "Action not supported yet"}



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
