# app/schemas.py
from pydantic import BaseModel
from typing import Optional

class QueryRequest(BaseModel):
    query: str
    role: Optional[str] = None
    employee_name: Optional[str] = None   # preferred from UI
    employeeName: Optional[str] = None    # tolerate camelCase

