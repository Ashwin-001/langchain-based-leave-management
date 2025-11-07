import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../utils/api";
import "../assets/Auth.css";

const Login = ({ setAuthState }) => {
  const [role, setRole] = useState("employee");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await api.post("/login", { username, password, role });
      if (res.data && res.data.username) {
        // Persist required identity fields
        if (res.data.employeeName) localStorage.setItem("employeeName", res.data.employeeName);
        localStorage.setItem("username", res.data.username);
        if (res.data.empId) localStorage.setItem("empId", String(res.data.empId));
        localStorage.setItem("role", res.data.role);
        
        // Update auth state immediately
        setAuthState({
          isAuthenticated: true,
          username: res.data.username,
          role: res.data.role,
          loading: false,
        });

        if (res.data.role === "hr") navigate("/hr");
        else navigate("/employee");
      } else {
        setError("Login failed");
      }
    } catch (err) {
  // Normalize FastAPI/Pydantic 422 errors
  const detail = err.response?.data?.detail;
  let msg = "Server error";
  if (typeof detail === "string") {
    msg = detail;
  } else if (Array.isArray(detail)) {
    // Pydantic v2 error items have keys: type, loc, msg, input
    msg = detail.map(e => e.msg || JSON.stringify(e)).join(", ");
  } else if (err.response?.data?.error) {
    msg = err.response.data.error;
  } else if (err.response?.status === 401) {
    msg = "Invalid credentials";
  }
  setError(msg);
}
  };

  return (
    <div className="auth-container">
      <form className="auth-box" onSubmit={handleLogin}>
        <h2>Login</h2>
        {error && <div className="error-message">{error}</div>}
        <div className="form-group">
          <label>Role</label>
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="employee">Employee</option>
            <option value="hr">HR</option>
          </select>
        </div>
        <div className="form-group">
          <label>Username</label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div className="form-group">
          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button type="submit">Login</button>
        <p>
          Don't have an account? <Link to="/signup">Sign up</Link>
        </p>
        <p>
          <Link to="/forgot-password">Forgot Password?</Link>
        </p>
      </form>
    </div>
  );
};

export default Login;
