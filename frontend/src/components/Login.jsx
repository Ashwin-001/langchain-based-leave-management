import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../utils/api";
import "../assets/Auth.css";

const Login = () => {
  const [role, setRole] = useState("employee");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleLogin = (e) => {
    e.preventDefault();
    api.post("/login", { username, password, role })
      .then(res => {
        if (res.data.error) {
          setError(res.data.error);
        } else {
          // Save user info to localStorage/sessionStorage if needed
          if (res.data.role === "hr") navigate("/hr");
          else navigate("/employee");
        }
      })
      .catch(() => setError("Server error"));
  };

  return (
    <div className="auth-form-container">
      <h2>Login</h2>
      <form onSubmit={handleLogin}>
        <label>Role:</label>
        <select value={role} onChange={e => setRole(e.target.value)}>
          <option value="employee">Employee</option>
          <option value="hr">HR</option>
        </select>
        <label>Username:</label>
        <input type="text" value={username} onChange={e => setUsername(e.target.value)} required />
        <label>Password:</label>
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} required />
        <button className="request-btn" type="submit">Login</button>
      </form>
      {error && <div style={{ color: "red", marginTop: 10 }}>{error}</div>}
      <div style={{ marginTop: 10 }}>
        <Link to="/forget-password">Forgot password?</Link>
      </div>
    </div>
  );
};

export default Login;