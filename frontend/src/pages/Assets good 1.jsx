import { useState, useEffect } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { Database, Search, Plus, FileSpreadsheet, X, Check, ArrowRight, Settings, Upload, Trash2, FileText, Download, ChevronRight, Activity, Layers, Tag, MapPin, Briefcase, Edit2, Table, CheckSquare, Square, RefreshCcw, AlertTriangle, Loader2, Link, BookOpen, Eye, Shield, Flame, Zap, HardHat, AlertOctagon, Lock, Clock, User, Box, FlaskConical } from "lucide-react";

const Assets = () => {
  const [assets, setAssets] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedAsset, setSelectedAsset] = useState(null);
  
  // --- DOCS STATE ---
  const [docs, setDocs] = useState([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);

  // --- PERMITS STATE ---
  const [permits, setPermits] = useState([]);
  const [isLoadingPermits, setIsLoadingPermits] = useState(false);
  const [isPermitModalOpen, setPermitModalOpen] = useState(false);
  
  const [permitForm, setPermitForm] = useState({
      description: "", receiver_name: "", priority: "Medium",
      valid_from: "", valid_to: "",
      nature_of_work: [], hazards: [], controls: [], ppe: []
  });
  const [otherPPE, setOtherPPE] = useState("");
  const [showOtherPPE, setShowOtherPPE] = useState(false);

  const [user] = useState(() => JSON.parse(localStorage.getItem("user")) || { username: "User", full_name: "Unknown" });

  // --- LIBRARY & PREVIEW STATES ---
  const [isLibraryOpen, setLibraryOpen] = useState(false);
  const [libraryDocs, setLibraryDocs] = useState([]);
  const [librarySearch, setLibrarySearch] = useState("");
  const [previewDoc, setPreviewDoc] = useState(null);

  // --- DYNAMIC LISTS ---
  const [categoryList, setCategoryList] = useState(["Motor", "Pump", "Sensor", "Valve", "PLC", "VFD", "Gearbox", "Fan"]);
  const [deptList, setDeptList] = useState(["Electrical", "Mechanical", "Instrumentation", "Safety", "Production", "Civil"]);

  // --- IMPORT STUDIO STATES ---
  const [isImportMode, setImportMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [excelData, setExcelData] = useState([]); 
  const [excelHeaders, setExcelHeaders] = useState([]);
  const [selectedRowIndices, setSelectedRowIndices] = useState({}); 
  const [fieldConfig, setFieldConfig] = useState({ name: { mode: 'COLUMN', value: '' }, tag_number: { mode: 'COLUMN', value: '' }, serial_number: { mode: 'COLUMN', value: '' }, model: { mode: 'COLUMN', value: '' }, category: { mode: 'FIXED', value: 'General' }, department: { mode: 'FIXED', value: user.department || '' }, section: { mode: 'COLUMN', value: '' }, sub_section: { mode: 'COLUMN', value: '' }, location: { mode: 'COLUMN', value: '' } });
  const [importCustomValues, setImportCustomValues] = useState({ category: "", department: "" });
  const [specMapping, setSpecMapping] = useState({});
  const [globalSpecs, setGlobalSpecs] = useState([{ key: "", value: "" }]);

  // --- MANUAL CREATE STATES ---
  const [isCreateOpen, setCreateOpen] = useState(false);
  const [newAsset, setNewAsset] = useState({ name: "", model: "", tag_number: "", serial_number: "", department: "", location: "", category: "", section: "", sub_section: "" });
  const [customCategory, setCustomCategory] = useState("");
  const [customDept, setCustomDept] = useState("");
  const [manualSpecs, setManualSpecs] = useState([{ key: "", value: "" }]);

  const canEdit = (dept) => {
    if (!user.role) return false;
    if (['SuperAdmin', 'Unit Head', 'General Manager', 'Admin', 'Administrator'].includes(user.role)) return true;
    if (['HOD', 'Safety HOD'].includes(user.role) && user.department === dept) return true;
    return false;
  };
  const canCreate = canEdit(user.department);
  const showDeptField = ['SuperAdmin', 'Unit Head', 'Admin', 'Administrator'].includes(user.role);
  const getAuth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });

  useEffect(() => { fetchAssets(); }, []);

  // --- AUTO-FETCH ON SELECT ---
  useEffect(() => {
    if (selectedAsset) {
      setDocs([]); 
      setPermits([]); 
      fetchDocs(selectedAsset.id); 
      fetchPermits(selectedAsset.id);
    }
  }, [selectedAsset]);

  const fetchAssets = async () => {
    const token = localStorage.getItem("token"); if(!token) return;
    try {
      const res = await axios.get("http://localhost:5000/api/assets", { headers: { Authorization: `Bearer ${token}` }});
      setAssets(res.data);
      setCategoryList([...new Set([...categoryList, ...res.data.map(a => a.category).filter(Boolean)])].sort());
      setDeptList([...new Set([...deptList, ...res.data.map(a => a.department).filter(Boolean)])].sort());
    } catch (err) { console.error(err); }
  };

  const fetchDocs = async (assetId) => {
    setIsLoadingDocs(true);
    try { const res = await axios.get(`http://localhost:5000/api/assets/${assetId}/documents?t=${new Date().getTime()}`, getAuth()); setDocs(res.data); } catch(err) { console.error(err); } finally { setIsLoadingDocs(false); }
  };

  const fetchPermits = async (assetId) => {
      setIsLoadingPermits(true);
      try { const res = await axios.get(`http://localhost:5000/api/permits/asset/${assetId}`, getAuth()); setPermits(res.data); } 
      catch (err) { console.error(err); } finally { setIsLoadingPermits(false); }
  };

  const handleTogglePermitArray = (field, value) => {
      setPermitForm(prev => {
          const arr = prev[field];
          return { ...prev, [field]: arr.includes(value) ? arr.filter(i => i !== value) : [...arr, value] };
      });
  };

  const handleIssuePermit = async (e) => {
      e.preventDefault();
      // Date Validation
      const now = new Date();
      const start = new Date(permitForm.valid_from);
      const end = new Date(permitForm.valid_to);
      if (start < now) { alert("Invalid Date: 'Valid From' cannot be in the past."); return; }
      if (end <= start) { alert("Invalid Date: 'Valid To' must be later than 'Valid From'."); return; }

      // Other PPE Logic
      let finalPPE = [...permitForm.ppe];
      if(showOtherPPE && otherPPE.trim() !== "") { finalPPE.push(otherPPE.trim()); }

      try {
          await axios.post("http://localhost:5000/api/permits", { ...permitForm, ppe: finalPPE, asset_id: selectedAsset.id }, getAuth());
          setPermitModalOpen(false); fetchPermits(selectedAsset.id); 
          setPermitForm({ description: "", receiver_name: "", priority: "Medium", valid_from: "", valid_to: "", nature_of_work: [], hazards: [], controls: [], ppe: [] });
          setOtherPPE(""); setShowOtherPPE(false);
          alert("Permit Requested Successfully");
      } catch (err) { alert("Permit Request Failed: " + (err.response?.data?.error || err.message)); }
  };

  const handleClosePermit = async (permitId) => {
      if(!window.confirm("Close this permit?")) return;
      try { await axios.put(`http://localhost:5000/api/permits/${permitId}/close`, {}, getAuth()); fetchPermits(selectedAsset.id); } 
      catch(err) { alert("Failed to close"); }
  }

  // --- ACTIONS ---
  const fetchLibrary = async () => { try { const res = await axios.get("http://localhost:5000/api/assets/documents/library/all", getAuth()); setLibraryDocs(res.data); setLibraryOpen(true); } catch(err) { alert("Failed to load library."); } };
  const handleLinkFile = async (sourceDoc) => { try { await axios.post(`http://localhost:5000/api/assets/${selectedAsset.id}/documents/link`, { source_doc_id: sourceDoc.id }, getAuth()); setLibraryOpen(false); fetchDocs(selectedAsset.id); } catch(err) { alert("Failed to link file"); } };
  const handleViewDoc = async (doc) => { try { const response = await axios.get(`http://localhost:5000/api/assets/documents/${doc.id}/download`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }, responseType: 'blob' }); const url = window.URL.createObjectURL(new Blob([response.data], { type: response.headers['content-type'] })); const ext = doc.file_type.toLowerCase(); if (['pdf', 'jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) { setPreviewDoc({ url, type: ext, name: doc.file_name }); } else { const link = document.createElement('a'); link.href = url; link.setAttribute('download', doc.file_name); document.body.appendChild(link); link.click(); } } catch (err) { alert("Failed to load file."); } };
  const handleAssetClick = (asset) => { setSelectedAsset(asset); };
  
  const handleUploadDoc = async (e) => { const file = e.target.files[0]; if (!file) return; const formData = new FormData(); formData.append("file", file); try { await axios.post(`http://localhost:5000/api/assets/${selectedAsset.id}/documents`, formData, { headers: { ...getAuth().headers, "Content-Type": "multipart/form-data" }}); fetchDocs(selectedAsset.id); } catch (err) { alert("Upload Failed"); } };
  const handleDeleteDoc = async (docId) => { if(window.confirm("Delete file?")) { try { await axios.delete(`http://localhost:5000/api/assets/documents/${docId}`, getAuth()); fetchDocs(selectedAsset.id); } catch(err){ alert("Failed"); }}};
  const handleDeleteAsset = async (id) => { if(window.confirm("Delete Asset?")) { try { await axios.delete(`http://localhost:5000/api/assets/${id}`, getAuth()); fetchAssets(); setSelectedAsset(null); } catch(err) { alert("Failed"); }}};

  // --- IMPORT LOGIC ---
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = null; 

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(ws, { defval: "" });
      
      if (data.length > 0) {
        const headers = Object.keys(data[0]);
        setExcelHeaders(headers);
        setExcelData(data);
        const allRows = {};
        data.forEach((_, idx) => allRows[idx] = true);
        setSelectedRowIndices(allRows);

        const newConfig = { ...fieldConfig };
        const guess = (keywords) => headers.find(h => keywords.some(k => h.toLowerCase().includes(k)));

        if (guess(["equipment desc", "name", "description"])) newConfig.name = { mode: 'COLUMN', value: guess(["equipment desc", "name", "description"]) };
        if (guess(["tag no", "tag id", "tag"])) newConfig.tag_number = { mode: 'COLUMN', value: guess(["tag no", "tag id", "tag"]) };
        setFieldConfig(newConfig);

        // Tech Specs Detection
        const mappedCols = Object.values(newConfig).filter(c => c.mode === 'COLUMN').map(c => c.value);
        const available = headers.filter(h => !mappedCols.includes(h));
        const initialSpecs = {};
        available.forEach(h => {
             let target = h;
             if(h.toLowerCase().includes("power rating")) target = "Power";
             if(h.toLowerCase().includes("rpm")) target = "Speed (RPM)";
             const lower = h.toLowerCase();
             const isTech = lower.includes("power") || lower.includes("volt") || lower.includes("amp") || lower.includes("rpm") || lower.includes("bearing") || lower.includes("frame");
             initialSpecs[h] = { included: isTech, targetName: target };
        });
        setSpecMapping(initialSpecs);
        setImportMode(true);
      }
    };
    reader.readAsBinaryString(file);
  };

  const updateConfig = (field, mode, value) => setFieldConfig(prev => ({ ...prev, [field]: { mode, value } }));
  const toggleSpec = (header) => setSpecMapping(prev => ({ ...prev, [header]: { ...prev[header], included: !prev[header].included } }));
  const updateSpecTargetName = (header, newName) => setSpecMapping(prev => ({ ...prev, [header]: { ...prev[header], targetName: newName } }));
  const addGlobalSpec = () => setGlobalSpecs([...globalSpecs, { key: "", value: "" }]);
  const updateGlobalSpec = (idx, field, val) => { const copy = [...globalSpecs]; copy[idx][field] = val; setGlobalSpecs(copy); };
  const toggleRowSelection = (idx) => setSelectedRowIndices(prev => ({ ...prev, [idx]: !prev[idx] }));
  const toggleAllRows = () => { const allSelected = Object.keys(selectedRowIndices).length === excelData.length; if (allSelected) setSelectedRowIndices({}); else { const all = {}; excelData.forEach((_, i) => all[i] = true); setSelectedRowIndices(all); } };
  
  const executeImport = async () => {
      setIsSubmitting(true);
      try {
          const getVal = (f, r) => {
              const config = fieldConfig[f];
              if (config.mode === 'COLUMN') return r[config.value];
              if (config.mode === 'FIXED') {
                  return config.value === 'OTHER' ? importCustomValues[f] : config.value;
              }
              return "";
          };

          const assetsToImport = excelData.filter((_, i) => selectedRowIndices[i]).map(row => ({
              name: getVal('name', row), tag_number: getVal('tag_number', row), 
              department: getVal('department', row), category: getVal('category', row), 
              serial_number: getVal('serial_number', row), model: getVal('model', row), 
              section: getVal('section', row), sub_section: getVal('sub_section', row), 
              location: getVal('location', row), specs: {} 
          }));
          await axios.post("http://localhost:5000/api/assets/batch", { assets: assetsToImport }, getAuth());
          alert("Import Success"); setImportMode(false); fetchAssets();
      } catch (err) { alert("Import Error"); } finally { setIsSubmitting(false); }
  };

  // --- FIXED: MANUAL CREATE SUBMIT (RENAMED TO MATCH JSX) ---
  const handleCreate = async (e) => { 
    e.preventDefault(); 
    try { 
        await axios.post("http://localhost:5000/api/assets", { ...newAsset, department: newAsset.department === "OTHER" ? customDept : newAsset.department, category: newAsset.category === "OTHER" ? customCategory : newAsset.category }, getAuth()); 
        setCreateOpen(false); fetchAssets(); 
    } catch(err) { alert(err.response?.data?.error); } 
  };
  
  const addSpecRow = () => setManualSpecs([...manualSpecs, { key: "", value: "" }]);
  const updateSpecRow = (index, field, val) => { const newSpecs = [...manualSpecs]; newSpecs[index][field] = val; setManualSpecs(newSpecs); };

  // --- CONFIG ROW COMPONENT (RESTORED) ---
  const ConfigRow = ({ label, field, options, isDropdown }) => {
      const conf = fieldConfig[field];
      if (!conf) return null;
      return (
          <div className="flex flex-col gap-1 mb-3">
              <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold text-gray-400 uppercase">{label}</span>
                  <div className="flex bg-black/40 rounded border border-white/10 p-0.5 scale-90 origin-right">
                      <button onClick={() => updateConfig(field, 'COLUMN', '')} className={`text-[9px] px-2 py-0.5 rounded ${conf.mode === 'COLUMN' ? 'bg-cyan-600 text-white' : 'text-gray-500 hover:text-white'}`}>Excel</button>
                      <button onClick={() => updateConfig(field, 'FIXED', '')} className={`text-[9px] px-2 py-0.5 rounded ${conf.mode === 'FIXED' ? 'bg-purple-600 text-white' : 'text-gray-500 hover:text-white'}`}>Manual</button>
                  </div>
              </div>
              {conf.mode === 'COLUMN' ? (
                  <select className="w-full bg-[#1a1a1a] border border-white/10 rounded p-1.5 text-xs text-cyan-400 outline-none focus:border-cyan-500" value={conf.value} onChange={e => updateConfig(field, 'COLUMN', e.target.value)}>
                      <option className="bg-[#1a1a1a] text-gray-500" value="">(Select Column)</option>
                      {excelHeaders.map(h => <option key={h} className="bg-[#1a1a1a] text-white" value={h}>{h}</option>)}
                  </select>
              ) : (
                  <div className="space-y-2">
                      {isDropdown ? (
                        <select className="w-full bg-[#1a1a1a] border border-white/10 rounded p-1.5 text-xs text-purple-400 outline-none focus:border-purple-500" value={conf.value} onChange={e => updateConfig(field, 'FIXED', e.target.value)}>
                            <option className="bg-[#1a1a1a] text-gray-500" value="">(Select Fixed Value)</option>
                            {options.map(o => <option key={o} className="bg-[#1a1a1a] text-white" value={o}>{o}</option>)}
                            <option value="OTHER" className="bg-[#1a1a1a] text-yellow-400 font-bold">+ OTHER (NEW)</option>
                        </select>
                      ) : (
                        <input className="w-full bg-[#1a1a1a] border border-white/10 rounded p-1.5 text-xs text-purple-400 outline-none focus:border-purple-500" placeholder={`Fixed ${label}...`} value={conf.value} onChange={e => updateConfig(field, 'FIXED', e.target.value)} />
                      )}
                      {isDropdown && conf.value === 'OTHER' && (
                          <input className="w-full bg-yellow-900/20 border border-yellow-500/50 p-2 rounded text-yellow-200 text-xs animate-in fade-in outline-none" placeholder={`Type new ${label}...`} value={importCustomValues[field] || ""} onChange={e => setImportCustomValues(prev => ({...prev, [field]: e.target.value}))} required />
                      )}
                  </div>
              )}
          </div>
      );
  };

  const CheckOption = ({ label, field, colorClass, icon: Icon }) => (
      <div onClick={() => handleTogglePermitArray(field, label)} className={`cursor-pointer flex items-center gap-2 p-3 rounded-lg border transition-all ${permitForm[field].includes(label) ? `bg-${colorClass}-900/40 border-${colorClass}-500 text-white` : 'bg-[#0f0f0f] border-white/5 text-gray-400 hover:border-white/20'}`}>
          {permitForm[field].includes(label) ? <CheckSquare size={18} className={`text-${colorClass}-400`}/> : <Square size={18}/>}
          <div className="flex items-center gap-2">
             {Icon && <Icon size={14} className={permitForm[field].includes(label) ? `text-${colorClass}-400` : "opacity-50"} />}
             <span className="text-xs font-bold uppercase tracking-wide">{label}</span>
          </div>
      </div>
  );

  return (
    <div className="p-6 max-w-[1800px] mx-auto animate-in fade-in h-[calc(100vh-80px)] flex flex-col">
      <div className="flex justify-between items-center mb-6"><div><h1 className="text-3xl font-bold text-white tracking-tight">ASSET DATABASE</h1></div><div className="flex gap-3">{canCreate && (<><label className="flex items-center gap-2 px-4 py-2 bg-green-600/20 text-green-400 border border-green-500/30 rounded-lg hover:bg-green-600/30 transition-all font-bold text-sm cursor-pointer shadow-lg shadow-green-900/20"><FileSpreadsheet size={18}/> IMPORT FROM EXCEL<input type="file" hidden accept=".xlsx" onChange={handleFileUpload} /></label><button onClick={() => setCreateOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-cyan-600 text-white rounded-lg"><Plus size={18}/> NEW ASSET</button></>)}</div></div>
      <div className="bg-[#121212] border border-white/10 rounded-xl p-3 mb-4 flex items-center gap-3 w-full max-w-2xl"><Search className="text-gray-500" size={20}/><input className="bg-transparent text-white w-full outline-none placeholder-gray-600 text-sm" placeholder="Search..." value={search} onChange={e => setSearch(e.target.value)} /></div>
      <div className="flex-1 bg-[#0a0a0a] border border-white/10 rounded-2xl overflow-hidden shadow-2xl relative"><div className="overflow-auto h-full"><table className="w-full text-left border-collapse"><thead className="sticky top-0 bg-[#1a1a1a] z-10 shadow-sm"><tr className="text-xs text-gray-500 uppercase font-bold border-b border-white/10"><th className="p-4 w-12"></th><th className="p-4">Tag No (Unique)</th><th className="p-4">Description</th><th className="p-4">Section</th><th className="p-4">Department</th><th className="p-4">Category</th></tr></thead><tbody className="text-sm text-gray-300">{assets.filter(a => a.name.toLowerCase().includes(search.toLowerCase()) || a.tag_number?.toLowerCase().includes(search.toLowerCase()) || (a.section && a.section.toLowerCase().includes(search.toLowerCase()))).map(a => (<tr key={a.id} onClick={() => setSelectedAsset(a)} className="border-b border-white/5 hover:bg-white/5 cursor-pointer transition-colors group"><td className="p-4"><div className="w-2 h-2 rounded-full bg-gray-600 group-hover:bg-cyan-400 transition-colors"></div></td><td className="p-4 font-mono text-cyan-400">{a.tag_number || "N/A"}</td><td className="p-4"><div className="font-bold text-white">{a.name}</div><div className="text-xs text-gray-500">{a.model}</div></td><td className="p-4"><div className="text-white">{a.section}</div><div className="text-xs text-gray-500">{a.sub_section}</div></td><td className="p-4"><span className="bg-white/10 px-2 py-1 rounded text-xs">{a.department}</span></td><td className="p-4"><span className="text-xs border border-white/10 px-2 py-1 rounded text-gray-400">{a.category || "General"}</span></td></tr>))}</tbody></table></div></div>
      
      {selectedAsset && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm" onClick={() => setSelectedAsset(null)}/>
          <div className="fixed top-0 right-0 h-full w-[600px] bg-[#121212] border-l border-white/10 z-[60] p-8 shadow-2xl overflow-auto animate-in slide-in-from-right duration-300">
            <div className="flex justify-between items-start mb-6"><div><h2 className="text-2xl font-bold text-white">{selectedAsset.name}</h2><div className="text-cyan-400 font-mono text-sm">{selectedAsset.tag_number}</div></div><button onClick={() => setSelectedAsset(null)} className="p-2 bg-white/5 rounded-full hover:bg-white/20"><X size={20}/></button></div>
            <div className="grid grid-cols-2 gap-4 mb-6"><div className="bg-white/5 p-3 rounded border border-white/10"><div className="text-xs text-gray-500">Department</div><div className="text-white">{selectedAsset.department}</div></div><div className="bg-white/5 p-3 rounded border border-white/10"><div className="text-xs text-gray-500">Section</div><div className="text-white">{selectedAsset.section}</div></div><div className="bg-white/5 p-3 rounded border border-white/10"><div className="text-xs text-gray-500">Sub-Section</div><div className="text-white">{selectedAsset.sub_section}</div></div><div className="bg-white/5 p-3 rounded border border-white/10"><div className="text-xs text-gray-500">Make/Model</div><div className="text-white">{selectedAsset.model}</div></div><div className="bg-white/5 p-3 rounded border border-white/10"><div className="text-xs text-gray-500">Serial No (Mfg)</div><div className="text-white">{selectedAsset.serial_number}</div></div></div>
            {selectedAsset.specs && Object.keys(selectedAsset.specs).length > 0 && (<div className="mb-8"><h3 className="font-bold text-white mb-2 flex items-center gap-2 border-b border-white/10 pb-2"><Settings size={16} className="text-purple-400"/> TECHNICAL SPECS</h3><div className="grid grid-cols-2 gap-2">{Object.entries(selectedAsset.specs).map(([key, val]) => (<div key={key} className="flex justify-between items-center bg-black/40 p-2 rounded border border-white/5"><span className="text-xs text-gray-500 uppercase">{key}</span><span className="text-sm text-cyan-400 font-mono text-right">{val}</span></div>))}</div></div>)}
            {canEdit(selectedAsset.department) && (<button onClick={() => handleDeleteAsset(selectedAsset.id)} className="w-full py-2 bg-red-600/10 text-red-500 border border-red-500/30 rounded mb-8 hover:bg-red-600/20"><Trash2 size={16} className="inline mr-2"/> DELETE ASSET</button>)}
            
            <h3 className="font-bold text-white border-b border-white/10 pb-2 mb-4 flex items-center gap-2"><FileText size={18} className="text-yellow-400"/> DOCUMENTS</h3>
            {canEdit(selectedAsset.department) && (<div className="grid grid-cols-2 gap-3 mb-4"><label className="flex items-center justify-center gap-2 bg-blue-600/20 border border-blue-500/30 hover:bg-blue-600/30 text-blue-400 py-3 rounded-lg font-bold cursor-pointer transition-all"><Upload size={16}/> UPLOAD NEW<input type="file" className="hidden" onChange={handleUploadDoc} /></label><button onClick={fetchLibrary} className="flex items-center justify-center gap-2 bg-purple-600/20 border border-purple-500/30 hover:bg-purple-600/30 text-purple-400 py-3 rounded-lg font-bold transition-all"><Link size={16}/> FROM LIBRARY</button></div>)}
            <div className="space-y-2 mb-8 min-h-[50px]">{isLoadingDocs ? <div className="text-center text-gray-500"><Loader2 className="animate-spin inline"/> Loading...</div> : docs.map(doc => (<div key={doc.id} className="bg-white/5 p-3 rounded border border-white/5 flex justify-between items-center group"><div className="flex items-center gap-3 cursor-pointer" onClick={() => handleViewDoc(doc)}><FileText size={16} className="text-gray-400"/><div className="truncate w-40 text-sm text-gray-200 hover:text-cyan-400 underline decoration-dotted">{doc.file_name}</div></div><div className="flex gap-2"><button onClick={() => handleViewDoc(doc)} className="text-cyan-400 hover:text-white"><Eye size={16}/></button>{canEdit(selectedAsset.department) && <button onClick={() => handleDeleteDoc(doc.id)} className="text-red-400 hover:text-red-200"><Trash2 size={16}/></button>}</div></div>))}</div>

            {/* --- WORK PERMIT SECTION --- */}
            <h3 className="font-bold text-white border-b border-white/10 pb-2 mb-4 flex items-center gap-2"><Shield size={18} className="text-orange-500"/> WORK PERMITS (PTW)</h3>
            {canEdit(selectedAsset.department) && (
                <button onClick={() => setPermitModalOpen(true)} className="w-full mb-4 flex items-center justify-center gap-2 bg-gradient-to-r from-orange-600 to-red-600 text-white py-3 rounded-lg font-bold shadow-lg hover:opacity-90 transition-all">
                    <Shield size={16}/> ISSUE NEW PERMIT
                </button>
            )}
            <div className="space-y-2">
                {permits.map(p => (
                    <div key={p.id} className={`p-3 rounded border flex justify-between items-center ${p.status === 'OPEN' ? 'bg-orange-900/10 border-orange-500/50' : 'bg-white/5 border-white/10 opacity-50'}`}>
                        <div>
                            <div className="flex items-center gap-2 mb-1">
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${p.status === 'OPEN' ? 'bg-orange-500 text-black' : 'bg-gray-600 text-white'}`}>{p.status}</span>
                                <span className="text-xs text-orange-400 font-bold">{p.nature_of_work?.join(", ")}</span>
                            </div>
                            <div className="text-sm font-bold text-white">{p.description}</div>
                            <div className="text-xs text-gray-400 mt-1">Receiver: {p.receiver_name} | Priority: <span className={p.priority === 'Critical' ? 'text-red-500' : 'text-gray-300'}>{p.priority}</span></div>
                        </div>
                        {p.status === 'OPEN' && canEdit(selectedAsset.department) && <button onClick={() => handleClosePermit(p.id)} className="text-xs bg-red-600/20 text-red-400 border border-red-500/30 px-3 py-1 rounded">CLOSE</button>}
                    </div>
                ))}
            </div>
          </div>
        </>
      )}

      {/* --- PTW MODAL --- */}
      {isPermitModalOpen && (
        <div className="fixed inset-0 bg-[#050505]/95 z-[100] flex items-center justify-center p-4 backdrop-blur-md overflow-y-auto">
            <div className="bg-[#121212] w-full max-w-5xl rounded-xl border border-orange-500/30 shadow-2xl my-auto animate-in zoom-in-95">
                <div className="bg-gradient-to-r from-[#1a1a1a] to-[#0f0f0f] p-6 border-b border-orange-500/30 flex justify-between items-start rounded-t-xl">
                    <div>
                        <div className="flex items-center gap-3 text-orange-500 mb-1">
                            <Shield size={24} className="fill-current"/>
                            <h2 className="text-2xl font-bold tracking-tight">PERMIT TO WORK (PTW)</h2>
                        </div>
                        <div className="text-xs text-gray-400 font-mono tracking-wider">ASSET: <span className="text-white">{selectedAsset.tag_number}</span> | <span className="text-white">{selectedAsset.name}</span></div>
                    </div>
                    <button onClick={() => setPermitModalOpen(false)} className="text-gray-500 hover:text-white"><X size={28}/></button>
                </div>

                <form onSubmit={handleIssuePermit} className="p-8 space-y-8">
                    <div className="bg-white/5 border border-white/10 rounded-lg p-3 flex items-center gap-3">
                        <User size={18} className="text-orange-400"/>
                        <span className="text-sm text-gray-300">Requesting Officer: <span className="text-white font-bold">{user.full_name || user.username}</span> (Auto-Filled)</span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <div className="space-y-4">
                            <div>
                                <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Description of Work</label>
                                <textarea className="w-full bg-[#0a0a0a] border border-white/10 rounded-lg p-4 text-white text-sm focus:border-orange-500 outline-none h-32 resize-none" placeholder="What work needs to be done?" required value={permitForm.description} onChange={e => setPermitForm({...permitForm, description: e.target.value})}></textarea>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Receiver (Technician)</label><input className="w-full bg-[#0a0a0a] border border-white/10 rounded-lg p-3 text-white text-sm focus:border-orange-500 outline-none" required value={permitForm.receiver_name} onChange={e => setPermitForm({...permitForm, receiver_name: e.target.value})}/></div>
                                <div>
                                    <label className="text-xs font-bold text-gray-500 uppercase mb-1 block">Priority</label>
                                    <select className="w-full bg-[#0a0a0a] border border-white/10 rounded-lg p-3 text-white text-sm focus:border-orange-500 outline-none" value={permitForm.priority} onChange={e => setPermitForm({...permitForm, priority: e.target.value})}>
                                        <option>Low</option><option>Medium</option><option>High</option><option>Critical</option>
                                    </select>
                                </div>
                            </div>
                        </div>
                        <div className="bg-[#1a1a1a] p-6 rounded-xl border border-white/5 space-y-4">
                            <h3 className="text-orange-400 font-bold text-sm flex items-center gap-2"><Clock size={16}/> PERMIT VALIDITY</h3>
                            <div><label className="text-xs text-gray-500 mb-1 block">VALID FROM</label><input type="datetime-local" className="w-full bg-[#0a0a0a] border border-white/10 rounded p-2 text-white text-sm focus:border-orange-500" required value={permitForm.valid_from} onChange={e => setPermitForm({...permitForm, valid_from: e.target.value})}/></div>
                            <div><label className="text-xs text-gray-500 mb-1 block">VALID TO</label><input type="datetime-local" className="w-full bg-[#0a0a0a] border border-white/10 rounded p-2 text-white text-sm focus:border-orange-500" required value={permitForm.valid_to} onChange={e => setPermitForm({...permitForm, valid_to: e.target.value})}/></div>
                        </div>
                    </div>

                    <div>
                        <h3 className="text-sm font-bold text-cyan-400 mb-3 flex items-center gap-2"><CheckSquare size={16}/> NATURE OF WORK (Select All Applying)</h3>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {[
                                {label: "Hot Work", icon: Flame}, {label: "Height Work", icon: ArrowRight}, 
                                {label: "Confined Space", icon: Box}, {label: "Electrical Work", icon: Zap}, 
                                {label: "Excavation", icon: AlertOctagon}, {label: "Lifting", icon: ArrowRight}, 
                                {label: "Chemical Handling", icon: FlaskConical}, {label: "Mechanical Work", icon: Settings}
                            ].map(item => (
                                <CheckOption key={item.label} field="nature_of_work" label={item.label} colorClass="cyan" icon={item.icon || null} />
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                        <div className="bg-red-900/5 border border-red-500/20 p-6 rounded-xl">
                            <h3 className="text-red-400 font-bold text-sm mb-4 flex items-center gap-2"><AlertTriangle size={16}/> IDENTIFIED HAZARDS</h3>
                            <div className="grid grid-cols-2 gap-2">
                                {["Flammable Gas", "Toxic Fumes", "High Pressure", "Live Voltage", "Moving Parts", "Heavy Lift", "Heat Stress", "Fall Hazard"].map(item => (
                                    <CheckOption key={item} field="hazards" label={item} colorClass="red" />
                                ))}
                            </div>
                        </div>
                        <div className="bg-green-900/5 border border-green-500/20 p-6 rounded-xl">
                            <h3 className="text-green-400 font-bold text-sm mb-4 flex items-center gap-2"><Lock size={16}/> CONTROLS & ISOLATION</h3>
                            <div className="grid grid-cols-2 gap-2">
                                {["Isolation", "LOTO Applied", "Area Barricaded", "Fire Extinguisher", "Standby Person", "Gas Test", "Ventilation", "Permit Displayed"].map(item => (
                                    <CheckOption key={item} field="controls" label={item} colorClass="green" />
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="bg-blue-900/5 border border-blue-500/20 p-6 rounded-xl">
                        <h3 className="text-blue-400 font-bold text-sm mb-4 flex items-center gap-2"><HardHat size={16}/> PERSONAL PROTECTIVE EQUIPMENT (PPE)</h3>
                        <div className="flex flex-wrap gap-2 mb-3">
                            {["Helmet", "Safety Shoes", "Gloves", "Goggles", "Safety Harness", "Ear Protection", "Face Shield", "Respirator"].map(item => (
                                <div key={item} onClick={() => handleTogglePermitArray('ppe', item)} className={`cursor-pointer px-4 py-2 rounded-lg text-xs font-bold border transition-all ${permitForm.ppe.includes(item) ? 'bg-blue-600 text-white border-blue-500 shadow-lg shadow-blue-900/50' : 'bg-[#0a0a0a] text-gray-400 border-white/10 hover:border-white/30'}`}>
                                    {item}
                                </div>
                            ))}
                        </div>
                        {/* OTHER PPE FIELD */}
                        <div className="flex items-center gap-2 mt-2">
                            <div onClick={() => setShowOtherPPE(!showOtherPPE)} className={`cursor-pointer px-4 py-2 rounded-lg text-xs font-bold border transition-all ${showOtherPPE ? 'bg-blue-600 text-white border-blue-500' : 'bg-[#0a0a0a] text-gray-400 border-white/10 hover:border-white/30'}`}>
                                OTHER
                            </div>
                            {showOtherPPE && (
                                <input className="bg-[#0a0a0a] border border-blue-500/50 text-white text-xs p-2 rounded-lg outline-none w-48 animate-in fade-in" 
                                placeholder="Specify Other PPE..." 
                                value={otherPPE} 
                                onChange={e => setOtherPPE(e.target.value)} 
                                autoFocus
                                />
                            )}
                        </div>
                    </div>

                    <div className="flex justify-end gap-4 pt-6 border-t border-white/10">
                        <button type="button" onClick={() => setPermitModalOpen(false)} className="px-6 py-3 rounded-lg font-bold text-gray-400 hover:text-white hover:bg-white/5 transition-all">CANCEL</button>
                        <button className="px-8 py-3 rounded-lg font-bold text-white bg-gradient-to-r from-orange-600 to-red-600 shadow-lg hover:opacity-90 flex items-center gap-2">
                            <FileText size={18}/> REQUEST PERMIT
                        </button>
                    </div>
                </form>
            </div>
        </div>
      )}

      {/* OTHER MODALS */}
      {previewDoc && (<div className="fixed inset-0 bg-black/90 z-[80] flex items-center justify-center p-4 backdrop-blur-md"><div className="bg-[#121212] w-full max-w-5xl h-[85vh] rounded-2xl border border-white/20 flex flex-col shadow-2xl animate-in zoom-in-95"><div className="p-4 border-b border-white/10 flex justify-between items-center bg-black/40 rounded-t-2xl"><h2 className="text-lg font-bold text-white flex items-center gap-2"><Eye className="text-cyan-400"/> PREVIEW: {previewDoc.name}</h2><button onClick={() => setPreviewDoc(null)}><X className="text-gray-400 hover:text-white" size={24}/></button></div><div className="flex-1 bg-gray-900 overflow-hidden relative flex items-center justify-center">{previewDoc.type === 'pdf' ? (<embed src={previewDoc.url} type="application/pdf" className="w-full h-full" />) : (<img src={previewDoc.url} className="max-w-full max-h-full object-contain" />)}</div></div></div>)}
      {isLibraryOpen && (<div className="fixed inset-0 bg-black/80 z-[70] flex items-center justify-center backdrop-blur-md p-4"><div className="bg-[#1a1a1a] w-[600px] max-h-[80vh] rounded-2xl border border-white/20 flex flex-col shadow-2xl animate-in zoom-in-95"><div className="p-4 border-b border-white/10 flex justify-between items-center"><h2 className="text-xl font-bold text-white flex items-center gap-2"><BookOpen className="text-purple-400"/> FILE LIBRARY</h2><button onClick={() => setLibraryOpen(false)}><X className="text-gray-400 hover:text-white"/></button></div><div className="p-4 border-b border-white/10"><div className="flex items-center gap-2 bg-black/30 p-2 rounded-lg border border-white/10"><Search size={16} className="text-gray-500"/><input className="bg-transparent text-white outline-none w-full text-sm" placeholder="Search files..." value={librarySearch} onChange={e => setLibrarySearch(e.target.value)} autoFocus /></div></div><div className="flex-1 overflow-auto p-2 space-y-1">{libraryDocs.filter(d => d.file_name.toLowerCase().includes(librarySearch.toLowerCase())).map(doc => (<div key={doc.id} className="flex justify-between items-center p-3 rounded-lg hover:bg-white/5 border border-transparent hover:border-white/10 group cursor-pointer" onClick={() => handleLinkFile(doc)}><div className="flex items-center gap-3"><div className="p-2 bg-purple-500/20 rounded-lg text-purple-400"><FileText size={18}/></div><div><div className="text-sm font-bold text-white">{doc.file_name}</div><div className="text-xs text-gray-500">Uploaded by {doc.uploaded_by}</div></div></div><div className="text-xs font-bold text-green-400 opacity-0 group-hover:opacity-100 flex items-center gap-1">SELECT <Link size={12}/></div></div>))}</div></div></div>)}
      {/* Create & Import Modals */}
      {isCreateOpen && (<div className="fixed inset-0 bg-black/90 flex items-center justify-center z-[100] backdrop-blur-sm"><div className="bg-[#1a1a1a] p-8 rounded-2xl w-[800px] max-h-[90vh] overflow-auto border border-white/20 animate-in zoom-in-95 duration-200"><div className="flex justify-between items-center mb-6 border-b border-white/10 pb-4"><h2 className="text-2xl font-bold text-white flex items-center gap-3"><Plus className="text-cyan-400"/> NEW ASSET</h2><button onClick={() => setCreateOpen(false)} className="text-gray-500 hover:text-white"><X size={24}/></button></div><form onSubmit={handleCreate} className="space-y-6"><div className="grid grid-cols-2 gap-4"><div><label className="text-xs text-gray-500 font-bold mb-1 block">Name / Description *</label><input className="w-full bg-[#1a1a1a] p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" required value={newAsset.name} onChange={e=>setNewAsset({...newAsset, name: e.target.value})} /></div><div><label className="text-xs text-gray-500 font-bold mb-1 block">Tag No (Unique) *</label><input className="w-full bg-[#1a1a1a] p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" required value={newAsset.tag_number} onChange={e=>setNewAsset({...newAsset, tag_number: e.target.value})} /></div></div><div className="grid grid-cols-2 gap-4"><div><label className="text-xs text-gray-500 font-bold mb-1 block">Serial No (Mfg)</label><input className="w-full bg-[#1a1a1a] p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" value={newAsset.serial_number} onChange={e=>setNewAsset({...newAsset, serial_number: e.target.value})} /></div><div><label className="text-xs text-gray-500 font-bold mb-1 block">Category *</label><select className="w-full bg-[#1a1a1a] p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" value={newAsset.category} onChange={e=>setNewAsset({...newAsset, category: e.target.value})}><option className="bg-[#1a1a1a]" value="">Select Category</option>{categoryList.map(c => <option key={c} className="bg-[#1a1a1a]" value={c}>{c}</option>)}<option value="OTHER" className="bg-[#1a1a1a] text-yellow-400 font-bold">+ OTHER (NEW)</option></select>{newAsset.category === "OTHER" && <input className="w-full mt-2 bg-yellow-900/20 border border-yellow-500/50 p-2 rounded-lg text-yellow-200 text-sm" placeholder="Type New Category..." value={customCategory} onChange={e=>setCustomCategory(e.target.value)} autoFocus required />}</div></div><div className="grid grid-cols-3 gap-3"><div><label className="text-xs text-gray-500 font-bold mb-1 block">Section</label><input className="w-full bg-[#1a1a1a] p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" value={newAsset.section} onChange={e=>setNewAsset({...newAsset, section: e.target.value})} /></div><div><label className="text-xs text-gray-500 font-bold mb-1 block">Sub-Section</label><input className="w-full bg-[#1a1a1a] p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" value={newAsset.sub_section} onChange={e=>setNewAsset({...newAsset, sub_section: e.target.value})} /></div><div><label className="text-xs text-gray-500 font-bold mb-1 block">Location</label><input className="w-full bg-[#1a1a1a] p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" value={newAsset.location} onChange={e=>setNewAsset({...newAsset, location: e.target.value})} /></div></div><div><label className="text-xs text-gray-500 font-bold mb-1 block">Department</label>{showDeptField ? (<><select className="w-full bg-[#1a1a1a] p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" value={newAsset.department} onChange={e=>setNewAsset({...newAsset, department: e.target.value})}><option className="bg-[#1a1a1a]" value="">Select Department</option>{deptList.map(d => <option key={d} className="bg-[#1a1a1a]" value={d}>{d}</option>)}<option value="OTHER" className="bg-[#1a1a1a] text-yellow-400 font-bold">+ OTHER (NEW)</option></select>{newAsset.department === "OTHER" && <input className="w-full mt-2 bg-yellow-900/20 border border-yellow-500/50 p-2 rounded-lg text-yellow-200 text-sm" placeholder="Type New Dept..." value={customDept} onChange={e=>setCustomDept(e.target.value)} autoFocus required />}</>) : (<div className="w-full bg-white/5 p-3 rounded-xl border border-white/10 text-gray-400 text-sm flex items-center gap-2"><Briefcase size={14} /> Locked: <span className="text-white font-bold">{user.department}</span></div>)}</div><div className="border-t border-white/10 pt-4 mt-2"><label className="text-xs text-purple-400 uppercase font-bold mb-2 block">Technical Specs (Optional)</label>{manualSpecs.map((spec, idx) => (<div key={idx} className="flex gap-2 mb-2"><input placeholder="Key (e.g. Power)" className="w-1/3 bg-[#1a1a1a] p-2 rounded-lg border border-white/10 text-white text-xs focus:border-purple-500 outline-none" value={spec.key} onChange={e => updateSpecRow(idx, 'key', e.target.value)} /><input placeholder="Value (e.g. 75kW)" className="w-2/3 bg-[#1a1a1a] p-2 rounded-lg border border-white/10 text-white text-xs focus:border-purple-500 outline-none" value={spec.value} onChange={e => updateSpecRow(idx, 'value', e.target.value)} /></div>))}<button type="button" onClick={addSpecRow} className="text-xs text-gray-400 hover:text-white">+ Add Another Spec</button></div><div className="flex gap-3 pt-4 border-t border-white/10"><button type="button" onClick={() => setCreateOpen(false)} className="flex-1 bg-gray-700 py-3 rounded-xl text-white text-sm font-bold hover:bg-gray-600">CANCEL</button><button className="flex-1 bg-gradient-to-r from-cyan-600 to-blue-600 py-3 rounded-xl text-white font-bold text-sm hover:from-cyan-500 hover:to-blue-500 shadow-lg">CREATE ASSET</button></div></form></div></div>)}
      {/* IMPORT MODAL (Condensed) */}
      {isImportMode && (
          <div className="absolute inset-0 bg-[#050b14] z-50 flex flex-col p-4 animate-in fade-in h-screen overflow-hidden">
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-white/10">
                  <h1 className="text-xl font-bold text-white flex items-center gap-2"><FileSpreadsheet className="text-green-400"/> IMPORT STUDIO</h1>
                  <div className="flex gap-2">
                      <button onClick={() => setImportMode(false)} className="px-4 py-2 bg-gray-800 rounded text-xs font-bold text-white hover:bg-gray-700">CANCEL</button>
                      <button onClick={executeImport} disabled={isSubmitting} className={`px-4 py-2 rounded text-xs font-bold text-white flex items-center gap-2 ${isSubmitting ? 'bg-gray-600' : 'bg-green-600 hover:bg-green-500'}`}>{isSubmitting ? <Loader2 size={14} className="animate-spin"/> : <Check size={14}/>} {isSubmitting ? "IMPORTING..." : "START IMPORT"}</button>
                  </div>
              </div>
              <div className="flex-1 flex gap-4 overflow-hidden">
                  <div className="w-[300px] flex flex-col gap-3 overflow-y-auto pr-2 custom-scrollbar pb-10">
                      <div className="bg-[#121212] p-3 rounded-lg border border-white/10">
                          <h3 className="text-xs font-bold text-cyan-400 mb-2 flex items-center gap-2"><Tag size={12}/> CORE FIELDS</h3>
                          <ConfigRow label="Asset Name" field="name" />
                          <ConfigRow label="Tag No (Unique)" field="tag_number" />
                          <ConfigRow label="Serial (Mfg)" field="serial_number" />
                          <ConfigRow label="Model/Make" field="model" />
                      </div>
                      <div className="bg-[#121212] p-3 rounded-lg border border-white/10"><h3 className="text-xs font-bold text-purple-400 mb-2 flex items-center gap-2"><Layers size={12}/> CLASSIFICATION</h3><ConfigRow label="Category" field="category" isDropdown options={categoryList} /><ConfigRow label="Department" field="department" isDropdown options={deptList} /></div>
                      <div className="bg-[#121212] p-3 rounded-lg border border-white/10"><h3 className="text-xs font-bold text-yellow-400 mb-2 flex items-center gap-2"><MapPin size={12}/> LOCATION</h3><ConfigRow label="Section" field="section" /><ConfigRow label="Sub-Section" field="sub_section" /><ConfigRow label="Location" field="location" /></div>
                  </div>
                  <div className="w-[300px] flex flex-col gap-3 overflow-y-auto pr-2 custom-scrollbar pb-10">
                      <div className="bg-[#121212] p-3 rounded-lg border border-white/10 flex-1"><h3 className="text-xs font-bold text-pink-400 mb-2 flex items-center gap-2"><Settings size={12}/> TECH SPECS</h3><div className="space-y-2">{Object.keys(specMapping).map(h => (<div key={h} className={`p-2 rounded border transition-all ${specMapping[h].included ? 'bg-pink-900/20 border-pink-500/50' : 'bg-black/30 border-white/5'}`}><div className="flex items-center gap-2 mb-1"><button onClick={() => toggleSpec(h)} className={`w-3 h-3 rounded border flex items-center justify-center ${specMapping[h].included ? 'bg-pink-500 border-pink-500' : 'border-gray-600'}`}>{specMapping[h].included && <Check size={8} className="text-white"/>}</button><span className="text-[10px] text-gray-300 truncate w-40" title={h}>{h}</span></div>{specMapping[h].included && (<input className="w-full bg-[#1a1a1a] border border-white/10 rounded px-1.5 py-1 text-[10px] text-white outline-none focus:border-pink-500" value={specMapping[h].targetName} onChange={e => updateSpecTargetName(h, e.target.value)} placeholder="Target Name..." />)}</div>))}</div></div>
                      <div className="bg-[#121212] p-3 rounded-lg border border-white/10"><div className="flex justify-between items-center mb-2"><h3 className="text-xs font-bold text-green-400">GLOBAL SPECS</h3><button onClick={addGlobalSpec} className="text-[10px] text-gray-400 hover:text-white">+ Add</button></div>{globalSpecs.map((g, idx) => (<div key={idx} className="flex gap-1 mb-1"><input placeholder="Key" className="w-1/2 bg-[#1a1a1a] border border-white/10 rounded px-1 text-[10px] text-white" value={g.key} onChange={e => updateGlobalSpec(idx, 'key', e.target.value)} /><input placeholder="Value" className="w-1/2 bg-[#1a1a1a] border border-white/10 rounded px-1 text-[10px] text-white" value={g.value} onChange={e => updateGlobalSpec(idx, 'value', e.target.value)} /></div>))}</div>
                  </div>
                  <div className="flex-1 bg-[#121212] border border-white/10 rounded-lg overflow-hidden flex flex-col"><div className="p-2 bg-white/5 border-b border-white/10 flex justify-between items-center"><h3 className="text-xs font-bold text-white">DATA PREVIEW</h3><div className="text-[10px] text-gray-400">Selected: <span className="text-green-400">{Object.keys(selectedRowIndices).length}</span> / {excelData.length}</div></div><div className="flex-1 overflow-auto"><table className="w-full text-left border-collapse"><thead className="sticky top-0 bg-[#1a1a1a] z-10 shadow-sm"><tr><th className="p-2 border-b border-white/10 w-8 text-center"><button onClick={toggleAllRows}><CheckSquare size={14} className="text-gray-400"/></button></th>{excelHeaders.map(h => <th key={h} className="p-2 border-b border-white/10 text-[10px] font-bold text-gray-500 uppercase whitespace-nowrap bg-[#1a1a1a]">{h}</th>)}</tr></thead><tbody className="text-[10px] text-gray-300 font-mono">{excelData.map((row, idx) => (<tr key={idx} className={`border-b border-white/5 hover:bg-white/5 ${selectedRowIndices[idx] ? 'bg-green-900/10' : ''}`}><td className="p-2 text-center border-r border-white/5"><button onClick={() => toggleRowSelection(idx)}>{selectedRowIndices[idx] ? <CheckSquare size={14} className="text-green-400"/> : <Square size={14} className="text-gray-600"/>}</button></td>{excelHeaders.map(h => <td key={h} className="p-2 whitespace-nowrap border-r border-white/5 max-w-[150px] truncate">{row[h]}</td>)}</tr>))}</tbody></table></div></div>
              </div>
          </div>
      )}
    </div>
  );
};

export default Assets;