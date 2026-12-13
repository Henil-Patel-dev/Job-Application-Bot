import { useEffect, useState } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { getMyProfile } from "../services/userService";

export default function ProtectedRoute() {
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    let active = true;
    getMyProfile()
      .then((user) => {
        if (!active) return;
        localStorage.setItem("isLoggedIn", "true");
        if (user?.email) localStorage.setItem("userEmail", user.email);
        if (user?.name) localStorage.setItem("userName", user.name);
        setStatus("ok");
      })
      .catch(() => {
        if (!active) return;
        localStorage.removeItem("isLoggedIn");
        localStorage.removeItem("userEmail");
        localStorage.removeItem("userName");
        setStatus("denied");
      });
    return () => { active = false; };
  }, []);

  if (status === "checking") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f9ff]">
        <div className="w-7 h-7 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (status === "denied") {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
