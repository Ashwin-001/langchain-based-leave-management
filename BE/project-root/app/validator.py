ALLOWED_ACTIONS = ["insert", "select"]
ALLOWED_TABLES = ["employees"]

# Expected columns for each table
EXPECTED_COLUMNS = {
    "employees": ["employee_name", "start_date", "end_date", "reason", "leave_type"]
}

def validate_query(query_json):
    try:
        action = query_json.get("action", "").lower()
        table = query_json.get("table", "").lower()

        if action not in ALLOWED_ACTIONS:
            return False
        if table not in ALLOWED_TABLES:
            return False

        # Check columns for insert
        if action == "insert" and table in EXPECTED_COLUMNS:
            expected_cols = EXPECTED_COLUMNS[table]
            cols = query_json.get("columns", [])
            vals = query_json.get("values", [])

            # Ensure all LLM columns are in expected columns
            for col in cols:
                if col not in expected_cols:
                    return False
            # Ensure columns and values match
            if len(cols) != len(vals):
                return False

        return True
    except Exception:
        return False

def fallback_response():
    return {"error": "Query could not be validated. Please check input."}
