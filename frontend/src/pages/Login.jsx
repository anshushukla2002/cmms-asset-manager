import { useState } from "react";
import axios from "axios";
import { Lock, User, Server } from "lucide-react";

const Login = ({ onLogin }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const res = await axios.post("http://localhost:5000/api/auth/login", {
        username,
        password,
      });

      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      
      if(onLogin) onLogin(res.data.user);
      
    } catch (err) {
      console.error(err);
      setError("Access Denied: Check Username/Password");
    }
  };

  return (
    <div className="h-screen w-full flex items-center justify-center bg-[#050b14] relative overflow-hidden">
      <div className="z-10 bg-black/40 backdrop-blur-xl border border-white/10 p-8 rounded-2xl w-96 shadow-2xl">
        <div className="flex flex-col items-center mb-8">
          <div className="p-3 bg-cyan-500/20 rounded-xl mb-3 border border-cyan-500/30">
            <Server className="w-8 h-8 text-cyan-400" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-widest">CMMS<span className="text-cyan-400">PRO</span></h1>
        </div>

        {error && <div className="mb-4 p-3 bg-red-500/10 border border-red-500/50 rounded text-red-400 text-xs text-center font-bold">{error}</div>}

        <form onSubmit={handleLogin} className="space-y-5">
          <div className="relative">
            <User className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
            <input 
              className="w-full bg-black/50 border border-white/10 rounded-lg py-3 pl-10 text-white outline-none focus:border-cyan-500 transition-colors"
              placeholder="Username / ID"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
            <input 
              type="password" 
              placeholder="Password"
              className="w-full bg-black/50 border border-white/10 rounded-lg py-3 pl-10 text-white outline-none focus:border-cyan-500 transition-colors"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold py-3 rounded-lg shadow-lg transition-all">
            SECURE LOGIN
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;