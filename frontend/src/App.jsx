import { useState, useEffect } from "react";
import Dashboard from "./pages/Dashboard";
import Assets from "./pages/Assets";
import Permits from "./pages/Permits";
import Login from "./pages/Login";
import Settings from "./pages/Settings";
import UserManager from "./pages/UserManager"; // <--- New Import
import { LayoutDashboard, Database, Zap, Settings as SettingsIcon, LogOut, User, ShieldCheck } from "lucide-react";

function App() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [isSidebarOpen, setSidebarOpen] = useState(true);

  // Check login state on load
  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) setUser(JSON.parse(storedUser));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  };

  // IF NOT LOGGED IN -> SHOW LOGIN SCREEN
  if (!user) {
    return <Login onLogin={(userData) => setUser(userData)} />;
  }

  // IF LOGGED IN -> SHOW MAIN APP
  return (
    <div className="flex min-h-screen bg-[#050b14] text-white font-sans selection:bg-cyan-500/30">
      
      {/* SIDEBAR */}
      <aside className={`${isSidebarOpen ? "w-64" : "w-20"} bg-black/40 border-r border-white/10 transition-all duration-300 flex flex-col`}>
        <div className="p-6 flex items-center gap-3 border-b border-white/10 h-20">
          <div className="w-8 h-8 bg-gradient-to-tr from-cyan-500 to-blue-600 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.5)]">
            <Zap size={20} className="text-white" fill="white" />
          </div>
          {isSidebarOpen && <span className="font-bold tracking-widest text-lg animate-in fade-in">CMMS<span className="text-cyan-400">PRO</span></span>}
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <SidebarItem icon={LayoutDashboard} label="Dashboard" active={activeTab === "dashboard"} onClick={() => setActiveTab("dashboard")} isOpen={isSidebarOpen} />
          <SidebarItem icon={Database} label="Assets" active={activeTab === "assets"} onClick={() => setActiveTab("assets")} isOpen={isSidebarOpen} />
          <SidebarItem icon={ShieldCheck} label="Work Permits" active={activeTab === "permits"} onClick={() => setActiveTab("permits")} isOpen={isSidebarOpen} />
          
          {/* USER MANAGER (Visible to Admin AND SuperAdmin) */}
          {['Admin', 'SuperAdmin'].includes(user.role) && (
             <SidebarItem 
               icon={SettingsIcon} 
               label="User Manager" 
               active={activeTab === "usermanager"} 
               onClick={() => setActiveTab("usermanager")} 
               isOpen={isSidebarOpen} 
             />
          )}
        </nav>

        {/* USER PROFILE & LOGOUT */}
        <div className="p-4 border-t border-white/10 space-y-2">
          {isSidebarOpen && (
            <div className="flex items-center gap-3 px-2 mb-2 animate-in fade-in cursor-pointer hover:bg-white/5 p-2 rounded-lg transition-colors" onClick={() => setActiveTab("settings")}>
              <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center shrink-0"><User size={14}/></div>
              <div className="overflow-hidden">
                <div className="text-sm font-bold truncate">{user.full_name}</div>
                <div className="text-xs text-cyan-400 truncate">{user.role}</div>
              </div>
            </div>
          )}
          <button onClick={handleLogout} className="w-full flex items-center gap-4 p-2 rounded-lg text-red-400 hover:bg-red-500/10 transition-colors">
            <LogOut size={20} className={!isSidebarOpen ? "mx-auto" : ""} />
            {isSidebarOpen && <span className="font-bold text-sm">LOGOUT</span>}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 overflow-auto bg-[url('https://grainy-gradients.vercel.app/noise.svg')]">
        {activeTab === "dashboard" && <Dashboard />}
        {activeTab === "assets" && <Assets />}
        {activeTab === "permits" && <Permits />}
        {activeTab === "settings" && <Settings />}
        {activeTab === "usermanager" && <UserManager />}
      </main>
    </div>
  );
}

const SidebarItem = ({ icon: Icon, label, active, onClick, isOpen }) => (
  <button onClick={onClick} className={`w-full flex items-center gap-4 p-3 rounded-xl transition-all group ${active ? "bg-cyan-600/20 text-cyan-400 border border-cyan-500/30" : "text-gray-400 hover:bg-white/5 hover:text-white"}`}>
    <Icon size={22} className={`${active ? "text-cyan-400" : "group-hover:text-white"}`} />
    {isOpen && <span className="font-medium tracking-wide whitespace-nowrap">{label}</span>}
    {active && isOpen && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />}
  </button>
);

export default App;