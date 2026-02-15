import { useState, useEffect } from "react";
import axios from "axios";
import { LayoutDashboard, AlertTriangle, CheckCircle2, Clock, Activity, Zap, HeartPulse, Bell, Calendar, ChevronRight, XCircle, Wrench, Timer } from "lucide-react";

const Dashboard = () => {
  const [permits, setPermits] = useState([]);
  const [assets, setAssets] = useState([]);
  const [maintenanceDue, setMaintenanceDue] = useState([]);
  const [apiError, setApiError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // FIX: SECURE SESSION STORAGE
  const getAuth = () => ({ headers: { Authorization: `Bearer ${sessionStorage.getItem("token")}` } });

  // Helper to format date beautifully
  const formatDisplayDate = (dateString) => {
      if (!dateString) return "N/A";
      const date = new Date(dateString);
      return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }).replace(/ /g, '-');
  };

  useEffect(() => {
    const fetchData = async () => {
      try { 
          const headers = getAuth();

          // 1. Fetch Permits
          const permitsRes = await axios.get("/api/permits/all", headers); 
          setPermits(permitsRes.data); 

          // 2. Fetch Assets
          const assetsRes = await axios.get("/api/assets", headers);
          setAssets(assetsRes.data);

          // 3. LEVEL 1: FETCH MAINTENANCE ALERTS
          try {
            const maintRes = await axios.get("/api/assets/maintenance/all", headers); 
            setMaintenanceDue(maintRes.data);
            setApiError(false);
          } catch (e) {
            console.warn("Backend route /api/assets/maintenance/all is missing!");
            setApiError(true);
          }

      } catch (err) { console.error("Dashboard Fetch Error:", err); } finally {
          setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  // --- ROBUST DATE LOGIC FOR ALARMS ---
  const today = new Date();
  today.setHours(0, 0, 0, 0); // Normalize to midnight

  // 1. Overdue (Due Date <= Today)
  const overdueMaintenance = maintenanceDue.filter(task => {
      if (!task.next_due_date) return false;
      const dueDate = new Date(task.next_due_date);
      dueDate.setHours(0, 0, 0, 0);
      return dueDate <= today && task.status !== 'Completed';
  });

  // 2. Upcoming (Today < Due Date <= Today + 15 Days)
  const upcomingLimit = new Date();
  upcomingLimit.setDate(today.getDate() + 15);
  upcomingLimit.setHours(23, 59, 59, 999);

  const upcomingMaintenance = maintenanceDue.filter(task => {
      if (!task.next_due_date) return false;
      const dueDate = new Date(task.next_due_date);
      dueDate.setHours(0, 0, 0, 0);
      // Strictly greater than today AND less than or equal to 15 days
      return dueDate > today && dueDate <= upcomingLimit && task.status !== 'Completed';
  });

  // B. Permit Alerts
  const openPermits = permits.filter(p => p.status === 'OPEN'); 
  const activePermits = permits.filter(p => p.status === 'APPROVED'); 
  const criticalPermits = permits.filter(p => p.priority === 'Critical' && p.status !== 'CLOSED');
  
  // C. Health Score
  const assetsInMaintenance = new Set(permits.filter(p => p.status === 'OPEN' || p.status === 'APPROVED').map(p => p.asset_id));
  const healthyCount = Math.max(0, assets.length - assetsInMaintenance.size);

  return (
    <div className="p-8 max-w-[1800px] mx-auto animate-in fade-in space-y-8">
      
      {/* --- BACKEND WARNING (If Route is Missing) --- */}
      {apiError && (
          <div className="bg-red-900/20 border border-red-500/50 p-4 rounded-xl flex items-center gap-3 text-red-400">
              <AlertTriangle size={20} />
              <div>
                  <h3 className="font-bold">Backend Connection Missing</h3>
                  <p className="text-xs text-gray-400">The dashboard cannot fetch maintenance alarms because the <code className="bg-black/50 px-1 rounded">/api/assets/maintenance/all</code> route is not set up on your server.</p>
              </div>
          </div>
      )}

      {/* --- LEVEL 1: ACTION CENTER (ALERTS) --- */}
      {(!apiError && (overdueMaintenance.length > 0 || upcomingMaintenance.length > 0 || openPermits.length > 0 || criticalPermits.length > 0)) && (
          <div className="bg-[#1a1a1a] border border-orange-500/30 rounded-2xl p-6 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-orange-500"></div>
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                  <Bell className="text-orange-500 animate-pulse" /> NOTIFICATIONS & ALERTS
              </h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* 1. Maintenance Alert (Red - Overdue) */}
                  {overdueMaintenance.length > 0 && (
                      <div className="bg-red-900/10 border border-red-500/20 p-4 rounded-xl flex flex-col gap-3">
                          <div className="flex items-start gap-3">
                              <Calendar className="text-red-400 mt-1" size={20}/>
                              <div>
                                  <div className="text-red-400 font-bold text-sm">Overdue Maintenance</div>
                                  <div className="text-2xl font-black text-white">{overdueMaintenance.length} <span className="text-xs font-normal text-gray-400">Assets</span></div>
                              </div>
                          </div>
                          <div className="mt-2 space-y-2 border-t border-red-500/20 pt-2 max-h-40 overflow-y-auto custom-scrollbar">
                              {overdueMaintenance.map(task => (
                                  <div key={task.id} className="bg-black/40 p-2 rounded border border-white/5 hover:bg-white/5 transition-colors">
                                      <div className="text-xs font-bold text-white flex justify-between items-center gap-2">
                                          <div className="flex items-center gap-2 truncate">
                                              <span className="text-cyan-400 font-mono px-1.5 py-0.5 bg-cyan-900/20 rounded border border-cyan-500/20 text-[10px]">
                                                  {task.tag_number || "N/A"}
                                              </span>
                                              <span className="truncate w-24">{task.asset_name || "Unknown"}</span>
                                          </div>
                                          <span className="text-red-400 font-mono text-[10px] shrink-0">{formatDisplayDate(task.next_due_date)}</span>
                                      </div>
                                      <div className="text-[10px] text-gray-400 flex items-center gap-1 mt-1 truncate">
                                          <Wrench size={10}/> {task.task_name}
                                      </div>
                                  </div>
                              ))}
                          </div>
                      </div>
                  )}

                  {/* 2. Upcoming Maintenance (Orange - 15 Days) - NEW SECTION */}
                  {upcomingMaintenance.length > 0 && (
                      <div className="bg-orange-900/10 border border-orange-500/20 p-4 rounded-xl flex flex-col gap-3">
                          <div className="flex items-start gap-3">
                              <Timer className="text-orange-400 mt-1" size={20}/>
                              <div>
                                  <div className="text-orange-400 font-bold text-sm">Upcoming (15 Days)</div>
                                  <div className="text-2xl font-black text-white">{upcomingMaintenance.length} <span className="text-xs font-normal text-gray-400">Scheduled</span></div>
                              </div>
                          </div>
                          <div className="mt-2 space-y-2 border-t border-orange-500/20 pt-2 max-h-40 overflow-y-auto custom-scrollbar">
                              {upcomingMaintenance.map(task => (
                                  <div key={task.id} className="bg-black/40 p-2 rounded border border-white/5 hover:bg-white/5 transition-colors">
                                      <div className="text-xs font-bold text-white flex justify-between items-center gap-2">
                                          <div className="flex items-center gap-2 truncate">
                                              <span className="text-cyan-400 font-mono px-1.5 py-0.5 bg-cyan-900/20 rounded border border-cyan-500/20 text-[10px]">
                                                  {task.tag_number || "N/A"}
                                              </span>
                                              <span className="truncate w-24">{task.asset_name || "Unknown"}</span>
                                          </div>
                                          <span className="text-orange-400 font-mono text-[10px] shrink-0">{formatDisplayDate(task.next_due_date)}</span>
                                      </div>
                                      <div className="text-[10px] text-gray-400 flex items-center gap-1 mt-1 truncate">
                                          <Clock size={10}/> {task.task_name}
                                      </div>
                                  </div>
                              ))}
                          </div>
                      </div>
                  )}

                  {/* Permit Approval Alert */}
                  {openPermits.length > 0 && (
                      <div className="bg-yellow-900/10 border border-yellow-500/20 p-4 rounded-xl flex flex-col gap-3">
                          <div className="flex items-start gap-3">
                              <Clock className="text-yellow-400 mt-1" size={20}/>
                              <div>
                                  <div className="text-yellow-400 font-bold text-sm">Permits Pending</div>
                                  <div className="text-2xl font-black text-white">{openPermits.length} <span className="text-xs font-normal text-gray-400">Requests</span></div>
                              </div>
                          </div>
                          <div className="text-[10px] text-gray-500 mt-auto pt-2 border-t border-yellow-500/20">
                              Requires safety clearance review.
                          </div>
                      </div>
                  )}

                  {/* Critical Safety Alert */}
                  {criticalPermits.length > 0 && (
                      <div className="bg-red-900/10 border border-red-500/20 p-4 rounded-xl flex flex-col gap-3">
                          <div className="flex items-start gap-3">
                              <AlertTriangle className="text-red-400 mt-1" size={20}/>
                              <div>
                                  <div className="text-red-400 font-bold text-sm">Critical Jobs</div>
                                  <div className="text-2xl font-black text-white">{criticalPermits.length} <span className="text-xs font-normal text-gray-400">Active</span></div>
                              </div>
                          </div>
                          <div className="text-[10px] text-gray-500 mt-auto pt-2 border-t border-red-500/20">
                              High-risk work currently in progress.
                          </div>
                      </div>
                  )}
              </div>
          </div>
      )}

      {/* --- STANDARD DASHBOARD HEADER --- */}
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">PLANT OVERVIEW</h1>
        <p className="text-gray-400 font-mono text-sm">LIVE STATUS MONITOR</p>
      </div>

      {/* KPI GRID */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-gradient-to-br from-green-500/10 to-transparent border border-green-500/20 p-6 rounded-2xl relative overflow-hidden group">
            <div className="absolute right-0 top-0 p-4 opacity-10 group-hover:opacity-20 transition-all"><HeartPulse size={100} className="text-green-500"/></div>
            <div className="flex justify-between items-start mb-4 relative z-10">
                <div className="p-3 bg-green-500/20 rounded-lg text-green-400"><CheckCircle2 size={24} /></div>
                <span className="text-4xl font-bold text-white">{healthyCount}</span>
            </div>
            <h3 className="text-gray-400 font-mono text-xs tracking-widest relative z-10">HEALTHY ASSETS</h3>
        </div>

        <div className="bg-gradient-to-br from-yellow-500/10 to-transparent border border-yellow-500/20 p-6 rounded-2xl">
            <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-yellow-500/20 rounded-lg text-yellow-400"><Clock size={24} /></div>
                <span className="text-4xl font-bold text-white">{openPermits.length}</span>
            </div>
            <h3 className="text-gray-400 font-mono text-xs tracking-widest">PENDING APPROVAL</h3>
        </div>

        <div className="bg-gradient-to-br from-blue-500/10 to-transparent border border-blue-500/20 p-6 rounded-2xl">
            <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-blue-500/20 rounded-lg text-blue-400"><Zap size={24} /></div>
                <span className="text-4xl font-bold text-white">{activePermits.length}</span>
            </div>
            <h3 className="text-gray-400 font-mono text-xs tracking-widest">WORK IN PROGRESS</h3>
        </div>

        <div className="bg-gradient-to-br from-red-500/10 to-transparent border border-red-500/20 p-6 rounded-2xl">
            <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-red-500/20 rounded-lg text-red-400"><AlertTriangle size={24} /></div>
                <span className="text-4xl font-bold text-white">{criticalPermits.length}</span>
            </div>
            <h3 className="text-gray-400 font-mono text-xs tracking-widest">CRITICAL ISSUES</h3>
        </div>
      </div>

      {/* LISTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-[#121212] border border-white/10 rounded-2xl p-6">
            <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2 border-b border-white/10 pb-4">
                <Activity className="text-yellow-400" /> PENDING APPROVAL
            </h3>
            <div className="space-y-3">
                {openPermits.length === 0 && <p className="text-gray-600 text-sm italic">No pending requests.</p>}
                {openPermits.map(permit => (
                    <div key={permit.id} className="bg-white/5 border border-white/5 p-4 rounded-xl flex justify-between items-center group hover:bg-white/10 transition-all">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-orange-400 font-mono font-bold text-xs">{permit.tag_number || "ASSET"}</span>
                                <span className="text-gray-500 text-[10px] uppercase">{permit.permit_type}</span>
                            </div>
                            <h4 className="font-bold text-gray-200 text-sm">{permit.description}</h4>
                        </div>
                        <span className="px-3 py-1 bg-yellow-500/10 text-yellow-500 border border-yellow-500/20 rounded text-[10px] font-bold">OPEN</span>
                    </div>
                ))}
            </div>
        </div>

        <div className="bg-[#121212] border border-white/10 rounded-2xl p-6">
            <h3 className="text-lg font-bold text-white mb-6 flex items-center gap-2 border-b border-white/10 pb-4">
                <Zap className="text-blue-400" /> WORK IN PROGRESS
            </h3>
            <div className="space-y-3">
                {activePermits.length === 0 && <p className="text-gray-600 text-sm italic">No work currently active.</p>}
                {activePermits.map(permit => (
                    <div key={permit.id} className="bg-blue-900/10 border border-blue-500/20 p-4 rounded-xl flex justify-between items-center">
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-blue-400 font-mono font-bold text-xs">{permit.tag_number || "ASSET"}</span>
                            </div>
                            <h4 className="font-bold text-gray-200 text-sm">{permit.description}</h4>
                            <p className="text-[10px] text-gray-500 mt-1">Receiver: {permit.receiver_name}</p>
                        </div>
                        <span className="px-3 py-1 bg-blue-500/20 text-blue-400 border border-blue-500/30 rounded text-[10px] font-bold animate-pulse">ACTIVE</span>
                    </div>
                ))}
            </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;