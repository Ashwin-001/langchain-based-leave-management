import React, { useState, useEffect } from "react";
import api, { getMyNotifications, markNotificationRead } from "../utils/api";
import "../assets/Employee_Dashboard.css";

const Employee_Dashboard = () => {
  // Prefer display name stored at login; fall back to username
  const EMPLOYEE_NAME =
    localStorage.getItem("employeeName") ||
    localStorage.getItem("username") ||
    "User";

  const [leaveRequests, setLeaveRequests] = useState([]);
  const [input, setInput] = useState("");
  const [aiMessage, setAiMessage] = useState(
    "Hi! I'm your AI leave assistant. You can request leave in natural language."
  );
  const [loading, setLoading] = useState(false);

  const [myNotifs, setMyNotifs] = useState({ items: [], unread: 0 });
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    fetchRequests();
    loadMyNotifs();
    const id = setInterval(loadMyNotifs, 15000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchRequests = () => {
    setLoading(true);
    api
      .post("/process_query/", {
        query: "Show my leave requests",
        role: "employee",
        employee_name: EMPLOYEE_NAME, // critical for server-side injection
      })
      .then((res) => {
        const data = res.data?.data || [];
        setLeaveRequests(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  const loadMyNotifs = () => {
    getMyNotifications(EMPLOYEE_NAME)
      .then((res) => setMyNotifs(res.data || { items: [], unread: 0 }))
      .catch(() => {});
  };

  const markAllAsRead = async () => {
    try {
      const unread = (myNotifs.items || []).filter((n) => !n.read);
      await Promise.all(unread.map((n) => markNotificationRead(n.id, true)));
    } catch {}
    loadMyNotifs();
  };

  const handleOpenBell = async () => {
    const wasOpen = notifOpen;
    setNotifOpen((v) => !v);
    if (!wasOpen && (myNotifs.items?.length || 0) > 0) {
      await markAllAsRead();
    }
  };

  const handleSend = () => {
    if (!input.trim()) return;
    setLoading(true);
    api
      .post("/process_query/", {
        query: input,              // e.g., "I want sick leave tomorrow"
        role: "employee",
        employee_name: EMPLOYEE_NAME,  // force-inject current user
      })
      .then((res) => {
        if (res.data?.error) {
          setAiMessage(res.data.error);
        } else {
          setAiMessage("Leave request submitted!");
          fetchRequests();
          loadMyNotifs();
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
      <div className="emp-topbar">
        <h2>Employee Dashboard</h2>
        <div className="notif-wrap">
          <button className="bell-btn" onClick={handleOpenBell} aria-label="Notifications">
            <span className="bell">🔔</span>
            {myNotifs.unread > 0 && <span className="badge">{myNotifs.unread}</span>}
          </button>
          {notifOpen && (
            <div className="notif-panel">
              <div className="notif-header">
                <strong>Notifications</strong>
              </div>
              {myNotifs.items.length === 0 ? (
                <div className="notif-empty">No notifications</div>
              ) : (
                myNotifs.items.map((n) => (
                  <div className="notif-item" key={n.id}>
                    <div className="notif-main">
                      <div className="notif-title">
                        {n.type === "leave_status_change" ? "Decision" : "Update"}
                      </div>
                      <div className="notif-sub">
                        {n.payload?.reason || "Leave"} •
                        {" "}
                        {(n.payload?.startDate || "")?.slice(0, 10)} → {(n.payload?.endDate || "")?.slice(0, 10)}
                      </div>
                    </div>
                    <span className={`pill ${n.payload?.status || ""}`}>
                      {n.payload?.status || (n.read ? "read" : "new")}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <div className="dashboard-container">
        <div className="main-content request-mode-layout">
          <section className="ai-assistant">
            <h3>AI Assistant</h3>
            <p className="section-subtitle">Describe your leave request in plain English</p>
            <div className="chat-window">
              <div className="assistant-message">{aiMessage}</div>
            </div>
            <div className="chat-input-area">
              <input
                type="text"
                placeholder="Type your leave request..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSend()}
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
              leaveRequests.map((req, idx) => {
                // Normalize all field formats for display
                const startDate = req.start_date || req.startDate;
                const endDate = req.end_date || req.endDate || req.EndDate;
                const reason = req.reason || req.leave_type || req.leaveType || "Leave";
                const status = req.status || "pending";
                
                // Format dates safely
                const formatDate = (dateVal) => {
                  if (!dateVal) return "N/A";
                  if (typeof dateVal === "string") {
                    return dateVal.slice(0, 10);
                  }
                  if (dateVal instanceof Date) {
                    return dateVal.toISOString().slice(0, 10);
                  }
                  return "N/A";
                };
                
                return (
                  <div className="request-card" key={req._id || idx}>
                    <div>
                      <h4>{reason}</h4>
                      <p>
                        {formatDate(startDate)} - {formatDate(endDate)}
                      </p>
                    </div>
                    <span className={`status ${status}`}>
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </span>
                  </div>
                );
              })
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default Employee_Dashboard;
