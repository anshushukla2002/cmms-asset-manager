import { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Assets from "./pages/Assets"; 
import Permits from "./pages/Permits";
import UserManager from "./pages/UserManager";
import Settings from "./pages/Settings";
import { LayoutDashboard, Database, ShieldCheck, LogOut, Users, User, Loader2 } from "lucide-react";

// --- LAYOUT COMPONENT ---
const AppLayout = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  
  // 1. Initial State from LocalStorage
  const [user, setUser] = useState(() => {
      try { return JSON.parse(localStorage.getItem("user")) || {}; } 
      catch (e) { return {}; }
  });
  const [isReady, setIsReady] = useState(false);

  // 2. Auto-Refresh Logic (Syncs Database Permissions on every page load)
  useEffect(() => {
      const initAuth = async () => {
          const token = localStorage.getItem("token");
          if (!token) { setIsReady(true); return; }
          
          try {
              const res = await axios.get("http://localhost:5000/api/auth/me", {
                  headers: { Authorization: `Bearer ${token}` }
              });
              setUser(res.data);
              localStorage.setItem("user", JSON.stringify(res.data)); // Sync Storage
          } catch (err) {
              if (err.response?.status === 401) {
                  localStorage.removeItem("token");
                  window.location.href = "/login";
              }
          } finally {
              setIsReady(true);
          }
      };
      initAuth();
  }, [location.pathname]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/login";
  };

  // --- MENU LOGIC ---
  const role = user?.role || "Guest";
  
  // Handle both boolean true and integer 1 (DB quirks)
  const perms = user?.permissions || {};
  const checkPerm = (p) => p === true || p === 1;

  // 1. Standard Items
  const navItems = [
    { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { path: "/assets", label: "Assets", icon: Database }, 
    { path: "/permits", label: "Work Permits", icon: ShieldCheck },
  ];

  // 2. Conditional Items (User Manager)
  // Visible if SuperAdmin OR has "Manage Users" permission
  const canManageUsers = role === 'SuperAdmin' || checkPerm(perms.perm_manage_users);
  
  if (canManageUsers) {
      navItems.push({ path: "/users", label: "User Manager", icon: Users });
  }

  if (!isReady) return <div className="h-screen flex items-center justify-center bg-black text-cyan-500 font-bold">LOADING SYSTEM...</div>;

  return (
    <div className="flex h-screen bg-[#0a0a0a] text-gray-100 font-sans overflow-hidden">
      <aside className="w-64 bg-[#050505] border-r border-white/10 flex flex-col shadow-2xl z-20">
        <div className="p-6 flex items-center gap-3 border-b border-white/5">
          <div className="w-8 h-8 bg-cyan-600 rounded-lg flex items-center justify-center font-bold text-white">⚡</div>
          <h1 className="text-xl font-bold tracking-tight text-white">CMMS<span className="text-cyan-400">PRO</span></h1>
        </div>
        <nav className="flex-1 px-3 py-6 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.path;
            return (
              <div key={item.path} onClick={() => navigate(item.path)} className={`cursor-pointer flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${active ? "bg-cyan-900/30 text-cyan-400 border border-cyan-500/30" : "text-gray-400 hover:bg-white/5"}`}>
                <Icon size={20} />
                <span className="font-medium text-sm">{item.label}</span>
              </div>
            );
          })}
        </nav>
        <div className="p-4 border-t border-white/5">
          <div className="flex items-center gap-3 px-2 mb-4">
            <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center border border-white/10"><User size={18}/></div>
            <div className="overflow-hidden"><p className="text-sm font-bold text-white truncate">{user?.full_name}</p><p className="text-xs text-cyan-500 font-medium truncate">{role}</p></div>
          </div>
          <button onClick={handleLogout} className="w-full flex items-center gap-2 px-4 py-2 text-xs font-bold text-red-400 hover:bg-red-900/20 rounded-lg transition-colors"><LogOut size={16} /> LOGOUT</button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto relative bg-grid-pattern">{children}</main>
    </div>
  );
};

function App() {
  // --- PROTECTED ROUTE WRAPPER ---
  const ProtectedRoute = ({ children, requireManageUsers }) => {
    const token = localStorage.getItem("token");
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    
    if (!token) return <Navigate to="/login" />;

    // Logic: If route requires "Manage Users", check role AND permission
    if (requireManageUsers) {
        const isSuper = user.role === 'SuperAdmin';
        const hasPerm = user.permissions?.perm_manage_users === true || user.permissions?.perm_manage_users === 1;
        
        if (!isSuper && !hasPerm) {
            return <Navigate to="/dashboard" />;
        }
    }

    return <AppLayout>{children}</AppLayout>;
  };

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<ProtectedRoute><Navigate to="/dashboard" /></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/assets" element={<ProtectedRoute><Assets /></ProtectedRoute>} />
        <Route path="/permits" element={<ProtectedRoute><Permits /></ProtectedRoute>} />
        
        {/* FIXED: USER MANAGER ROUTE */}
        <Route path="/users" element={
            <ProtectedRoute requireManageUsers={true}>
                <UserManager />
            </ProtectedRoute>
        } />
        
        <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
        <Route path="*" element={<Navigate to="/login" />} />
      </Routes>
    </Router>
  );
}

export default App;