import React, { useState } from "react";
import { Link } from "react-router-dom";
import "../assets/Auth.css";

const ForgetPassword = () => {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <div className="auth-form-container">
      <h2>Forgot Password</h2>
      {sent ? (
        <div>
          <p>Password reset instructions sent to your email.</p>
          <Link to="/login">Back to Login</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <label>Email:</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
          <button className="request-btn" type="submit">Send Reset Link</button>
        </form>
      )}
    </div>
  );
};

export default ForgetPassword;