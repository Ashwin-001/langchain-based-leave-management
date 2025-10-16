import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../assets/Navbar.css";

const Navbar = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState(() => localStorage.getItem("username"));
  const [role, setRole] = useState(() => localStorage.getItem("role"));

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "username") setUsername(e.newValue);
      if (e.key === "role") setRole(e.newValue);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("username");
    localStorage.removeItem("role");
    setUsername(null);
    setRole(null);
    navigate("/");
  };

  return (
    <nav className="navbar">
      <div className="navbar-left">
        <span className="logo">LeaveAI</span>
        <div className="subtitle">AI-powered Leave Management</div>
      </div>

      <div className="navbar-right">
        <Link to="/" className="manager-view-btn">Home</Link>
        {/* Show only the dashboard relevant to the logged-in user's role */}
        {role === "employee" && (
          <Link to="/employee" className="manager-view-btn">Employee</Link>
        )}
        {role === "hr" && (
          <Link to="/hr" className="manager-view-btn">HR</Link>
        )}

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