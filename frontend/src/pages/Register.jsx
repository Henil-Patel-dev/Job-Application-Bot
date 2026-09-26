import { Link, useNavigate } from "react-router-dom";
import { User, Mail, Lock } from "lucide-react";
import { getUserProfile, saveUserProfile } from "../utils/userProfile";

export default function Register() {
  const navigate = useNavigate();
  const [error, setError] = useState("");

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    const formData = new FormData(e.currentTarget);
    const name = formData.get("name");
    const email = formData.get("email");
    const password = formData.get("password"); // We need to add name="password" in input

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
    <div className="min-h-screen bg-[#f5f9ff] flex items-center justify-center p-5">

      <div className="w-full max-w-md">

        <div className="text-center mb-7">
          <h1 className="text-2xl font-bold text-blue-600">
            AutoApplyAI
          </h1>

          <p className="text-slate-500 mt-2 text-sm">
            Build your AI-powered career profile.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-7 shadow-sm">

          <h2 className="text-2xl font-bold text-[#10284b]">
            Create Account
          </h2>

          <form
            onSubmit={handleRegister}
            className="space-y-4 mt-6"
          >
            {error && <p className="text-red-500 text-sm">{error}</p>}

            <div>
              <label className="text-sm font-medium">
                Full Name
              </label>

              <div className="flex items-center gap-3 border rounded-lg px-4 mt-2">
                <User size={18} className="text-slate-400" />

                <input
                  required
                  name="name"
                  placeholder="Your name"
                  className="w-full py-3 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium">
                Email
              </label>

              <div className="flex items-center gap-3 border rounded-lg px-4 mt-2">
                <Mail size={18} className="text-slate-400" />

                <input
                  type="email"
                  required
                  name="email"
                  placeholder="you@example.com"
                  className="w-full py-3 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-sm font-medium">
                Password
              </label>

              <div className="flex items-center gap-3 border rounded-lg px-4 mt-2">
                <Lock size={18} className="text-slate-400" />

                <input
                  type="password"
                  required
                  name="password"
                  placeholder="Create password"
                  className="w-full py-3 outline-none"
                />
              </div>
            </div>

            <label className="flex gap-2 text-sm text-slate-500">
              <input type="checkbox" required />
              I agree to the terms and privacy policy.
            </label>

            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700"
            >
              Create Account
            </button>

          </form>

          <p className="text-center text-sm text-slate-500 mt-6">
            Already have an account?{" "}
            <Link
              to="/login"
              className="text-blue-600 font-semibold"
            >
              Login
            </Link>
          </p>

        </div>

      </div>

    </div>
  );
}