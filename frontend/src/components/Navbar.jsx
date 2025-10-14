import React from "react";
import { Link, useNavigate } from "react-router-dom";
import "../assets/Navbar.css";

const Navbar = () => {
  const navigate = useNavigate();
  const username = localStorage.getItem("username");
  const role = localStorage.getItem("role");

  const handleLogout = () => {
    localStorage.removeItem("username");
    localStorage.removeItem("role");
    navigate("/");
    // reload to ensure UI updates elsewhere
    window.location.reload();
  };

  return (
    <nav className="navbar">
      <div className="navbar-left">
        <span className="logo">LeaveAI</span>
        <div className="subtitle">AI-powered Leave Management</div>
      </div>

      <div className="navbar-right">
        <Link to="/" className="manager-view-btn">Home</Link>
        <Link to="/employee" className="manager-view-btn">Employee</Link>
        <Link to="/hr" className="manager-view-btn">HR</Link>

        {username ? (
          <>
            <div className="profile">
              <div className="avatar">{username.charAt(0).toUpperCase()}</div>
              <div className="profile-name">{username}</div>
            </div>
            <button className="manager-view-btn" onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link to="/login" className="request-btn">Login</Link>
            <Link to="/signup" className="manager-view-btn">Sign Up</Link>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;