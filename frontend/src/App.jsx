import { useState, useEffect, useCallback } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Assets from "./pages/Assets"; 
import Permits from "./pages/Permits";
import UserManager from "./pages/UserManager";
import Settings from "./pages/Settings";
import { LayoutDashboard, Database, ShieldCheck, LogOut, Users, User, Loader2, Menu, X, Clock, Wifi, ShieldAlert } from "lucide-react";
import PrintPermit from './pages/PrintPermit';

const INACTIVITY_LIMIT = 5 * 60 * 1000; // 5 Minutes
const HEARTBEAT_INTERVAL = 2000; // 2 Seconds

// --- 1. NUCLEAR LOGOUT FUNCTION ---
const performLogout = () => {
    sessionStorage.clear();
    localStorage.clear();
    // Force browser to dump memory and go to login
    window.location.replace("/login");
};

const AppLayout = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  
  const [user, setUser] = useState(() => {
      try { return JSON.parse(sessionStorage.getItem("user")) || {}; } 
      catch (e) { return {}; }
  });

  // --- 2. BACK BUTTON KILLER (NETBANKING STYLE) ---
  useEffect(() => {
      const handleBackButton = (e) => {
          // If user hits Back Button -> KILL SESSION IMMEDIATELY
          performLogout();
      };

      // 'popstate' fires when the user clicks Back/Forward
      window.addEventListener("popstate", handleBackButton);
      return () => window.removeEventListener("popstate", handleBackButton);
  }, []);

  // --- 3. REFRESH KILLER (BFCache) ---
  useEffect(() => {
      const handlePageShow = (event) => {
          // If page loaded from Memory Cache OR Reloaded
          if (event.persisted || (window.performance && window.performance.navigation.type === 1)) {
              performLogout();
          }
      };
      window.addEventListener('pageshow', handlePageShow);
      return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  // --- 4. HEARTBEAT MONITOR ---
  useEffect(() => {
      const beat = setInterval(async () => {
          const token = sessionStorage.getItem("token");
          if (!token) return; // If token is gone, wait for other guards to kill it

          try {
              // Fast ping to check if server is alive and token is valid
              await axios.get("/api/auth/me", { 
                  headers: { Authorization: `Bearer ${token}` },
                  timeout: 1500 
              });
          } catch (err) {
              performLogout(); // Server rejected token? Bye.
          }
      }, HEARTBEAT_INTERVAL);

      return () => clearInterval(beat);
  }, []);

  // --- 5. INACTIVITY TIMER ---
  useEffect(() => {
      let timeout;
      const resetTimer = () => {
          if (timeout) clearTimeout(timeout);
          timeout = setTimeout(() => performLogout(), INACTIVITY_LIMIT);
      };
      window.addEventListener("mousemove", resetTimer);
      window.addEventListener("keypress", resetTimer);
      window.addEventListener("click", resetTimer);
      resetTimer(); 
      return () => {
          if (timeout) clearTimeout(timeout);
          window.removeEventListener("mousemove", resetTimer);
          window.removeEventListener("keypress", resetTimer);
          window.removeEventListener("click", resetTimer);
      };
  }, []);

  const navItems = [
    { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { path: "/assets", label: "Assets & Docs", icon: Database },
    { path: "/permits", label: "Work Permits", icon: ShieldCheck },
  ];

  if (user.role === 'SuperAdmin' || user.permissions?.perm_manage_users) {
      navItems.push({ path: "/users", label: "User Manager", icon: Users });
  }

  const NavItem = ({ item }) => {
      const active = location.pathname === item.path;
      return (
          <div onClick={() => { navigate(item.path); setIsMobileMenuOpen(false); }} 
               className={`cursor-pointer flex items-center gap-3 px-4 py-3 rounded-xl transition-all mb-1 ${active ? "bg-gradient-to-r from-cyan-900/50 to-blue-900/50 text-cyan-400 border border-cyan-500/30" : "text-gray-400 hover:bg-white/5 hover:text-white"}`}>
              <item.icon size={20} />
              <span className="font-bold text-sm">{item.label}</span>
          </div>
      );
  };

  return (
    <div className="flex h-screen bg-[#050b14] overflow-hidden">
      {isMobileMenuOpen && <div className="fixed inset-0 bg-black/80 z-40 md:hidden backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)}/>}

      <aside className={`fixed md:relative z-50 w-64 h-full bg-[#121212] border-r border-white/10 flex flex-col transition-transform duration-300 ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 shadow-2xl`}>
        <div className="p-6 border-b border-white/10 bg-gradient-to-b from-[#1a1a1a] to-[#121212]">
            <div className="flex justify-between items-center mb-1">
                <h1 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">CMMS PRO</h1>
                <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden text-gray-500"><X size={24}/></button>
            </div>
            <div className="flex flex-col">
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">by MAYANK SHUKLA</p>
                <p className="text-[9px] text-cyan-600 font-mono tracking-widest">Employee ID: A-49</p>
            </div>
        </div>
        
        <div className="flex-1 overflow-y-auto py-6 px-3 custom-scrollbar">
            <div className="px-4 mb-2 text-[10px] font-bold text-gray-600 uppercase tracking-wider">Main Menu</div>
            {navItems.map(item => <NavItem key={item.path} item={item} />)}
            <div className="px-4 mt-6 mb-2 text-[10px] font-bold text-gray-600 uppercase tracking-wider">System</div>
            <NavItem item={{ path: "/settings", label: "My Profile", icon: User }} />
        </div>

        <div className="p-4 border-t border-white/10 bg-black/20">
            <div className="flex items-center gap-2 mb-4 px-2 text-red-500/80 text-[10px] font-mono border border-red-500/20 p-2 rounded bg-red-500/5 animate-pulse">
                <ShieldAlert size={12}/> Zero-Trust Active
            </div>
            <div className="flex items-center gap-3 mb-4 px-2">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center font-bold text-white shadow-lg">
                    {user.username?.[0]?.toUpperCase()}
                </div>
                <div className="overflow-hidden">
                    <div className="text-sm font-bold text-white truncate">{user.full_name || user.username}</div>
                    <div className="text-[10px] text-gray-500 truncate">{user.role} | {user.department}</div>
                </div>
            </div>
            <button onClick={performLogout} className="w-full flex items-center justify-center gap-2 py-2 bg-red-500/10 text-red-500 border border-red-500/20 rounded-lg hover:bg-red-500/20 transition-all font-bold text-xs">
                <LogOut size={16}/> SECURE LOGOUT
            </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col h-full overflow-hidden relative">
        <header className="md:hidden h-16 bg-[#121212] border-b border-white/10 flex items-center justify-between px-4 shrink-0 shadow-md z-30">
            <div>
                <div className="font-bold text-white text-lg tracking-tight">CMMS PRO</div>
                <div className="text-[10px] text-gray-400 font-bold uppercase">by MAYANK SHUKLA, ID: A-49</div>
            </div>
            <button onClick={() => setIsMobileMenuOpen(true)} className="p-2 bg-white/5 rounded-lg text-gray-300 border border-white/10"><Menu size={24}/></button>
        </header>
        <div className="flex-1 overflow-auto p-4 md:p-6 custom-scrollbar bg-[#050b14]">{children}</div>
      </main>
    </div>
  );
};

// --- STRICT BLOCKING ROUTE GUARD ---
const ProtectedRoute = ({ children, requireManageUsers }) => {
    const token = sessionStorage.getItem("token");
    const user = JSON.parse(sessionStorage.getItem("user") || "{}");
    
    // IF NO TOKEN, DO NOT RENDER. KILL PAGE.
    if (!token) {
        window.location.href = "/login";
        return null;
    }

    if (requireManageUsers) {
        const isSuper = user.role === 'SuperAdmin';
        const hasPerm = user.permissions?.perm_manage_users;
        if (!isSuper && !hasPerm) return <Navigate to="/dashboard" replace />;
    }
    return <AppLayout>{children}</AppLayout>;
};

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/assets" element={<ProtectedRoute><Assets /></ProtectedRoute>} />
        <Route path="/permits" element={<ProtectedRoute><Permits /></ProtectedRoute>} />
        <Route path="/users" element={<ProtectedRoute requireManageUsers={true}><UserManager /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
        <Route path="/print-permit/:id" element={<PrintPermit />} />
        
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </Router>
  );
}

export default App;