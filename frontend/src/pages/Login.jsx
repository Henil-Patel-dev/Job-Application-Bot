import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import Footer from "../components/Footer";
import {
  ArrowRight,
  CheckCircle,
  Eye,
  EyeClosed,
  GithubLogo,
  LockKey,
  EnvelopeSimple,
  List,
  X,
  GoogleLogo,
  Sparkle,
  Target,
  Clock,
  Kanban,
  Lightning,
  PaperPlaneRight,
  UserCirclePlus,
  FileArrowUp,
  MagicWand,
  Robot
} from "@phosphor-icons/react";

export default function LandingPage() {
  const [showLogin, setShowLogin] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const navigate = useNavigate();
  const location = useLocation();
  const isLoggedIn = localStorage.getItem("isLoggedIn") === "true";

  useEffect(() => {
    if (isLoggedIn && location.pathname === "/login") {
      navigate("/dashboard", { replace: true });
      return;
    }
    const params = new URLSearchParams(location.search);
    if (params.get("error") === "oauth_failed") {
      setShowLogin(true);
      setError("OAuth authentication failed. Please try again or use email login.");
    }
  }, [isLoggedIn, location, navigate]);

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
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();
      if (!response.ok) {
        setError(data.message || "Login failed");
        return;
      }

      localStorage.setItem("isLoggedIn", "true");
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
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
      {/* NAVBAR */}
      <nav className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 bg-indigo-600 text-white flex items-center justify-center rounded-lg shadow-sm group-hover:bg-indigo-700 transition-colors">
              <Robot weight="fill" size={20} />
            </div>
            <span className="font-bold text-lg tracking-tight text-slate-900">AutoApply Job</span>
          </Link>

          <div className="hidden md:flex items-center gap-8">
            <a href="#benefits" className="text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors">Benefits</a>
            <a href="#how-it-works" className="text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors">How It Works</a>
            <a href="#about" className="text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors">About</a>
            <a href="#faq" className="text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors">FAQ</a>
          </div>

          <div className="hidden md:flex items-center gap-4">
            {isLoggedIn ? (
              <Link to="/dashboard" className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-indigo-600 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-all">
                Go to Dashboard
              </Link>
            ) : (
              <>
                <button onClick={openLogin} className="text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors px-3 py-2">
                  Sign in
                </button>
                <Link to="/register" className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-indigo-600 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button className="md:hidden p-2 text-slate-600" onClick={() => setMobileMenu(!mobileMenu)}>
            {mobileMenu ? <X size={24} /> : <List size={24} />}
          </button>
        </div>
        
        {/* Mobile Menu */}
        {mobileMenu && (
          <div className="md:hidden absolute top-16 left-0 w-full bg-white border-b border-slate-200 shadow-lg px-4 py-4 flex flex-col gap-4">
            <a href="#benefits" onClick={() => setMobileMenu(false)} className="text-slate-600 font-medium p-2 hover:bg-slate-50 rounded-lg">Benefits</a>
            <a href="#how-it-works" onClick={() => setMobileMenu(false)} className="text-slate-600 font-medium p-2 hover:bg-slate-50 rounded-lg">How It Works</a>
            <button onClick={openLogin} className="text-left text-slate-600 font-medium p-2 hover:bg-slate-50 rounded-lg">Sign in</button>
            <Link to="/register" className="inline-flex items-center justify-center h-10 w-full rounded-lg bg-indigo-600 text-white font-semibold">Get Started</Link>
          </div>
        )}
      </nav>

      {/* HERO SECTION */}
      <section className="relative pt-24 pb-32 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-100/50 via-slate-50 to-slate-50 -z-10" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-8 items-center">
            
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-700 text-sm font-medium mb-6">
                <Sparkle weight="fill" className="text-indigo-500" />
                <span>AI-Powered Job Search</span>
              </div>
              
              <h1 className="text-5xl sm:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.1] mb-6">
                The smart way to <br />
                <span className="text-indigo-600">land your next job.</span>
              </h1>
              
              <p className="text-lg text-slate-600 mb-8 leading-relaxed max-w-lg">
                Stop wasting hours on endless job boards and repetitive forms. AutoApply finds the perfect roles and handles the applications for you.
              </p>
              
              <div className="flex flex-col sm:flex-row gap-4 mb-10">
                <Link to="/register" className="inline-flex items-center justify-center h-12 px-6 rounded-xl bg-indigo-600 text-base font-semibold text-white shadow-sm hover:bg-indigo-500 hover:-translate-y-0.5 transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 gap-2">
                  Start Applying Free
                  <ArrowRight weight="bold" />
                </Link>
                <a href="#how-it-works" className="inline-flex items-center justify-center h-12 px-6 rounded-xl bg-white border border-slate-200 text-base font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-all">
                  See how it works
                </a>
              </div>
              
              <div className="flex items-center gap-6 text-sm font-medium text-slate-500">
                <span className="flex items-center gap-2"><CheckCircle weight="fill" className="text-indigo-500" size={18} /> No credit card required</span>
                <span className="flex items-center gap-2"><CheckCircle weight="fill" className="text-indigo-500" size={18} /> Cancel anytime</span>
              </div>
            </div>

            {/* Premium UI Mockup */}
            <div className="relative mx-auto w-full max-w-lg lg:max-w-none">
              <div className="relative rounded-2xl bg-white/50 backdrop-blur-xl border border-white/60 shadow-[0_8px_32px_rgba(0,0,0,0.04)] ring-1 ring-slate-900/5 p-2 overflow-hidden">
                <div className="rounded-xl border border-slate-100 bg-white overflow-hidden shadow-sm">
                  {/* Mockup Header */}
                  <div className="h-10 border-b border-slate-100 flex items-center px-4 gap-2 bg-slate-50/50">
                    <div className="flex gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-slate-200"></div>
                      <div className="w-2.5 h-2.5 rounded-full bg-slate-200"></div>
                      <div className="w-2.5 h-2.5 rounded-full bg-slate-200"></div>
                    </div>
                  </div>
                  {/* Mockup Body */}
                  <div className="flex h-[360px]">
                    <div className="w-40 border-r border-slate-100 bg-slate-50/50 p-4 flex flex-col gap-2">
                      <div className="h-6 w-24 bg-slate-200 rounded animate-pulse mb-4"></div>
                      <div className="h-8 bg-indigo-50 rounded-lg"></div>
                      <div className="h-8 bg-slate-100/50 rounded-lg"></div>
                      <div className="h-8 bg-slate-100/50 rounded-lg"></div>
                    </div>
                    <div className="flex-1 p-6">
                      <div className="h-4 w-32 bg-slate-200 rounded animate-pulse mb-6"></div>
                      <div className="grid grid-cols-3 gap-3 mb-8">
                        <div className="h-20 border border-slate-100 rounded-xl p-3 shadow-sm">
                          <div className="h-3 w-12 bg-slate-200 rounded mb-3"></div>
                          <div className="h-6 w-8 bg-indigo-100 rounded"></div>
                        </div>
                        <div className="h-20 border border-slate-100 rounded-xl p-3 shadow-sm">
                          <div className="h-3 w-12 bg-slate-200 rounded mb-3"></div>
                          <div className="h-6 w-8 bg-emerald-100 rounded"></div>
                        </div>
                        <div className="h-20 border border-slate-100 rounded-xl p-3 shadow-sm">
                          <div className="h-3 w-12 bg-slate-200 rounded mb-3"></div>
                          <div className="h-6 w-8 bg-amber-100 rounded"></div>
                        </div>
                      </div>
                      <div className="space-y-3">
                        <div className="h-14 border border-slate-100 rounded-xl flex items-center px-4 gap-4 shadow-sm">
                          <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center"><Robot weight="fill" className="text-indigo-500" /></div>
                          <div className="flex-1 space-y-2">
                            <div className="h-2.5 w-24 bg-slate-200 rounded"></div>
                            <div className="h-2 w-16 bg-slate-100 rounded"></div>
                          </div>
                          <div className="h-5 w-12 bg-emerald-50 rounded-full border border-emerald-100"></div>
                        </div>
                        <div className="h-14 border border-slate-100 rounded-xl flex items-center px-4 gap-4 shadow-sm">
                          <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center"><Robot weight="fill" className="text-slate-400" /></div>
                          <div className="flex-1 space-y-2">
                            <div className="h-2.5 w-20 bg-slate-200 rounded"></div>
                            <div className="h-2 w-14 bg-slate-100 rounded"></div>
                          </div>
                          <div className="h-5 w-12 bg-emerald-50 rounded-full border border-emerald-100"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Floating element 1 */}
              <div className="absolute -left-6 -bottom-6 bg-white p-4 rounded-2xl shadow-[0_12px_24px_rgba(0,0,0,0.08)] border border-slate-100 flex items-center gap-4 animate-[bounce_4s_infinite]">
                <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle weight="fill" size={24} />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">Application Sent</p>
                  <p className="text-xs text-slate-500 font-medium">Software Engineer • Stripe</p>
                </div>
              </div>
            </div>
            
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section id="benefits" className="py-24 bg-white border-y border-slate-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-sm font-bold tracking-widest text-indigo-600 uppercase mb-3">Why AutoApply</h2>
            <p className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-4 tracking-tight">Your job search, on autopilot.</p>
            <p className="text-lg text-slate-600">Let our AI agents handle the repetitive work while you focus on preparing for your dream career.</p>
          </div>
          
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center mb-6">
                <Target size={24} weight="fill" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Smart Matching</h3>
              <p className="text-slate-600 text-sm leading-relaxed">AI analyzes your resume and preferences to find jobs that actually match your unique skills and goals.</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center mb-6">
                <Lightning size={24} weight="fill" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Automated Applying</h3>
              <p className="text-slate-600 text-sm leading-relaxed">Instantly apply to suitable jobs as soon as they are posted, so you never miss another opportunity.</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center mb-6">
                <Clock size={24} weight="fill" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Save Hours</h3>
              <p className="text-slate-600 text-sm leading-relaxed">Stop spending hours every day searching job boards and manually filling out repetitive forms.</p>
            </div>
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center mb-6">
                <Kanban size={24} weight="fill" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Track Everything</h3>
              <p className="text-slate-600 text-sm leading-relaxed">Keep all your applications, interviews, and progress neatly organized in one central dashboard.</p>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-sm font-bold tracking-widest text-indigo-600 uppercase mb-3">How It Works</h2>
            <p className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-4 tracking-tight">From resume to interview.</p>
            <p className="text-lg text-slate-600">Set it up once and let AutoApply handle the repetitive parts of your job search.</p>
          </div>
          
          <div className="grid md:grid-cols-4 gap-8">
            <div className="relative">
              <div className="hidden md:block absolute top-6 left-1/2 w-full h-[2px] bg-slate-200"></div>
              <div className="relative z-10 w-12 h-12 rounded-full bg-white border-4 border-slate-50 shadow-sm flex items-center justify-center text-indigo-600 font-bold mb-6 mx-auto">1</div>
              <div className="text-center">
                <div className="w-12 h-12 mx-auto rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                  <UserCirclePlus size={24} weight="fill" />
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">Create Profile</h3>
                <p className="text-sm text-slate-600">Add your skills, location, and job preferences.</p>
              </div>
            </div>
            <div className="relative">
              <div className="hidden md:block absolute top-6 left-1/2 w-full h-[2px] bg-slate-200"></div>
              <div className="relative z-10 w-12 h-12 rounded-full bg-white border-4 border-slate-50 shadow-sm flex items-center justify-center text-indigo-600 font-bold mb-6 mx-auto">2</div>
              <div className="text-center">
                <div className="w-12 h-12 mx-auto rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                  <FileArrowUp size={24} weight="fill" />
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">Upload Resume</h3>
                <p className="text-sm text-slate-600">Give us your latest CV so our AI can read it.</p>
              </div>
            </div>
            <div className="relative">
              <div className="hidden md:block absolute top-6 left-1/2 w-full h-[2px] bg-slate-200"></div>
              <div className="relative z-10 w-12 h-12 rounded-full bg-white border-4 border-slate-50 shadow-sm flex items-center justify-center text-indigo-600 font-bold mb-6 mx-auto">3</div>
              <div className="text-center">
                <div className="w-12 h-12 mx-auto rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                  <MagicWand size={24} weight="fill" />
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">AI Finds Jobs</h3>
                <p className="text-sm text-slate-600">Our engine continuously finds and ranks open roles.</p>
              </div>
            </div>
            <div className="relative">
              <div className="relative z-10 w-12 h-12 rounded-full bg-white border-4 border-slate-50 shadow-sm flex items-center justify-center text-indigo-600 font-bold mb-6 mx-auto">4</div>
              <div className="text-center">
                <div className="w-12 h-12 mx-auto rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                  <PaperPlaneRight size={24} weight="fill" />
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">Auto Apply</h3>
                <p className="text-sm text-slate-600">We securely submit applications on your behalf.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section id="faq" className="py-20 bg-slate-50 border-t border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">Frequently Asked Questions</h2>
            <p className="text-slate-600 mt-2">Straight answers about how AutoApply Job works.</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h3 className="font-bold text-slate-900 mb-2">Is AutoApply Job free?</h3>
              <p className="text-sm text-slate-600">Yes. AutoApply Job is 100% free to use as an open portfolio MVP with no paid tiers or hidden fees.</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h3 className="font-bold text-slate-900 mb-2">How is the Match Score calculated?</h3>
              <p className="text-sm text-slate-600">We compare your resume skills against job requirements first, then use Google Gemini for semantic scoring when needed.</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h3 className="font-bold text-slate-900 mb-2">How is my resume data handled?</h3>
              <p className="text-sm text-slate-600">Resumes are stored securely in Cloudinary and MongoDB. See our <Link to="/privacy" className="text-indigo-600 hover:underline">Privacy Policy</Link> for full details.</p>
            </div>
            <div className="bg-white p-6 rounded-2xl border border-slate-200">
              <h3 className="font-bold text-slate-900 mb-2">Need help or data deletion?</h3>
              <p className="text-sm text-slate-600">Email us anytime at <a href="mailto:support@autoapplyjob.app" className="text-indigo-600 hover:underline">support@autoapplyjob.app</a>.</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA SECTION */}
      <section className="py-24 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="bg-indigo-600 rounded-3xl p-10 sm:p-16 text-center text-white shadow-[0_20px_40px_rgba(79,70,229,0.2)]">
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-4 tracking-tight">Ready to let AI do the heavy lifting?</h2>
            <p className="text-indigo-100 text-lg mb-8 max-w-2xl mx-auto">Join job seekers landing interviews faster with explainable match scores and automated tracking.</p>
            <Link to={isLoggedIn ? "/dashboard" : "/register"} className="inline-flex items-center justify-center h-14 px-8 rounded-xl bg-white text-indigo-600 font-bold text-lg shadow-sm hover:bg-slate-50 hover:scale-105 transition-all">
              {isLoggedIn ? "Go to Dashboard" : "Get Started for Free"}
            </Link>
          </div>
        </div>
      </section>

      <Footer />

      {/* LOGIN MODAL OVERLAY */}
      {showLogin && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm transition-opacity" onClick={closeLogin}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-[fade-in-up_0.2s_ease-out]" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="font-bold text-lg text-slate-900">Sign In</h3>
              <button onClick={closeLogin} className="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100 transition-colors">
                <X size={20} />
              </button>
            </div>
            
            {/* Modal Body */}
            <div className="p-6">
              <div className="space-y-3 mb-6">
                <button type="button" onClick={handleGoogleLogin} className="w-full flex items-center justify-center gap-3 h-11 bg-white border border-slate-200 text-slate-700 font-medium rounded-xl hover:bg-slate-50 transition-colors">
                  <GoogleLogo size={20} weight="bold" />
                  Continue with Google
                </button>
                <button type="button" onClick={handleGithubLogin} className="w-full flex items-center justify-center gap-3 h-11 bg-slate-900 text-white font-medium rounded-xl hover:bg-slate-800 transition-colors">
                  <GithubLogo size={20} weight="fill" />
                  Continue with GitHub
                </button>
              </div>
              
              <div className="relative flex items-center justify-center mb-6">
                <div className="absolute inset-x-0 h-px bg-slate-200"></div>
                <div className="relative bg-white px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Or</div>
              </div>

              <form onSubmit={handleLogin} className="space-y-4">
                {error && (
                  <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg border border-red-100">
                    {error}
                  </div>
                )}
                
                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-700 block">Email address</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <EnvelopeSimple size={18} />
                    </div>
                    <input 
                      type="email" 
                      required 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all placeholder:text-slate-400" 
                      placeholder="you@example.com"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-semibold text-slate-700 block">Password</label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <LockKey size={18} />
                    </div>
                    <input 
                      type={showPassword ? "text" : "password"} 
                      required 
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 transition-all placeholder:text-slate-400" 
                      placeholder="••••••••"
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600">
                      {showPassword ? <EyeClosed size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
                
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600" />
                    <span className="text-sm text-slate-600 font-medium">Remember me</span>
                  </label>
                  <button type="button" className="text-sm text-indigo-600 font-semibold hover:text-indigo-500">Forgot password?</button>
                </div>

                <button type="submit" className="w-full h-11 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-500 transition-colors shadow-sm flex items-center justify-center gap-2">
                  Sign in
                  <ArrowRight size={16} weight="bold" />
                </button>
              </form>
            </div>
            
            <div className="p-4 bg-slate-50 border-t border-slate-100 text-center">
              <p className="text-sm text-slate-600">
                Don't have an account? <Link to="/register" onClick={closeLogin} className="font-bold text-indigo-600 hover:text-indigo-500">Sign up</Link>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
