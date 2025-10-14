import React from "react";
import { Link } from "react-router-dom";

const Home = () => (
  <div style={{ textAlign: "center", marginTop: "100px" }}>
    <h1>Welcome to LeaveAI</h1>
    <p>AI-powered leave management for employees and HR.</p>
    <div style={{ marginTop: "30px" }}>
      <Link to="/login" className="request-btn" style={{ marginRight: "15px" }}>Login</Link>
      <Link to="/signup" className="manager-view-btn">Sign Up</Link>
    </div>
  </div>
);

export default Home;