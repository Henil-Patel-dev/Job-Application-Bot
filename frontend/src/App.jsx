import { lazy, Suspense, useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Navbar from "./components/Navbar";
import Sidebar from "./components/Sidebar";
import ProtectedRoute from "./components/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";

const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Preferences = lazy(() => import("./pages/Preferences"));
const Resume = lazy(() => import("./pages/Resume"));
const Jobs = lazy(() => import("./pages/Jobs"));
const JobDetails = lazy(() => import("./pages/JobDetails"));
const Applications = lazy(() => import("./pages/Application"));
const ApplicationDetails = lazy(() => import("./pages/ApplicationDetails"));
const CoverLetter = lazy(() => import("./pages/CoverLetter"));
const AutoApply = lazy(() => import("./pages/AutoApply"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const OAuthCallback = lazy(() => import("./pages/OAuthCallback"));
const Vault = lazy(() => import("./pages/Vault"));
const Connections = lazy(() => import("./pages/Connections"));
const Companies = lazy(() => import("./pages/hub/Companies"));
const Projects = lazy(() => import("./pages/hub/Projects"));

function PageLoader() {
  return (
    <div className="min-h-[60vh] space-y-4 max-w-6xl mx-auto">
      <div className="h-24 bg-slate-200/70 rounded-2xl animate-pulse" />
      <div className="h-64 bg-slate-200/70 rounded-2xl animate-pulse" />
    </div>
  );
}

function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} onOpenMenu={() => setSidebarOpen(true)} />

      <div className="lg:ml-60 pb-20 lg:pb-0">
        <Navbar onMenuClick={() => setSidebarOpen(true)} />

        <main className="p-4 md:p-7 lg:p-8">
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/jobs" element={<Jobs />} />
              <Route path="/jobs/:id" element={<JobDetails />} />
              <Route path="/applications" element={<Applications />} />
              <Route path="/applications/:id" element={<ApplicationDetails />} />
              <Route path="/auto-apply" element={<AutoApply />} />
              <Route path="/companies" element={<Companies />} />
              <Route path="/projects" element={<Projects />} />
              <Route path="/cover-letter" element={<CoverLetter />} />
              <Route path="/resume" element={<Resume />} />
              <Route path="/vault" element={<Vault />} />
              <Route path="/preferences" element={<Preferences />} />
              <Route path="/connections" element={<Connections />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/oauth/callback" element={<OAuthCallback />} />

            <Route element={<ProtectedRoute />}>
              <Route path="*" element={<AppLayout />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
