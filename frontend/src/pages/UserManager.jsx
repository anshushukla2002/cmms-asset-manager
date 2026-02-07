import { useState, useEffect } from "react";
import axios from "axios";
import { Users, UserPlus, CheckSquare, Square, Lock, AlertTriangle, ShieldAlert, WifiOff } from "lucide-react";

const UserManager = () => {
  // Removed useNavigate to prevent Router Version Crashes
  const [view, setView] = useState("users");
  const [users, setUsers] = useState([]);
  const [error, setError] = useState(null); // To show errors on screen instead of crashing
  const [userForm, setUserForm] = useState({ username: "", password: "", full_name: "", role: "User", department: "" });

  const [currentUser] = useState(() => JSON.parse(localStorage.getItem("user")) || { role: "Guest", permissions: {} });

  const permissionCols = [
      { key: 'perm_add_assets', label: 'Add Assets' },
      { key: 'perm_import_assets', label: 'Import Excel' },
      { key: 'perm_upload_docs', label: 'Upload Docs' },
      { key: 'perm_manage_users', label: 'Manage Users' },
      { key: 'perm_request_permit', label: 'Request Permit' },
      { key: 'perm_approve_safety', label: 'Safety Clearance' },
      { key: 'perm_start_work', label: 'Start Work' }
  ];

  const getAuth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });

  // --- 1. SECURITY BOUNCER (Safe Version) ---
  useEffect(() => {
      const isSuper = currentUser.role === 'SuperAdmin';
      const isAdmin = currentUser.role === 'Admin';
      const canManage = currentUser.permissions?.perm_manage_users;

      // If not authorized, redirect safely
      if (!isSuper && !isAdmin && !canManage) {
          window.location.href = "/"; // Force reload to dashboard/home
      } else {
          fetchUsers();
      }
  }, [currentUser]);

  const fetchUsers = async () => {
      try {
          const res = await axios.get("http://localhost:5000/api/users", getAuth());
          // SAFETY CHECK: Ensure we received an Array
          if (Array.isArray(res.data)) {
              setUsers(res.data);
              setError(null);
          } else {
              console.error("Invalid Data:", res.data);
              setError("Server returned invalid data (Check Database connection).");
          }
      } catch (err) { 
          console.error(err);
          setError("Failed to load users. Is the Backend Server running?"); 
      }
  };

  const handleCreate = async (e) => {
      e.preventDefault();
      try {
          await axios.post("http://localhost:5000/api/users", userForm, getAuth());
          alert("User Created"); fetchUsers();
          setUserForm({ username: "", password: "", full_name: "", role: "User", department: "" });
      } catch (err) { alert("Error: " + (err.response?.data?.error || err.message)); }
  };

  const togglePermission = async (targetUser, key) => {
      // RULE: Only SuperAdmin and Admin can edit permissions
      if (currentUser.role !== 'SuperAdmin' && currentUser.role !== 'Admin') {
          alert("Access Denied: Only Administrators can edit permissions.");
          return;
      }
      if (targetUser.role === 'SuperAdmin') {
          alert("System Rule: SuperAdmin permissions cannot be modified.");
          return;
      }

      const newVal = !targetUser[key];
      // Optimistic Update
      const updatedUsers = users.map(u => u.id === targetUser.id ? { ...u, [key]: newVal } : u);
      setUsers(updatedUsers);

      try {
          const payload = {};
          permissionCols.forEach(col => payload[col.key] = (col.key === key ? newVal : targetUser[col.key]));
          payload.perm_view_all = true; 

          await axios.put(`http://localhost:5000/api/users/${targetUser.id}/permissions`, payload, getAuth());
      } catch (err) { 
          alert("Failed to save: " + (err.response?.data?.error || err.message)); 
          fetchUsers(); 
      }
  };

  // --- SAFE RENDER: If unauthorized, don't show the page content ---
  const isAuthorized = ['SuperAdmin', 'Admin'].includes(currentUser.role) || currentUser.permissions?.perm_manage_users;
  
  if (!isAuthorized) {
      return (
          <div className="flex h-screen items-center justify-center bg-black">
              <div className="text-center p-8 border border-red-500 rounded-2xl bg-red-900/10">
                  <ShieldAlert size={48} className="text-red-500 mx-auto mb-4"/>
                  <h1 className="text-2xl font-bold text-white mb-2">ACCESS DENIED</h1>
                  <p className="text-gray-400">You do not have permission to view this page.</p>
              </div>
          </div>
      );
  }

  return (
    <div className="p-8 max-w-[1800px] mx-auto animate-in fade-in">
      <div className="flex justify-between items-end mb-8 border-b border-white/10 pb-4">
        <h1 className="text-3xl font-bold text-white flex items-center gap-3"><Users className="text-cyan-400"/> USER MANAGER</h1>
        <div className="flex gap-2">
            <button onClick={() => setView("users")} className={`px-4 py-2 rounded font-bold text-sm ${view === 'users' ? 'bg-cyan-600 text-white' : 'bg-white/10 text-gray-400'}`}>USER LIST</button>
            <button onClick={() => setView("matrix")} className={`px-4 py-2 rounded font-bold text-sm ${view === 'matrix' ? 'bg-purple-600 text-white' : 'bg-white/10 text-gray-400'}`}>PERMISSION MATRIX</button>
        </div>
      </div>

      {/* ERROR DISPLAY (Prevents White Screen) */}
      {error && (
          <div className="bg-red-500/10 border border-red-500 text-red-200 p-4 rounded-xl mb-6 flex items-center gap-3">
              <WifiOff size={24}/>
              <div>
                  <h3 className="font-bold">Connection Error</h3>
                  <p className="text-sm">{error}</p>
              </div>
          </div>
      )}

      {view === "users" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="bg-[#121212] border border-white/10 rounded-2xl p-6 h-fit">
                <h2 className="text-xl font-bold text-white mb-4"><UserPlus className="inline mr-2 text-green-400"/> ADD USER</h2>
                <form onSubmit={handleCreate} className="space-y-4">
                    <input className="w-full bg-[#1a1a1a] border border-white/10 rounded p-3 text-white" placeholder="Full Name" required value={userForm.full_name} onChange={e=>setUserForm({...userForm, full_name: e.target.value})}/>
                    <input className="w-full bg-[#1a1a1a] border border-white/10 rounded p-3 text-white" placeholder="Username" required value={userForm.username} onChange={e=>setUserForm({...userForm, username: e.target.value})}/>
                    <input className="w-full bg-[#1a1a1a] border border-white/10 rounded p-3 text-white" type="password" placeholder="Password" required value={userForm.password} onChange={e=>setUserForm({...userForm, password: e.target.value})}/>
                    <input className="w-full bg-[#1a1a1a] border border-white/10 rounded p-3 text-white" placeholder="Role (e.g. Safety Officer)" required value={userForm.role} onChange={e=>setUserForm({...userForm, role: e.target.value})}/>
                    <input className="w-full bg-[#1a1a1a] border border-white/10 rounded p-3 text-white" placeholder="Department" required value={userForm.department} onChange={e=>setUserForm({...userForm, department: e.target.value})}/>
                    <button className="w-full bg-green-600 text-white font-bold py-3 rounded hover:bg-green-500">CREATE USER</button>
                </form>
            </div>
            <div className="lg:col-span-2 bg-[#121212] border border-white/10 rounded-2xl p-6">
                <table className="w-full text-left text-sm text-gray-300">
                    <thead className="text-xs text-gray-500 uppercase border-b border-white/10"><tr><th className="p-3">Name</th><th className="p-3">Role</th><th className="p-3">Dept</th></tr></thead>
                    <tbody>
                        {users.length === 0 && <tr><td colSpan="3" className="p-4 text-center text-gray-500 italic">No users found or loading...</td></tr>}
                        {users.map(u => (<tr key={u.id} className="border-b border-white/5"><td className="p-3 font-bold">{u.full_name}</td><td className="p-3">{u.role}</td><td className="p-3">{u.department}</td></tr>))}
                    </tbody>
                </table>
            </div>
        </div>
      )}

      {view === "matrix" && (
          <div className="bg-[#121212] border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
              <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                      <thead className="bg-[#1a1a1a] text-xs text-gray-400 uppercase font-bold sticky top-0 z-10">
                          <tr>
                              <th className="p-4 border-b border-r border-white/10 sticky left-0 bg-[#1a1a1a] min-w-[200px] z-20">USER</th>
                              {permissionCols.map(p => (<th key={p.key} className="p-4 border-b border-white/10 text-center min-w-[120px]">{p.label}</th>))}
                          </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                          {users.map(u => {
                              const isSuperTarget = u.role === 'SuperAdmin';
                              return (
                                <tr key={u.id} className="hover:bg-white/5 transition-colors">
                                    <td className="p-4 border-r border-white/10 sticky left-0 bg-[#121212] font-medium text-white shadow-[2px_0_5px_rgba(0,0,0,0.5)]">
                                        <div>{u.full_name}</div>
                                        <div className="text-xs text-cyan-400 font-mono flex items-center gap-1">
                                            {u.role} {isSuperTarget && <Lock size={10} className="text-yellow-500"/>}
                                        </div>
                                    </td>
                                    {permissionCols.map(p => (
                                        <td key={p.key} className="p-4 text-center">
                                            <button 
                                                onClick={() => togglePermission(u, p.key)} 
                                                disabled={isSuperTarget}
                                                className={`p-2 rounded transition-all ${
                                                    (isSuperTarget || u[p.key]) 
                                                    ? 'bg-green-500/20 text-green-400' 
                                                    : 'bg-white/5 text-gray-600'
                                                } ${isSuperTarget ? 'cursor-not-allowed opacity-80' : 'hover:bg-white/10'}`}
                                            >
                                                {(isSuperTarget || u[p.key]) ? <CheckSquare size={20}/> : <Square size={20}/>}
                                            </button>
                                        </td>
                                    ))}
                                </tr>
                              );
                          })}
                      </tbody>
                  </table>
              </div>
          </div>
      )}
    </div>
  );
};

export default UserManager;