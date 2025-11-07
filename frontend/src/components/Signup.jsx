import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../utils/api";
import "../assets/Auth.css";

const Signup = () => {
  const [role, setRole] = useState("employee");
  const [empId, setEmpId] = useState("");
  const [employeeName, setEmployeeName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const navigate = useNavigate();

  const normalizeServerError = (err) => {
    const detail = err.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) return detail.map((e) => e.msg || JSON.stringify(e)).join(", ");
    if (err.response?.data?.error) return err.response.data.error;
    return "Server error";
  };

  const handleSignup = (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    // Client-side validation
    if (!empId || !employeeName || !username || !password || !confirmPassword || !role) {
      setError("All fields are required.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const payload = { empId, employeeName, username, password, role };
    api.post("/signup", payload)
      .then((res) => {
        if (res.data?.error) {
          setError(res.data.error);
          setSuccess("");
        } else {
          setSuccess("Signup successful! Please login.");
          setError("");
          setTimeout(() => navigate("/login"), 1200);
        }
      })
      .catch((err) => setError(normalizeServerError(err)));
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

        <label>Employee ID:</label>
        <input type="text" value={empId} onChange={e => setEmpId(e.target.value)} required />

        <label>Employee Name:</label>
        <input type="text" value={employeeName} onChange={e => setEmployeeName(e.target.value)} required />

        <label>Username:</label>
        <input type="text" value={username} onChange={e => setUsername(e.target.value)} required />

        <label>Password:</label>
        <input type="password" value={password} onChange={e => setPassword(e.target.value)} required maxLength={72} />

        <label>Confirm Password:</label>
        <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required maxLength={72} />

        <button className="request-btn" type="submit">Sign Up</button>
      </form>
      {error && <div className="error-message" style={{ marginTop: 10 }}>{error}</div>}
      {success && <div className="success-message" style={{ marginTop: 10 }}>{success}</div>}
      <div style={{ marginTop: 10 }}>
        <Link to="/login">Already have an account? Login</Link>
      </div>
    </div>
  );
};

export default Signup;