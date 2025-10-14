import React, { useState, useEffect } from "react";
import api from "../utils/api";
import "../assets/Employee_Dashboard.css";

const EMPLOYEE_NAME = localStorage.getItem("username") || "John Doe";

const Employee_Dashboard = () => {
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [input, setInput] = useState("");
  const [aiMessage, setAiMessage] = useState(
    "Hi! I'm your AI leave assistant. You can request leave by simply telling me when you'd like to take time off. For example: \"I need 3 days off next week for vacation\" or \"Can I take tomorrow off?\""
  );
  const [loading, setLoading] = useState(false);

  // Fetch leave requests on mount
  useEffect(() => {
    fetchRequests();
  }, []);

  const fetchRequests = () => {
    setLoading(true);
    api.post("/process_query/", {
      query: "Show my leave requests",
      role: "employee",
      employee_name: EMPLOYEE_NAME
    })
      .then(res => {
        setLeaveRequests(res.data.data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  const handleSend = () => {
    if (!input.trim()) return;
    setLoading(true);
    api.post("/process_query/", {
      query: input,
      role: "employee",
      employee_name: EMPLOYEE_NAME
    })
      .then(res => {
        if (res.data.error) {
          setAiMessage(res.data.error);
        } else {
          setAiMessage("Leave request submitted!");
          fetchRequests();
        }
        setLoading(false);
      })
      .catch(() => {
        setAiMessage("Server error. Please try again.");
        setLoading(false);
      });
    setInput("");
  };

  return (
    <div className="employee-dashboard">
      <div className="dashboard-container">
        <div className="main-content request-mode-layout">
          <section className="ai-assistant">
            <h3>AI Assistant</h3>
            <p className="section-subtitle">Simply describe your leave request in natural language</p>
            <div className="chat-window">
              <div className="assistant-message">{aiMessage}</div>
            </div>
            <div className="chat-input-area">
              <input
                type="text"
                placeholder="Type your leave request in natural language..."
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleSend()}
                disabled={loading}
              />
              <button className="send-btn" onClick={handleSend} disabled={loading}>
                <span role="img" aria-label="send">✉️</span>
              </button>
            </div>
          </section>
          <section className="recent-requests">
            <h3>Recent Requests</h3>
            <p className="section-subtitle">Your leave request history</p>
            {loading ? (
              <p>Loading...</p>
            ) : leaveRequests.length === 0 ? (
              <p>No leave requests found.</p>
            ) : (
              leaveRequests.map((req, idx) => (
                <div className="request-card" key={req._id || idx}>
                  <div>
                    <h4>{req.reason || "Leave"}</h4>
                    <p>
                      {req.start_date?.slice(0, 10)} - {req.end_date?.slice(0, 10)}
                    </p>
                    <p className="meta">
                      {req.start_date === req.end_date ? "1 day" : ""}
                    </p>
                  </div>
                  <span className="status approved">Approved</span>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default Employee_Dashboard;