import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import ProtectedRoute from "./components/ProtectedRoute";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Preferences from "./pages/Preferences";
import Resume from "./pages/Resume";
import Jobs from "./pages/Jobs";
import JobDetails from "./pages/JobDetails";
import Applications from "./pages/Application";
import ApplicationDetails from "./pages/ApplicationDetails";
import CoverLetter from "./pages/CoverLetter";
import AutoApply from "./pages/AutoApply";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import OAuthCallback from "./pages/OAuthCallback";
import Vault from "./pages/Vault";
import Connections from "./pages/Connections";

import { useState } from "react";

function HomeRedirect() {
  return <Navigate to={localStorage.getItem("authToken") ? "/dashboard" : "/login"} replace />;
}

function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f5f9ff]">

      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="lg:ml-64">

        <Navbar
          onMenuClick={() => setSidebarOpen(true)}
        />

        <main className="p-4 md:p-7 lg:p-8">
          <Routes>

            <Route path="/" element={<HomeRedirect />} />

            <Route
              path="/dashboard"
              element={<Dashboard />}
            />

            <Route
              path="/preferences"
              element={<Preferences />}
            />

            <Route
              path="/resume"
              element={<Resume />}
            />

            <Route
              path="/vault"
              element={<Vault />}
            />

            <Route
              path="/jobs"
              element={<Jobs />}
            />

            <Route
              path="/jobs/:id"
              element={<JobDetails />}
            />

            <Route
              path="/applications"
              element={<Applications />}
            />

            <Route
              path="/applications/:id"
              element={<ApplicationDetails />}
            />

            <Route
              path="/cover-letter"
              element={<CoverLetter />}
            />

            <Route
              path="/auto-apply"
              element={<AutoApply />}
            />

            <Route
              path="/profile"
              element={<Profile />}
            />

            <Route
              path="/settings"
              element={<Settings />}
            />

            <Route
              path="/connections"
              element={<Connections />}
            />

          </Routes>
        </main>

      </div>

    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>

      <Routes>

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/register"
          element={<Register />}
        />

        <Route
          path="/oauth/callback"
          element={<OAuthCallback />}
        />

        <Route element={<ProtectedRoute />}>
          <Route
            path="*"
            element={<AppLayout />}
          />
        </Route>

      </Routes>

    </BrowserRouter>
  );
}