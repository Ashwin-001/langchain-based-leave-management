from pydantic import BaseModel, field_validator
from typing import Optional


class QueryRequest(BaseModel):
    query: str
    role: Optional[str] = None
    employee_name: Optional[str] = None   # preferred from UI
    employeeName: Optional[str] = None    # tolerate camelCase


class EmployeeModel(BaseModel):
    employeename: str
    startdate: str  # ISO format
    enddate: str
    reason: Optional[str]


class UserCreate(BaseModel):
    empId: str  # NEW: Unique employee ID
    employeeName: str  # NEW: Full employee name
    username: str
    password: str
    confirmPassword: Optional[str] = None  # NEW: For validation
    role: str  # employee or hr

    @field_validator('confirmPassword')
    def passwords_match(cls, v, info):
        if 'password' in info.data and v != info.data['password']:
            raise ValueError('Passwords do not match')
        return v


class LoginRequest(BaseModel):
    username: str
    password: str
    role: str
