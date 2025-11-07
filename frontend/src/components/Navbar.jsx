import React from "react";
import { Link, useNavigate } from "react-router-dom";
import "../assets/Navbar.css";

const Navbar = ({ authState, setAuthState }) => {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem("username");
    localStorage.removeItem("role");
    setAuthState({
      isAuthenticated: false,
      username: null,
      role: null,
      loading: false,
    });
    navigate("/");
  };

  return (
    <nav className="navbar">
      <div className="navbar-left">
        <span className="logo">LeaveAI</span>
        <div className="subtitle">AI-powered Leave Management</div>
      </div>

      <div className="navbar-right">
        {/* Only show Home link when NOT logged in */}
        {!authState.isAuthenticated && (
          <Link to="/" className="manager-view-btn">Home</Link>
        )}
        
        {/* Show dashboard links when logged in */}
        {authState.isAuthenticated && authState.role === "employee" && (
          <Link to="/employee" className="manager-view-btn">Dashboard</Link>
        )}
        {authState.isAuthenticated && authState.role === "hr" && (
          <Link to="/hr" className="manager-view-btn">Dashboard</Link>
        )}

        {authState.isAuthenticated ? (
          <>
            <div className="profile">
              <div className="avatar">
                {authState.username?.charAt(0).toUpperCase() || "U"}
              </div>
              <div className="profile-name">{authState.username}</div>
            </div>
            <button className="manager-view-btn" onClick={handleLogout}>
              Logout
            </button>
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
