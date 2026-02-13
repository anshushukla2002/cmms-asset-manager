import { useState } from "react";
import axios from "axios";
import { Lock, User, Server } from "lucide-react";

const Login = () => {
  const [formData, setFormData] = useState({ username: "", password: "" });
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault(); // Prevents page reload
    setError(null);
    setIsLoading(true);

    try {
      console.log("Attempting login for:", formData.username);
      
      // 1. Send Login Request
      const res = await axios.post("http://localhost:5000/api/auth/login", formData);
      
      console.log("Login Success:", res.data);

      // 2. Save Token & User Data
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));

      // 3. Force Redirect to Dashboard
      window.location.href = "/dashboard";

    } catch (err) {
      console.error("Login Error:", err);
      // specific error message or generic fallback
      const msg = err.response?.data?.error || "Connection to Server Failed";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#121212] border border-white/10 rounded-2xl p-8 shadow-2xl">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-tr from-cyan-600 to-blue-600 rounded-xl mx-auto flex items-center justify-center mb-4 shadow-lg shadow-cyan-900/50">
            <Server size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">CMMS<span className="text-cyan-400">PRO</span></h1>
          <p className="text-gray-500 text-sm mt-2">Maintenance Management System</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/50 rounded-lg text-red-400 text-sm text-center font-bold animate-pulse">
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative group">
            <User className="absolute left-3 top-3.5 text-gray-500 group-focus-within:text-cyan-400 transition-colors" size={20} />
            <input
              type="text"
              placeholder="Username"
              className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              required
            />
          </div>

          <div className="relative group">
            <Lock className="absolute left-3 top-3.5 text-gray-500 group-focus-within:text-cyan-400 transition-colors" size={20} />
            <input
              type="password"
              placeholder="Password"
              className="w-full bg-[#0a0a0a] border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder-gray-600 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              required
            />
          </div>

          <button
            disabled={isLoading}
            className={`w-full py-3.5 rounded-xl font-bold text-white shadow-lg transition-all ${
              isLoading 
                ? "bg-gray-700 cursor-not-allowed" 
                : "bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 hover:shadow-cyan-500/25"
            }`}
          >
            {isLoading ? "AUTHENTICATING..." : "SECURE LOGIN"}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;