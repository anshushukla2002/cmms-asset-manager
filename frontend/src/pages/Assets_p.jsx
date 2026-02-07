import { useState, useEffect } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { Database, Search, Plus, FileSpreadsheet, X, Check, ArrowRight, Settings, Upload, Trash2, FileText, Download, ChevronRight, Activity, Layers, Tag, MapPin, Briefcase, Edit2, Table, CheckSquare, Square, RefreshCcw, AlertTriangle } from "lucide-react";

const Assets = () => {
  const [assets, setAssets] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [docs, setDocs] = useState([]);
  const [user] = useState(JSON.parse(localStorage.getItem("user")));

  // --- DYNAMIC LISTS ---
  const [categoryList, setCategoryList] = useState(["Motor", "Pump", "Sensor", "Valve", "PLC", "VFD", "Gearbox", "Fan"]);
  const [deptList, setDeptList] = useState(["Electrical", "Mechanical", "Instrumentation", "Safety", "Production", "Civil"]);

  // --- IMPORT STUDIO STATES ---
  const [isImportMode, setImportMode] = useState(false);
  const [excelData, setExcelData] = useState([]); 
  const [excelHeaders, setExcelHeaders] = useState([]);
  const [selectedRowIndices, setSelectedRowIndices] = useState({}); 
  
  // Mapping Configuration
  const [fieldConfig, setFieldConfig] = useState({
    name: { mode: 'COLUMN', value: '' },
    tag_number: { mode: 'COLUMN', value: '' },
    serial_number: { mode: 'COLUMN', value: '' },
    model: { mode: 'COLUMN', value: '' },
    category: { mode: 'FIXED', value: 'General' },
    department: { mode: 'FIXED', value: user.department },
    section: { mode: 'COLUMN', value: '' },
    sub_section: { mode: 'COLUMN', value: '' },
    location: { mode: 'COLUMN', value: '' },
  });
  
  // Store custom values for "OTHER" selections in Import Mode
  const [importCustomValues, setImportCustomValues] = useState({
      category: "",
      department: ""
  });
  
  const [specMapping, setSpecMapping] = useState({});

  // --- MANUAL CREATE STATES ---
  const [isCreateOpen, setCreateOpen] = useState(false);
  const [newAsset, setNewAsset] = useState({ 
    name: "", model: "", tag_number: "", serial_number: "", department: "", 
    location: "", category: "", section: "", sub_section: "" 
  });
  const [customCategory, setCustomCategory] = useState("");
  const [customDept, setCustomDept] = useState("");
  const [manualSpecs, setManualSpecs] = useState([{ key: "", value: "" }]);

  // --- PERMISSIONS ---
  const canEdit = (dept) => {
    if (['SuperAdmin', 'Unit Head', 'General Manager', 'Admin'].includes(user.role)) return true;
    if (['HOD', 'Safety HOD'].includes(user.role) && user.department === dept) return true;
    return false;
  };
  const canCreate = canEdit(user.department);
  const showDeptField = ['SuperAdmin', 'Unit Head', 'Admin'].includes(user.role);

  useEffect(() => { fetchAssets(); }, []);

  const fetchAssets = async () => {
    const token = localStorage.getItem("token");
    const res = await axios.get("http://localhost:5000/api/assets", { headers: { Authorization: `Bearer ${token}` }});
    setAssets(res.data);
    
    // Auto-Learn Lists
    const existingCats = res.data.map(a => a.category).filter(Boolean);
    setCategoryList([...new Set([...categoryList, ...existingCats])].sort());
    const existingDepts = res.data.map(a => a.department).filter(Boolean);
    setDeptList([...new Set([...deptList, ...existingDepts])].sort());
  };

  const fetchDocs = async (assetId) => {
    const token = localStorage.getItem("token");
    const res = await axios.get(`http://localhost:5000/api/assets/${assetId}/documents`, { headers: { Authorization: `Bearer ${token}` }});
    setDocs(res.data);
  };

  const handleAssetClick = (asset) => {
    setSelectedAsset(asset);
    fetchDocs(asset.id);
  };

  // ==================================================================================
  // --- IMPORT STUDIO LOGIC ---
  // ==================================================================================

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
        
        // Select All Rows
        const allRows = {};
        data.forEach((_, idx) => allRows[idx] = true);
        setSelectedRowIndices(allRows);

        // Auto-Guess Column Mappings
        const newConfig = { ...fieldConfig };
        const guess = (keywords) => headers.find(h => keywords.some(k => h.toLowerCase().includes(k)));

        const nameCol = guess(["equipment desc", "name", "description"]);
        if (nameCol) newConfig.name = { mode: 'COLUMN', value: nameCol };
        
        const tagCol = guess(["tag no", "tag id", "tag"]);
        if (tagCol) newConfig.tag_number = { mode: 'COLUMN', value: tagCol };

        const serialCol = guess(["serial", "sl no", "s.n.", "mfg no"]);
        if (serialCol) newConfig.serial_number = { mode: 'COLUMN', value: serialCol };

        const deptCol = guess(["department", "dept"]);
        if (deptCol) newConfig.department = { mode: 'COLUMN', value: deptCol };
        
        const catCol = guess(["category", "cat"]);
        if (catCol) newConfig.category = { mode: 'COLUMN', value: catCol };
        
        const makeCol = guess(["make", "model"]);
        if (makeCol) newConfig.model = { mode: 'COLUMN', value: makeCol };

        const secCol = guess(["section", "area"]);
        if (secCol) newConfig.section = { mode: 'COLUMN', value: secCol };
        
        const subSecCol = guess(["sub-section", "sub section"]);
        if (subSecCol) newConfig.sub_section = { mode: 'COLUMN', value: subSecCol };
        
        const locCol = guess(["location", "mounting"]);
        if (locCol) newConfig.location = { mode: 'COLUMN', value: locCol };

        setFieldConfig(newConfig);

        // Auto-Guess Specs
        const mappedCols = Object.values(newConfig).filter(c => c.mode === 'COLUMN').map(c => c.value);
        const available = headers.filter(h => !mappedCols.includes(h));
        
        const initialSpecs = {};
        available.forEach(h => {
             let target = h;
             if(h.toLowerCase().includes("power rating")) target = "Power Rating";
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

  const updateConfig = (field, mode, value) => {
      setFieldConfig(prev => ({ ...prev, [field]: { mode, value } }));
  };

  const toggleSpec = (header) => {
    setSpecMapping(prev => ({ ...prev, [header]: { ...prev[header], included: !prev[header].included } }));
  };

  const updateSpecTargetName = (header, newName) => {
      setSpecMapping(prev => ({ ...prev, [header]: { ...prev[header], targetName: newName } }));
  };

  const toggleRowSelection = (idx) => {
      setSelectedRowIndices(prev => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleAllRows = () => {
      const allSelected = Object.keys(selectedRowIndices).length === excelData.length;
      if (allSelected) setSelectedRowIndices({});
      else {
          const all = {};
          excelData.forEach((_, i) => all[i] = true);
          setSelectedRowIndices(all);
      }
  };

  const executeImport = async () => {
      // 1. PRE-VALIDATION (Check Config)
      if ((fieldConfig.name.mode === 'COLUMN' && !fieldConfig.name.value) || (fieldConfig.name.mode === 'FIXED' && !fieldConfig.name.value)) {
          return alert("CRITICAL: Asset Name is not mapped.");
      }
      if ((fieldConfig.tag_number.mode === 'COLUMN' && !fieldConfig.tag_number.value) || (fieldConfig.tag_number.mode === 'FIXED' && !fieldConfig.tag_number.value)) {
          return alert("CRITICAL: Tag Number is not mapped.");
      }

      // 2. PROCESS ROWS
      const assetsToImport = [];
      const errors = [];

      excelData.forEach((row, idx) => {
        if (!selectedRowIndices[idx]) return;

        // Resolve Value (Column vs Fixed vs Custom OTHER)
        const getVal = (field) => {
            const conf = fieldConfig[field];
            if (conf.mode === 'COLUMN') return row[conf.value];
            // FIXED Mode: Check if it's "OTHER"
            if (conf.mode === 'FIXED' && conf.value === 'OTHER') {
                return importCustomValues[field]; // Grab from custom input state
            }
            return conf.value;
        };

        const name = getVal('name');
        const tag = getVal('tag_number');
        const dept = getVal('department');
        const section = getVal('section');
        const sub = getVal('sub_section');
        const loc = getVal('location');

        // ROW VALIDATION
        if (!name || !tag) {
            errors.push(`Row ${idx + 2}: Missing Name or Tag Number.`);
            return;
        }
        if (!dept) {
            errors.push(`Row ${idx + 2}: Missing Department (Check your Fixed/Manual selection).`);
            return;
        }
        if (!section && !sub && !loc) {
            errors.push(`Row ${idx + 2}: Missing Location info (needs Section, Sub-section, or Location).`);
            return;
        }

        const asset = {
            name: name,
            tag_number: tag,
            serial_number: getVal('serial_number'),
            model: getVal('model'),
            category: getVal('category'),
            department: dept,
            section: section,
            sub_section: sub,
            location: loc,
            specs: {}
        };

        // Map Specs
        Object.keys(specMapping).forEach(header => {
            const config = specMapping[header];
            if (config.included && row[header]) {
                asset.specs[config.targetName] = row[header];
            }
        });

        assetsToImport.push(asset);
      });

      if (errors.length > 0) {
          alert(`Validation Failed for ${errors.length} rows:\n` + errors.slice(0, 5).join("\n") + "\n...");
          if (assetsToImport.length === 0) return; // Stop if nothing is valid
          if (!window.confirm(`Proceed with the ${assetsToImport.length} valid rows?`)) return;
      }

      try {
        const token = localStorage.getItem("token");
        const res = await axios.post("http://localhost:5000/api/assets/batch", { assets: assetsToImport }, { 
          headers: { Authorization: `Bearer ${token}` }
        });
        alert(res.data.message);
        setImportMode(false);
        setExcelData([]);
        setImportCustomValues({ category: "", department: "" }); // Reset
        fetchAssets();
      } catch (err) {
        const msg = err.response?.data?.error || err.message || "Unknown Server Error";
        alert("Import Failed: " + msg);
      }
  };


  // ==================================================================================
  // --- STANDARD ACTIONS ---
  // ==================================================================================
  
  const handleUploadDoc = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    try {
      const token = localStorage.getItem("token");
      await axios.post(`http://localhost:5000/api/assets/${selectedAsset.id}/documents`, formData, { headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" }});
      fetchDocs(selectedAsset.id);
    } catch (err) { alert("Upload Failed"); }
  };
  const handleDownloadDoc = async (doc) => {
    const token = localStorage.getItem("token");
    const response = await axios.get(`http://localhost:5000/api/assets/documents/${doc.id}/download`, { headers: { Authorization: `Bearer ${token}` }, responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', doc.file_name);
    document.body.appendChild(link);
    link.click();
  };
  const handleDeleteDoc = async (docId) => {
    if(!window.confirm("Delete file?")) return;
    try {
      const token = localStorage.getItem("token");
      await axios.delete(`http://localhost:5000/api/assets/documents/${docId}`, { headers: { Authorization: `Bearer ${token}` }});
      fetchDocs(selectedAsset.id);
    } catch(err) { alert("Failed"); }
  };
  const handleDeleteAsset = async (id) => {
    if(!window.confirm("Delete Asset?")) return;
    try {
        const token = localStorage.getItem("token");
        await axios.delete(`http://localhost:5000/api/assets/${id}`, { headers: { Authorization: `Bearer ${token}` }});
        fetchAssets();
        setSelectedAsset(null);
    } catch(err) { alert("Failed"); }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    const finalCategory = newAsset.category === "OTHER" ? customCategory : newAsset.category;
    const finalDept = newAsset.department === "OTHER" ? customDept : newAsset.department;

    if (!finalCategory) return alert("Please specify the Category.");
    if (!finalDept && showDeptField) return alert("Please specify the Department.");

    const specsObj = {};
    manualSpecs.forEach(s => { if(s.key && s.value) specsObj[s.key] = s.value; });

    const payload = { 
      ...newAsset, category: finalCategory, department: finalDept || user.department, specs: specsObj 
    };

    try {
      const token = localStorage.getItem("token");
      await axios.post("http://localhost:5000/api/assets", payload, { headers: { Authorization: `Bearer ${token}` }});
      setCreateOpen(false);
      setNewAsset({ name: "", model: "", tag_number: "", serial_number: "", department: "", location: "", category: "", section: "", sub_section: "" });
      setCustomCategory("");
      setCustomDept("");
      setManualSpecs([{ key: "", value: "" }]);
      fetchAssets();
    } catch(err) { alert(err.response?.data?.error); }
  };

  const addSpecRow = () => setManualSpecs([...manualSpecs, { key: "", value: "" }]);
  const updateSpecRow = (index, field, val) => {
      const newSpecs = [...manualSpecs];
      newSpecs[index][field] = val;
      setManualSpecs(newSpecs);
  };

  // --- RENDER HELPERS ---
  const ConfigRow = ({ label, field, options, isDropdown }) => {
      const conf = fieldConfig[field];
      return (
          <div className="flex flex-col gap-1 mb-3">
              <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-500 uppercase">{label}</span>
                  <div className="flex bg-black/40 rounded border border-white/10 p-0.5">
                      <button 
                        onClick={() => updateConfig(field, 'COLUMN', '')}
                        className={`text-[10px] px-2 py-0.5 rounded ${conf.mode === 'COLUMN' ? 'bg-cyan-600 text-white' : 'text-gray-500 hover:text-white'}`}
                      >
                        Excel
                      </button>
                      <button 
                        onClick={() => updateConfig(field, 'FIXED', '')}
                        className={`text-[10px] px-2 py-0.5 rounded ${conf.mode === 'FIXED' ? 'bg-purple-600 text-white' : 'text-gray-500 hover:text-white'}`}
                      >
                        Manual
                      </button>
                  </div>
              </div>
              
              {conf.mode === 'COLUMN' ? (
                  <select 
                    className="w-full bg-[#1a1a1a] border border-white/10 rounded p-2 text-sm text-cyan-400 outline-none focus:border-cyan-500"
                    value={conf.value}
                    onChange={e => updateConfig(field, 'COLUMN', e.target.value)}
                  >
                      <option className="bg-[#1a1a1a] text-gray-500" value="">(Select Column)</option>
                      {excelHeaders.map(h => <option key={h} className="bg-[#1a1a1a] text-white" value={h}>{h}</option>)}
                  </select>
              ) : (
                  <div className="space-y-2">
                      {isDropdown ? (
                        <select 
                            className="w-full bg-[#1a1a1a] border border-white/10 rounded p-2 text-sm text-purple-400 outline-none focus:border-purple-500"
                            value={conf.value}
                            onChange={e => updateConfig(field, 'FIXED', e.target.value)}
                        >
                            <option className="bg-[#1a1a1a] text-gray-500" value="">(Select Fixed Value)</option>
                            {options.map(o => <option key={o} className="bg-[#1a1a1a] text-white" value={o}>{o}</option>)}
                            <option value="OTHER" className="bg-[#1a1a1a] text-yellow-400 font-bold">+ OTHER (NEW)</option>
                        </select>
                      ) : (
                        <input 
                            className="w-full bg-[#1a1a1a] border border-white/10 rounded p-2 text-sm text-purple-400 outline-none focus:border-purple-500"
                            placeholder={`Enter Fixed ${label}...`}
                            value={conf.value}
                            onChange={e => updateConfig(field, 'FIXED', e.target.value)}
                        />
                      )}

                      {/* SHOW CUSTOM INPUT IF 'OTHER' IS SELECTED */}
                      {isDropdown && conf.value === 'OTHER' && (
                          <input 
                            className="w-full bg-yellow-900/20 border border-yellow-500/50 p-2 rounded text-yellow-200 text-sm animate-in fade-in"
                            placeholder={`Type new ${label}...`}
                            value={importCustomValues[field]}
                            onChange={e => setImportCustomValues(prev => ({...prev, [field]: e.target.value}))}
                            required
                          />
                      )}
                  </div>
              )}
          </div>
      );
  };

  // ----------------------------------------------------------------------------------
  // MAIN RENDER
  // ----------------------------------------------------------------------------------

  if (isImportMode) {
      return (
          <div className="p-6 h-screen flex flex-col bg-[#050b14] absolute inset-0 z-50 animate-in fade-in">
              {/* IMPORT HEADER */}
              <div className="flex justify-between items-center mb-4 border-b border-white/10 pb-4">
                  <div>
                      <h1 className="text-2xl font-bold text-white flex items-center gap-2"><FileSpreadsheet className="text-green-400"/> IMPORT STUDIO</h1>
                      <p className="text-xs text-gray-400">Map columns and select rows to import.</p>
                  </div>
                  <div className="flex gap-3">
                      <button onClick={() => setImportMode(false)} className="px-6 py-2 bg-gray-800 rounded text-white text-sm font-bold border border-white/10 hover:bg-gray-700">CANCEL IMPORT</button>
                      <button onClick={executeImport} className="px-6 py-2 bg-green-600 rounded text-white text-sm font-bold shadow-lg shadow-green-900/20 hover:bg-green-500">CONFIRM & IMPORT</button>
                  </div>
              </div>

              <div className="flex-1 flex gap-6 overflow-hidden">
                  
                  {/* LEFT SIDEBAR: MAPPING */}
                  <div className="w-[350px] flex flex-col gap-4 overflow-y-auto pr-2 custom-scrollbar pb-10">
                      
                      {/* ALERT */}
                      <div className="bg-yellow-900/20 border border-yellow-500/30 p-3 rounded-xl flex gap-2 items-start">
                          <AlertTriangle size={16} className="text-yellow-500 mt-1 flex-shrink-0"/>
                          <div className="text-[10px] text-yellow-200">
                              <b>Mandatory Fields:</b> Name, Tag No, Dept, and at least one Location field.
                          </div>
                      </div>

                      {/* CORE IDENTITY */}
                      <div className="bg-[#121212] p-4 rounded-xl border border-white/10">
                          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2"><Tag size={14} className="text-cyan-400"/> IDENTITY</h3>
                          <ConfigRow label="Asset Name *" field="name" />
                          <ConfigRow label="Tag Number *" field="tag_number" />
                          <ConfigRow label="Serial No (Mfg)" field="serial_number" />
                          <ConfigRow label="Make / Model" field="model" />
                      </div>

                      {/* CLASSIFICATION */}
                      <div className="bg-[#121212] p-4 rounded-xl border border-white/10">
                          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2"><Layers size={14} className="text-purple-400"/> CLASSIFICATION</h3>
                          <ConfigRow label="Category" field="category" isDropdown options={categoryList} />
                          <ConfigRow label="Department *" field="department" isDropdown options={deptList} />
                      </div>

                      {/* LOCATION */}
                      <div className="bg-[#121212] p-4 rounded-xl border border-white/10">
                          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2"><MapPin size={14} className="text-yellow-400"/> LOCATION</h3>
                          <ConfigRow label="Section" field="section" />
                          <ConfigRow label="Sub-Section" field="sub_section" />
                          <ConfigRow label="Exact Location" field="location" />
                      </div>

                      {/* TECHNICAL SPECS */}
                      <div className="bg-[#121212] p-4 rounded-xl border border-white/10">
                          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2"><Settings size={14} className="text-pink-400"/> TECHNICAL SPECS</h3>
                          <p className="text-[10px] text-gray-500 mb-3">Check columns to save as specs. Rename if needed.</p>
                          <div className="space-y-2">
                              {Object.keys(specMapping).map(h => (
                                  <div key={h} className={`p-2 rounded border transition-all ${specMapping[h].included ? 'bg-pink-900/20 border-pink-500/50' : 'bg-black/30 border-white/5'}`}>
                                      <div className="flex items-center gap-2 mb-2">
                                          <button onClick={() => toggleSpec(h)} className={`w-4 h-4 rounded border flex items-center justify-center ${specMapping[h].included ? 'bg-pink-500 border-pink-500' : 'border-gray-600'}`}>
                                              {specMapping[h].included && <Check size={10} className="text-white"/>}
                                          </button>
                                          <span className="text-xs text-gray-300 truncate w-40" title={h}>{h}</span>
                                      </div>
                                      {specMapping[h].included && (
                                          <input 
                                            className="w-full bg-black/50 border border-white/10 rounded px-2 py-1 text-xs text-white outline-none focus:border-pink-500"
                                            value={specMapping[h].targetName}
                                            onChange={e => updateSpecTargetName(h, e.target.value)}
                                            placeholder="Target Name..."
                                          />
                                      )}
                                  </div>
                              ))}
                          </div>
                      </div>

                  </div>

                  {/* RIGHT SIDE: PREVIEW TABLE */}
                  <div className="flex-1 bg-[#121212] border border-white/10 rounded-xl overflow-hidden flex flex-col">
                      <div className="p-3 bg-white/5 border-b border-white/10 flex justify-between items-center">
                          <h3 className="text-sm font-bold text-white">DATA PREVIEW & SELECTION</h3>
                          <div className="text-xs text-gray-400">
                              Selected: <span className="text-green-400 font-bold">{Object.keys(selectedRowIndices).length}</span> / {excelData.length} Rows
                          </div>
                      </div>
                      <div className="flex-1 overflow-auto">
                          <table className="w-full text-left border-collapse">
                              <thead className="sticky top-0 bg-[#1a1a1a] z-10 shadow-sm">
                                  <tr>
                                      <th className="p-3 border-b border-white/10 w-10 text-center">
                                          <button onClick={toggleAllRows} className="text-gray-400 hover:text-white"><CheckSquare size={16}/></button>
                                      </th>
                                      {excelHeaders.map(h => (
                                          <th key={h} className="p-3 border-b border-white/10 text-xs font-bold text-gray-500 uppercase whitespace-nowrap bg-[#1a1a1a]">
                                              {h}
                                              {/* Highlight if mapped */}
                                              {Object.values(fieldConfig).some(c => c.mode === 'COLUMN' && c.value === h) && (
                                                  <div className="h-1 w-full bg-cyan-500 mt-1 rounded-full"/>
                                              )}
                                              {specMapping[h]?.included && (
                                                  <div className="h-1 w-full bg-pink-500 mt-1 rounded-full"/>
                                              )}
                                          </th>
                                      ))}
                                  </tr>
                              </thead>
                              <tbody className="text-xs text-gray-300 font-mono">
                                  {excelData.map((row, idx) => (
                                      <tr key={idx} className={`border-b border-white/5 hover:bg-white/5 transition-colors ${selectedRowIndices[idx] ? 'bg-green-900/10' : ''}`}>
                                          <td className="p-3 text-center border-r border-white/5">
                                              <button onClick={() => toggleRowSelection(idx)}>
                                                  {selectedRowIndices[idx] ? <CheckSquare size={16} className="text-green-400"/> : <Square size={16} className="text-gray-600"/>}
                                              </button>
                                          </td>
                                          {excelHeaders.map(h => (
                                              <td key={h} className="p-3 whitespace-nowrap border-r border-white/5 max-w-[200px] truncate" title={row[h]}>{row[h]}</td>
                                          ))}
                                      </tr>
                                  ))}
                              </tbody>
                          </table>
                      </div>
                  </div>

              </div>
          </div>
      );
  }

  // ----------------------------------------------------------------------------------
  // STANDARD VIEW (No Changes here, just re-rendering existing)
  // ----------------------------------------------------------------------------------

  return (
    <div className="p-6 max-w-[1800px] mx-auto animate-in fade-in h-[calc(100vh-80px)] flex flex-col">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">ASSET DATABASE</h1>
          <p className="text-gray-400 text-xs mt-1 uppercase tracking-widest">Manage Fleet & Specifications</p>
        </div>
        <div className="flex gap-3">
            {canCreate && (
              <>
                <label className="flex items-center gap-2 px-4 py-2 bg-green-600/20 text-green-400 border border-green-500/30 rounded-lg hover:bg-green-600/30 transition-all font-bold text-sm cursor-pointer shadow-lg shadow-green-900/20">
                  <FileSpreadsheet size={18}/> IMPORT FROM EXCEL
                  <input type="file" hidden accept=".xlsx" onChange={handleFileUpload} />
                </label>
                <button 
                  onClick={() => setCreateOpen(true)} 
                  className="flex items-center gap-2 px-4 py-2 bg-cyan-600 text-white rounded-lg hover:bg-cyan-500 transition-all font-bold text-sm shadow-lg shadow-cyan-900/50"
                >
                  <Plus size={18}/> NEW ASSET
                </button>
              </>
            )}
        </div>
      </div>

      <div className="bg-[#121212] border border-white/10 rounded-xl p-3 mb-4 flex items-center gap-3 w-full max-w-2xl">
        <Search className="text-gray-500" size={20}/>
        <input 
          className="bg-transparent text-white w-full outline-none placeholder-gray-600 text-sm" 
          placeholder="Search by Name, Tag No, Section..." value={search} onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div className="flex-1 bg-[#0a0a0a] border border-white/10 rounded-2xl overflow-hidden shadow-2xl relative">
        <div className="overflow-auto h-full">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-[#151515] z-10 shadow-sm">
              <tr className="text-xs text-gray-500 uppercase font-bold border-b border-white/10">
                <th className="p-4 w-12"></th>
                <th className="p-4">Tag No (Unique)</th>
                <th className="p-4">Description</th>
                <th className="p-4">Section</th>
                <th className="p-4">Department</th>
                <th className="p-4">Category</th>
              </tr>
            </thead>
            <tbody className="text-sm text-gray-300">
              {assets.filter(a => 
                  a.name.toLowerCase().includes(search.toLowerCase()) || 
                  a.tag_number?.toLowerCase().includes(search.toLowerCase()) ||
                  (a.section && a.section.toLowerCase().includes(search.toLowerCase()))
              ).map(a => (
                <tr key={a.id} onClick={() => setSelectedAsset(a)} className="border-b border-white/5 hover:bg-white/5 cursor-pointer transition-colors group">
                  <td className="p-4"><div className="w-2 h-2 rounded-full bg-gray-600 group-hover:bg-cyan-400 transition-colors"></div></td>
                  <td className="p-4 font-mono text-cyan-400">{a.tag_number || "N/A"}</td>
                  <td className="p-4">
                    <div className="font-bold text-white">{a.name}</div>
                    <div className="text-xs text-gray-500">{a.model}</div>
                  </td>
                  <td className="p-4">
                      <div className="text-white">{a.section}</div>
                      <div className="text-xs text-gray-500">{a.sub_section}</div>
                  </td>
                  <td className="p-4"><span className="bg-white/10 px-2 py-1 rounded text-xs">{a.department}</span></td>
                  <td className="p-4"><span className="text-xs border border-white/10 px-2 py-1 rounded text-gray-400">{a.category || "General"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedAsset && (
        <>
            <div className="fixed inset-0 bg-black/60 z-40 backdrop-blur-sm" onClick={() => setSelectedAsset(null)}/>
            <div className="fixed top-0 right-0 h-full w-[600px] bg-[#121212] border-l border-white/10 z-[60] p-8 shadow-2xl overflow-auto animate-in slide-in-from-right duration-300">
                <div className="flex justify-between items-start mb-6">
                    <div>
                        <h2 className="text-2xl font-bold text-white">{selectedAsset.name}</h2>
                        <div className="text-cyan-400 font-mono text-sm">{selectedAsset.tag_number}</div>
                    </div>
                    <button onClick={() => setSelectedAsset(null)} className="p-2 bg-white/5 rounded-full hover:bg-white/20"><X size={20}/></button>
                </div>
                <div className="grid grid-cols-2 gap-4 mb-6">
                    <div className="bg-white/5 p-3 rounded border border-white/10"><div className="text-xs text-gray-500">Department</div><div className="text-white">{selectedAsset.department}</div></div>
                    <div className="bg-white/5 p-3 rounded border border-white/10"><div className="text-xs text-gray-500">Section</div><div className="text-white">{selectedAsset.section}</div></div>
                    <div className="bg-white/5 p-3 rounded border border-white/10"><div className="text-xs text-gray-500">Sub-Section</div><div className="text-white">{selectedAsset.sub_section}</div></div>
                    <div className="bg-white/5 p-3 rounded border border-white/10"><div className="text-xs text-gray-500">Make/Model</div><div className="text-white">{selectedAsset.model}</div></div>
                    <div className="bg-white/5 p-3 rounded border border-white/10"><div className="text-xs text-gray-500">Serial No (Mfg)</div><div className="text-white">{selectedAsset.serial_number}</div></div>
                </div>
                {selectedAsset.specs && Object.keys(selectedAsset.specs).length > 0 && (
                    <div className="mb-8">
                        <h3 className="font-bold text-white mb-2 flex items-center gap-2 border-b border-white/10 pb-2"><Settings size={16} className="text-purple-400"/> TECHNICAL SPECS</h3>
                        <div className="grid grid-cols-2 gap-2">
                            {Object.entries(selectedAsset.specs).map(([key, val]) => (
                                <div key={key} className="flex justify-between items-center bg-black/40 p-2 rounded border border-white/5">
                                    <span className="text-xs text-gray-500 uppercase">{key}</span>
                                    <span className="text-sm text-cyan-400 font-mono text-right">{val}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
                {canEdit(selectedAsset.department) && (
                    <button onClick={() => handleDeleteAsset(selectedAsset.id)} className="w-full py-2 bg-red-600/10 text-red-500 border border-red-500/30 rounded mb-8 hover:bg-red-600/20"><Trash2 size={16} className="inline mr-2"/> DELETE ASSET</button>
                )}
                <h3 className="font-bold text-white border-b border-white/10 pb-2 mb-4 flex items-center gap-2"><FileText size={18} className="text-yellow-400"/> DOCUMENTS</h3>
                {canEdit(selectedAsset.department) && (
                    <label className="block w-full text-center cursor-pointer bg-blue-600/20 border border-blue-500/30 hover:bg-blue-600/30 text-blue-400 py-3 rounded-lg font-bold mb-4 border-dashed">
                        + UPLOAD FILE
                        <input type="file" className="hidden" onChange={handleUploadDoc} />
                    </label>
                )}
                <div className="space-y-2">
                    {docs.map(doc => (
                        <div key={doc.id} className="bg-white/5 p-3 rounded border border-white/5 flex justify-between items-center">
                            <div className="truncate w-40 text-sm">{doc.file_name}</div>
                            <div className="flex gap-2">
                                <button onClick={() => handleDownloadDoc(doc)} className="text-cyan-400"><Download size={16}/></button>
                                {canEdit(selectedAsset.department) && <button onClick={() => handleDeleteDoc(doc.id)} className="text-red-400"><Trash2 size={16}/></button>}
                            </div>
                        </div>
                    ))}
                    {docs.length === 0 && <div className="text-gray-500 text-sm text-center">No files.</div>}
                </div>
            </div>
        </>
      )}

      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/90 flex items-center justify-center z-[100] backdrop-blur-sm">
           <div className="bg-[#1a1a1a] p-8 rounded-2xl w-[800px] max-h-[90vh] overflow-auto border border-white/20 animate-in zoom-in-95 duration-200">
             <div className="flex justify-between items-center mb-6 border-b border-white/10 pb-4">
                <h2 className="text-2xl font-bold text-white flex items-center gap-3"><Plus className="text-cyan-400"/> NEW ASSET</h2>
                <button onClick={() => setCreateOpen(false)} className="text-gray-500 hover:text-white"><X size={24}/></button>
             </div>
             <form onSubmit={handleCreate} className="space-y-6">
               <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-gray-500 font-bold mb-1 block">Name / Description *</label>
                    <input className="w-full bg-black/50 p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" placeholder="e.g. Centrifugal Pump 01" required value={newAsset.name} onChange={e=>setNewAsset({...newAsset, name: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 font-bold mb-1 block">Tag No (Unique) *</label>
                    <input className="w-full bg-black/50 p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" placeholder="e.g. P-101-A" required value={newAsset.tag_number} onChange={e=>setNewAsset({...newAsset, tag_number: e.target.value})} />
                  </div>
               </div>
               <div className="grid grid-cols-2 gap-4">
                   <div>
                    <label className="text-xs text-gray-500 font-bold mb-1 block">Serial No (Mfg)</label>
                    <input className="w-full bg-black/50 p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" placeholder="e.g. 9988-77" value={newAsset.serial_number} onChange={e=>setNewAsset({...newAsset, serial_number: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 font-bold mb-1 block">Category *</label>
                    <select className="w-full bg-[#1a1a1a] p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" value={newAsset.category} onChange={e=>setNewAsset({...newAsset, category: e.target.value})}>
                        <option className="bg-[#1a1a1a]" value="">Select Category</option>
                        {categoryList.map(c => <option key={c} className="bg-[#1a1a1a]" value={c}>{c}</option>)}
                        <option value="OTHER" className="bg-[#1a1a1a] text-yellow-400 font-bold">+ OTHER (NEW)</option>
                    </select>
                    {newAsset.category === "OTHER" && <input className="w-full mt-2 bg-yellow-900/20 border border-yellow-500/50 p-2 rounded-lg text-yellow-200 text-sm" placeholder="Type New Category..." value={customCategory} onChange={e=>setCustomCategory(e.target.value)} autoFocus required />}
                  </div>
               </div>
               <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs text-gray-500 font-bold mb-1 block">Section</label>
                    <input className="w-full bg-black/50 p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" placeholder="e.g. Utility Block" value={newAsset.section} onChange={e=>setNewAsset({...newAsset, section: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 font-bold mb-1 block">Sub-Section</label>
                    <input className="w-full bg-black/50 p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" placeholder="e.g. Pump Room 1" value={newAsset.sub_section} onChange={e=>setNewAsset({...newAsset, sub_section: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-xs text-gray-500 font-bold mb-1 block">Location</label>
                    <input className="w-full bg-black/50 p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" placeholder="e.g. Floor 0" value={newAsset.location} onChange={e=>setNewAsset({...newAsset, location: e.target.value})} />
                  </div>
               </div>
               <div>
                 <label className="text-xs text-gray-500 font-bold mb-1 block">Department</label>
                 {showDeptField ? (
                    <>
                        <select className="w-full bg-[#1a1a1a] p-3 rounded-xl border border-white/10 text-white text-sm focus:border-cyan-500 outline-none" value={newAsset.department} onChange={e=>setNewAsset({...newAsset, department: e.target.value})}>
                            <option className="bg-[#1a1a1a]" value="">Select Department</option>
                            {deptList.map(d => <option key={d} className="bg-[#1a1a1a]" value={d}>{d}</option>)}
                            <option value="OTHER" className="bg-[#1a1a1a] text-yellow-400 font-bold">+ OTHER (NEW)</option>
                        </select>
                        {newAsset.department === "OTHER" && <input className="w-full mt-2 bg-yellow-900/20 border border-yellow-500/50 p-2 rounded-lg text-yellow-200 text-sm" placeholder="Type New Dept..." value={customDept} onChange={e=>setCustomDept(e.target.value)} autoFocus required />}
                    </>
                 ) : (
                    <div className="w-full bg-white/5 p-3 rounded-xl border border-white/10 text-gray-400 text-sm flex items-center gap-2"><Briefcase size={14} /> Locked: <span className="text-white font-bold">{user.department}</span></div>
                 )}
               </div>
               <div className="border-t border-white/10 pt-4 mt-2">
                 <label className="text-xs text-purple-400 uppercase font-bold mb-2 block">Technical Specs (Optional)</label>
                 {manualSpecs.map((spec, idx) => (
                    <div key={idx} className="flex gap-2 mb-2">
                        <input placeholder="Key (e.g. Power)" className="w-1/3 bg-black/30 p-2 rounded-lg border border-white/10 text-white text-xs focus:border-purple-500 outline-none" value={spec.key} onChange={e => updateSpecRow(idx, 'key', e.target.value)} />
                        <input placeholder="Value (e.g. 75kW)" className="w-2/3 bg-black/30 p-2 rounded-lg border border-white/10 text-white text-xs focus:border-purple-500 outline-none" value={spec.value} onChange={e => updateSpecRow(idx, 'value', e.target.value)} />
                    </div>
                 ))}
                 <button type="button" onClick={addSpecRow} className="text-xs text-gray-400 hover:text-white">+ Add Another Spec</button>
               </div>
               <div className="flex gap-3 pt-4 border-t border-white/10">
                 <button type="button" onClick={() => setCreateOpen(false)} className="flex-1 bg-gray-700 py-3 rounded-xl text-white text-sm font-bold hover:bg-gray-600">CANCEL</button>
                 <button className="flex-1 bg-gradient-to-r from-cyan-600 to-blue-600 py-3 rounded-xl text-white font-bold text-sm hover:from-cyan-500 hover:to-blue-500 shadow-lg">CREATE ASSET</button>
               </div>
             </form>
           </div>
        </div>
      )}

    </div>
  );
};

export default Assets;