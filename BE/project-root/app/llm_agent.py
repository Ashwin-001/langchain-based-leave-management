import os
import json
import httpx
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
FEW_SHOT_EXAMPLES_PATH = "examples/few_shot_examples.json"


def load_examples():
    with open(FEW_SHOT_EXAMPLES_PATH, "r") as f:
        return json.load(f)


def generate_sql_json(user_input: str, employee_name: str, role: str = "employee"):
    """
    Generate SQL-like JSON from natural language input.
    Auto-injects employee_name for leave requests when appropriate.
    """
    examples = load_examples()
    
    prompt = f"""You are a database assistant. Convert the user input to a structured JSON with keys: action, table, columns, values.

Use the examples below for reference:
{json.dumps(examples, indent=2)}

Rules:
- Use only "insert" for adding new data and "select" for reading data.
- Table names must be lowercase (e.g., "employees").
- For INSERT actions (creating new leave requests), ALWAYS include the employee_name: "{employee_name}"
- For SELECT actions:
  * If query says "my leave requests", "show my requests", "my leaves" → include employee_name: "{employee_name}" in columns
  * If query says "all leave requests", "all requests", "show all", "list all" → use EMPTY columns and values (no filtering)
- Extract dates and reasons from natural language (e.g., "tomorrow", "next Monday", "sick leave")
- ALWAYS extract leave_type from natural language phrases and map to acronyms:
  * "sick leave", "sick", "illness", "fever", "ill" → leave_type: "SL"
  * "vacation", "vacation leave", "holiday", "personal vacation" → leave_type: "VL"
  * "maternity", "maternity leave", "paternity", "paternity leave" → leave_type: "ML"
  * "casual", "casual leave", "casual day" → leave_type: "CL"
  * "unpaid", "unpaid leave", "no pay" → leave_type: "UL"
  * If unclear, use "CL" as default for casual leave
- For compound/multi-step actions:
  * "cancel my leave and apply new one" → Extract the NEW leave request (dates, reason, leave_type) and create an insert action
  * "update my leave from X to Y" → Extract the updated dates/reason/leave_type for the new request
  * If the query mentions cancelling/deleting but also includes new leave details, focus on the NEW leave request
- CRITICAL: If the user query is missing critical information (dates, reason, or leave_type), you MUST still return valid JSON but include all available fields. Missing dates should use placeholder values. Missing leave_type should default to "CL".
- Respond only with valid JSON, do not include any extra text or explanations.

Current date context: Today is {datetime.now().strftime("%Y-%m-%d")}

User Input: {user_input}

Remember: 
- For INSERT: The employee making this request is "{employee_name}". Always include employee_name and leave_type.
- For SELECT "all" queries: Use empty columns/values to return all records.
- For SELECT "my" queries: Filter by employee_name: "{employee_name}".
Always include leave_type in INSERT columns and values."""

    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_API_KEY
    }

    data = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.0,
            "maxOutputTokens": 500
        }
    }

    try:
        with httpx.Client(verify=False, timeout=30) as client:
            response = client.post(GEMINI_API_URL, headers=headers, json=data)
            response.raise_for_status()
            result = response.json()
            
            # Extract text from Gemini response
            if not result.get("candidates") or not result["candidates"][0].get("content", {}).get("parts"):
                return {"error": "Invalid response from LLM"}
            
            text_content = result["candidates"][0]["content"]["parts"][0]["text"]
            
            # Clean up markdown code blocks if present
            text_content = text_content.strip()

            # Remove markdown code fences if present (e.g. ```json ... ```)
            if text_content.startswith("```json"):
                text_content = text_content[len("```json"):].strip()
            elif text_content.startswith("```"):
                text_content = text_content[3:].strip()

            if text_content.endswith("```"):
                text_content = text_content[:-3].strip()

            # Parse JSON
            try:
                parsed_json = json.loads(text_content)
            except json.JSONDecodeError as je:
                print(f"JSON parse error: {je}, text: {text_content[:200]}")
                return {"error": "Invalid JSON response from LLM"}

            # Validate that we have required fields
            if not isinstance(parsed_json, dict):
                return {"error": "LLM response is not a valid JSON object"}
            
            if "action" not in parsed_json or "table" not in parsed_json:
                return {"error": "LLM response missing required fields (action, table)"}
            
            # Check for ambiguous/incomplete insert queries
            if parsed_json.get("action") == "insert":
                columns = parsed_json.get("columns", [])
                values = parsed_json.get("values", [])
                
                # Check if critical fields are missing or have placeholders
                missing_fields = []
                if "employee_name" not in columns and "employeeName" not in columns:
                    missing_fields.append("employee name")
                if "start_date" not in columns and "startDate" not in columns:
                    missing_fields.append("start date")
                if "end_date" not in columns and "endDate" not in columns:
                    missing_fields.append("end date")
                if "leave_type" not in columns and "leaveType" not in columns:
                    missing_fields.append("leave type")
                
                # Check for placeholder values indicating missing info
                has_placeholders = False
                for val in values:
                    if isinstance(val, str) and (val.startswith("{") and val.endswith("}") or val in ["{start_date}", "{end_date}", "{employee_name}", "{leave_type}"]):
                        has_placeholders = True
                        break
                
                if missing_fields or has_placeholders:
                    fields_needed = ", ".join(missing_fields) if missing_fields else "dates/reason/type"
                    return {"error": f"Please clarify: specify {fields_needed}"}
            
            return parsed_json

    except httpx.HTTPStatusError as e:
        print(f"HTTP error calling Gemini API: {e}")
        return {"error": f"API error: {e.response.status_code}"}
    except Exception as e:
        print(f"Error calling Gemini API: {e}")
        return {"error": str(e)}
