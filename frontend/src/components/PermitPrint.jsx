import React from 'react';

const PermitPrint = ({ permit }) => {
  if (!permit) return null;
  const safeJson = (data) => (typeof data === 'string' ? JSON.parse(data) : data) || {};
  const hazards = safeJson(permit.hazards);
  const precautions = safeJson(permit.precautions);
  const ppe = safeJson(permit.safety_required);

  return (
    <div className="hidden print:block fixed inset-0 bg-white z-[9999] p-8 text-black font-sans text-xs leading-tight h-screen w-screen overflow-hidden">
      
      {/* HEADER */}
      <div className="border-2 border-black mb-2 flex h-24">
        <div className="w-1/5 border-r border-black p-2 flex items-center justify-center font-bold text-lg bg-gray-100">CMMS PRO</div>
        <div className="w-3/5 border-r border-black p-2 text-center flex flex-col justify-center">
          <h1 className="text-xl font-bold uppercase">WORK PERMIT (PTW)</h1>
          <p className="text-[10px]">Safety, Health & Environment Dept.</p>
        </div>
        <div className="w-1/5 p-2 flex flex-col justify-center bg-gray-50">
          <div className="font-bold border-2 border-red-600 px-2 py-1 text-center text-red-600">{permit.permit_id}</div>
          <div className="text-center mt-1 font-bold">{permit.priority}</div>
        </div>
      </div>

      {/* 1. ASSET INFO */}
      <div className="border border-black mb-2 p-2">
        <div className="grid grid-cols-4 gap-2">
          <div><span className="font-bold">ASSET:</span> {permit.asset_tag}</div>
          <div className="col-span-2"><span className="font-bold">EQUIPMENT:</span> {permit.asset_name}</div>
          <div><span className="font-bold">LOC:</span> {permit.location || "Main Plant"}</div>
        </div>
      </div>

      {/* 2. DESCRIPTION & VALIDITY */}
      <div className="border border-black mb-2">
        <div className="bg-gray-200 border-b border-black px-2 py-1 font-bold">1. WORK DESCRIPTION & VALIDITY</div>
        <div className="p-2">
          <div className="mb-2 italic min-h-[40px]">{permit.issue_description}</div>
          <div className="grid grid-cols-2 gap-4 border-t border-dotted border-black pt-2">
            <div><span className="font-bold">PERMIT TYPE:</span> <span className="uppercase">{permit.permit_type}</span></div>
            <div><span className="font-bold">VALIDITY:</span> {new Date(permit.valid_from).toLocaleString()} <span className="font-bold mx-2">TO</span> {new Date(permit.valid_to).toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* 3. SAFETY CHECKS */}
      <div className="grid grid-cols-2 gap-2 mb-2">
        <div className="border border-black">
          <div className="bg-gray-200 border-b border-black px-2 py-1 font-bold">2. HAZARDS</div>
          <div className="p-2 grid grid-cols-2 gap-1">{Object.entries(hazards).map(([k, v]) => v && <div key={k} className="flex items-center gap-1">⚠️ <span className="uppercase text-[10px]">{k.replace(/_/g, " ")}</span></div>)}</div>
        </div>
        <div className="border border-black">
          <div className="bg-gray-200 border-b border-black px-2 py-1 font-bold">3. PRECAUTIONS</div>
          <div className="p-2 grid grid-cols-2 gap-1">{Object.entries(precautions).map(([k, v]) => v && <div key={k} className="flex items-center gap-1">✅ <span className="uppercase text-[10px]">{k.replace(/_/g, " ")}</span></div>)}</div>
        </div>
      </div>

      {/* 4. PPE */}
      <div className="border border-black mb-2">
        <div className="bg-gray-200 border-b border-black px-2 py-1 font-bold">4. PPE REQUIRED</div>
        <div className="p-2 flex flex-wrap gap-2">{Object.entries(ppe).map(([k, v]) => v && <div key={k} className="border border-black px-2 py-0.5 uppercase font-bold text-[10px]">{k.replace(/_/g, " ")}</div>)}</div>
      </div>

      {/* 6. AUTHORIZATION (MATCHING PHYSICAL PERMIT) */}
      <div className="border-2 border-black mt-auto">
        <div className="bg-gray-200 border-b border-black px-2 py-1 font-bold text-center">6. AUTHORIZATION & APPROVAL</div>
        
        {/* ROW 1: HEADERS */}
        <div className="flex border-b border-black text-center font-bold bg-gray-50">
          <div className="w-1/4 border-r border-black py-1">ROLE</div>
          <div className="w-1/4 border-r border-black py-1">NAME / DEPT</div>
          <div className="w-1/4 border-r border-black py-1">SIGNATURE</div>
          <div className="w-1/4 py-1">DATE / TIME</div>
        </div>

        {/* ROW 2: ISSUER */}
        <div className="flex border-b border-black h-16">
          <div className="w-1/4 border-r border-black p-2 font-bold text-[10px]">
            PERMIT ISSUER<br/>(Section Incharge)
          </div>
          <div className="w-1/4 border-r border-black p-2">
            <div>{permit.issuer_name}</div>
            <div className="text-[10px] italic">{permit.issuer_designation}</div>
            <div className="text-[10px] font-bold">{permit.issuer_department}</div>
          </div>
          <div className="w-1/4 border-r border-black p-2"></div>
          <div className="w-1/4 p-2"></div>
        </div>

        {/* ROW 3: RECEIVER */}
        <div className="flex h-16">
          <div className="w-1/4 border-r border-black p-2 font-bold text-[10px]">
            PERMIT RECEIVER<br/>(Job Performer)
          </div>
          <div className="w-1/4 border-r border-black p-2">
            <div>{permit.receiver_name}</div>
            <div className="text-[10px] font-bold">{permit.receiver_department}</div>
          </div>
          <div className="w-1/4 border-r border-black p-2"></div>
          <div className="w-1/4 p-2"></div>
        </div>
      </div>

      <div className="text-center text-[8px] mt-1">
        This permit is valid only for the duration and work specified. In case of emergency, work must stop immediately.
      </div>
    </div>
  );
};

export default PermitPrint;