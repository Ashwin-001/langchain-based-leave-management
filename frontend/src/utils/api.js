import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8000",
  headers: { "Content-Type": "application/json" },
});

// Notifications helpers used by dashboards
export const getHRNotifications = () => api.get("/notifications/hr");
export const getMyNotifications = (username) =>
  api.get(`/notifications/me?username=${encodeURIComponent(username)}`);
export const actOnNotification = (notificationId, action) =>
  api.post("/notifications/act", { notificationId, action });
export const markNotificationRead = (notificationId, read = true) =>
  api.post("/notifications/read", { notificationId, read });

export default api;
