import { useState, useEffect } from "react";
import axios from "axios";
import { CheckCircle2, XCircle, ShieldAlert, User, FileText, Clock, AlertTriangle, Filter, X, Shield, Calendar, Lock, Flame, Activity, ArrowRight, CheckSquare } from "lucide-react";

const Permits = () => {
  const [permits, setPermits] = useState([]);
  const [filter, setFilter] = useState("OPEN"); 
  const [selectedPermit, setSelectedPermit] = useState(null);
  
  // Remark Modal State
  const [remarkPrompt, setRemarkPrompt] = useState(null);
  const [remarkText, setRemarkText] = useState("");

  // 1. GET CURRENT USER & PERMISSIONS
  const [user] = useState(() => JSON.parse(localStorage.getItem("user")) || { permissions: {} });
  const perms = user.permissions || {};
  const isSuper = user.role === 'SuperAdmin';

  // Permission Flags
  const canRequest = isSuper || perms.perm_request_permit;
  const canApproveSafety = isSuper || perms.perm_approve_safety; // <--- This fixes Sunil's issue
  const canStartWork = isSuper || perms.perm_start_work;

  useEffect(() => { fetchPermits(); }, []);

  const fetchPermits = async () => {
    try { 
        const res = await axios.get("http://localhost:5000/api/permits/all", {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
        });
        setPermits(res.data); 
    } catch (err) { console.error(err); }
  };

  // --- WORKFLOW HANDLERS ---
  const initiateStatusChange = (e, permitId, newStatus) => {
      e.stopPropagation();
      setRemarkPrompt({ id: permitId, status: newStatus });
      setRemarkText("");
  };

  const confirmStatusChange = async () => {
      if(!remarkText.trim()) return alert("Please enter a remark/reason.");
      
      try {
          await axios.put(`http://localhost:5000/api/permits/status/${remarkPrompt.id}`, 
            { status: remarkPrompt.status, remark: remarkText }, 
            { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
          );
          fetchPermits();
          setRemarkPrompt(null);
          setSelectedPermit(null);
      } catch (err) { alert("Error: " + err.message); }
  };

  // Filter Logic: Map DB Status to Tabs
  const filteredPermits = permits.filter(p => {
      if (filter === 'OPEN') return ['OPEN', 'SAFETY_PENDING'].includes(p.status);
      if (filter === 'APPROVED') return ['SAFETY_CLEARED', 'WORK_STARTED'].includes(p.status);
      return p.status === 'CLOSED';
  });

  const renderTags = (list, colorClass) => (
      <div className="flex flex-wrap gap-2 mt-2">
          {list && list.length > 0 ? list.map((item, i) => (
              <span key={i} className={`text-[10px] px-2 py-1 rounded border bg-${colorClass}-900/20 border-${colorClass}-500/30 text-${colorClass}-400 uppercase`}>
                  {item}
              </span>
          )) : <span className="text-gray-600 text-xs italic">None listed</span>}
      </div>
  );

  return (
    <div className="p-6 max-w-[1600px] mx-auto animate-in fade-in relative">
      <div className="flex justify-between items-end mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">WORK PERMITS (PTW)</h1>
          <p className="text-gray-400 text-sm mt-1">AUTHORIZATION & SAFETY CONTROL</p>
        </div>
        
        {/* TABS */}
        <div className="flex bg-[#121212] p-1 rounded-lg border border-white/10">
            {['OPEN', 'APPROVED', 'CLOSED'].map(status => (
                <button key={status} onClick={() => setFilter(status)} className={`px-6 py-2 rounded-md text-sm font-bold transition-all ${filter === status ? 'bg-blue-600 text-white shadow-lg' : 'text-gray-500 hover:text-white'}`}>
                    {status === 'OPEN' ? 'PENDING' : status === 'APPROVED' ? 'ACTIVE' : 'HISTORY'}
                </button>
            ))}
        </div>
      </div>

      {/* PERMIT LIST */}
      <div className="grid gap-4">
        {filteredPermits.map(permit => (
          <div key={permit.id} onClick={() => setSelectedPermit(permit)} className="bg-[#121212] border border-white/10 rounded-xl p-6 flex justify-between items-center hover:border-white/20 transition-all cursor-pointer group hover:bg-white/5">
            <div className="flex gap-6 items-center">
                <div className={`p-4 rounded-xl ${permit.priority === 'Critical' ? 'bg-red-500/20 text-red-500' : 'bg-blue-500/20 text-blue-500'}`}>
                    <FileText size={24}/>
                </div>
                <div>
                    <div className="flex items-center gap-3 mb-1">
                        <span className="text-orange-500 font-mono font-bold text-lg">{permit.tag_number || "Unknown Asset"}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${permit.status.includes('SAFETY') ? 'bg-yellow-500/20 text-yellow-400' : 'bg-white/10 text-gray-400'}`}>{permit.status.replace('_', ' ')}</span>
                    </div>
                    <h3 className="text-xl font-bold text-white mb-1 group-hover:text-blue-400 transition-colors">{permit.description}</h3>
                    <div className="flex gap-4 text-xs text-gray-500">
                        <span className="flex items-center gap-1"><User size={12}/> Rcvr: {permit.receiver_name}</span>
                        <span className="flex items-center gap-1"><Shield size={12}/> Dept: {permit.receiver_department || "General"}</span>
                    </div>
                </div>
            </div>

            {/* --- DYNAMIC ACTION BUTTONS (THE FIX) --- */}
            <div className="flex items-center gap-2">
                
                {/* 1. Request -> Send to Safety */}
                {permit.status === 'OPEN' && canRequest && (
                    <button onClick={(e) => initiateStatusChange(e, permit.id, 'SAFETY_PENDING')} className="bg-yellow-600 hover:bg-yellow-500 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-lg flex items-center gap-2">
                        REQUEST SAFETY <ArrowRight size={14}/>
                    </button>
                )}

                {/* 2. Safety Officer -> Grant Clearance */}
                {permit.status === 'SAFETY_PENDING' && canApproveSafety && (
                    <button onClick={(e) => initiateStatusChange(e, permit.id, 'SAFETY_CLEARED')} className="bg-green-600 hover:bg-green-500 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-lg flex items-center gap-2">
                        <Shield size={14}/> GRANT CLEARANCE
                    </button>
                )}

                {/* 3. Technician -> Start Work */}
                {permit.status === 'SAFETY_CLEARED' && canStartWork && (
                    <button onClick={(e) => initiateStatusChange(e, permit.id, 'WORK_STARTED')} className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-lg flex items-center gap-2">
                        <Activity size={14}/> START WORK
                    </button>
                )}

                {/* 4. Technician -> Close Permit */}
                {permit.status === 'WORK_STARTED' && canStartWork && (
                    <button onClick={(e) => initiateStatusChange(e, permit.id, 'CLOSED')} className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-lg flex items-center gap-2">
                        <CheckCircle2 size={14}/> COMPLETE JOB
                    </button>
                )}

                {/* Legacy Fallback: Close Approved Permits directly */}
                {permit.status === 'APPROVED' && canStartWork && (
                    <button onClick={(e) => initiateStatusChange(e, permit.id, 'CLOSED')} className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-lg text-xs font-bold shadow-lg">CLOSE</button>
                )}
            </div>
          </div>
        ))}
      </div>

      {/* --- REMARK MODAL --- */}
      {remarkPrompt && (
          <div className="fixed inset-0 bg-black/80 z-[60] flex items-center justify-center backdrop-blur-sm animate-in fade-in">
              <div className="bg-[#1a1a1a] p-6 rounded-xl border border-white/20 w-[400px] shadow-2xl">
                  <h3 className="text-white font-bold mb-2">Update Status to: <span className="text-cyan-400">{remarkPrompt.status}</span></h3>
                  <p className="text-xs text-gray-400 mb-4">Please add a remark or safety note for this action.</p>
                  <textarea className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white text-sm h-32 focus:border-cyan-500 outline-none" placeholder="Enter remarks here..." value={remarkText} onChange={e => setRemarkText(e.target.value)} autoFocus></textarea>
                  <div className="flex justify-end gap-2 mt-4">
                      <button onClick={() => setRemarkPrompt(null)} className="px-4 py-2 text-gray-400 hover:text-white">Cancel</button>
                      <button onClick={confirmStatusChange} className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 text-white rounded-lg font-bold shadow-lg">Confirm Update</button>
                  </div>
              </div>
          </div>
      )}

      {/* --- DETAIL MODAL (Restored Full Details) --- */}
      {selectedPermit && (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4 backdrop-blur-sm overflow-y-auto">
            <div className="bg-[#121212] w-full max-w-4xl rounded-2xl border border-white/10 shadow-2xl animate-in zoom-in-95 my-10">
                <div className="flex justify-between items-start p-8 border-b border-white/10 bg-white/5 rounded-t-2xl">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <span className={`px-3 py-1 rounded text-xs font-bold ${selectedPermit.priority === 'Critical' ? 'bg-red-500 text-black' : 'bg-blue-500 text-white'}`}>{selectedPermit.priority} PRIORITY</span>
                            <span className="text-gray-400 font-mono text-xs">ID: #{selectedPermit.id}</span>
                        </div>
                        <h2 className="text-3xl font-bold text-white mb-1">{selectedPermit.description}</h2>
                        <div className="text-xs text-gray-500 mt-2 bg-black/30 p-2 rounded border border-white/5 max-h-24 overflow-auto">
                            <strong>Audit Log:</strong>
                            <pre className="whitespace-pre-wrap font-sans mt-1 text-gray-400">{selectedPermit.remarks || "No remarks logged."}</pre>
                        </div>
                    </div>
                    <button onClick={() => setSelectedPermit(null)} className="p-2 hover:bg-white/10 rounded-full text-gray-400 hover:text-white"><X size={24}/></button>
                </div>

                <div className="p-8 space-y-8">
                    <div className="grid grid-cols-2 gap-4 bg-black/40 p-6 rounded-xl border border-white/5">
                        <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Valid From</label><div className="text-white flex items-center gap-2"><Calendar size={16} className="text-green-500"/> {new Date(selectedPermit.valid_from).toLocaleString()}</div></div>
                        <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Valid To</label><div className="text-white flex items-center gap-2"><Calendar size={16} className="text-red-500"/> {new Date(selectedPermit.valid_to).toLocaleString()}</div></div>
                        <div className="col-span-2 pt-4 border-t border-white/5"><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Workflow Departments</label><div className="text-white flex items-center gap-4"><span className="flex items-center gap-1 text-gray-300"><User size={14}/> Issuer: {selectedPermit.issuer_department || "Unknown"}</span> <ArrowRight size={14} className="text-gray-600"/> <span className="flex items-center gap-1 text-cyan-400 font-bold"><Shield size={14}/> Receiver: {selectedPermit.receiver_department || "General"}</span></div></div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div><h3 className="text-red-400 font-bold text-sm flex items-center gap-2 mb-3"><Flame size={16}/> IDENTIFIED HAZARDS</h3>{renderTags(selectedPermit.hazards, 'red')}</div>
                        <div><h3 className="text-green-400 font-bold text-sm flex items-center gap-2 mb-3"><Lock size={16}/> CONTROLS & ISOLATION</h3>{renderTags(selectedPermit.controls, 'green')}</div>
                        <div><h3 className="text-blue-400 font-bold text-sm flex items-center gap-2 mb-3"><Shield size={16}/> REQUIRED PPE</h3>{renderTags(selectedPermit.ppe, 'blue')}</div>
                        <div><h3 className="text-yellow-400 font-bold text-sm flex items-center gap-2 mb-3"><Activity size={16}/> NATURE OF WORK</h3>{renderTags(selectedPermit.nature_of_work, 'yellow')}</div>
                    </div>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default Permits;