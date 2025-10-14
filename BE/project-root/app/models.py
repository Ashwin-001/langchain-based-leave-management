from pydantic import BaseModel
from typing import Optional

class QueryRequest(BaseModel):
    query: str
    role: str               # "employee" or "hr"
    employee_name: str      # user making the request

class EmployeeModel(BaseModel):
    employee_name: str
    start_date: str  # ISO format
    end_date: str
    reason: Optional[str]


class UserCreate(BaseModel):
    username: str
    password: str
    role: str  # "employee" or "hr"
