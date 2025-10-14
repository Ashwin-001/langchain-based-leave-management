import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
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

const App = () => (
  <Router>
    <Navbar />
    <div className="dashboard-container">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/employee" element={<EmployeeDashboard />} />
        <Route path="/hr" element={<HRDashboard />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forget-password" element={<ForgetPassword />} />
      </Routes>
    </div>
  </Router>
);

export default App;