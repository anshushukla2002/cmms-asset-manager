import { useState, useEffect } from "react";
import axios from "axios";
import { Activity, Clock, AlertTriangle, CheckCircle2, HeartPulse, Zap, ArrowRight } from "lucide-react";

const Dashboard = () => {
  const [permits, setPermits] = useState([]);
  const [assets, setAssets] = useState([]);

  useEffect(() => {
    const fetchData = async () => {
      try { 
          const token = localStorage.getItem("token");
          const headers = { headers: { Authorization: `Bearer ${token}` } };

          // 1. Fetch Permits
          const permitsRes = await axios.get("http://localhost:5000/api/permits/all", headers); 
          setPermits(permitsRes.data); 

          // 2. Fetch Assets (Fixed URL: Changed from '/all' to '/')
          const assetsRes = await axios.get("http://localhost:5000/api/assets", headers);
          setAssets(assetsRes.data);

      } catch (err) { console.error("Dashboard Fetch Error:", err); }
    };
    fetchData();
  }, []);

  // --- STATS CALCULATION ---
  const openPermits = permits.filter(p => p.status === 'OPEN'); // Pending
  const activePermits = permits.filter(p => p.status === 'APPROVED'); // In Progress
  const criticalPermits = permits.filter(p => p.priority === 'Critical' && p.status !== 'CLOSED');
  
  // Calculate Healthy Assets: Total Assets - Assets currently in maintenance
  const assetsInMaintenance = new Set(
      permits.filter(p => p.status === 'OPEN' || p.status === 'APPROVED').map(p => p.asset_id)
  );
  // Ensure we don't get negative numbers if DB is out of sync
  const healthyCount = Math.max(0, assets.length - assetsInMaintenance.size);

  return (
    <div className="p-8 max-w-[1800px] mx-auto animate-in fade-in">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">PLANT OVERVIEW</h1>
        <p className="text-gray-400 font-mono text-sm">LIVE STATUS MONITOR</p>
      </div>

      {/* KPI GRID */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        
        {/* 1. HEALTHY ASSETS (Visible Now) */}
        <div className="bg-gradient-to-br from-green-500/10 to-transparent border border-green-500/20 p-6 rounded-2xl relative overflow-hidden group">
          <div className="absolute right-0 top-0 p-4 opacity-10 group-hover:opacity-20 transition-all"><HeartPulse size={100} className="text-green-500"/></div>
          <div className="flex justify-between items-start mb-4 relative z-10">
            <div className="p-3 bg-green-500/20 rounded-lg text-green-400"><CheckCircle2 size={24} /></div>
            <span className="text-4xl font-bold text-white">{healthyCount}</span>
          </div>
          <h3 className="text-gray-400 font-mono text-xs tracking-widest relative z-10">HEALTHY ASSETS</h3>
        </div>

        {/* 2. OPEN REQUESTS */}
        <div className="bg-gradient-to-br from-yellow-500/10 to-transparent border border-yellow-500/20 p-6 rounded-2xl">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-yellow-500/20 rounded-lg text-yellow-400"><Clock size={24} /></div>
            <span className="text-4xl font-bold text-white">{openPermits.length}</span>
          </div>
          <h3 className="text-gray-400 font-mono text-xs tracking-widest">PENDING APPROVAL</h3>
        </div>

        {/* 3. WORK IN PROGRESS */}
        <div className="bg-gradient-to-br from-blue-500/10 to-transparent border border-blue-500/20 p-6 rounded-2xl">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-blue-500/20 rounded-lg text-blue-400"><Zap size={24} /></div>
            <span className="text-4xl font-bold text-white">{activePermits.length}</span>
          </div>
          <h3 className="text-gray-400 font-mono text-xs tracking-widest">WORK IN PROGRESS</h3>
        </div>

        {/* 4. CRITICAL */}
        <div className="bg-gradient-to-br from-red-500/10 to-transparent border border-red-500/20 p-6 rounded-2xl">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-red-500/20 rounded-lg text-red-400"><AlertTriangle size={24} /></div>
            <span className="text-4xl font-bold text-white">{criticalPermits.length}</span>
          </div>
          <h3 className="text-gray-400 font-mono text-xs tracking-widest">CRITICAL ISSUES</h3>
        </div>
      </div>

      {/* ACTIVE PERMITS LIST */}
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