import React, { useEffect, useState } from "react";
import api from "../utils/api";
import "../assets/HR_Dashboard.css";

const HRDashboard = () => {
  const [collections, setCollections] = useState({});
  const [requests, setRequests] = useState([]);
  const [loadingCollections, setLoadingCollections] = useState(true);
  const [loadingRequests, setLoadingRequests] = useState(true);

  useEffect(() => {
    // Fetch all collections with documents
    api.get("/collections_with_docs/")
      .then(res => {
        setCollections(res.data.collections || {});
        setLoadingCollections(false);
      })
      .catch(() => setLoadingCollections(false));

    // Fetch all leave requests
    api.post("/process_query/", {
      query: "Show all leave requests",
      role: "hr",
      employee_name: "hr"
    }).then(res => {
      setRequests(res.data?.data || []);
      setLoadingRequests(false);
    }).catch(() => setLoadingRequests(false));
  }, []);

  return (
    <div className="hr-dashboard-container">
      <h2>HR Dashboard</h2>
      <div className="collections-list">
        <h3>All Collections & Documents</h3>
        {loadingCollections ? (
          <p>Loading collections...</p>
        ) : Object.keys(collections).length === 0 ? (
          <p>No collections found.</p>
        ) : (
          Object.entries(collections).map(([col, docs]) => (
            <div key={col} className="collection-block">
              <strong>{col}</strong>
              {docs.length === 0 ? (
                <div className="collection-docs-empty">No documents</div>
              ) : (
                <ul className="collection-docs-list">
                  {docs.map((doc, idx) => (
                    <li key={doc._id || idx}>
                      <pre>{JSON.stringify(doc, null, 2)}</pre>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))
        )}
      </div>
      <div className="recent-requests">
        <h3>All Leave Requests</h3>
        {loadingRequests ? (
          <p>Loading...</p>
        ) : requests.length === 0 ? (
          <p>No leave requests found.</p>
        ) : (
          requests.map((req, idx) => (
            <div className="request-card" key={req._id || idx}>
              <div>
                <h4>{req.reason || "Leave"}</h4>
                <p>
                  {req.start_date?.slice(0, 10)} - {req.end_date?.slice(0, 10)}
                </p>
                <p className="meta">
                  {req.employee_name}
                </p>
              </div>
              <span className="status approved">Received</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default HRDashboard;