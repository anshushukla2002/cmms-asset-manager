import { useState, useEffect } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { Search, Plus, FileSpreadsheet, X, Check, Settings, Upload, Trash2, FileText, Download, Link, BookOpen, Eye, CheckSquare, Square, Tag, Layers, MapPin, Loader2 } from "lucide-react";

const Assets = () => {
  const [assets, setAssets] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [docs, setDocs] = useState([]);
  const [user] = useState(() => JSON.parse(localStorage.getItem("user")) || {});

  // --- LIBRARY & PREVIEW STATES (NEW) ---
  const [isLibraryOpen, setLibraryOpen] = useState(false);
  const [libraryDocs, setLibraryDocs] = useState([]);
  const [librarySearch, setLibrarySearch] = useState("");
  const [previewDoc, setPreviewDoc] = useState(null); // Stores doc to preview

  // --- DYNAMIC LISTS ---
  const [categoryList, setCategoryList] = useState(["Motor", "Pump", "Sensor", "Valve", "PLC", "VFD", "Gearbox", "Fan"]);
  const [deptList, setDeptList] = useState(["Electrical", "Mechanical", "Instrumentation", "Safety", "Production", "Civil"]);

  // --- IMPORT STUDIO STATES ---
  const [isImportMode, setImportMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [excelData, setExcelData] = useState([]); 
  const [excelHeaders, setExcelHeaders] = useState([]);
  const [selectedRowIndices, setSelectedRowIndices] = useState({}); 
  const [fieldConfig, setFieldConfig] = useState({
    name: { mode: 'COLUMN', value: '' }, tag_number: { mode: 'COLUMN', value: '' }, serial_number: { mode: 'COLUMN', value: '' },
    model: { mode: 'COLUMN', value: '' }, category: { mode: 'FIXED', value: 'General' }, department: { mode: 'FIXED', value: user.department || '' },
    section: { mode: 'COLUMN', value: '' }, sub_section: { mode: 'COLUMN', value: '' }, location: { mode: 'COLUMN', value: '' },
  });
  const [importCustomValues, setImportCustomValues] = useState({ category: "", department: "" });
  const [specMapping, setSpecMapping] = useState({});
  const [globalSpecs, setGlobalSpecs] = useState([{ key: "", value: "" }]);

  // --- MANUAL CREATE STATES ---
  const [isCreateOpen, setCreateOpen] = useState(false);
  const [newAsset, setNewAsset] = useState({ name: "", model: "", tag_number: "", serial_number: "", department: "", location: "", category: "", section: "", sub_section: "" });
  const [customCategory, setCustomCategory] = useState("");
  const [customDept, setCustomDept] = useState("");
  const [manualSpecs, setManualSpecs] = useState([{ key: "", value: "" }]);

  // Permissions
  const canEdit = (dept) => {
    if (!user.role) return false;
    if (['SuperAdmin', 'Unit Head', 'General Manager', 'Admin', 'Administrator'].includes(user.role)) return true;
    if (['HOD', 'Safety HOD'].includes(user.role) && user.department === dept) return true;
    return false;
  };
  const canCreate = canEdit(user.department);
  const showDeptField = ['SuperAdmin', 'Unit Head', 'Admin', 'Administrator'].includes(user.role);

  // --- API HELPERS ---
  const getAuth = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });

  useEffect(() => { fetchAssets(); }, []);

  const fetchAssets = async () => {
    try {
      const res = await axios.get("http://localhost:5000/api/assets", getAuth());
      setAssets(res.data);
      // Update dynamic lists
      const existingCats = res.data.map(a => a.category).filter(Boolean);
      setCategoryList([...new Set([...categoryList, ...existingCats])].sort());
      const existingDepts = res.data.map(a => a.department).filter(Boolean);
      setDeptList([...new Set([...deptList, ...existingDepts])].sort());
    } catch (err) { console.error(err); }
  };

  const fetchDocs = async (assetId) => {
    try {
      const res = await axios.get(`http://localhost:5000/api/assets/${assetId}/documents`, getAuth());
      setDocs(res.data);
    } catch(err) { console.error(err); }
  };

  const fetchLibrary = async () => {
    try {
      const res = await axios.get("http://localhost:5000/api/assets/documents/library/all", getAuth());
      setLibraryDocs(res.data);
      setLibraryOpen(true);
    } catch(err) { 
        console.error(err);
        alert("Failed to load library. Please check if Server is running and updated."); 
    }
  };

  const handleLinkFile = async (sourceDoc) => {
    try {
      await axios.post(`http://localhost:5000/api/assets/${selectedAsset.id}/documents/link`, { source_doc_id: sourceDoc.id }, getAuth());
      setLibraryOpen(false);
      fetchDocs(selectedAsset.id); 
    } catch(err) { alert("Failed to link file"); }
  };

  // --- NEW: PREVIEW LOGIC ---
  const handleViewDoc = async (doc) => {
    try {
        const response = await axios.get(`http://localhost:5000/api/assets/documents/${doc.id}/download`, { 
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }, 
            responseType: 'blob' 
        });
        
        const url = window.URL.createObjectURL(new Blob([response.data], { type: response.headers['content-type'] }));
        const ext = doc.file_type.toLowerCase();

        // Files browsers can show natively
        if (['pdf', 'jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(ext)) {
            setPreviewDoc({ url, type: ext, name: doc.file_name });
        } else {
            // Files browsers CANNOT show (Word, Excel, DWG) -> Force Download
            const link = document.createElement('a'); 
            link.href = url; 
            link.setAttribute('download', doc.file_name); 
            document.body.appendChild(link); 
            link.click();
            // Optional: Alert the user why it downloaded
            // alert(`Preview not supported for .${ext} files. Downloading instead.`);
        }
    } catch (err) { alert("Failed to load file."); }
  };

  // --- ASSET ACTIONS ---
  const handleAssetClick = (asset) => { setSelectedAsset(asset); fetchDocs(asset.id); };
  
  const handleUploadDoc = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const formData = new FormData(); formData.append("file", file);
    try { await axios.post(`http://localhost:5000/api/assets/${selectedAsset.id}/documents`, formData, { headers: { ...getAuth().headers, "Content-Type": "multipart/form-data" }}); fetchDocs(selectedAsset.id); } catch (err) { alert("Upload Failed"); }
  };
  const handleDeleteDoc = async (docId) => { if(window.confirm("Delete file?")) { await axios.delete(`http://localhost:5000/api/assets/documents/${docId}`, getAuth()); fetchDocs(selectedAsset.id); }};
  const handleDownloadDoc = async (doc) => { /* Reusing handleViewDoc logic mainly, but explicit download here if needed */
      handleViewDoc(doc); 
  };
  const handleDeleteAsset = async (id) => { if(window.confirm("Delete Asset?")) { await axios.delete(`http://localhost:5000/api/assets/${id}`, getAuth()); fetchAssets(); setSelectedAsset(null); }};

  // --- IMPORT LOGIC (PRESERVED) ---
  const handleFileUpload = (e) => {
    const file = e.target.files[0]; if (!file) return; e.target.value = null;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const data = XLSX.utils.sheet_to_json(XLSX.read(evt.target.result, { type: 'binary' }).Sheets[XLSX.read(evt.target.result, { type: 'binary' }).SheetNames[0]], { defval: "" });
      if (data.length > 0) {
        setExcelHeaders(Object.keys(data[0])); setExcelData(data);
        const allRows = {}; data.forEach((_, idx) => allRows[idx] = true); setSelectedRowIndices(allRows);
        // Basic Auto-map attempt
        const newConfig = { ...fieldConfig };
        const guess = (k) => Object.keys(data[0]).find(h => k.some(x => h.toLowerCase().includes(x)));
        if(guess(["tag"])) newConfig.tag_number = { mode: 'COLUMN', value: guess(["tag"]) };
        if(guess(["name", "desc"])) newConfig.name = { mode: 'COLUMN', value: guess(["name", "desc"]) };
        setFieldConfig(newConfig);
        setImportMode(true);
      }
    }; reader.readAsBinaryString(file);
  };
  
  const executeImport = async () => {
      setIsSubmitting(true);
      try {
          const getVal = (f, r) => fieldConfig[f].mode === 'COLUMN' ? r[fieldConfig[f].value] : (fieldConfig[f].value === 'OTHER' ? importCustomValues[f] : fieldConfig[f].value);
          const assetsToImport = excelData.filter((_, i) => selectedRowIndices[i]).map(row => ({
              name: getVal('name', row), tag_number: getVal('tag_number', row), department: getVal('department', row),
              category: getVal('category', row), serial_number: getVal('serial_number', row), model: getVal('model', row),
              section: getVal('section', row), sub_section: getVal('sub_section', row), location: getVal('location', row), specs: {}
          }));
          const res = await axios.post("http://localhost:5000/api/assets/batch", { assets: assetsToImport }, getAuth());
          alert(res.data.message); if(!res.data.message.includes("Success: 0")) { setImportMode(false); fetchAssets(); }
      } catch (err) { alert("Import Error: " + (err.response?.data?.error || err.message)); } finally { setIsSubmitting(false); }
  };
  
  // Helpers for Import Config (Condensed for brevity but functional)
  const ConfigRow = ({ label, field, options, isDropdown }) => {
      const conf = fieldConfig[field]; if (!conf) return null;
      return (<div className="mb-2"><div className="flex justify-between"><span className="text-xs text-gray-400">{label}</span><div className="flex gap-1"><button onClick={()=>setFieldConfig({...fieldConfig, [field]: {...conf, mode:'COLUMN'}})} className={`text-[9px] px-1 rounded ${conf.mode==='COLUMN'?'bg-cyan-600':'bg-gray-700'}`}>Excel</button><button onClick={()=>setFieldConfig({...fieldConfig, [field]: {...conf, mode:'FIXED'}})} className={`text-[9px] px-1 rounded ${conf.mode==='FIXED'?'bg-purple-600':'bg-gray-700'}`}>Manual</button></div></div>{conf.mode==='COLUMN'?(<select className="w-full bg-[#1a1a1a] text-xs p-1 mt-1 border border-white/10 rounded" value={conf.value} onChange={e=>setFieldConfig({...fieldConfig, [field]: {...conf, value:e.target.value}})}>{excelHeaders.map(h=><option key={h} value={h}>{h}</option>)}</select>):(<input className="w-full bg-[#1a1a1a] text-xs p-1 mt-1 border border-white/10 rounded" value={conf.value} onChange={e=>setFieldConfig({...fieldConfig, [field]: {...conf, value:e.target.value}})} />)}</div>);
  };

  // --- MANUAL CREATE ---
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    try { 
        const payload = { ...newAsset, department: newAsset.department === "OTHER" ? customDept : newAsset.department, category: newAsset.category === "OTHER" ? customCategory : newAsset.category };
        await axios.post("http://localhost:5000/api/assets", payload, getAuth()); 
        setCreateOpen(false); fetchAssets(); 
    } catch(err) { alert(err.response?.data?.error || "Create Failed"); }
  };

  // --- RENDER IMPORT STUDIO ---
  if (isImportMode) {
      return (
          <div className="absolute inset-0 bg-[#050b14] z-50 flex flex-col p-4 animate-in fade-in h-screen overflow-hidden">
             <div className="flex justify-between items-center mb-4 pb-2 border-b border-white/10"><h1 className="text-xl font-bold text-white flex items-center gap-2"><FileSpreadsheet className="text-green-400"/> IMPORT STUDIO</h1><div className="flex gap-2"><button onClick={() => setImportMode(false)} className="px-4 py-2 bg-gray-800 rounded text-xs font-bold text-white">CANCEL</button><button onClick={executeImport} disabled={isSubmitting} className="px-4 py-2 bg-green-600 rounded text-xs font-bold text-white">{isSubmitting ? "IMPORTING..." : "START IMPORT"}</button></div></div>
             <div className="flex gap-4 h-full"><div className="w-[300px] overflow-auto"><div className="bg-[#121212] p-3 rounded mb-2"><ConfigRow label="Asset Name" field="name"/><ConfigRow label="Tag No" field="tag_number"/><ConfigRow label="Department" field="department"/></div></div><div className="flex-1 bg-[#121212] overflow-auto"><table className="w-full text-left"><thead className="bg-[#1a1a1a] sticky top-0"><tr>{excelHeaders.map(h=><th key={h} className="p-2 text-xs text-gray-500">{h}</th>)}</tr></thead><tbody>{excelData.map((row,i)=><tr key={i} className="border-b border-white/5"><td className="p-2 text-xs text-gray-400">{row[excelHeaders[0]]}</td></tr>)}</tbody></table></div></div>
          </div>
      );
  }

  // --- MAIN RENDER ---
  return (
    <div className="p-6 max-w-[1800px] mx-auto animate-in fade-in h-[calc(100vh-80px)] flex flex-col">
      <div className="flex justify-between items-center mb-6"><div><h1 className="text-3xl font-bold text-white tracking-tight">ASSET DATABASE</h1><p className="text-gray-400 text-xs mt-1 uppercase tracking-widest">Manage Fleet & Specifications</p></div><div className="flex gap-3">{canCreate && (<><label className="flex items-center gap-2 px-4 py-2 bg-green-600/20 text-green-400 border border-green-500/30 rounded-lg cursor-pointer"><FileSpreadsheet size={18}/> IMPORT<input type="file" hidden accept=".xlsx" onChange={handleFileUpload} /></label><button onClick={() => setCreateOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-cyan-600 text-white rounded-lg"><Plus size={18}/> NEW ASSET</button></>)}</div></div>
      <div className="bg-[#121212] border border-white/10 rounded-xl p-3 mb-4 flex items-center gap-3 w-full max-w-2xl"><Search className="text-gray-500" size={20}/><input className="bg-transparent text-white w-full outline-none placeholder-gray-600 text-sm" placeholder="Search by Name, Tag No, Section..." value={search} onChange={e => setSearch(e.target.value)} /></div>
      <div className="flex-1 bg-[#0a0a0a] border border-white/10 rounded-2xl overflow-hidden shadow-2xl relative"><div className="overflow-auto h-full"><table className="w-full text-left border-collapse"><thead className="sticky top-0 bg-[#151515] z-10 shadow-sm"><tr className="text-xs text-gray-500 uppercase font-bold border-b border-white/10"><th className="p-4">Tag No</th><th className="p-4">Description</th><th className="p-4">Section</th><th className="p-4">Department</th></tr></thead><tbody className="text-sm text-gray-300">{assets.filter(a => a.name.toLowerCase().includes(search.toLowerCase()) || a.tag_number?.toLowerCase().includes(search.toLowerCase())).map(a => (<tr key={a.id} onClick={() => handleAssetClick(a)} className="border-b border-white/5 hover:bg-white/5 cursor-pointer"><td className="p-4 text-cyan-400 font-mono">{a.tag_number}</td><td className="p-4 font-bold text-white">{a.name}</td><td className="p-4">{a.section}</td><td className="p-4"><span className="bg-white/10 px-2 py-1 rounded text-xs">{a.department}</span></td></tr>))}</tbody></table></div></div>
      
      {/* ASSET DRAWER */}
      {selectedAsset && (
        <>
          <div className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm" onClick={() => setSelectedAsset(null)}/>
          <div className="fixed top-0 right-0 h-full w-[600px] bg-[#121212] border-l border-white/10 z-[60] p-8 shadow-2xl overflow-auto animate-in slide-in-from-right duration-300">
            <div className="flex justify-between items-start mb-6"><div><h2 className="text-2xl font-bold text-white">{selectedAsset.name}</h2><div className="text-cyan-400 font-mono text-sm">{selectedAsset.tag_number}</div></div><button onClick={() => setSelectedAsset(null)} className="p-2 bg-white/5 rounded-full hover:bg-white/20"><X size={20}/></button></div>
            
            {/* SPECS & INFO (Condensed for view) */}
            <div className="grid grid-cols-2 gap-4 mb-6"><div className="bg-white/5 p-3 rounded"><div className="text-xs text-gray-500">Department</div><div>{selectedAsset.department}</div></div><div className="bg-white/5 p-3 rounded"><div className="text-xs text-gray-500">Model</div><div>{selectedAsset.model}</div></div></div>
            {selectedAsset.specs && Object.keys(selectedAsset.specs).length > 0 && (<div className="mb-8"><h3 className="font-bold text-white mb-2 pb-2 border-b border-white/10">TECHNICAL SPECS</h3><div className="grid grid-cols-2 gap-2">{Object.entries(selectedAsset.specs).map(([k,v])=><div key={k} className="flex justify-between bg-black/40 p-2 rounded border border-white/5"><span className="text-xs text-gray-500 uppercase">{k}</span><span className="text-sm text-cyan-400 font-mono">{v}</span></div>)}</div></div>)}
            
            {/* DOCUMENTS SECTION */}
            <h3 className="font-bold text-white border-b border-white/10 pb-2 mb-4 flex items-center gap-2"><FileText size={18} className="text-yellow-400"/> DOCUMENTS</h3>
            {canEdit(selectedAsset.department) && (
              <div className="grid grid-cols-2 gap-3 mb-4">
                <label className="flex items-center justify-center gap-2 bg-blue-600/20 border border-blue-500/30 hover:bg-blue-600/30 text-blue-400 py-3 rounded-lg font-bold cursor-pointer transition-all"><Upload size={16}/> UPLOAD NEW<input type="file" className="hidden" onChange={handleUploadDoc} /></label>
                <button onClick={fetchLibrary} className="flex items-center justify-center gap-2 bg-purple-600/20 border border-purple-500/30 hover:bg-purple-600/30 text-purple-400 py-3 rounded-lg font-bold transition-all"><Link size={16}/> FROM LIBRARY</button>
              </div>
            )}
            <div className="space-y-2">
              {docs.map(doc => (
                <div key={doc.id} className="bg-white/5 p-3 rounded border border-white/5 flex justify-between items-center group">
                  <div className="flex items-center gap-3 cursor-pointer" onClick={() => handleViewDoc(doc)}>
                    <FileText size={16} className="text-gray-400"/>
                    <div className="truncate w-48 text-sm text-gray-200 hover:text-cyan-400 underline decoration-dotted">{doc.file_name}</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleViewDoc(doc)} className="text-cyan-400 hover:text-white" title="View / Preview"><Eye size={16}/></button>
                    {canEdit(selectedAsset.department) && <button onClick={() => handleDeleteDoc(doc.id)} className="text-red-400 hover:text-red-200"><Trash2 size={16}/></button>}
                  </div>
                </div>
              ))}
            </div>
            {canEdit(selectedAsset.department) && (<button onClick={() => handleDeleteAsset(selectedAsset.id)} className="w-full mt-8 py-2 bg-red-600/10 text-red-500 border border-red-500/30 rounded hover:bg-red-600/20"><Trash2 size={16} className="inline mr-2"/> DELETE ASSET</button>)}
          </div>
        </>
      )}

      {/* --- PREVIEW MODAL (NEW) --- */}
      {previewDoc && (
        <div className="fixed inset-0 bg-black/90 z-[80] flex items-center justify-center p-4 backdrop-blur-md">
            <div className="bg-[#121212] w-full max-w-5xl h-[85vh] rounded-2xl border border-white/20 flex flex-col shadow-2xl animate-in zoom-in-95">
                <div className="p-4 border-b border-white/10 flex justify-between items-center bg-black/40 rounded-t-2xl">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2"><Eye className="text-cyan-400"/> PREVIEW: {previewDoc.name}</h2>
                    <button onClick={() => setPreviewDoc(null)}><X className="text-gray-400 hover:text-white" size={24}/></button>
                </div>
                <div className="flex-1 bg-gray-900 overflow-hidden relative flex items-center justify-center">
                    {previewDoc.type === 'pdf' ? (
                        <embed src={previewDoc.url} type="application/pdf" className="w-full h-full" />
                    ) : (
                        <img src={previewDoc.url} className="max-w-full max-h-full object-contain" />
                    )}
                </div>
            </div>
        </div>
      )}

      {/* --- LIBRARY MODAL --- */}
      {isLibraryOpen && (
         <div className="fixed inset-0 bg-black/80 z-[70] flex items-center justify-center backdrop-blur-md p-4">
            <div className="bg-[#1a1a1a] w-[600px] max-h-[80vh] rounded-2xl border border-white/20 flex flex-col shadow-2xl animate-in zoom-in-95">
                <div className="p-4 border-b border-white/10 flex justify-between items-center"><h2 className="text-xl font-bold text-white flex items-center gap-2"><BookOpen className="text-purple-400"/> FILE LIBRARY</h2><button onClick={() => setLibraryOpen(false)}><X className="text-gray-400 hover:text-white"/></button></div>
                <div className="p-4 border-b border-white/10"><div className="flex items-center gap-2 bg-black/30 p-2 rounded-lg border border-white/10"><Search size={16} className="text-gray-500"/><input className="bg-transparent text-white outline-none w-full text-sm" placeholder="Search files..." value={librarySearch} onChange={e => setLibrarySearch(e.target.value)} autoFocus /></div></div>
                <div className="flex-1 overflow-auto p-2 space-y-1">
                    {libraryDocs.filter(d => d.file_name.toLowerCase().includes(librarySearch.toLowerCase())).map(doc => (
                        <div key={doc.id} className="flex justify-between items-center p-3 rounded-lg hover:bg-white/5 border border-transparent hover:border-white/10 group cursor-pointer" onClick={() => handleLinkFile(doc)}>
                            <div className="flex items-center gap-3"><div className="p-2 bg-purple-500/20 rounded-lg text-purple-400"><FileText size={18}/></div><div><div className="text-sm font-bold text-white">{doc.file_name}</div><div className="text-xs text-gray-500">Uploaded by {doc.uploaded_by}</div></div></div>
                            <div className="text-xs font-bold text-green-400 opacity-0 group-hover:opacity-100 flex items-center gap-1">SELECT <Link size={12}/></div>
                        </div>
                    ))}
                </div>
            </div>
         </div>
      )}
      
      {/* (Manual Create Modal - Condensed) */}
      {isCreateOpen && (<div className="fixed inset-0 bg-black/90 flex items-center justify-center z-[100]"><div className="bg-[#1a1a1a] p-8 rounded-2xl w-[600px]"><h2 className="text-white font-bold mb-4">Create Asset</h2><form onSubmit={handleCreateSubmit}><input className="w-full bg-black/50 p-3 rounded mb-4 text-white" placeholder="Name" value={newAsset.name} onChange={e => setNewAsset({...newAsset, name: e.target.value})}/><input className="w-full bg-black/50 p-3 rounded mb-4 text-white" placeholder="Tag No" value={newAsset.tag_number} onChange={e => setNewAsset({...newAsset, tag_number: e.target.value})}/><button className="bg-cyan-600 text-white p-3 rounded w-full">CREATE</button><button type="button" onClick={() => setCreateOpen(false)} className="text-gray-500 mt-2 w-full">Cancel</button></form></div></div>)}
    </div>
  );
};

export default Assets;