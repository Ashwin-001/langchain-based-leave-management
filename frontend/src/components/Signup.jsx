import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../utils/api";
import "../assets/Auth.css";

const Signup = () => {
  const [role, setRole] = useState("employee");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const navigate = useNavigate();

  const handleSignup = (e) => {
    e.preventDefault();
    api.post("/signup", { username, password, role })
      .then(res => {
        if (res.data.error) {
          setError(res.data.error);
          setSuccess("");
        } else {
          setSuccess("Signup successful! Please login.");
          setError("");
          setTimeout(() => navigate("/login"), 1500);
        }
      })
      .catch(() => setError("Server error"));
  };

  return (
    <div className="auth-form-container">
      <h2>Sign Up</h2>
      <form onSubmit={handleSignup}>
        <label>Role:</label>
        <select value={role} onChange={e => setRole(e.target.value)}>
          <option value="employee">Employee</option>
          <option value="hr">HR</option>
        </select>
        <label>Username:</label>
        <input type="text" value={username} onChange={e => setUsername(e.target.value)} required />
  <label>Password:</label>
  <input type="password" value={password} onChange={e => setPassword(e.target.value)} required maxLength={72} />
        <button className="request-btn" type="submit">Sign Up</button>
      </form>
      {error && <div style={{ color: "red", marginTop: 10 }}>{error}</div>}
      {success && <div style={{ color: "green", marginTop: 10 }}>{success}</div>}
      <div style={{ marginTop: 10 }}>
        <Link to="/login">Already have an account? Login</Link>
      </div>
    </div>
  );
};

export default Signup;