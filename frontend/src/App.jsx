import React, { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import EmployeeDashboard from "./components/Employee_Dashboard";
import HRDashboard from "./components/HR_Dashboard";
import Login from "./components/Login";
import Signup from "./components/Signup";
import ForgetPassword from "./components/ForgetPassword";
import Home from "./components/Home";
import "./assets/Employee_Dashboard.css";
import "./assets/Navbar.css";
import "./assets/Auth.css";
import "./assets/HR_Dashboard.css";

const App = () => {
  const [authState, setAuthState] = useState({
    isAuthenticated: false,
    username: null,
    role: null,
    loading: true, // Important: start with loading=true
  });

  useEffect(() => {
    // Check localStorage on mount to avoid flash
    const username = localStorage.getItem("username");
    const role = localStorage.getItem("role");
    
    // If username or role is missing, user is not authenticated
    if (username && role) {
      setAuthState({
        isAuthenticated: true,
        username,
        role,
        loading: false,
      });
    } else {
      // Clear any stale auth data and ensure user is logged out
      localStorage.removeItem("username");
      localStorage.removeItem("role");
      localStorage.removeItem("employeeName");
      setAuthState({
        isAuthenticated: false,
        username: null,
        role: null,
        loading: false,
      });
    }
  }, []);

  // Show nothing while checking auth state (prevents flash)
  if (authState.loading) {
    return <div style={{ padding: "2rem" }}>Loading...</div>;
  }

  return (
    <Router>
      <Navbar authState={authState} setAuthState={setAuthState} />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login setAuthState={setAuthState} />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgetPassword />} />
        <Route
          path="/employee"
          element={
            authState.isAuthenticated && authState.role === "employee" ? (
              <EmployeeDashboard />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/hr"
          element={
            authState.isAuthenticated && authState.role === "hr" ? (
              <HRDashboard />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
      </Routes>
    </Router>
  );
};

export default App;
