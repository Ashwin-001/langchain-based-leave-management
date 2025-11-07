import React, { useEffect, useMemo, useState } from "react";
import api, { getHRNotifications, actOnNotification } from "../utils/api";
import "../assets/HR_Dashboard.css";

const HRDashboard = () => {
  const [requests, setRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(true);

  // Notifications
  const [hrNotifs, setHrNotifs] = useState({ items: [], unread: 0, pending: 0 });
  const [notifOpen, setNotifOpen] = useState(false);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    // Initial fetch of all leave requests for HR
    api
      .post("/process_query/", {
        query: "Show all leave requests",
        role: "hr",
        employee_name: "hr",
      })
      .then((res) => {
        setRequests(res.data?.data || []);
        setLoadingRequests(false);
      })
      .catch(() => setLoadingRequests(false));

    loadHRNotifs();
    const id = setInterval(loadHRNotifs, 20000);
    return () => clearInterval(id);
  }, []);

  const loadHRNotifs = () => {
    getHRNotifications()
      .then((res) => setHrNotifs(res.data || { items: [], unread: 0, pending: 0 }))
      .catch(() => {});
  };

  const handleAct = async (notificationId, action) => {
    try {
      setWorking(true);
      await actOnNotification(notificationId, action);
      setWorking(false);
      setNotifOpen(false);
      loadHRNotifs();

      setLoadingRequests(true);
      const r = await api.post("/process_query/", {
        query: "Show all leave requests",
        role: "hr",
        employee_name: "hr",
      });
      setRequests(r.data?.data || []);
      setLoadingRequests(false);
    } catch {
      setWorking(false);
    }
  };

  // Filters, pagination, sort state
  const [filters, setFilters] = useState({ employee: "", status: "all", from: "", to: "" });
  const [pagination, setPagination] = useState({ page: 1, pageSize: 10 });
  const [sort, setSort] = useState({ key: "start", dir: "desc" });

  // Analytics derived from requests
  const analytics = useMemo(() => {
    const ALLOC = { VL: 12, SL: 10, ML: 12, CL: 12, UL: 0 };

    const toISO = (v) => {
      if (!v) return undefined;
      const d = new Date(v);
      if (isNaN(d)) return undefined;
      return new Date(d.setHours(0, 0, 0, 0)).toISOString();
    };

    const aggregate = {};
    (requests || []).forEach((raw) => {
      const employee = (raw.employeeName || raw.employee_name || raw.employeename || "Unknown").trim();
      if (!employee || employee === "Unknown") return; // Skip invalid employees
      
      // Prefer leave_type, fallback to reason converted to acronym if possible
      let leaveType = raw.leave_type || raw.leaveType;
      if (!leaveType && raw.reason) {
        const reasonUpper = String(raw.reason).toUpperCase();
        // Try to infer from reason text
        if (reasonUpper.includes("SICK") || reasonUpper.includes("FEVER") || reasonUpper.includes("ILL")) {
          leaveType = "SL";
        } else if (reasonUpper.includes("VACATION") || reasonUpper.includes("HOLIDAY")) {
          leaveType = "VL";
        } else if (reasonUpper.includes("MATERNITY") || reasonUpper.includes("PATERNITY")) {
          leaveType = "ML";
        } else if (reasonUpper.includes("CASUAL")) {
          leaveType = "CL";
        } else if (reasonUpper.includes("UNPAID")) {
          leaveType = "UL";
        } else {
          // For unknown types, use "Other" bucket for analytics
          leaveType = "Other";
        }
      }
      // If still no leaveType, use "Other" instead of defaulting - this allows analytics to show it
      if (!leaveType) leaveType = "Other";
      
      const startISO = toISO(raw.startDate || raw.start_date);
      const endISO = toISO(raw.endDate || raw.end_date || raw.startDate || raw.start_date);
      let days = 1;
      if (startISO && endISO) {
        const ms = new Date(endISO) - new Date(startISO);
        days = Math.max(1, Math.floor(ms / (1000 * 60 * 60 * 24)) + 1);
      }
      if (!aggregate[employee]) aggregate[employee] = {};
      aggregate[employee][leaveType] = (aggregate[employee][leaveType] || 0) + days;
    });

    return Object.keys(aggregate).map((name) => {
      const leaves = {};
      // Show allocated types
      Object.keys(ALLOC).forEach((type) => {
        const used = aggregate[name][type] || 0;
        leaves[type] = { used, remaining: Math.max(0, ALLOC[type] - used), allocation: ALLOC[type] };
      });
      // Show unallocated types (like "Other" from old documents) without breaking
      Object.keys(aggregate[name]).forEach((type) => {
        if (!(type in ALLOC) && type !== "Other") {
          leaves[type] = { used: aggregate[name][type], remaining: null, allocation: null };
        } else if (type === "Other" && aggregate[name][type] > 0) {
          // Show "Other" type for backward compatibility with old documents
          leaves[type] = { used: aggregate[name][type], remaining: null, allocation: null };
        }
      });
      return { employeeName: name, leaves };
    });
  }, [requests]);

  // Normalize requests for table view
  const normalized = useMemo(() => {
    const toISO = (v) => {
      if (!v) return undefined;
      const d = new Date(v);
      if (isNaN(d)) return undefined;
      return new Date(d.setHours(0, 0, 0, 0)).toISOString();
    };
    return (requests || []).map((raw, idx) => {
      // Tolerant field access for employee name
      const employee = (raw.employeeName || raw.employee_name || raw.employeename || "Unknown").trim();
      // Tolerant field access for reason/leave type
      const reason = raw.reason || raw.leave_type || raw.leaveType || "Leave";
      // Tolerant date field access
      const startISO = toISO(raw.startDate || raw.start_date);
      const endISO = toISO(raw.endDate || raw.end_date || raw.EndDate || raw.startDate || raw.start_date);
      let days = 1;
      if (startISO && endISO) {
        const ms = new Date(endISO) - new Date(startISO);
        days = Math.max(1, Math.floor(ms / (1000 * 60 * 60 * 24)) + 1);
      }
      const status = (raw.status || "pending").toLowerCase();
      return {
        id: raw.id || raw._id || idx,
        employee: employee || "Unknown",
        reason: reason || "Leave",
        startISO,
        endISO,
        days,
        status,
      };
    });
  }, [requests]);

  const filteredRequests = useMemo(() => {
    let data = normalized;
    // Employee filter (case-insensitive contains)
    if (filters.employee.trim()) {
      const q = filters.employee.trim().toLowerCase();
      data = data.filter((r) => (r.employee || "").toLowerCase().includes(q));
    }
    // Date range inclusive
    const fromISO = filters.from ? new Date(filters.from).toISOString() : undefined;
    const toISO = filters.to ? new Date(filters.to).toISOString() : undefined;
    if (fromISO) {
      data = data.filter((r) => !r.startISO || r.startISO >= fromISO);
    }
    if (toISO) {
      data = data.filter((r) => !r.endISO || r.endISO <= toISO);
    }
    // Status
    if (filters.status !== "all") {
      data = data.filter((r) => (r.status || "pending").toLowerCase() === filters.status);
    }
    // Sort
    const arr = [...data];
    arr.sort((a, b) => {
      const dir = sort.dir === "asc" ? 1 : -1;
      if (sort.key === "start") {
        const va = a.startISO || "";
        const vb = b.startISO || "";
        return va > vb ? dir : va < vb ? -dir : 0;
      }
      if (sort.key === "employee") {
        const va = (a.employee || "").toLowerCase();
        const vb = (b.employee || "").toLowerCase();
        return va > vb ? dir : va < vb ? -dir : 0;
      }
      if (sort.key === "status") {
        const va = (a.status || "").toLowerCase();
        const vb = (b.status || "").toLowerCase();
        return va > vb ? dir : va < vb ? -dir : 0;
      }
      return 0;
    });
    return arr;
  }, [normalized, filters, sort]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / pagination.pageSize));
  const pageSlice = useMemo(() => {
    const start = (pagination.page - 1) * pagination.pageSize;
    const end = start + pagination.pageSize;
    return filteredRequests.slice(start, end);
  }, [filteredRequests, pagination]);

  return (
    <div className="hr-dashboard-container">
      <div className="hr-topbar">
        <h2>HR Dashboard</h2>
        <div className="notif-wrap">
          <button className="bell-btn" onClick={() => setNotifOpen((v) => !v)} aria-label="Notifications">
            <span className="bell">🔔</span>
            {hrNotifs.unread > 0 && <span className="badge">{hrNotifs.unread}</span>}
          </button>
          {notifOpen && (
            <div className="notif-panel">
              <div className="notif-header">
                <strong>Notifications</strong>
                <span className="muted">{hrNotifs.pending} pending</span>
              </div>
              {hrNotifs.items.length === 0 ? (
                <div className="notif-empty">No notifications</div>
              ) : (
                hrNotifs.items.map((n) => (
                  <div className="notif-item" key={n.id}>
                    <div className="notif-main">
                      <div className="notif-title">
                        {n.type === "leave_request" ? "Leave request" : "Update"}
                      </div>
                      <div className="notif-sub">
                        {n.payload?.employeeName || n.payload?.employee_name || "Unknown"} • {n.payload?.reason || "Leave"} • {n.payload?.startDate || n.payload?.start_date || "N/A"} → {n.payload?.endDate || n.payload?.end_date || "N/A"}
                      </div>
                    </div>
                    {n.type === "leave_request" && n.handled === false ? (
                      <div className="actions">
                        <button
                          className="btn-approve"
                          disabled={working}
                          onClick={() => handleAct(n.id, "approve")}
                          title="Approve"
                        >
                          ✔
                        </button>
                        <button
                          className="btn-reject"
                          disabled={working}
                          onClick={() => handleAct(n.id, "reject")}
                          title="Reject"
                        >
                          ✖
                        </button>
                      </div>
                    ) : (
                      <span className={`pill ${n.payload?.status || ""}`}>
                        {n.payload?.status || (n.read ? "read" : "new")}
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      <div className="analytics-strip">
        <h3>Analytics</h3>
        {loadingRequests ? (
          <p>Loading analytics...</p>
        ) : analytics.length === 0 ? (
          <p>No leave usage yet.</p>
        ) : (
          <div className="analytics-grid">
            {analytics.map((row) => (
              <div className="analytics-card" key={row.employeeName}>
                <div className="analytics-header">
                  <strong>{row.employeeName}</strong>
                </div>
                <div className="analytics-leaves">
                  {Object.entries(row.leaves).map(([type, stats]) => (
                    <div className="leave-pill" key={type}>
                      <span className="leave-type">{type}</span>
                      <div className="mini-bar">
                        {stats.allocation != null && (
                          <div
                            className="mini-bar-fill"
                            style={{ width: `${Math.min(100, (stats.used / Math.max(1, stats.allocation)) * 100)}%` }}
                          />
                        )}
                      </div>
                      {stats.allocation != null ? (
                        <span className="leave-counts">
                          Rem {stats.remaining}/{stats.allocation} • Used {stats.used}
                        </span>
                      ) : (
                        <span className="leave-counts">Used {stats.used}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="requests-table-card">
        <h3>All Leave Requests</h3>
        <div className="filters-row">
          <input
            type="text"
            placeholder="Filter by employee"
            value={filters.employee}
            onChange={(e) => {
              setFilters((f) => ({ ...f, employee: e.target.value }));
              setPagination((p) => ({ ...p, page: 1 }));
            }}
          />
          <input
            type="date"
            value={filters.from || ""}
            onChange={(e) => {
              setFilters((f) => ({ ...f, from: e.target.value }));
              setPagination((p) => ({ ...p, page: 1 }));
            }}
          />
          <input
            type="date"
            value={filters.to || ""}
            onChange={(e) => {
              setFilters((f) => ({ ...f, to: e.target.value }));
              setPagination((p) => ({ ...p, page: 1 }));
            }}
          />
          <select
            value={filters.status}
            onChange={(e) => {
              setFilters((f) => ({ ...f, status: e.target.value }));
              setPagination((p) => ({ ...p, page: 1 }));
            }}
          >
            <option value="all">All</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <button
            className="btn-clear"
            onClick={() => {
              setFilters({ employee: "", status: "all", from: "", to: "" });
              setPagination((p) => ({ ...p, page: 1 }));
            }}
          >
            Clear
          </button>
        </div>

        {loadingRequests ? (
          <p>Loading...</p>
        ) : filteredRequests.length === 0 ? (
          <p>No matching requests.</p>
        ) : (
          <div className="table-wrap">
            <table className="requests-table">
              <thead>
                <tr>
                  <th onClick={() => setSort((s) => ({ key: "employee", dir: s.key === "employee" && s.dir === "asc" ? "desc" : "asc" }))}>
                    Employee {sort.key === "employee" ? (sort.dir === "asc" ? "▲" : "▼") : ""}
                  </th>
                  <th>Reason</th>
                  <th onClick={() => setSort((s) => ({ key: "start", dir: s.key === "start" && s.dir === "asc" ? "desc" : "asc" }))}>
                    Start {sort.key === "start" ? (sort.dir === "asc" ? "▲" : "▼") : ""}
                  </th>
                  <th>End</th>
                  <th>Days</th>
                  <th onClick={() => setSort((s) => ({ key: "status", dir: s.key === "status" && s.dir === "asc" ? "desc" : "asc" }))}>
                    Status {sort.key === "status" ? (sort.dir === "asc" ? "▲" : "▼") : ""}
                  </th>
                </tr>
              </thead>
              <tbody>
                {pageSlice.map((r) => (
                  <tr key={r.id}>
                    <td>{r.employee || "-"}</td>
                    <td>{r.reason || "-"}</td>
                    <td>{r.startISO ? r.startISO.slice(0, 10) : "-"}</td>
                    <td>{r.endISO ? r.endISO.slice(0, 10) : "-"}</td>
                    <td>{r.days}</td>
                    <td>
                      <span className={`chip ${r.status}`}>{(r.status || "pending").replace(/^./, (c) => c.toUpperCase())}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="pagination-row">
          <div className="rows-per-page">
            Rows per page:
            <select
              value={pagination.pageSize}
              onChange={(e) => {
                const size = parseInt(e.target.value, 10) || 10;
                setPagination({ page: 1, pageSize: size });
              }}
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
          <div className="page-controls">
            <button
              onClick={() => setPagination((p) => ({ ...p, page: Math.max(1, p.page - 1) }))}
              disabled={pagination.page <= 1}
            >
              Prev
            </button>
            <span>
              Page {pagination.page} of {totalPages}
            </span>
            <button
              onClick={() => setPagination((p) => ({ ...p, page: Math.min(totalPages, p.page + 1) }))}
              disabled={pagination.page >= totalPages}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HRDashboard;
