import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Github,
  Lock,
  Mail,
  Menu,
  X,
} from "lucide-react";

export default function LandingPage() {
  const [showLogin, setShowLogin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (localStorage.getItem("authToken")) {
      navigate("/dashboard", { replace: true });
      return;
    }
    const params = new URLSearchParams(location.search);
    if (params.get("error") === "oauth_failed") {
      setShowLogin(true);
      setError("OAuth authentication failed. Please try again or use email login.");
    }
  }, [location, navigate]);

  const openLogin = () => {
    setShowLogin(true);
    setMobileMenu(false);
    setError("");
  };

  const closeLogin = () => {
    setShowLogin(false);
    setShowPassword(false);
    setError("");
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.message || "Login failed");
        return;
      }

      localStorage.setItem("authToken", data.token);
      localStorage.setItem("userEmail", data.user.email);
      localStorage.setItem("userName", data.user.name);

      closeLogin();
      navigate("/dashboard");
    } catch (err) {
      setError("Error connecting to server.");
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = `${import.meta.env.VITE_API_URL}/auth/google`;
  };

  const handleGithubLogin = () => {
    window.location.href = `${import.meta.env.VITE_API_URL}/auth/github`;
  };

  return (
    <>
      {/* ================= NAVBAR ================= */}
      <nav className="navbar">
        <div className="nav-container">
          <Link to="/" className="logo">
            <div className="logo-icon">✓</div>
            <span>AutoApply Job</span>
          </Link>

          <div className="desktop-nav">
            <a href="#benefits">Benefits</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#about">About</a>
          </div>

          <div className="nav-actions">
            <button
              className="login-link"
              onClick={openLogin}
            >
              Login
            </button>

            <Link to="/register" className="nav-button">
              Get Started
            </Link>
          </div>

          <button
            className="mobile-menu-button"
            onClick={() => setMobileMenu(!mobileMenu)}
          >
            {mobileMenu ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {mobileMenu && (
          <div className="mobile-menu">
            <a
              href="#benefits"
              onClick={() => setMobileMenu(false)}
            >
              Benefits
            </a>

            <a
              href="#how-it-works"
              onClick={() => setMobileMenu(false)}
            >
              How It Works
            </a>

            <a
              href="#about"
              onClick={() => setMobileMenu(false)}
            >
              About
            </a>

            <button
              className="mobile-login-button"
              onClick={openLogin}
            >
              Login
            </button>

            <Link
              to="/register"
              className="mobile-get-started"
              onClick={() => setMobileMenu(false)}
            >
              Get Started
            </Link>
          </div>
        )}
      </nav>

      {/* ================= HERO ================= */}
      <section className="hero">
        <div className="hero-container">
          <div className="hero-content fade-up">
            <div className="hero-badge">
              <span>✦</span>
              AI-Powered Job Search
            </div>

            <h1>
              Your AI Assistant for
              <br />
              <span>Automatic Job Applications</span>
            </h1>

            <p className="hero-description">
              Stop spending hours searching and applying for jobs.
              AutoApply Job finds matching opportunities and applies
              for you automatically.
            </p>

            <div className="hero-buttons">
              <Link to="/register" className="primary-button">
                Start Applying
                <ArrowRight size={18} />
              </Link>

              <a href="#how-it-works" className="secondary-button">
                How It Works
              </a>
            </div>

            <div className="hero-points">
              <div>
                <Check size={17} />
                AI Job Matching
              </div>

              <div>
                <Check size={17} />
                Automatic Applications
              </div>

              <div>
                <Check size={17} />
                Save Hours Every Week
              </div>
            </div>
          </div>

          {/* Dashboard Preview */}
          <div className="hero-preview fade-up delay-2">
            <div className="preview-window">
              <div className="preview-header">
                <div className="preview-dots">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>

                <div className="preview-title">
                  AutoApply Dashboard
                </div>
              </div>

              <div className="preview-body">
                <div className="preview-sidebar">
                  <div className="preview-logo">
                    <div>✓</div>
                    <span>AutoApply</span>
                  </div>

                  <div className="sidebar-line active"></div>
                  <div className="sidebar-line"></div>
                  <div className="sidebar-line"></div>
                  <div className="sidebar-line"></div>
                  <div className="sidebar-line"></div>
                </div>

                <div className="preview-main">
                  <div className="preview-welcome">
                    <div>
                      <small>Good morning</small>
                      <h3>Find your next opportunity</h3>
                    </div>

                    <div className="preview-avatar">
                      JD
                    </div>
                  </div>

                  <div className="preview-stats">
                    <div className="preview-stat">
                      <small>Jobs Found</small>
                      <strong>248</strong>
                    </div>

                    <div className="preview-stat">
                      <small>Applications</small>
                      <strong>86</strong>
                    </div>

                    <div className="preview-stat">
                      <small>Interviews</small>
                      <strong>12</strong>
                    </div>
                  </div>

                  <div className="preview-job-header">
                    <strong>Recommended Jobs</strong>
                    <span>View all</span>
                  </div>

                  <div className="preview-job">
                    <div className="job-icon">G</div>

                    <div className="job-info">
                      <strong>Software Developer</strong>
                      <small>Google · Remote</small>
                    </div>

                    <div className="match">96%</div>
                  </div>

                  <div className="preview-job">
                    <div className="job-icon second">M</div>

                    <div className="job-info">
                      <strong>Full Stack Developer</strong>
                      <small>Microsoft · Hyderabad</small>
                    </div>

                    <div className="match">92%</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="floating-card floating-card-one">
              <Check size={18} />
              <div>
                <strong>Application Sent</strong>
                <small>Software Developer</small>
              </div>
            </div>

            <div className="floating-card floating-card-two">
              <strong>96%</strong>
              <span>Match Score</span>
            </div>
          </div>
        </div>
      </section>

      {/* ================= BENEFITS ================= */}
      <section
        id="benefits"
        className="benefits-section"
      >
        <div className="section-container">
          <div className="section-heading">
            <div className="section-label">WHY AUTOAPPLY JOB</div>

            <h2>
              Your job search,
              <br />
              <span>on autopilot.</span>
            </h2>

            <p>
              Let AI handle the repetitive work while you focus
              on preparing for your dream career.
            </p>
          </div>

          <div className="benefits-grid">
            <div className="benefit-card">
              <div className="benefit-icon">✦</div>
              <h3>AI Job Matching</h3>
              <p>
                AI analyzes your resume and preferences to find
                jobs that actually match your skills and goals.
              </p>
            </div>

            <div className="benefit-card">
              <div className="benefit-icon">↗</div>
              <h3>Automatic Applications</h3>
              <p>
                Automatically apply to suitable jobs so you
                never miss another opportunity.
              </p>
            </div>

            <div className="benefit-card">
              <div className="benefit-icon">◷</div>
              <h3>Save Your Time</h3>
              <p>
                Stop spending hours every day searching job
                boards and filling application forms.
              </p>
            </div>

            <div className="benefit-card">
              <div className="benefit-icon">▣</div>
              <h3>Application Tracking</h3>
              <p>
                Keep all your applications, interviews and job
                progress organized in one dashboard.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section
        id="how-it-works"
        className="how-section"
      >
        <div className="section-container">
          <div className="section-heading">
            <div className="section-label">
              HOW IT WORKS
            </div>

            <h2>
              From resume to
              <br />
              <span>job interview.</span>
            </h2>

            <p>
              Set it up once and let AutoApply Job handle the
              repetitive parts of your job search.
            </p>
          </div>

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-number">01</div>
              <div className="step-icon">◉</div>
              <h3>Create Your Profile</h3>
              <p>
                Add your skills, experience, preferred location,
                salary and job preferences.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">02</div>
              <div className="step-icon">↑</div>
              <h3>Upload Your Resume</h3>
              <p>
                Upload your latest resume and let AI understand
                your skills and experience.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">03</div>
              <div className="step-icon">✦</div>
              <h3>AI Finds Jobs</h3>
              <p>
                Our AI continuously finds and ranks jobs based
                on your preferences.
              </p>
            </div>

            <div className="step-card">
              <div className="step-number">04</div>
              <div className="step-icon">✓</div>
              <h3>Auto Apply</h3>
              <p>
                AutoApply Job applies to matching opportunities
                automatically on your behalf.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ================= ABOUT ================= */}
      <section
        id="about"
        className="about-section"
      >
        <div className="about-container">
          <div className="about-content">
            <div className="section-label">
              ABOUT AUTOAPPLY JOB
            </div>

            <h2>
              Job hunting should be
              <br />
              <span>simple.</span>
            </h2>

            <p>
              AutoApply Job is built to remove the most
              frustrating part of job hunting — repeatedly
              searching for jobs and filling out applications.
            </p>

            <div className="about-checks">
              <div>
                <Check size={18} />
                Smart job recommendations
              </div>

              <div>
                <Check size={18} />
                Personalized applications
              </div>

              <div>
                <Check size={18} />
                Centralized application tracking
              </div>

              <div>
                <Check size={18} />
                AI-powered automation
              </div>
            </div>
          </div>

          <div className="about-card">
            <div className="about-card-icon">
              ✦
            </div>

            <h3>
              Built for modern
              <br />
              job seekers.
            </h3>

            <p>
              Spend less time applying and more time preparing
              for the opportunities that matter.
            </p>

            <div className="about-mini-stats">
              <div>
                <strong>24/7</strong>
                <span>Job Search</span>
              </div>

              <div>
                <strong>AI</strong>
                <span>Powered</span>
              </div>

              <div>
                <strong>1</strong>
                <span>Dashboard</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= CTA ================= */}
      <section className="cta-section">
        <div className="cta-container">
          <div className="cta-label">
            READY TO START?
          </div>

          <h2>
            Let AI do the job
            <br />
            searching for you.
          </h2>

          <p>
            Create your profile, upload your resume and let
            AutoApply Job find your next opportunity.
          </p>

          <Link to="/register" className="cta-button">
            Get Started Free
            <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="footer">
        <div className="footer-container">
          <div className="footer-brand">
            <Link to="/" className="footer-logo">
              <div className="logo-icon">✓</div>
              <span>AutoApply Job</span>
            </Link>

            <p>
              Your AI-powered assistant for automatic job
              applications.
            </p>
          </div>

          <div className="footer-links">
            <a href="#benefits">Benefits</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#about">About</a>
            <Link to="/register">Get Started</Link>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © 2026 AutoApply Job. All rights reserved.
          </span>
        </div>
      </footer>

      {/* =====================================================
          LOGIN MODAL
      ===================================================== */}

      {showLogin && (
        <div
          className="login-modal-overlay"
          onClick={closeLogin}
        >
          <div
            className="login-modal"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close */}
            <button
              className="login-modal-close"
              onClick={closeLogin}
            >
              <X size={20} />
            </button>

            {/* Header */}
            <div className="login-modal-header">
              <div className="login-modal-icon">
                ✓
              </div>

              <h2>Welcome Back</h2>

              <p>
                Login to continue to{" "}
                <strong>AutoApply Job</strong>
              </p>
            </div>

            {/* Google */}
            <button
              type="button"
              className="social-login"
              onClick={handleGoogleLogin}
            >
              <span className="google-logo">
                G
              </span>

              <span>Continue with Google</span>
            </button>

            {/* GitHub */}
            <button
              type="button"
              className="social-login"
              onClick={handleGithubLogin}
            >
              <Github size={20} />

              <span>Continue with GitHub</span>
            </button>

            {/* Divider */}
            <div className="modal-divider">
              <span>OR</span>
            </div>

            {/* Form */}
            <form onSubmit={handleLogin}>
              {error && <p className="text-red-500 text-sm mb-3">{error}</p>}
              {/* Email */}
              <div className="modal-form-group">
                <label>Email Address</label>

                <div className="modal-input-wrapper">
                  <Mail size={18} />

                  <input
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) =>
                      setEmail(e.target.value)
                    }
                    required
                  />
                </div>
              </div>

              {/* Password */}
              <div className="modal-form-group">
                <label>Password</label>

                <div className="modal-input-wrapper">
                  <Lock size={18} />

                  <input
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) =>
                      setPassword(e.target.value)
                    }
                    required
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() =>
                      setShowPassword(
                        !showPassword
                      )
                    }
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              {/* Options */}
              <div className="modal-options">
                <label className="remember-me">
                  <input type="checkbox" />
                  <span>Remember me</span>
                </label>

                <button
                  type="button"
                  className="forgot-password"
                  onClick={() =>
                    alert(
                      "Forgot password will be connected with backend."
                    )
                  }
                >
                  Forgot password?
                </button>
              </div>

              {/* Login */}
              <button
                type="submit"
                className="modal-login-button"
              >
                Login
                <ArrowRight size={19} />
              </button>
            </form>

            {/* Register */}
            <div className="modal-register">
              <span>
                Don't have an account?
              </span>

              <Link
                to="/register"
                onClick={closeLogin}
              >
                Create account
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}