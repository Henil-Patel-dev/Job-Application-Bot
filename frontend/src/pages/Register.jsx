import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { User, EnvelopeSimple, LockKey } from "@phosphor-icons/react";

export default function Register() {
  const navigate = useNavigate();
  const [error, setError] = useState("");

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    const formData = new FormData(e.currentTarget);
    const name = formData.get("name");
    const email = formData.get("email");
    const password = formData.get("password"); 

    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Registration failed");
        return;
      }

      // Auto-login after register
      const loginRes = await fetch(`${import.meta.env.VITE_API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const loginData = await loginRes.json();
      if (loginRes.ok) {
        localStorage.setItem("authToken", loginData.token);
        localStorage.setItem("userEmail", loginData.user.email);
        localStorage.setItem("userName", loginData.user.name);
        navigate("/dashboard");
      } else {
        navigate("/login");
      }
    } catch (err) {
      setError("Error connecting to server.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-5">
      <div className="w-full max-w-[420px]">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-6">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-lg shadow-sm">✓</div>
            <span className="text-xl font-bold tracking-tight text-slate-900">AutoApply</span>
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Create an account
          </h1>
          <p className="text-slate-500 mt-2 text-sm">
            Start automating your job applications today.
          </p>
        </div>

        <div className="bg-white border border-slate-200/60 rounded-2xl p-8 shadow-sm">
          <form
            onSubmit={handleRegister}
            className="space-y-5"
          >
            {error && <p className="text-red-500 text-sm bg-red-50 p-3 rounded-lg border border-red-100">{error}</p>}

            <div>
              <label className="text-sm font-medium text-slate-900 block mb-1.5">
                Full Name
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                  <User size={18} className="text-slate-400 group-focus-within:text-indigo-500 transition-colors" weight="duotone" />
                </div>
                <input
                  required
                  name="name"
                  placeholder="John Doe"
                  className="w-full border border-slate-200/80 rounded-xl py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-900 block mb-1.5">
                Email Address
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                  <EnvelopeSimple size={18} className="text-slate-400 group-focus-within:text-indigo-500 transition-colors" weight="duotone" />
                </div>
                <input
                  type="email"
                  required
                  name="email"
                  placeholder="you@example.com"
                  className="w-full border border-slate-200/80 rounded-xl py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium text-slate-900 block mb-1.5">
                Password
              </label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                  <LockKey size={18} className="text-slate-400 group-focus-within:text-indigo-500 transition-colors" weight="duotone" />
                </div>
                <input
                  type="password"
                  required
                  name="password"
                  placeholder="Create a password"
                  className="w-full border border-slate-200/80 rounded-xl py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-sm text-slate-500 cursor-pointer pt-1">
              <input type="checkbox" required className="mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600" />
              <span>I agree to the <a href="#" className="text-indigo-600 hover:underline">Terms of Service</a> and <a href="#" className="text-indigo-600 hover:underline">Privacy Policy</a>.</span>
            </label>

            <button
              type="submit"
              className="w-full bg-indigo-600 text-white py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 transition shadow-sm shadow-indigo-600/20 mt-2"
            >
              Create Account
            </button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-2 text-sm text-slate-500">
            <span>Already have an account?</span>
            <Link
              to="/login"
              className="text-indigo-600 font-medium hover:underline"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}