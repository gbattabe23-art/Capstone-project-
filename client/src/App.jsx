import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Register from "./pages/Register/Register";
import Landing from "./pages/Landing/Landing";
import Login from "./pages/Login/Login";
import UserDashboard from "./pages/User/Home";
import AdminDashboard from "./pages/Admin/Dashboard";
import History from "./pages/User/History";
import Learn from "./pages/User/Learn";
import Feedback from "./pages/User/Feedback";
import Recognize from "./pages/User/Recognize";
import Profile from "./pages/User/Profile";
import Settings from "./pages/Admin/settings";
import Users from "./pages/Admin/Users";
import AdminFeedback from "./pages/Admin/Feedback";

function RequireAuth({ role, children }) {
  const location = useLocation();
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem("signsense_user") || "null");
  } catch {
    localStorage.removeItem("signsense_user");
    localStorage.removeItem("signsense_token");
  }
  const hasSession = Boolean(localStorage.getItem("signsense_token") && user?.id);
  if (!hasSession) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && user.role !== role) {
    return <Navigate to={user.role === "admin" ? "/admin/dashboard" : "/user/home"} replace />;
  }
  return children;
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/user/home" element={<RequireAuth role="user"><UserDashboard /></RequireAuth>} />
      <Route path="/user/recognize" element={<RequireAuth role="user"><Recognize /></RequireAuth>} />
      <Route path="/user/history" element={<RequireAuth role="user"><History /></RequireAuth>} />
      <Route path="/user/learn" element={<RequireAuth role="user"><Learn /></RequireAuth>} />
      <Route path="/user/feedback" element={<RequireAuth role="user"><Feedback /></RequireAuth>} />
      <Route path="/user/profile" element={<RequireAuth role="user"><Profile /></RequireAuth>} />
      <Route path="/admin/dashboard" element={<RequireAuth role="admin"><AdminDashboard /></RequireAuth>} />
      <Route path="/admin/settings" element={<RequireAuth role="admin"><Settings /></RequireAuth>} />
      <Route path="/admin/users" element={<RequireAuth role="admin"><Users /></RequireAuth>} />
      <Route path="/admin/feedback" element={<RequireAuth role="admin"><AdminFeedback /></RequireAuth>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
