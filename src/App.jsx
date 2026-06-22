import { useState, useEffect, useRef } from "react";

const COLORS = ["#3B82F6","#EF4444","#10B981","#F59E0B","#8B5CF6","#EC4899","#06B6D4","#84CC16","#F97316","#6366F1"];

const PAY = [
  { v: "",       l: "— Non definito",    c: "#9CA3AF" },
  { v: "prev",   l: "Preventivo",        c: "#6B7280" },
  { v: "acc_r",  l: "Acconto richiesto", c: "#F97316" },
  { v: "acc_v",  l: "Acconto versato",   c: "#3B82F6" },
  { v: "sal_r",  l: "Saldo richiesto",   c: "#8B5CF6" },
  { v: "pag",    l: "Pagato ✓",          c: "#10B981" },
  { v: "insol",  l: "Insolvente ✗",      c: "#EF4444" },
];

const LEAVE_TYPES = [
  { v: "ferie",    l: "Ferie",    icon: "🌴", c: "#10B981" },
  { v: "permesso", l: "Permesso", icon: "🕐", c: "#3B82F6" },
  { v: "malattia", l: "Malattia", icon: "🤒", c: "#EF4444" },
  { v: "altro",    l: "Altro",    icon: "📝", c: "#6B7280" },
];

const MAINT_TYPES = ["Tagliando","Revisione","Cambio gomme","Riparazione","Bollo","Assicurazione","Pulizia","Altro"];

const STATO_INT = [
  { v: "aperto",     l: "Aperto",        icon: "📋", c: "#3B82F6" },
  { v: "in_corso",   l: "In lavorazione",icon: "🔧", c: "#F97316" },
  { v: "completato", l: "Completato",     icon: "✅", c: "#10B981" },
  { v: "annullato",  l: "Annullato",      icon: "✗",  c: "#9CA3AF" },
];

const MONTHS = ["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
const DAYS   = ["Lun","Mar","Mer","Gio","Ven","Sab","Dom"];

const DEFAULT_EMPS = [
  "Filippo Rossi","Alex Marini","Giulio Schiavon","Martina Schiavon","Francesco Sartoretto",
  "Tiziano Pontello","Andrea Carniato","Nicola Zandonà","Thomas Cervi","Roberto Callegari",
  "Mattia Minato","Sergio Beltrame","Gianni Andrighetti","Loris Marin","Francesco Rotino",
  "Fabio Girotto","Stefano Marin","Gianni Poloni","Mirko Pettenon","Mattia Piccolo","Piermario Filippetto",
].map((name, i) => ({ id: "de_" + i, name, role: "", color: COLORS[i % COLORS.length] }));

const DEFAULT_VEHS = [
  { id: "dv_0", name: "Ducato Scoperto",      plate: "", notes: "" },
  { id: "dv_1", name: "Daily Scoperto",        plate: "", notes: "" },
  { id: "dv_2", name: "Iveco Gianni-Stefano",  plate: "", notes: "" },
  { id: "dv_3", name: "Iveco Mirko-Mattia",    plate: "", notes: "" },
];

const uid   = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
const toISO = d  => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const empInitials = name => { const p = name.trim().split(/\s+/); return p.length >= 2 ? p[0].charAt(0) + p[p.length-1].charAt(0) : p[0].charAt(0); };
const isWeekend = ds => { const d = new Date(ds + "T12:00:00"); return d.getDay() === 0 || d.getDay() === 6; };
const workDaysBetween = (start, end) => { let count = 0; const cur = new Date(start + "T12:00:00"); const last = new Date(end + "T12:00:00"); while (cur <= last) { const ds=toISO(cur); const hw=getHolidayMap(cur.getFullYear()); if (cur.getDay() !== 0 && cur.getDay() !== 6 && !hw[ds]) count++; cur.setDate(cur.getDate() + 1); } return count; };

// Calcolo Pasqua (algoritmo di Gauss)
const getEaster = y => {
  const a=y%19, b=Math.floor(y/100), c=y%100, d=Math.floor(b/4), e=b%4;
  const f=Math.floor((b+8)/25), g=Math.floor((b-f+1)/3), h=(19*a+b-d-g+15)%30;
  const i=Math.floor(c/4), k=c%4, l=(32+2*e+2*i-h-k)%7;
  const m=Math.floor((a+11*h+22*l)/451);
  const mo=Math.floor((h+l-7*m+114)/31), day=((h+l-7*m+114)%31)+1;
  return new Date(y, mo-1, day);
};
const getItalianHolidays = y => {
  const easter = getEaster(y);
  const pasquetta = new Date(easter); pasquetta.setDate(easter.getDate()+1);
  const fmt = d => toISO(d);
  const fixed = [
    { ds:`${y}-01-01`, name:"Capodanno" },
    { ds:`${y}-01-06`, name:"Epifania" },
    { ds:fmt(easter),   name:"Pasqua" },
    { ds:fmt(pasquetta),name:"Lunedì dell'Angelo" },
    { ds:`${y}-04-25`, name:"Liberazione" },
    { ds:`${y}-05-01`, name:"Festa del Lavoro" },
    { ds:`${y}-06-02`, name:"Repubblica" },
    { ds:`${y}-08-15`, name:"Ferragosto" },
    { ds:`${y}-11-01`, name:"Ognissanti" },
    { ds:`${y}-12-08`, name:"Immacolata" },
    { ds:`${y}-12-25`, name:"Natale" },
    { ds:`${y}-12-26`, name:"Santo Stefano" },
  ];
  return fixed;
};
const HOLIDAYS_CACHE = {};
const getHolidayMap = y => {
  if (!HOLIDAYS_CACHE[y]) HOLIDAYS_CACHE[y] = Object.fromEntries(getItalianHolidays(y).map(h=>[h.ds,h.name]));
  return HOLIDAYS_CACHE[y];
};

const getWeekStart = d => {
  const dt = new Date(d);
  const day = dt.getDay();
  dt.setDate(dt.getDate() + (day === 0 ? -6 : 1 - day));
  dt.setHours(0, 0, 0, 0);
  return dt;
};
const getWeekDays = d => {
  const s = getWeekStart(d);
  return Array.from({ length: 7 }, (_, i) => {
    const dd = new Date(s); dd.setDate(s.getDate() + i); return dd;
  });
};

/* ── tiny form helpers ── */
const Fi = ({ label, ...p }) => (
  <div className="mb-3">
    <label style={{ display:"block", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", marginBottom:"0.25rem" }}>{label}</label>
    <input style={{ width:"100%", border:"1px solid #D1D5DB", borderRadius:"8px", padding:"8px 12px", fontSize:"0.875rem", outline:"none", color:"#111", background:"#fff" }} {...p} />
  </div>
);
const Ft = ({ label, ...p }) => (
  <div className="mb-3">
    <label style={{ display:"block", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", marginBottom:"0.25rem" }}>{label}</label>
    <textarea style={{ width:"100%", border:"1px solid #D1D5DB", borderRadius:"8px", padding:"8px 12px", fontSize:"0.875rem", outline:"none", resize:"none", color:"#111", background:"#fff" }} rows={3} {...p} />
  </div>
);
const Sel = ({ label, children, ...p }) => (
  <div className="mb-3">
    <label style={{ display:"block", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", marginBottom:"0.25rem" }}>{label}</label>
    <select style={{ width:"100%", border:"1px solid #D1D5DB", borderRadius:"8px", padding:"8px 12px", fontSize:"0.875rem", outline:"none", color:"#111", background:"#fff" }} {...p}>{children}</select>
  </div>
);

/* ── Modal wrapper ── */
function Modal({ title, onClose, wide, children }) {
  return (
    <div style={{ position:"fixed", inset:0, zIndex:9999, display:"flex", alignItems:"center", justifyContent:"center", padding:"12px", background:"rgba(0,0,0,0.55)" }}>
      <div style={{ background:"#fff", borderRadius:"16px", boxShadow:"0 20px 60px rgba(0,0,0,0.3)", width:"100%", maxWidth: wide ? "560px" : "400px", overflowY:"auto", maxHeight:"90vh" }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"16px 20px", borderBottom:"1px solid #E5E7EB", position:"sticky", top:0, background:"#fff", zIndex:10, borderRadius:"16px 16px 0 0" }}>
          <h3 style={{ fontWeight:700, color:"#1F2937", margin:0 }}>{title}</h3>
          <button onClick={onClose} style={{ color:"#9CA3AF", fontSize:"24px", lineHeight:1, width:"32px", height:"32px", display:"flex", alignItems:"center", justifyContent:"center", border:"none", background:"none", cursor:"pointer" }}>&times;</button>
        </div>
        <div style={{ padding:"16px 20px" }}>{children}</div>
      </div>
    </div>
  );
}

/* ── Event modal ── */
function EventModal({ emps, vehs, coms, ints, modal, close, save, del }) {
  const isEdit = modal.mode === "edit";
  const d = modal.data || {};
  const initVehIds = d.vehIds || (d.vehId ? [d.vehId] : []);
  const [f, sf] = useState({ date: d.date||"", title: d.title||"", commessaId: d.commessaId||"", interventoId: d.interventoId||"", empIds: d.empIds||[], vehIds: initVehIds, notes: d.notes||"", timeStart: d.timeStart||"", timeEnd: d.timeEnd||"" });
  const u = (k, v) => sf(x => ({ ...x, [k]: v }));
  const tog    = id => u("empIds", f.empIds.includes(id) ? f.empIds.filter(x => x !== id) : [...f.empIds, id]);
  const togVeh = id => u("vehIds", f.vehIds.includes(id) ? f.vehIds.filter(x => x !== id) : [...f.vehIds, id]);
  return (
    <Modal title={isEdit ? "Modifica Impegno" : "Nuovo Impegno"} onClose={close} wide>
      <Fi label="Data *" type="date" value={f.date} onChange={e => u("date", e.target.value)} />
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px" }}>
        <Fi label="Ora inizio" type="time" value={f.timeStart} onChange={e => u("timeStart", e.target.value)} />
        <Fi label="Ora fine"   type="time" value={f.timeEnd}   onChange={e => u("timeEnd",   e.target.value)} />
      </div>
      <Fi label="Titolo *" value={f.title} onChange={e => u("title", e.target.value)} placeholder="es. Installazione finestre Rossi" />
      <Sel label="Commessa collegata" value={f.commessaId} onChange={e => u("commessaId", e.target.value)}>
        <option value="">— Nessuna —</option>
        {coms.map(c => <option key={c.id} value={c.id}>{c.codice} · {c.cliente}</option>)}
      </Sel>
      <Sel label="Intervento collegato" value={f.interventoId} onChange={e => u("interventoId", e.target.value)}>
        <option value="">— Nessuno —</option>
        {(ints||[]).map(i => <option key={i.id} value={i.id}>{i.codice} · {i.cliente}</option>)}
      </Sel>
      <div className="mb-3">
        <label style={{ display:"block", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", marginBottom:"4px" }}>Dipendenti</label>
        <div style={{ display:"flex", flexWrap:"wrap", gap:"8px", padding:"8px", background:"#F9FAFB", borderRadius:"8px", minHeight:"40px" }}>
          {emps.map(e => (
            <button key={e.id} onClick={() => tog(e.id)} style={{ padding:"4px 12px", borderRadius:"9999px", fontSize:"0.75rem", fontWeight:600, border:`2px solid ${e.color}`, background: f.empIds.includes(e.id) ? e.color : "white", color: f.empIds.includes(e.id) ? "white" : e.color, cursor:"pointer" }}>
              {e.name}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-3">
        <label style={{ display:"block", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", marginBottom:"4px" }}>Mezzi aziendali</label>
        <div style={{ display:"flex", flexWrap:"wrap", gap:"8px", padding:"8px", background:"#F9FAFB", borderRadius:"8px", minHeight:"40px" }}>
          {vehs.map(v => (
            <button key={v.id} onClick={() => togVeh(v.id)} style={{ padding:"4px 12px", borderRadius:"9999px", fontSize:"0.75rem", fontWeight:600, border:"2px solid #F59E0B", background: f.vehIds.includes(v.id) ? "#F59E0B" : "white", color: f.vehIds.includes(v.id) ? "white" : "#92400E", cursor:"pointer" }}>
              🚐 {v.name}{v.plate ? ` (${v.plate})` : ""}
            </button>
          ))}
        </div>
      </div>
      <Ft label="Note" value={f.notes} onChange={e => u("notes", e.target.value)} placeholder="Materiali, misure..." />
      <div style={{ display:"flex", gap:"8px", paddingTop:"8px" }}>
        <button onClick={() => { if (!f.date || !f.title) { alert("Data e titolo obbligatori"); return; } save(f, d.id); }} style={{ flex:1, background:"#F59E0B", color:"#fff", padding:"10px", borderRadius:"12px", fontWeight:600, fontSize:"0.875rem", border:"none", cursor:"pointer" }}>{isEdit ? "Salva" : "Crea impegno"}</button>
        {isEdit && <button onClick={() => del(d.id)} style={{ background:"#FEF2F2", color:"#EF4444", padding:"10px 16px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:600, border:"none", cursor:"pointer" }}>Elimina</button>}
      </div>
    </Modal>
  );
}

/* ── Employee modal ── */
function EmpModal({ emps, modal, close, save, del }) {
  const isEdit = modal.mode === "edit";
  const d = modal.data || {};
  const [f, sf] = useState({ name: d.name||"", role: d.role||"", color: d.color||COLORS[emps.length % COLORS.length] });
  const u = (k, v) => sf(x => ({ ...x, [k]: v }));
  return (
    <Modal title={isEdit ? "Modifica Dipendente" : "Nuovo Dipendente"} onClose={close}>
      <Fi label="Nome e Cognome *" value={f.name} onChange={e => u("name", e.target.value)} placeholder="es. Marco Bianchi" />
      <Fi label="Ruolo / Mansione"  value={f.role} onChange={e => u("role", e.target.value)} placeholder="es. Installatore, Falegname..." />
      <div className="mb-4">
        <label style={{ display:"block", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", marginBottom:"8px" }}>Colore identificativo</label>
        <div style={{ display:"flex", gap:"8px", flexWrap:"wrap" }}>
          {COLORS.map(c => <button key={c} onClick={() => u("color", c)} style={{ width:"32px", height:"32px", borderRadius:"50%", background:c, border:`4px solid ${f.color === c ? "#1F2937" : "transparent"}`, cursor:"pointer", padding:0 }} />)}
        </div>
        <div style={{ marginTop:"8px", display:"flex", alignItems:"center", gap:"8px" }}>
          <div style={{ width:"32px", height:"32px", borderRadius:"50%", background:f.color, display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontWeight:700, fontSize:"0.875rem" }}>{f.name.charAt(0) || "?"}</div>
          <span style={{ fontSize:"0.75rem", color:"#9CA3AF" }}>Anteprima</span>
        </div>
      </div>
      <div style={{ display:"flex", gap:"8px" }}>
        <button onClick={() => { if (!f.name) { alert("Nome obbligatorio"); return; } save(f, d.id); }} style={{ flex:1, background:"#F59E0B", color:"#fff", padding:"10px", borderRadius:"12px", fontWeight:600, fontSize:"0.875rem", border:"none", cursor:"pointer" }}>{isEdit ? "Salva" : "Aggiungi"}</button>
        {isEdit && <button onClick={() => del(d.id)} style={{ background:"#FEF2F2", color:"#EF4444", padding:"10px 16px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:600, border:"none", cursor:"pointer" }}>Elimina</button>}
      </div>
    </Modal>
  );
}

/* ── Vehicle modal ── */
function VehModal({ modal, close, save, del }) {
  const isEdit = modal.mode === "edit";
  const d = modal.data || {};
  const [f, sf] = useState({ name: d.name||"", plate: d.plate||"", notes: d.notes||"" });
  const u = (k, v) => sf(x => ({ ...x, [k]: v }));
  return (
    <Modal title={isEdit ? "Modifica Mezzo" : "Nuovo Mezzo"} onClose={close}>
      <Fi label="Nome mezzo *" value={f.name} onChange={e => u("name", e.target.value)} placeholder="es. Furgone Iveco Daily" />
      <Fi label="Targa"        value={f.plate} onChange={e => u("plate", e.target.value)} placeholder="es. AB123CD" />
      <Ft label="Note"         value={f.notes} onChange={e => u("notes", e.target.value)} placeholder="Annotazioni sul mezzo..." />
      <div style={{ display:"flex", gap:"8px" }}>
        <button onClick={() => { if (!f.name) { alert("Nome obbligatorio"); return; } save(f, d.id); }} style={{ flex:1, background:"#F59E0B", color:"#fff", padding:"10px", borderRadius:"12px", fontWeight:600, fontSize:"0.875rem", border:"none", cursor:"pointer" }}>{isEdit ? "Salva" : "Aggiungi"}</button>
        {isEdit && <button onClick={() => del(d.id)} style={{ background:"#FEF2F2", color:"#EF4444", padding:"10px 16px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:600, border:"none", cursor:"pointer" }}>Elimina</button>}
      </div>
    </Modal>
  );
}

/* ── Sezione fatture (riutilizzata in Com e Int modal) ── */
function FattureSection({ fatture, onChange }) {
  const add = () => onChange([...fatture, { numero:"", importo:"" }]);
  const upd = (i, k, v) => onChange(fatture.map((f, idx) => idx===i ? {...f,[k]:v} : f));
  const rem = i => onChange(fatture.filter((_, idx) => idx!==i));
  const totale = fatture.reduce((s, f) => s + (parseFloat(f.importo)||0), 0);
  return (
    <div className="mb-3">
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"6px" }}>
        <label style={{ fontSize:"0.75rem", fontWeight:600, color:"#4B5563" }}>Fatture emesse</label>
        <button onClick={add} style={{ fontSize:"0.75rem", fontWeight:600, color:"#10B981", background:"#F0FDF4", border:"1px solid #A7F3D0", borderRadius:"8px", padding:"2px 10px", cursor:"pointer" }}>+ Aggiungi fattura</button>
      </div>
      {fatture.length === 0 && <p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:0 }}>Nessuna fattura registrata</p>}
      {fatture.map((fat, i) => (
        <div key={i} style={{ display:"grid", gridTemplateColumns:"1fr 1fr auto", gap:"6px", alignItems:"center", marginBottom:"6px" }}>
          <input placeholder="N° fattura" value={fat.numero} onChange={e => upd(i,"numero",e.target.value)} style={{ border:"1px solid #D1D5DB", borderRadius:"8px", padding:"6px 10px", fontSize:"0.8rem", background:"#fff" }} />
          <input placeholder="Importo €" type="number" value={fat.importo} onChange={e => upd(i,"importo",e.target.value)} style={{ border:"1px solid #D1D5DB", borderRadius:"8px", padding:"6px 10px", fontSize:"0.8rem", background:"#fff" }} />
          <button onClick={() => rem(i)} style={{ background:"#FEF2F2", color:"#EF4444", border:"none", borderRadius:"8px", padding:"6px 8px", cursor:"pointer", fontSize:"0.75rem" }}>✕</button>
        </div>
      ))}
      {fatture.length > 1 && <p style={{ fontSize:"0.75rem", color:"#6B7280", margin:"4px 0 0", textAlign:"right" }}>Totale fatturato: <strong>€ {totale.toLocaleString("it-IT",{minimumFractionDigits:2})} +IVA</strong></p>}
    </div>
  );
}

/* ── Commessa modal ── */
function ComModal({ coms, modal, close, save, del }) {
  const isEdit = modal.mode === "edit";
  const d = modal.data || {};
  const [f, sf] = useState({ codice: d.codice||`COM-${String(coms.length+1).padStart(3,"0")}`, cliente: d.cliente||"", indirizzo: d.indirizzo||"", descrizione: d.descrizione||"", importo: d.importo||"", pagamento: d.pagamento||"", notePag: d.notePag||"", note: d.note||"", fatture: d.fatture||[] });
  const u = (k, v) => sf(x => ({ ...x, [k]: v }));
  const pay = PAY.find(p => p.v === f.pagamento) || PAY[0];
  return (
    <Modal title={isEdit ? "Modifica Commessa" : "Nuova Commessa"} onClose={close} wide>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px" }}>
        <Fi label="Codice"   value={f.codice}   onChange={e => u("codice",   e.target.value)} />
        <Fi label="Cliente *" value={f.cliente} onChange={e => u("cliente",  e.target.value)} placeholder="Cognome / Ragione sociale" />
      </div>
      <Fi label="Indirizzo cantiere"  value={f.indirizzo}   onChange={e => u("indirizzo",   e.target.value)} placeholder="Via, Città" />
      <Ft label="Descrizione lavori"  value={f.descrizione} onChange={e => u("descrizione", e.target.value)} placeholder="Tipologia serramenti, quantità, materiali..." />
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px" }}>
        <Fi label="Importo totale (€) — IVA esclusa" type="number" value={f.importo} onChange={e => u("importo", e.target.value)} placeholder="0.00" />
        <div className="mb-3">
          <label style={{ display:"block", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", marginBottom:"4px" }}>Stato pagamento</label>
          <select style={{ width:"100%", border:`2px solid ${pay.c}`, borderRadius:"8px", padding:"8px 12px", fontSize:"0.75rem", fontWeight:700, color:pay.c, outline:"none", background:"#fff" }} value={f.pagamento} onChange={e => u("pagamento", e.target.value)}>
            {PAY.map(p => <option key={p.v} value={p.v}>{p.l}</option>)}
          </select>
        </div>
      </div>
      <Fi label="Dettagli pagamento" value={f.notePag} onChange={e => u("notePag", e.target.value)} placeholder="es. Acconto €2.000 ricevuto..." />
      <FattureSection fatture={f.fatture} onChange={v => u("fatture", v)} />
      <Ft label="Note interne" value={f.note} onChange={e => u("note", e.target.value)} placeholder="Specifiche tecniche, riferimenti..." />
      <div style={{ display:"flex", gap:"8px", paddingTop:"8px" }}>
        <button onClick={() => { if (!f.cliente) { alert("Cliente obbligatorio"); return; } save(f, d.id); }} style={{ flex:1, background:"#F59E0B", color:"#fff", padding:"10px", borderRadius:"12px", fontWeight:600, fontSize:"0.875rem", border:"none", cursor:"pointer" }}>{isEdit ? "Salva" : "Crea commessa"}</button>
        {isEdit && <button onClick={() => { save({...f, codice:`COM-${String(coms.length+2).padStart(3,"0")}`, cliente:"", pagamento:"", fatture:[]}, undefined); }} style={{ background:"#EFF6FF", color:"#3B82F6", padding:"10px 14px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:600, border:"none", cursor:"pointer" }} title="Crea una copia di questa commessa">📋 Duplica</button>}
        {isEdit && <button onClick={() => del(d.id)} style={{ background:"#FEF2F2", color:"#EF4444", padding:"10px 16px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:600, border:"none", cursor:"pointer" }}>Elimina</button>}
      </div>
    </Modal>
  );
}

/* ── Leave modal ── */
function LeaveModal({ emps, modal, close, save, del }) {
  const isEdit = modal.mode === "edit";
  const d = modal.data || {};
  const [f, sf] = useState({ empId: d.empId||modal.empId||"", type: d.type||"ferie", dateStart: d.dateStart||"", dateEnd: d.dateEnd||"", timeStart: d.timeStart||"", timeEnd: d.timeEnd||"", notes: d.notes||"" });
  const u = (k, v) => sf(x => ({ ...x, [k]: v }));
  const emp = emps.find(e => e.id === f.empId);
  const dayCount = f.dateStart && f.dateEnd && f.dateStart <= f.dateEnd && f.type !== "permesso"
    ? workDaysBetween(f.dateStart, f.dateEnd) : null;
  return (
    <Modal title={isEdit ? "Modifica Assenza" : "Nuova Assenza"} onClose={close}>
      {!modal.empId && (
        <Sel label="Dipendente *" value={f.empId} onChange={e => u("empId", e.target.value)}>
          <option value="">— Seleziona —</option>
          {emps.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
        </Sel>
      )}
      {emp && (
        <div style={{ marginBottom:"12px", display:"flex", alignItems:"center", gap:"8px", padding:"8px", background:"#F9FAFB", borderRadius:"8px" }}>
          <div style={{ width:"28px", height:"28px", borderRadius:"50%", background:emp.color, display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:"0.75rem", fontWeight:700 }}>{emp.name.charAt(0)}</div>
          <span style={{ fontSize:"0.875rem", fontWeight:600, color:"#374151" }}>{emp.name}</span>
        </div>
      )}
      <div className="mb-3">
        <label style={{ display:"block", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", marginBottom:"4px" }}>Tipo assenza</label>
        <div style={{ display:"flex", gap:"8px", flexWrap:"wrap" }}>
          {LEAVE_TYPES.map(t => (
            <button key={t.v} onClick={() => u("type", t.v)} style={{ padding:"6px 12px", borderRadius:"9999px", fontSize:"0.75rem", fontWeight:700, border:`2px solid ${t.c}`, background: f.type === t.v ? t.c : "white", color: f.type === t.v ? "white" : t.c, cursor:"pointer" }}>
              {t.icon} {t.l}
            </button>
          ))}
        </div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px" }}>
        <Fi label={f.type==="permesso" ? "Data *" : "Dal *"} type="date" value={f.dateStart} onChange={e => u("dateStart", e.target.value)} />
        {f.type !== "permesso"
          ? <Fi label="Al *" type="date" value={f.dateEnd} onChange={e => u("dateEnd", e.target.value)} />
          : <div />
        }
      </div>
      {f.type === "permesso" && (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px" }}>
          <Fi label="Ora inizio" type="time" value={f.timeStart} onChange={e => u("timeStart", e.target.value)} />
          <Fi label="Ora fine"   type="time" value={f.timeEnd}   onChange={e => u("timeEnd",   e.target.value)} />
        </div>
      )}
      {dayCount && <p style={{ fontSize:"0.75rem", color:"#6B7280", marginBottom:"12px", marginTop:"-4px" }}>📅 {dayCount} giorni</p>}
      <Ft label="Note" value={f.notes} onChange={e => u("notes", e.target.value)} placeholder="Note aggiuntive..." />
      <div style={{ display:"flex", gap:"8px", paddingTop:"8px" }}>
        <button onClick={() => { if (!f.empId||!f.dateStart) { alert("Dipendente e data obbligatori"); return; } const payload = f.type==="permesso" ? {...f, dateEnd: f.dateStart} : f; if (payload.dateStart > payload.dateEnd) { alert("La data fine deve essere >= data inizio"); return; } save(payload, d.id); }} style={{ flex:1, background:"#F59E0B", color:"#fff", padding:"10px", borderRadius:"12px", fontWeight:600, fontSize:"0.875rem", border:"none", cursor:"pointer" }}>{isEdit ? "Salva modifiche" : "Registra assenza"}</button>
        {isEdit && <button onClick={() => del(d.id)} style={{ background:"#FEF2F2", color:"#EF4444", padding:"10px 16px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:600, border:"none", cursor:"pointer" }}>Elimina</button>}
      </div>
    </Modal>
  );
}

/* ── Maintenance modal ── */
function MaintModal({ vehs, modal, close, save, del }) {
  const isEdit = modal.mode === "edit";
  const d = modal.data || {};
  const [f, sf] = useState({ vehId: d.vehId||modal.vehId||"", type: d.type||"Tagliando", date: d.date||"", km: d.km||"", cost: d.cost||"", nextDate: d.nextDate||"", notes: d.notes||"" });
  const u = (k, v) => sf(x => ({ ...x, [k]: v }));
  const veh = vehs.find(v => v.id === f.vehId);
  return (
    <Modal title={isEdit ? "Modifica Manutenzione" : "Nuova Manutenzione"} onClose={close} wide>
      {!modal.vehId && (
        <Sel label="Mezzo *" value={f.vehId} onChange={e => u("vehId", e.target.value)}>
          <option value="">— Seleziona —</option>
          {vehs.map(v => <option key={v.id} value={v.id}>{v.name}{v.plate ? ` (${v.plate})` : ""}</option>)}
        </Sel>
      )}
      {veh && (
        <div style={{ marginBottom:"12px", display:"flex", alignItems:"center", gap:"8px", padding:"8px", background:"#F9FAFB", borderRadius:"8px" }}>
          <span style={{ fontSize:"1.25rem" }}>🚐</span>
          <span style={{ fontSize:"0.875rem", fontWeight:600, color:"#374151" }}>{veh.name}</span>
          {veh.plate && <span style={{ fontSize:"0.75rem", color:"#9CA3AF", fontFamily:"monospace" }}>{veh.plate}</span>}
        </div>
      )}
      <div className="mb-3">
        <label style={{ display:"block", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", marginBottom:"4px" }}>Tipo intervento</label>
        <div style={{ display:"flex", flexWrap:"wrap", gap:"6px" }}>
          {MAINT_TYPES.map(t => (
            <button key={t} onClick={() => u("type", t)} style={{ padding:"6px 12px", borderRadius:"9999px", fontSize:"0.75rem", fontWeight:600, border:`2px solid ${f.type === t ? "#374151" : "#E5E7EB"}`, background: f.type === t ? "#374151" : "white", color: f.type === t ? "white" : "#4B5563", cursor:"pointer" }}>{t}</button>
          ))}
        </div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px" }}>
        <Fi label="Data intervento *" type="date" value={f.date}     onChange={e => u("date",     e.target.value)} />
        <Fi label="Prossima scadenza" type="date" value={f.nextDate} onChange={e => u("nextDate", e.target.value)} />
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px" }}>
        <Fi label="Km al momento" type="number" value={f.km}   onChange={e => u("km",   e.target.value)} placeholder="es. 85000" />
        <Fi label="Costo (€)"     type="number" value={f.cost} onChange={e => u("cost", e.target.value)} placeholder="0.00" />
      </div>
      <Ft label="Note / Officina" value={f.notes} onChange={e => u("notes", e.target.value)} placeholder="Officina, parti sostituite, garanzia..." />
      <div style={{ display:"flex", gap:"8px", paddingTop:"8px" }}>
        <button onClick={() => { if (!f.vehId||!f.date) { alert("Mezzo e data obbligatorie"); return; } save(f, d.id); }} style={{ flex:1, background:"#F59E0B", color:"#fff", padding:"10px", borderRadius:"12px", fontWeight:600, fontSize:"0.875rem", border:"none", cursor:"pointer" }}>{isEdit ? "Salva" : "Registra intervento"}</button>
        {isEdit && <button onClick={() => del(d.id)} style={{ background:"#FEF2F2", color:"#EF4444", padding:"10px 16px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:600, border:"none", cursor:"pointer" }}>Elimina</button>}
      </div>
    </Modal>
  );
}

/* ── Intervento modal ── */
function IntModal({ ints, modal, close, save, del }) {
  const isEdit = modal.mode === "edit";
  const d = modal.data || {};
  const [f, sf] = useState({ codice: d.codice||`INT-${String(ints.length+1).padStart(3,"0")}`, tipo: d.tipo||"pagamento", cliente: d.cliente||"", telefono: d.telefono||"", indirizzo: d.indirizzo||"", dataRichiesta: d.dataRichiesta||"", descrizione: d.descrizione||"", stato: d.stato||"aperto", pagamento: d.pagamento||"", importo: d.importo||"", note: d.note||"", fatture: d.fatture||[] });
  const u = (k, v) => sf(x => ({ ...x, [k]: v }));
  const pay = PAY.find(p => p.v === f.pagamento) || PAY[0];
  return (
    <Modal title={isEdit ? "Modifica Intervento" : "Nuovo Intervento"} onClose={close} wide>
      <div className="mb-4">
        <label style={{ display:"block", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", marginBottom:"8px" }}>Tipo intervento *</label>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px" }}>
          <button onClick={() => u("tipo","garanzia")}  style={{ padding:"12px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:700, border:`2px solid ${f.tipo==="garanzia"?"#F97316":"#FED7AA"}`, background:f.tipo==="garanzia"?"#F97316":"#FFF7ED", color:f.tipo==="garanzia"?"white":"#F97316", cursor:"pointer" }}>🛡️ Garanzia</button>
          <button onClick={() => u("tipo","pagamento")} style={{ padding:"12px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:700, border:`2px solid ${f.tipo==="pagamento"?"#10B981":"#A7F3D0"}`, background:f.tipo==="pagamento"?"#10B981":"#F0FDF4", color:f.tipo==="pagamento"?"white":"#10B981", cursor:"pointer" }}>💶 A pagamento</button>
        </div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px" }}>
        <Fi label="Codice"         value={f.codice}        onChange={e => u("codice",        e.target.value)} />
        <Fi label="Data richiesta" type="date" value={f.dataRichiesta} onChange={e => u("dataRichiesta", e.target.value)} />
      </div>
      <Fi label="Cliente *" value={f.cliente} onChange={e => u("cliente", e.target.value)} placeholder="Nome Cognome / Ragione sociale" />
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px" }}>
        <Fi label="Telefono" type="tel" value={f.telefono}  onChange={e => u("telefono",  e.target.value)} placeholder="es. 347 1234567" />
        <Fi label="Indirizzo"           value={f.indirizzo} onChange={e => u("indirizzo", e.target.value)} placeholder="Via, Città" />
      </div>
      <Ft label="Descrizione intervento *" value={f.descrizione} onChange={e => u("descrizione", e.target.value)} placeholder="Problema riscontrato, cosa va fatto..." />
      <div className="mb-3">
        <label style={{ display:"block", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", marginBottom:"8px" }}>Stato avanzamento</label>
        <div style={{ display:"flex", gap:"8px", flexWrap:"wrap" }}>
          {STATO_INT.map(s => (
            <button key={s.v} onClick={() => u("stato", s.v)} style={{ padding:"6px 12px", borderRadius:"9999px", fontSize:"0.75rem", fontWeight:700, border:`2px solid ${s.c}`, background: f.stato===s.v ? s.c : "white", color: f.stato===s.v ? "white" : s.c, cursor:"pointer" }}>{s.icon} {s.l}</button>
          ))}
        </div>
      </div>
      {f.tipo === "pagamento" && (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"8px" }}>
          <Fi label="Importo (€) — IVA esclusa" type="number" value={f.importo} onChange={e => u("importo", e.target.value)} placeholder="0.00" />
          <div className="mb-3">
            <label style={{ display:"block", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", marginBottom:"4px" }}>Stato pagamento</label>
            <select style={{ width:"100%", border:`2px solid ${pay.c}`, borderRadius:"8px", padding:"8px 12px", fontSize:"0.75rem", fontWeight:700, color:pay.c, outline:"none", background:"#fff" }} value={f.pagamento} onChange={e => u("pagamento", e.target.value)}>
              {PAY.map(p => <option key={p.v} value={p.v}>{p.l}</option>)}
            </select>
          </div>
        </div>
      )}
      <FattureSection fatture={f.fatture} onChange={v => u("fatture", v)} />
      <Ft label="Note interne" value={f.note} onChange={e => u("note", e.target.value)} placeholder="Note, riferimenti, materiali..." />
      <div style={{ display:"flex", gap:"8px", paddingTop:"8px" }}>
        <button onClick={() => { if (!f.cliente||!f.descrizione) { alert("Cliente e descrizione obbligatori"); return; } save(f, d.id); }} style={{ flex:1, background:"#F59E0B", color:"#fff", padding:"10px", borderRadius:"12px", fontWeight:600, fontSize:"0.875rem", border:"none", cursor:"pointer" }}>{isEdit ? "Salva modifiche" : "Crea intervento"}</button>
        {isEdit && <button onClick={() => { save({...f, codice:`INT-${String(ints.length+2).padStart(3,"0")}`, cliente:"", stato:"aperto", pagamento:"", fatture:[]}, undefined); }} style={{ background:"#EFF6FF", color:"#3B82F6", padding:"10px 14px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:600, border:"none", cursor:"pointer" }} title="Crea una copia di questo intervento">📋 Duplica</button>}
        {isEdit && <button onClick={() => del(d.id)} style={{ background:"#FEF2F2", color:"#EF4444", padding:"10px 16px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:600, border:"none", cursor:"pointer" }}>Elimina</button>}
      </div>
    </Modal>
  );
}

/* ── Leave dot for calendar ── */
function LeaveDot({ l, onClick }) {
  const lt = LEAVE_TYPES.find(t => t.v === l.type) || LEAVE_TYPES[0];
  return (
    <div title={`${l.emp.name}: ${lt.l}`} onClick={e => { e.stopPropagation(); onClick(l); }} style={{ width:"16px", height:"16px", borderRadius:"50%", background:l.emp.color, display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontWeight:700, flexShrink:0, cursor:"pointer", outline:`2px solid ${lt.c}`, outlineOffset:"1px", fontSize:"0.5rem" }}>
      {empInitials(l.emp.name)}
    </div>
  );
}

/* ── Report pagamenti ── */
function TabReport({ coms, ints, onOpenCom, onOpenInt }) {
  const [filter, setFilter] = useState("tutti");
  const pendingPay = ["", "prev", "acc_r", "acc_v", "sal_r", "insol"];
  const order = { insol:0, sal_r:1, acc_r:2, acc_v:3, prev:4, "":5 };
  const comsPend = coms.filter(c => pendingPay.includes(c.pagamento)).sort((a,b) => (order[a.pagamento]??5)-(order[b.pagamento]??5));
  const intsPend = ints.filter(i => i.tipo==="pagamento" && pendingPay.includes(i.pagamento) && i.stato!=="annullato").sort((a,b) => (order[a.pagamento]??5)-(order[b.pagamento]??5));
  const totComsPend = comsPend.reduce((s,c) => s+(Number(c.importo)||0), 0);
  const totIntsPend = intsPend.reduce((s,i) => s+(Number(i.importo)||0), 0);
  const totPaid = coms.filter(c=>c.pagamento==="pag").reduce((s,c)=>s+(Number(c.importo)||0),0) + ints.filter(i=>i.pagamento==="pag").reduce((s,i)=>s+(Number(i.importo)||0),0);
  const insolventi = [...comsPend.filter(c=>c.pagamento==="insol"), ...intsPend.filter(i=>i.pagamento==="insol")];
  const statCards = [
    { label:"Da incassare (commesse)",  val:totComsPend, c:"#8B5CF6", bg:"#F5F3FF", icon:"🔨" },
    { label:"Da incassare (interventi)",val:totIntsPend, c:"#F97316", bg:"#FFF7ED", icon:"🛠️" },
    { label:"Già incassato",             val:totPaid,     c:"#10B981", bg:"#F0FDF4", icon:"✅" },
    { label:"Insolventi",                val:insolventi.length, c:"#EF4444", bg:"#FEF2F2", icon:"⚠️", isCnt:true },
  ];
  const shown = filter==="com" ? comsPend : filter==="int" ? intsPend : [...comsPend,...intsPend];
  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"16px" }}>
        <div>
          <h2 style={{ fontSize:"1.25rem", fontWeight:700, color:"#111827", margin:0 }}>Report Pagamenti</h2>
          <p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:0 }}>{comsPend.length+intsPend.length} posizioni aperte</p>
        </div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))", gap:"10px", marginBottom:"20px" }}>
        {statCards.map(s => (
          <div key={s.label} style={{ background:s.bg, borderRadius:"14px", padding:"14px", border:`1px solid ${s.c}30` }}>
            <div style={{ fontSize:"1.25rem", marginBottom:"4px" }}>{s.icon}</div>
            <div style={{ fontSize:"1.25rem", fontWeight:700, color:s.c }}>{s.isCnt ? s.val : <>{`€ ${s.val.toLocaleString("it-IT",{maximumFractionDigits:0})}`} <span style={{fontSize:"0.65rem",fontWeight:600,opacity:0.7}}>+IVA</span></>}</div>
            <div style={{ fontSize:"0.7rem", color:s.c, fontWeight:600, opacity:0.8, marginTop:"2px" }}>{s.label}</div>
          </div>
        ))}
      </div>
      <div style={{ display:"flex", gap:"8px", marginBottom:"16px" }}>
        {[{v:"tutti",l:"Tutto"},{v:"com",l:"🔨 Commesse"},{v:"int",l:"🛠️ Interventi"}].map(fi => (
          <button key={fi.v} onClick={() => setFilter(fi.v)} style={{ padding:"6px 14px", borderRadius:"9999px", fontSize:"0.75rem", fontWeight:700, border:"2px solid #6B7280", background:filter===fi.v?"#6B7280":"white", color:filter===fi.v?"white":"#6B7280", cursor:"pointer" }}>{fi.l}</button>
        ))}
      </div>
      {shown.length===0 && (
        <div style={{ background:"#fff", borderRadius:"16px", border:"2px dashed #E5E7EB", padding:"40px", textAlign:"center" }}>
          <div style={{ fontSize:"3rem", marginBottom:"12px" }}>✅</div>
          <p style={{ color:"#6B7280", fontWeight:500 }}>Nessuna posizione aperta!</p>
        </div>
      )}
      <div style={{ display:"flex", flexDirection:"column", gap:"8px" }}>
        {shown.map(item => {
          const isCom = "codice" in item && !("tipo" in item);
          const pay = PAY.find(p => p.v === item.pagamento) || PAY[0];
          return (
            <div key={item.id} onClick={() => isCom ? onOpenCom(item) : onOpenInt(item)} style={{ background:"#fff", borderRadius:"16px", border:"1px solid #E5E7EB", padding:"16px", cursor:"pointer", borderLeft:`4px solid ${pay.c}` }}>
              <div style={{ display:"flex", alignItems:"flex-start", gap:"12px" }}>
                <div style={{ width:"36px", height:"36px", borderRadius:"10px", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"1.1rem", flexShrink:0, background: isCom?"#F5F3FF":"#FFF7ED" }}>{isCom?"🔨":"🛠️"}</div>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:"8px", flexWrap:"wrap", marginBottom:"2px" }}>
                    <span style={{ fontSize:"0.7rem", fontFamily:"monospace", fontWeight:700, color:"#9CA3AF" }}>{item.codice}</span>
                    <span style={{ fontWeight:700, color:"#111827" }}>{item.cliente}</span>
                  </div>
                  {item.indirizzo && <p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:"0 0 4px" }}>📍 {item.indirizzo}</p>}
                  <p style={{ fontSize:"0.8rem", color:"#4B5563", margin:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{item.descrizione}</p>
                  {item.notePag && <p style={{ fontSize:"0.75rem", color:"#6B7280", margin:"4px 0 0" }}>💬 {item.notePag}</p>}
                  {item.fatture && item.fatture.length > 0 && <p style={{ fontSize:"0.72rem", color:"#10B981", margin:"4px 0 0", fontWeight:600 }}>🧾 {item.fatture.map(f=>`Ft. ${f.numero}${f.importo?` — € ${Number(f.importo).toLocaleString("it-IT")}`:""}`).join(" · ")}</p>}
                </div>
                <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:"6px", flexShrink:0 }}>
                  <span style={{ padding:"4px 10px", borderRadius:"9999px", fontSize:"0.7rem", fontWeight:700, color:"#fff", background:pay.c, whiteSpace:"nowrap" }}>{pay.l}</span>
                  {item.importo && <span style={{ fontSize:"0.95rem", fontWeight:700, color:"#374151" }}>€ {Number(item.importo).toLocaleString("it-IT")} <span style={{fontSize:"0.65rem",fontWeight:600,color:"#9CA3AF"}}>+IVA</span></span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop:"24px" }}>
        <h3 style={{ fontSize:"0.875rem", fontWeight:700, color:"#374151", marginBottom:"12px" }}>Riepilogo per stato</h3>
        <div style={{ display:"flex", flexDirection:"column", gap:"6px" }}>
          {PAY.filter(p => p.v !== "pag").map(p => {
            const cCnt = coms.filter(c=>c.pagamento===p.v).length;
            const iCnt = ints.filter(i=>i.tipo==="pagamento"&&i.pagamento===p.v&&i.stato!=="annullato").length;
            const cTot = coms.filter(c=>c.pagamento===p.v).reduce((s,c)=>s+(Number(c.importo)||0),0);
            const iTot = ints.filter(i=>i.tipo==="pagamento"&&i.pagamento===p.v).reduce((s,i)=>s+(Number(i.importo)||0),0);
            if (cCnt+iCnt===0) return null;
            return (
              <div key={p.v} style={{ background:"#fff", borderRadius:"12px", border:`1px solid ${p.c}30`, padding:"10px 14px", display:"flex", alignItems:"center", gap:"12px" }}>
                <div style={{ width:"10px", height:"10px", borderRadius:"50%", background:p.c, flexShrink:0 }} />
                <span style={{ fontSize:"0.875rem", fontWeight:600, color:p.c, flex:1 }}>{p.l}</span>
                <span style={{ fontSize:"0.75rem", color:"#6B7280" }}>{cCnt+iCnt} voci</span>
                <span style={{ fontSize:"0.875rem", fontWeight:700, color:"#374151" }}>€ {(cTot+iTot).toLocaleString("it-IT",{maximumFractionDigits:0})} <span style={{fontSize:"0.65rem",fontWeight:600,color:"#9CA3AF"}}>+IVA</span></span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ── Bacheca ── */
function TabBacheca({ emps }) {
  const [msgs, setMsgs] = useState(() => { try { const r = localStorage.getItem("sch_msgs"); return r ? JSON.parse(r) : []; } catch { return []; } });
  const [author, setAuthor] = useState(() => localStorage.getItem("sch_bauth") || "");
  const [text, setText] = useState("");
  const [delConfirm, setDelConfirm] = useState(null);
  const bottomRef = useRef(null);
  const persistMsgs = d => { try { localStorage.setItem("sch_msgs", JSON.stringify(d)); } catch {} };
  useEffect(() => { if (bottomRef.current) bottomRef.current.scrollIntoView({ behavior:"smooth" }); }, [msgs]);
  const send = () => {
    if (!author.trim()) { alert("Seleziona prima il tuo nome"); return; }
    if (!text.trim()) return;
    const m = { id:uid(), author:author.trim(), text:text.trim(), ts:Date.now(), pinned:false };
    const nd = [...msgs, m]; setMsgs(nd); persistMsgs(nd); setText("");
  };
  const togglePin = id => { const nd = msgs.map(m => m.id===id ? {...m,pinned:!m.pinned} : m); setMsgs(nd); persistMsgs(nd); };
  const delMsg    = id => { const nd = msgs.filter(m => m.id!==id); setMsgs(nd); persistMsgs(nd); setDelConfirm(null); };
  const saveAuthor = v => { setAuthor(v); try { localStorage.setItem("sch_bauth", v); } catch {} };
  const fmtTime = ts => { const d=new Date(ts); const now=new Date(); const diffH=(now-d)/3600000; if(diffH<1) return `${Math.round(diffH*60)} min fa`; if(diffH<24) return `${Math.round(diffH)}h fa`; return d.toLocaleDateString("it-IT",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}); };
  const empColor = name => { const e = emps.find(e=>e.name===name); return e ? e.color : "#6B7280"; };
  const pinnedMsgs = msgs.filter(m=>m.pinned);
  const normalMsgs = msgs.filter(m=>!m.pinned);
  const MsgBubble = ({ m }) => {
    const isMe = m.author === author;
    const col  = empColor(m.author);
    return (
      <div style={{ display:"flex", flexDirection:isMe?"row-reverse":"row", gap:"8px", alignItems:"flex-end", marginBottom:"12px" }}>
        <div style={{ width:"30px", height:"30px", borderRadius:"50%", background:col, display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:"0.75rem", fontWeight:700, flexShrink:0 }}>{m.author.charAt(0)}</div>
        <div style={{ maxWidth:"70%" }}>
          <div style={{ fontSize:"0.7rem", color:"#9CA3AF", marginBottom:"3px", textAlign:isMe?"right":"left" }}>{m.author} · {fmtTime(m.ts)}</div>
          <div style={{ background:isMe?col:"#fff", color:isMe?"#fff":"#1F2937", borderRadius:isMe?"18px 18px 4px 18px":"18px 18px 18px 4px", padding:"10px 14px", fontSize:"0.875rem", border:isMe?"none":"1px solid #E5E7EB", wordBreak:"break-word" }}>
            {m.pinned && <span style={{ fontSize:"0.65rem", background:"rgba(255,255,255,0.25)", padding:"1px 6px", borderRadius:"9999px", marginRight:"6px", fontWeight:700 }}>📌</span>}
            {m.text}
          </div>
          <div style={{ display:"flex", gap:"8px", marginTop:"3px", justifyContent:isMe?"flex-end":"flex-start" }}>
            <button onClick={() => togglePin(m.id)} style={{ fontSize:"0.65rem", color:m.pinned?"#F59E0B":"#9CA3AF", background:"none", border:"none", cursor:"pointer", padding:"2px" }}>{m.pinned?"📌 Fissato":"📌 Fissa"}</button>
            {isMe && <button onClick={() => setDelConfirm(m.id)} style={{ fontSize:"0.65rem", color:"#EF4444", background:"none", border:"none", cursor:"pointer", padding:"2px" }}>🗑 Elimina</button>}
          </div>
        </div>
      </div>
    );
  };
  return (
    <div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"16px" }}>
        <div>
          <h2 style={{ fontSize:"1.25rem", fontWeight:700, color:"#111827", margin:0 }}>Bacheca</h2>
          <p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:0 }}>{msgs.length} messaggi totali</p>
        </div>
      </div>
      <div style={{ background:"#FFFBEB", border:"1px solid #FDE68A", borderRadius:"14px", padding:"12px 16px", marginBottom:"16px", display:"flex", alignItems:"center", gap:"12px", flexWrap:"wrap" }}>
        <span style={{ fontSize:"0.75rem", fontWeight:700, color:"#92400E", whiteSpace:"nowrap" }}>👤 Stai scrivendo come:</span>
        <select value={author} onChange={e => saveAuthor(e.target.value)} style={{ border:"1px solid #FCD34D", borderRadius:"8px", padding:"6px 10px", fontSize:"0.875rem", fontWeight:600, color:"#92400E", background:"#fff", flex:1, minWidth:"160px", outline:"none" }}>
          <option value="">— Seleziona il tuo nome —</option>
          {emps.map(e => <option key={e.id} value={e.name}>{e.name}</option>)}
        </select>
        {author && <div style={{ width:"30px", height:"30px", borderRadius:"50%", background:empColor(author), display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontWeight:700, fontSize:"0.875rem", flexShrink:0 }}>{author.charAt(0)}</div>}
      </div>
      {pinnedMsgs.length > 0 && (
        <div style={{ background:"#FFF7ED", border:"1px solid #FED7AA", borderRadius:"14px", padding:"12px 16px", marginBottom:"16px" }}>
          <div style={{ fontSize:"0.75rem", fontWeight:700, color:"#C2410C", marginBottom:"10px" }}>📌 Messaggi fissati</div>
          {pinnedMsgs.map(m => <MsgBubble key={m.id} m={m} />)}
        </div>
      )}
      <div style={{ background:"#fff", borderRadius:"16px", border:"1px solid #E5E7EB", overflow:"hidden", marginBottom:"12px" }}>
        <div style={{ height:"380px", overflowY:"auto", padding:"16px" }}>
          {normalMsgs.length===0 && msgs.length===0 && (
            <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", height:"100%", color:"#9CA3AF" }}>
              <div style={{ fontSize:"3rem", marginBottom:"8px" }}>💬</div>
              <p style={{ fontWeight:500, margin:0 }}>Nessun messaggio ancora.</p>
              <p style={{ fontSize:"0.75rem", margin:"4px 0 0" }}>Scrivi il primo!</p>
            </div>
          )}
          {normalMsgs.map(m => <MsgBubble key={m.id} m={m} />)}
          <div ref={bottomRef} />
        </div>
        <div style={{ borderTop:"1px solid #F3F4F6", padding:"12px 16px", display:"flex", gap:"8px", alignItems:"flex-end", background:"#F9FAFB" }}>
          <textarea value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key==="Enter"&&!e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder={author ? "Scrivi un messaggio... (Invio per inviare)" : "Seleziona prima il tuo nome"}
            disabled={!author}
            style={{ flex:1, border:"1px solid #E5E7EB", borderRadius:"12px", padding:"10px 14px", fontSize:"0.875rem", outline:"none", resize:"none", background:"#fff", color:"#111", minHeight:"44px", maxHeight:"100px" }}
            rows={1}
          />
          <button onClick={send} disabled={!author||!text.trim()} style={{ width:"44px", height:"44px", borderRadius:"12px", background:(!author||!text.trim())?"#F3F4F6":"#F59E0B", color:(!author||!text.trim())?"#9CA3AF":"#fff", border:"none", cursor:(!author||!text.trim())?"default":"pointer", fontSize:"1.1rem", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>➤</button>
        </div>
      </div>
      {delConfirm && (
        <div style={{ position:"fixed", inset:0, zIndex:9999, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(0,0,0,0.5)" }}>
          <div style={{ background:"#fff", borderRadius:"16px", padding:"24px", maxWidth:"300px", width:"90%", textAlign:"center" }}>
            <div style={{ fontSize:"2rem", marginBottom:"8px" }}>🗑️</div>
            <p style={{ fontWeight:700, color:"#111827", marginBottom:"8px" }}>Eliminare questo messaggio?</p>
            <div style={{ display:"flex", gap:"8px" }}>
              <button onClick={() => setDelConfirm(null)} style={{ flex:1, padding:"10px", borderRadius:"12px", border:"1px solid #E5E7EB", background:"#fff", cursor:"pointer", fontWeight:600, fontSize:"0.875rem" }}>Annulla</button>
              <button onClick={() => delMsg(delConfirm)}  style={{ flex:1, padding:"10px", borderRadius:"12px", background:"#EF4444", color:"#fff", border:"none", cursor:"pointer", fontWeight:600, fontSize:"0.875rem" }}>Elimina</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════
   MAIN APP
   ════════════════════════════════════════ */
/* ── Tab Moduli stampabili ── */
const MATERIALI_PREPOSA = [
  ["Finestre","Pvc","Alluminio","Cassonetti"],
  ["Scuri","Tapparelle","Tende","Zanzariere"],
  ["Sceniche","Motori","Maniglie","Cornici"],
  ["Contatti allarme","Materiale posa","Porte","Blindati"],
];

function FormPrePosa({ emps }) {
  const today = toISO(new Date());
  const [f, sf] = useState({
    data: today, responsabile:"", posatori:"", cliente:"", tecnico:"",
    indirizzo:"", necessita:"", materiali:{}, materialeMancante:"",
    statoVerifica:"", ultimare:"", rimozione:"", piante:false,
    richiesteCliente:"", tempoStimato:"", note:"",
  });
  const u = (k,v) => sf(x=>({...x,[k]:v}));
  const togMat = m => sf(x=>({...x, materiali:{...x.materiali,[m]:!x.materiali[m]}}));

  return (
    <div className="print-form" style={{ background:"#fff", borderRadius:"16px", border:"1px solid #E5E7EB", padding:"24px", maxWidth:"860px", margin:"0 auto" }}>
      {/* Intestazione */}
      <div style={{ borderBottom:"3px solid #111", paddingBottom:"12px", marginBottom:"20px", display:"flex", justifyContent:"space-between", alignItems:"flex-end" }}>
        <div>
          <div style={{ fontSize:"1.1rem", fontWeight:900, letterSpacing:"0.05em", color:"#111" }}>FALEGNAMERIA SCHIAVON</div>
          <div style={{ fontSize:"1.4rem", fontWeight:900, color:"#111", marginTop:"2px" }}>CONTROLLO PRE-POSA</div>
        </div>
        <div style={{ textAlign:"right" }}>
          <label style={{ fontSize:"0.72rem", fontWeight:700, color:"#6B7280" }}>DATA</label>
          <input type="date" value={f.data} onChange={e=>u("data",e.target.value)} style={{ display:"block", border:"none", borderBottom:"2px solid #111", fontSize:"0.95rem", fontWeight:700, color:"#111", outline:"none", background:"transparent", marginTop:"2px" }} />
        </div>
      </div>

      {/* Riga responsabile / posatori */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"16px", marginBottom:"16px" }}>
        {[["responsabile","RESPONSABILE"],["posatori","POSATORI"]].map(([k,l])=>(
          <div key={k}>
            <label style={{ fontSize:"0.68rem", fontWeight:700, color:"#6B7280", letterSpacing:"0.08em" }}>{l}</label>
            <input value={f[k]} onChange={e=>u(k,e.target.value)} style={{ display:"block", width:"100%", border:"none", borderBottom:"2px solid #111", fontSize:"0.95rem", padding:"4px 0", outline:"none", background:"transparent", marginTop:"2px" }} />
          </div>
        ))}
      </div>

      {/* Cliente / Tecnico */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:"16px", marginBottom:"16px" }}>
        {[["cliente","CLIENTE"],["tecnico","TECNICO"]].map(([k,l])=>(
          <div key={k}>
            <label style={{ fontSize:"0.68rem", fontWeight:700, color:"#6B7280", letterSpacing:"0.08em" }}>{l}</label>
            <input value={f[k]} onChange={e=>u(k,e.target.value)} style={{ display:"block", width:"100%", border:"none", borderBottom:"2px solid #111", fontSize:"0.95rem", padding:"4px 0", outline:"none", background:"transparent", marginTop:"2px" }} />
          </div>
        ))}
      </div>

      {/* Indirizzo */}
      <div style={{ marginBottom:"16px" }}>
        <label style={{ fontSize:"0.68rem", fontWeight:700, color:"#6B7280", letterSpacing:"0.08em" }}>INDIRIZZO CANTIERE</label>
        <input value={f.indirizzo} onChange={e=>u("indirizzo",e.target.value)} style={{ display:"block", width:"100%", border:"none", borderBottom:"2px solid #111", fontSize:"0.95rem", padding:"4px 0", outline:"none", background:"transparent", marginTop:"2px" }} />
      </div>

      {/* Necessità particolari */}
      <div style={{ marginBottom:"16px", padding:"12px", background:"#F9FAFB", borderRadius:"8px", border:"1px solid #E5E7EB" }}>
        <label style={{ fontSize:"0.68rem", fontWeight:700, color:"#6B7280", letterSpacing:"0.08em" }}>PARTICOLARI NECESSITÀ (PIANO – GRU – PERMESSI – PARCHEGGI – LIMITI)</label>
        <textarea value={f.necessita} onChange={e=>u("necessita",e.target.value)} rows={2} style={{ display:"block", width:"100%", border:"none", fontSize:"0.875rem", padding:"4px 0", outline:"none", background:"transparent", resize:"vertical", marginTop:"4px" }} />
      </div>

      {/* Materiale da preparare */}
      <div style={{ marginBottom:"16px", padding:"12px", background:"#FFF7ED", borderRadius:"8px", border:"1px solid #FED7AA" }}>
        <label style={{ fontSize:"0.68rem", fontWeight:700, color:"#92400E", letterSpacing:"0.08em", display:"block", marginBottom:"10px" }}>MATERIALE DA PREPARARE</label>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:"6px" }}>
          {MATERIALI_PREPOSA.flat().map(m => (
            <label key={m} style={{ display:"flex", alignItems:"center", gap:"6px", cursor:"pointer", fontSize:"0.8rem", fontWeight:f.materiali[m]?700:400, color:f.materiali[m]?"#EA580C":"#374151" }}>
              <input type="checkbox" checked={!!f.materiali[m]} onChange={()=>togMat(m)} style={{ width:"16px", height:"16px", accentColor:"#EA580C", flexShrink:0 }} />
              {m.toUpperCase()}
            </label>
          ))}
        </div>
      </div>

      {/* Materiale mancante */}
      <div style={{ marginBottom:"16px" }}>
        <label style={{ fontSize:"0.68rem", fontWeight:700, color:"#6B7280", letterSpacing:"0.08em" }}>MATERIALE MANCANTE</label>
        <textarea value={f.materialeMancante} onChange={e=>u("materialeMancante",e.target.value)} rows={2} style={{ display:"block", width:"100%", border:"none", borderBottom:"2px solid #111", fontSize:"0.875rem", padding:"4px 0", outline:"none", background:"transparent", resize:"none", marginTop:"2px" }} />
      </div>

      {/* Stato cantiere / ultimare */}
      {[["statoVerifica","È STATO VERIFICATO LO STATO ATTUALE DEL CANTIERE"],["ultimare","SI PUÒ CONCLUDERE TUTTO O COSA VA ULTIMATO"]].map(([k,l])=>(
        <div key={k} style={{ marginBottom:"16px" }}>
          <label style={{ fontSize:"0.68rem", fontWeight:700, color:"#6B7280", letterSpacing:"0.08em" }}>{l}</label>
          <textarea value={f[k]} onChange={e=>u(k,e.target.value)} rows={2} style={{ display:"block", width:"100%", border:"none", borderBottom:"2px solid #111", fontSize:"0.875rem", padding:"4px 0", outline:"none", background:"transparent", resize:"none", marginTop:"2px" }} />
        </div>
      ))}

      {/* Rimozione / Piante */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr auto", gap:"16px", marginBottom:"16px", alignItems:"start" }}>
        <div>
          <label style={{ fontSize:"0.68rem", fontWeight:700, color:"#6B7280", letterSpacing:"0.08em" }}>RIMOZIONE E SMALTIMENTO? TAGLIARE SOGLIE?</label>
          <textarea value={f.rimozione} onChange={e=>u("rimozione",e.target.value)} rows={2} style={{ display:"block", width:"100%", border:"none", borderBottom:"2px solid #111", fontSize:"0.875rem", padding:"4px 0", outline:"none", background:"transparent", resize:"none", marginTop:"2px" }} />
        </div>
        <label style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:"6px", cursor:"pointer", padding:"12px", background:"#F3F4F6", borderRadius:"8px", fontSize:"0.72rem", fontWeight:700, color:"#374151", textAlign:"center", whiteSpace:"nowrap" }}>
          <input type="checkbox" checked={f.piante} onChange={()=>u("piante",!f.piante)} style={{ width:"20px", height:"20px", accentColor:"#F59E0B" }} />
          ALLEGARE<br/>PIANTE E DISEGNI
        </label>
      </div>

      {/* Richieste cliente */}
      <div style={{ marginBottom:"16px" }}>
        <label style={{ fontSize:"0.68rem", fontWeight:700, color:"#6B7280", letterSpacing:"0.08em" }}>RICHIESTE PARTICOLARI CLIENTE</label>
        <textarea value={f.richiesteCliente} onChange={e=>u("richiesteCliente",e.target.value)} rows={2} style={{ display:"block", width:"100%", border:"none", borderBottom:"2px solid #111", fontSize:"0.875rem", padding:"4px 0", outline:"none", background:"transparent", resize:"none", marginTop:"2px" }} />
      </div>

      {/* Tempo stimato */}
      <div style={{ marginBottom:"16px" }}>
        <label style={{ fontSize:"0.68rem", fontWeight:700, color:"#6B7280", letterSpacing:"0.08em" }}>TEMPO STIMATO PER POSA</label>
        <input value={f.tempoStimato} onChange={e=>u("tempoStimato",e.target.value)} placeholder="es. 2 giorni" style={{ display:"block", width:"100%", border:"none", borderBottom:"2px solid #111", fontSize:"0.95rem", padding:"4px 0", outline:"none", background:"transparent", marginTop:"2px" }} />
      </div>

      {/* Note */}
      <div style={{ marginBottom:"24px" }}>
        <label style={{ fontSize:"0.68rem", fontWeight:700, color:"#6B7280", letterSpacing:"0.08em" }}>NOTE</label>
        <textarea value={f.note} onChange={e=>u("note",e.target.value)} rows={4} style={{ display:"block", width:"100%", border:"none", borderBottom:"2px solid #111", fontSize:"0.875rem", padding:"4px 0", outline:"none", background:"transparent", resize:"vertical", marginTop:"2px" }} />
      </div>

      {/* Bottoni */}
      <div className="no-print" style={{ display:"flex", gap:"12px", justifyContent:"flex-end", borderTop:"1px solid #E5E7EB", paddingTop:"16px" }}>
        <button onClick={() => sf({ data:today, responsabile:"", posatori:"", cliente:"", tecnico:"", indirizzo:"", necessita:"", materiali:{}, materialeMancante:"", statoVerifica:"", ultimare:"", rimozione:"", piante:false, richiesteCliente:"", tempoStimato:"", note:"" })} style={{ padding:"10px 20px", borderRadius:"12px", fontWeight:600, fontSize:"0.875rem", border:"1px solid #E5E7EB", background:"#F9FAFB", color:"#6B7280", cursor:"pointer" }}>🗑️ Svuota</button>
        <button onClick={() => window.print()} style={{ padding:"10px 24px", borderRadius:"12px", fontWeight:700, fontSize:"0.875rem", border:"none", background:"#111", color:"#fff", cursor:"pointer" }}>🖨️ Stampa / Salva PDF</button>
      </div>
    </div>
  );
}

function TabModuli({ emps }) {
  const FORMS = [
    { id:"preposa", icon:"📋", title:"Controllo Pre-Posa", desc:"Scheda di verifica prima dell'installazione in cantiere" },
  ];
  const [selected, setSelected] = useState(null);

  if (selected === "preposa") {
    return (
      <div>
        <button className="no-print" onClick={() => setSelected(null)} style={{ display:"flex", alignItems:"center", gap:"6px", background:"none", border:"none", color:"#6B7280", fontWeight:600, fontSize:"0.875rem", cursor:"pointer", marginBottom:"16px", padding:0 }}>← Torna ai moduli</button>
        <FormPrePosa emps={emps} />
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom:"20px" }}>
        <h2 style={{ fontSize:"1.25rem", fontWeight:700, color:"#111827", margin:0 }}>Moduli stampabili</h2>
        <p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:"4px 0 0" }}>Compila e stampa — oppure salva come PDF dal browser</p>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))", gap:"12px" }}>
        {FORMS.map(fm => (
          <div key={fm.id} onClick={() => setSelected(fm.id)} style={{ background:"#fff", borderRadius:"16px", border:"2px solid #E5E7EB", padding:"20px", cursor:"pointer", transition:"border-color 0.15s" }}
            onMouseEnter={e=>e.currentTarget.style.borderColor="#F59E0B"}
            onMouseLeave={e=>e.currentTarget.style.borderColor="#E5E7EB"}>
            <div style={{ fontSize:"2rem", marginBottom:"8px" }}>{fm.icon}</div>
            <div style={{ fontWeight:700, color:"#111827", marginBottom:"4px" }}>{fm.title}</div>
            <div style={{ fontSize:"0.75rem", color:"#9CA3AF" }}>{fm.desc}</div>
            <div style={{ marginTop:"12px", fontSize:"0.75rem", fontWeight:600, color:"#F59E0B" }}>Apri →</div>
          </div>
        ))}
        {/* Slot futuro */}
        <div style={{ background:"#F9FAFB", borderRadius:"16px", border:"2px dashed #E5E7EB", padding:"20px", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:"120px" }}>
          <div style={{ fontSize:"2rem", marginBottom:"8px", color:"#D1D5DB" }}>➕</div>
          <div style={{ fontSize:"0.75rem", color:"#9CA3AF", textAlign:"center" }}>Altri moduli in arrivo</div>
        </div>
      </div>
    </div>
  );
}

function PinSection({ empId, empName }) {
  const [pins, setPins] = useState(() => { try { return JSON.parse(localStorage.getItem("sch_pins"))||{}; } catch { return {}; } });
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState('');
  const [err, setErr] = useState('');
  const current = pins[empId];
  const save = () => {
    if (!/^\d{3}$/.test(val)) { setErr("Il PIN deve essere esattamente 3 cifre numeriche"); return; }
    const upd = { ...pins, [empId]: val };
    try { localStorage.setItem("sch_pins", JSON.stringify(upd)); } catch {}
    setPins(upd); setEditing(false); setErr(''); setVal('');
  };
  return (
    <div style={{ borderTop:"1px solid #F3F4F6", padding:"10px 16px", background:"#F9FAFB" }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <span style={{ fontSize:"0.75rem", fontWeight:700, color:"#6B7280" }}>🔐 PIN Portale</span>
        {!editing && <button onClick={()=>{setEditing(true);setVal('');setErr('');}} style={{ fontSize:"0.75rem", color:"#6366F1", fontWeight:600, background:"none", border:"none", cursor:"pointer", textDecoration:"underline" }}>{current ? "Cambia" : "Imposta"}</button>}
      </div>
      {!editing && <p style={{ fontSize:"0.75rem", color: current?"#059669":"#9CA3AF", margin:"4px 0 0", fontWeight: current?600:400 }}>{current ? `PIN impostato: ${"•".repeat(3)}` : "Nessun PIN impostato"}</p>}
      {editing && (
        <div style={{ marginTop:"8px", display:"flex", flexDirection:"column", gap:"6px" }}>
          <input value={val} onChange={e=>{ setVal(e.target.value.replace(/\D/g,'').slice(0,3)); setErr(''); }}
            placeholder="3 cifre" maxLength={3} inputMode="numeric"
            style={{ padding:"6px 10px", borderRadius:"8px", border:`1px solid ${err?"#EF4444":"#E5E7EB"}`, fontSize:"0.85rem", width:"100px", letterSpacing:"0.2em", textAlign:"center" }} />
          {err && <span style={{ fontSize:"0.72rem", color:"#EF4444" }}>{err}</span>}
          <div style={{ display:"flex", gap:"6px" }}>
            <button onClick={save} style={{ padding:"5px 14px", borderRadius:"8px", background:"#6366F1", color:"#fff", border:"none", cursor:"pointer", fontWeight:600, fontSize:"0.75rem" }}>Salva</button>
            <button onClick={()=>{setEditing(false);setErr('');}} style={{ padding:"5px 14px", borderRadius:"8px", background:"#F3F4F6", color:"#6B7280", border:"none", cursor:"pointer", fontWeight:600, fontSize:"0.75rem" }}>Annulla</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [tab, setTab]         = useState("cal");
  const [emps, setEmps]       = useState([]);
  const [vehs, setVehs]       = useState([]);
  const [coms, setComs]       = useState([]);
  const [evts, setEvts]       = useState([]);
  const [leaves, setLeaves]   = useState([]);
  const [maints, setMaints]   = useState([]);
  const [ints, setInts]       = useState([]);
  const [logo, setLogo]       = useState(null);
  const [month, setMonth]     = useState(new Date());
  const [weekDate, setWeekDate] = useState(new Date());
  const [calView, setCalView] = useState("week");
  const [calEmpFilter, setCalEmpFilter] = useState([]); // [] = tutti
  const [intFilter, setIntFilter] = useState("tutti");
  const [showCompletati, setShowCompletati] = useState(false);
  const [eM, setEM]       = useState(null);
  const [empM, setEmpM]   = useState(null);
  const [vehM, setVehM]   = useState(null);
  const [comM, setComM]   = useState(null);
  const [leafM, setLeafM] = useState(null);
  const [maintM, setMaintM] = useState(null);
  const [intM, setIntM]   = useState(null);
  const [ready, setReady] = useState(false);

  const today    = new Date();
  const todayISO = toISO(today);

  /* ── load from localStorage ── */
  useEffect(() => {
    const load = k => { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : null; } catch { return null; } };
    const e=load("sch_e"), v=load("sch_v"), c=load("sch_c"), ev=load("sch_ev");
    const l=load("sch_l"), m=load("sch_m"), i=load("sch_int"), lg=load("sch_logo");
    const fe = (e&&e.length>0) ? e : DEFAULT_EMPS;
    const fv = (v&&v.length>0) ? v : DEFAULT_VEHS;
    setEmps(fe); setVehs(fv);
    if (!e||e.length===0) try { localStorage.setItem("sch_e", JSON.stringify(DEFAULT_EMPS)); } catch {}
    if (!v||v.length===0) try { localStorage.setItem("sch_v", JSON.stringify(DEFAULT_VEHS)); } catch {}
    if (c)  setComs(c);
    if (ev) setEvts(ev);
    if (l)  setLeaves(l);
    if (m)  setMaints(m);
    if (lg) setLogo(lg);

    // Seed intervento Stefano Trevisin (eseguito una sola volta)
    const seedTrevisinKey = "sch_seed_trevisin_stefano";
    if (!localStorage.getItem(seedTrevisinKey)) {
      const currentInts = (() => { try { return JSON.parse(localStorage.getItem("sch_int")) || []; } catch { return []; } })();
      const newInt = {
        id: uid(),
        codice: `INT-${String(currentInts.length + 1).padStart(3, "0")}`,
        tipo: "pagamento",
        cliente: "Stefano Trevisin",
        telefono: "347 8889377",
        indirizzo: "Via Vaccari 4, Montebelluna",
        dataRichiesta: "2026-06-12",
        descrizione: "sostituzione motore su tenda Marinello matricola 11ax83",
        stato: "aperto",
        pagamento: "pag",
        importo: "550",
        note: "appena Colusso mi consegna motore organizzare intervento",
      };
      const newInts = [...currentInts, newInt];
      try { localStorage.setItem("sch_int", JSON.stringify(newInts)); } catch {}
      try { localStorage.setItem(seedTrevisinKey, "1"); } catch {}
      setInts(newInts);
    }

    // Seed commessa Della Toffola Arianna (eseguito una sola volta)
    const seedToffolaKey = "sch_seed_toffola_arianna";
    if (!localStorage.getItem(seedToffolaKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(),
        codice: "COM-788",
        cliente: "Della Toffola Arianna",
        indirizzo: "Caviola di Falcade",
        telefono: "333 4683692",
        descrizione: "sostituzione serramenti esterni ed interni",
        importo: "32562",
        pagamento: "acc_v",
        notePag: "Acconto versato € 13.000",
        note: "in produzione da posare entro le ferie",
      };
      const newComs = [...currentComs, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(newComs)); } catch {}
      try { localStorage.setItem(seedToffolaKey, "1"); } catch {}
      setComs(newComs);
    }

    // Seed commessa DM Immobili Montebelluna (eseguito una sola volta)
    const seedDMKey = "sch_seed_dm_immobili";
    if (!localStorage.getItem(seedDMKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(),
        codice: "COM-781",
        cliente: "DM Immobili Montebelluna",
        indirizzo: "Via Marmolada, Montebelluna",
        telefono: "375 5341324",
        descrizione: "nuova costruzione serramenti",
        importo: "146014",
        pagamento: "acc_v",
        notePag: "Due acconti versati da € 29.202 ciascuno (totale acconti € 58.404)",
        note: "trovarsi con Manuel per definire aperture e finiture e mandare in produzione",
      };
      const newComs = [...currentComs, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(newComs)); } catch {}
      try { localStorage.setItem(seedDMKey, "1"); } catch {}
      setComs(newComs);
    }

    // Seed commessa DM Immobili Bassano (eseguito una sola volta)
    const seedDMBassanoKey = "sch_seed_dm_immobili_bassano";
    if (!localStorage.getItem(seedDMBassanoKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(),
        codice: "COM-785",
        cliente: "DM Immobili Bassano",
        indirizzo: "Via Ca' Dolfin 41, Bassano",
        telefono: "",
        descrizione: "nuova costruzione serramenti",
        importo: "132750",
        pagamento: "acc_v",
        notePag: "Due acconti versati da € 26.550 ciascuno (totale acconti € 53.100)",
        note: "trovarsi con Manuel per definire aperture e finiture e mandare in produzione",
      };
      const newComs = [...currentComs, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(newComs)); } catch {}
      try { localStorage.setItem(seedDMBassanoKey, "1"); } catch {}
      setComs(newComs);
    }

    // Seed commessa Immobiliare Galileo Molino Stecca (eseguito una sola volta)
    const seedGalileoKey = "sch_seed_galileo_molino";
    if (!localStorage.getItem(seedGalileoKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(),
        codice: "COM-664",
        cliente: "Immobiliare Galileo Molino Stecca",
        indirizzo: "Biadene di Montebelluna",
        telefono: "",
        descrizione: "",
        importo: "267612",
        pagamento: "",
        notePag: "",
        note: "chiedi a Giulio come fare per acconti",
      };
      const newComs = [...currentComs, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(newComs)); } catch {}
      try { localStorage.setItem(seedGalileoKey, "1"); } catch {}
      setComs(newComs);
    }

    // Seed commessa Studio B+B Visentin Mattia (eseguito una sola volta)
    const seedBBKey = "sch_seed_studio_bb_visentin";
    if (!localStorage.getItem(seedBBKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(),
        codice: "COM-739",
        cliente: "Studio B+B Visentin Mattia",
        indirizzo: "Via Postioma 81, Povegliano",
        telefono: "",
        descrizione: "",
        importo: "50000",
        pagamento: "acc_v",
        notePag: "",
        note: "in produzione da capire quando consegnare",
      };
      const newComs = [...currentComs, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(newComs)); } catch {}
      try { localStorage.setItem(seedBBKey, "1"); } catch {}
      setComs(newComs);
    }

    // Seed intervento Costruzioni MGR (eseguito una sola volta)
    const seedMGRKey = "sch_seed_mgr_vedelago";
    if (!localStorage.getItem(seedMGRKey)) {
      const currentInts = (() => { try { return JSON.parse(localStorage.getItem("sch_int")) || []; } catch { return []; } })();
      const newInt = {
        id: uid(),
        codice: `INT-${String(currentInts.length + 1).padStart(3, "0")}`,
        tipo: "pagamento",
        cliente: "Costruzioni MGR",
        telefono: "",
        indirizzo: "Via Fogazzaro, Secondo Stabile, Vedelago",
        dataRichiesta: "2026-06-12",
        descrizione: "sostituzione vetrocamera 5 pezzi rotti dopo la posa",
        stato: "aperto",
        pagamento: "",
        importo: "1425",
        note: "sentire Claudio per definire quando fare intervento",
      };
      const newInts = [...currentInts, newInt];
      try { localStorage.setItem("sch_int", JSON.stringify(newInts)); } catch {}
      try { localStorage.setItem(seedMGRKey, "1"); } catch {}
      setInts(newInts);
    }

    // Aggiornamento descrizione COM-739 (eseguito una sola volta)
    const seedBBDescKey = "sch_seed_bb_visentin_desc";
    if (!localStorage.getItem(seedBBDescKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const updatedComs = currentComs.map(c => c.codice === "COM-739" ? { ...c, descrizione: "serramenti nuova costruzione" } : c);
      try { localStorage.setItem("sch_c", JSON.stringify(updatedComs)); } catch {}
      try { localStorage.setItem(seedBBDescKey, "1"); } catch {}
      setComs(updatedComs);
    }

    // Seed intervento Bianchini Riccardo (eseguito una sola volta)
    const seedBianchiniKey = "sch_seed_bianchini_riccardo";
    if (!localStorage.getItem(seedBianchiniKey)) {
      const currentInts = (() => { try { return JSON.parse(localStorage.getItem("sch_int")) || []; } catch { return []; } })();
      const newInt = {
        id: uid(),
        codice: `INT-${String(currentInts.length + 1).padStart(3, "0")}`,
        tipo: "pagamento",
        cliente: "Bianchini Riccardo",
        telefono: "347 5494225",
        indirizzo: "Via Levada 32, Povegliano",
        dataRichiesta: "2026-06-12",
        descrizione: "fornitura e posa accessori porte interne",
        stato: "aperto",
        pagamento: "",
        importo: "",
        note: "da fare conteggio lavoro. quando arriva materiale da Pessot organizzare Stefano e Gianni Poloni",
      };
      const newInts = [...currentInts, newInt];
      try { localStorage.setItem("sch_int", JSON.stringify(newInts)); } catch {}
      try { localStorage.setItem(seedBianchiniKey, "1"); } catch {}
      setInts(newInts);
    }

    // Seed intervento + evento Bolzonello Marco (eseguito una sola volta)
    const seedBolzonelloKey = "sch_seed_bolzonello_marco";
    if (!localStorage.getItem(seedBolzonelloKey)) {
      const currentInts = (() => { try { return JSON.parse(localStorage.getItem("sch_int")) || []; } catch { return []; } })();
      const currentEvts = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();
      const currentEmps = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const currentVehs = (() => { try { return JSON.parse(localStorage.getItem("sch_v")) || DEFAULT_VEHS; } catch { return DEFAULT_VEHS; } })();

      const mirko    = currentEmps.find(e => e.name.toLowerCase().includes("mirko"));
      const mattia   = currentEmps.find(e => e.name.toLowerCase().includes("mattia piccolo"));
      const rotino   = currentEmps.find(e => e.name.toLowerCase().includes("rotino"));
      const iveco    = currentVehs.find(v => v.name.toLowerCase().includes("mirko"));
      const ducato   = currentVehs.find(v => v.name.toLowerCase().includes("ducato"));

      const intId = uid();
      const newInt = {
        id: intId,
        codice: `INT-${String(currentInts.length + 1).padStart(3, "0")}`,
        tipo: "pagamento",
        cliente: "Bolzonello Marco",
        telefono: "379 1190517",
        indirizzo: "Via Erizzo, Crocetta del Montello",
        dataRichiesta: "2026-06-12",
        descrizione: "sostituzione vetrocamera rotto e sistemazione tapparella rotta",
        stato: "aperto",
        pagamento: "acc_v",
        importo: "1140",
        note: "",
      };
      const newEvt = {
        id: uid(),
        date: "2026-07-10",
        title: "Bolzonello Marco – vetrocamera e tapparella",
        commessaId: "",
        empIds: [mirko && mirko.id, mattia && mattia.id, rotino && rotino.id].filter(Boolean),
        vehIds: [ducato && ducato.id, iveco && iveco.id].filter(Boolean),
        timeStart: "08:00",
        timeEnd: "12:00",
        notes: "Sostituzione vetrocamera e sistemazione tapparella.",
      };
      const newInts = [...currentInts, newInt];
      const newEvts = [...currentEvts, newEvt];
      try { localStorage.setItem("sch_int", JSON.stringify(newInts)); } catch {}
      try { localStorage.setItem("sch_ev",  JSON.stringify(newEvts)); } catch {}
      try { localStorage.setItem(seedBolzonelloKey, "1"); } catch {}
      setInts(newInts);
      setEvts(newEvts);
    }

    // Fix evento Bolzonello: aggiorna vehId singolo → vehIds multipli (eseguito una sola volta)
    const fixBolzonelloVehKey = "sch_fix_bolzonello_vehids";
    if (!localStorage.getItem(fixBolzonelloVehKey)) {
      const currentVehs2 = (() => { try { return JSON.parse(localStorage.getItem("sch_v")) || DEFAULT_VEHS; } catch { return DEFAULT_VEHS; } })();
      const ducato2 = currentVehs2.find(v => v.name.toLowerCase().includes("ducato"));
      const iveco2  = currentVehs2.find(v => v.name.toLowerCase().includes("mirko"));
      const currentEvts2 = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();
      const fixedEvts = currentEvts2.map(ev => {
        if (ev.title && ev.title.includes("Bolzonello")) {
          const vids = [ducato2 && ducato2.id, iveco2 && iveco2.id].filter(Boolean);
          return { ...ev, vehIds: vids, vehId: undefined };
        }
        // Migrazione generica: converti vehId → vehIds per tutti gli altri eventi
        if (ev.vehId && !ev.vehIds) return { ...ev, vehIds: [ev.vehId], vehId: undefined };
        return ev;
      });
      try { localStorage.setItem("sch_ev", JSON.stringify(fixedEvts)); } catch {}
      try { localStorage.setItem(fixBolzonelloVehKey, "1"); } catch {}
      setEvts(fixedEvts);
    }

    // Seed commessa Fondazione Cariverona (eseguito una sola volta)
    const seedCariverKey = "sch_seed_fondazione_cariverona";
    if (!localStorage.getItem(seedCariverKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(),
        codice: "COM-751",
        cliente: "Fondazione Cariverona",
        indirizzo: "Palazzo del Capitanio, Piazza dei Signori, Verona",
        telefono: "",
        descrizione: "restauro serramenti esistenti",
        importo: "276214.50",
        pagamento: "",
        notePag: "",
        note: "sentire Mirko venerdì 12 giugno la sera per capire quanti serramenti ha montato e fare acconto",
      };
      const newComs = [...currentComs, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(newComs)); } catch {}
      try { localStorage.setItem(seedCariverKey, "1"); } catch {}
      setComs(newComs);
    }

    // Seed eventi calendario Cariverona 8-12 giugno (eseguito una sola volta)
    const seedCariverEvtKey = "sch_seed_cariverona_eventi";
    if (!localStorage.getItem(seedCariverEvtKey)) {
      const currentEvts3 = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();
      const currentEmps3 = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const currentComs3 = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const mirko3  = currentEmps3.find(e => e.name.toLowerCase().includes("mirko"));
      const mattia3 = currentEmps3.find(e => e.name.toLowerCase().includes("mattia piccolo"));
      const com751  = currentComs3.find(c => c.codice === "COM-751");
      const empIds3 = [mirko3 && mirko3.id, mattia3 && mattia3.id].filter(Boolean);
      const giorni  = ["2026-06-08","2026-06-09","2026-06-10","2026-06-11","2026-06-12"];
      const nuoviEvt = giorni.map(date => ({
        id: uid(),
        date,
        title: "Cariverona – restauro serramenti Verona",
        commessaId: com751 ? com751.id : "",
        empIds: empIds3,
        vehIds: [],
        timeStart: "",
        timeEnd: "",
        notes: "Palazzo del Capitanio, Piazza dei Signori, Verona",
      }));
      const newEvts3 = [...currentEvts3, ...nuoviEvt];
      try { localStorage.setItem("sch_ev", JSON.stringify(newEvts3)); } catch {}
      try { localStorage.setItem(seedCariverEvtKey, "1"); } catch {}
      setEvts(newEvts3);
    }

    // Fix eventi Cariverona: aggiunge Iveco Mirko-Mattia (eseguito una sola volta)
    const fixCariverVehKey = "sch_fix_cariverona_veh";
    if (!localStorage.getItem(fixCariverVehKey)) {
      const currentVehs3 = (() => { try { return JSON.parse(localStorage.getItem("sch_v")) || DEFAULT_VEHS; } catch { return DEFAULT_VEHS; } })();
      const iveco3 = currentVehs3.find(v => v.name.toLowerCase().includes("mirko"));
      if (iveco3) {
        const currentEvts4 = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();
        const giorni = ["2026-06-08","2026-06-09","2026-06-10","2026-06-11","2026-06-12"];
        const fixedEvts4 = currentEvts4.map(ev =>
          giorni.includes(ev.date) && ev.title && ev.title.includes("Cariverona")
            ? { ...ev, vehIds: [iveco3.id] }
            : ev
        );
        try { localStorage.setItem("sch_ev", JSON.stringify(fixedEvts4)); } catch {}
        setEvts(fixedEvts4);
      }
      try { localStorage.setItem(fixCariverVehKey, "1"); } catch {}
    }

    // Fix: collega evento 10 luglio all'intervento Bolzonello Marco (eseguito una sola volta)
    const fixBolzonelloIntKey = "sch_fix_bolzonello_interventoid";
    if (!localStorage.getItem(fixBolzonelloIntKey)) {
      const currentEvts5 = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();
      const currentInts5 = (() => { try { return JSON.parse(localStorage.getItem("sch_int")) || []; } catch { return []; } })();
      const bolzInt = currentInts5.find(x => x.cliente && x.cliente.toLowerCase().includes("bolzonello"));
      if (bolzInt) {
        const fixedEvts5 = currentEvts5.map(ev =>
          ev.date === "2026-07-10" && ev.title && ev.title.toLowerCase().includes("bolzonello")
            ? { ...ev, interventoId: bolzInt.id }
            : ev
        );
        try { localStorage.setItem("sch_ev", JSON.stringify(fixedEvts5)); } catch {}
        setEvts(fixedEvts5);
      }
      try { localStorage.setItem(fixBolzonelloIntKey, "1"); } catch {}
    }

    // Seed evento misure GSE Ponzano 16 giugno (eseguito una sola volta)
    const seedGSEKey = "sch_seed_gse_ponzano_16giu";
    if (!localStorage.getItem(seedGSEKey)) {
      const currentEvts6 = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();
      const currentEmps6 = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const filippo = currentEmps6.find(e => e.name.toLowerCase().includes("filippo"));
      const newEvt = {
        id: uid(),
        date: "2026-06-16",
        title: "Misure GSE Filippetto e GSE Mardegan – Ponzano",
        commessaId: "",
        interventoId: "",
        empIds: [filippo && filippo.id].filter(Boolean),
        vehIds: [],
        timeStart: "09:00",
        timeEnd: "",
        notes: "Via Morganella, Ponzano",
      };
      const newEvts6 = [...currentEvts6, newEvt];
      try { localStorage.setItem("sch_ev", JSON.stringify(newEvts6)); } catch {}
      try { localStorage.setItem(seedGSEKey, "1"); } catch {}
      setEvts(newEvts6);
    }

    // Seed evento Fregolent Trevignano 17 giugno (eseguito una sola volta)
    const seedFregolentKey = "sch_seed_fregolent_17giu";
    if (!localStorage.getItem(seedFregolentKey)) {
      const currentEvts7 = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();
      const currentEmps7 = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const filippo7 = currentEmps7.find(e => e.name.toLowerCase().includes("filippo"));
      const giulio7  = currentEmps7.find(e => e.name.toLowerCase().includes("giulio"));
      const newEvt = {
        id: uid(),
        date: "2026-06-17",
        title: "Appuntamento Fregolent Gilberto – cantiere Lucchetta Fabrizio",
        commessaId: "",
        interventoId: "",
        empIds: [filippo7 && filippo7.id, giulio7 && giulio7.id].filter(Boolean),
        vehIds: [],
        timeStart: "08:30",
        timeEnd: "10:30",
        notes: "Via Alta 12, Trevignano",
      };
      const newEvts7 = [...currentEvts7, newEvt];
      try { localStorage.setItem("sch_ev", JSON.stringify(newEvts7)); } catch {}
      try { localStorage.setItem(seedFregolentKey, "1"); } catch {}
      setEvts(newEvts7);
    }

    // Seed commessa Gallina Tania (eseguito una sola volta)
    const seedGallinaKey = "sch_seed_gallina_tania";
    if (!localStorage.getItem(seedGallinaKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(),
        codice: "COM-786",
        cliente: "Gallina Tania",
        indirizzo: "Via Lazzaretto, Montebelluna",
        telefono: "",
        descrizione: "serramenti nuova costruzione",
        importo: "40393",
        pagamento: "acc_v",
        notePag: "",
        note: "inviato disegni e misure al geometra Antonio Pagnan — appena mi dà l'ok produrre falsitelai e consegnare in cantiere",
      };
      const newComs = [...currentComs, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(newComs)); } catch {}
      try { localStorage.setItem(seedGallinaKey, "1"); } catch {}
      setComs(newComs);
    }

    // Seed commessa Costruzioni MGR Istrana (eseguito una sola volta)
    const seedMGRIstranaKey = "sch_seed_mgr_istrana";
    if (!localStorage.getItem(seedMGRIstranaKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(),
        codice: "COM-???",
        cliente: "Costruzioni MGR Istrana",
        indirizzo: "Via San Giovanni Battista, Istrana",
        telefono: "",
        descrizione: "",
        importo: "70638",
        pagamento: "",
        notePag: "",
        note: "andare a fare misure serramenti PVC e mandare in produzione — consegna per settembre",
      };
      const newComs = [...currentComs, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(newComs)); } catch {}
      try { localStorage.setItem(seedMGRIstranaKey, "1"); } catch {}
      setComs(newComs);
    }

    // Ripristino: riporta COM-??? sulla commessa MGR Istrana erroneamente modificata
    const migMGR800RevertKey = "sch_mig_mgr_800_revert";
    if (!localStorage.getItem(migMGR800RevertKey)) {
      const cc = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const upd = cc.map(c => c.cliente === "Costruzioni MGR Istrana" && c.codice === "COM-800" ? { ...c, codice: "COM-???" } : c);
      try { localStorage.setItem("sch_c", JSON.stringify(upd)); } catch {}
      setComs(upd);
      try { localStorage.setItem(migMGR800RevertKey, "1"); } catch {}
    }

    // Seed PIN dipendenti
    const seedPinsKey = "sch_seed_pins_v1";
    if (!localStorage.getItem(seedPinsKey)) {
      const ce = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const find = kw => ce.find(e => e.name.toLowerCase().includes(kw.toLowerCase()));
      const pinMap = {
        ...(find("filippo")         ? { [find("filippo").id]:         "000" } : {}),
        ...(find("alex")            ? { [find("alex").id]:            "000" } : {}),
        ...(find("sartoretto")      ? { [find("sartoretto").id]:      "000" } : {}),
        ...(find("giulio")          ? { [find("giulio").id]:          "000" } : {}),
        ...(find("piermario")       ? { [find("piermario").id]:       "000" } : {}),
        ...(find("martina")         ? { [find("martina").id]:         "000" } : {}),
      };
      const existing = (() => { try { return JSON.parse(localStorage.getItem("sch_pins")) || {}; } catch { return {}; } })();
      const merged = { ...existing, ...pinMap };
      try { localStorage.setItem("sch_pins", JSON.stringify(merged)); } catch {}
      try { localStorage.setItem(seedPinsKey, "1"); } catch {}
    }

    // Seed PIN dipendenti – secondo gruppo
    const seedPins2Key = "sch_seed_pins_v2";
    if (!localStorage.getItem(seedPins2Key)) {
      const ce = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const find = kw => ce.find(e => e.name.toLowerCase().includes(kw.toLowerCase()));
      const pinMap = {
        ...(find("tiziano")     ? { [find("tiziano").id]:     "123" } : {}),
        ...(find("andrighetti") ? { [find("andrighetti").id]: "456" } : {}),
        ...(find("andrea")      ? { [find("andrea").id]:      "789" } : {}),
        ...(find("stefano")     ? { [find("stefano").id]:     "147" } : {}),
        ...(find("roberto")     ? { [find("roberto").id]:     "258" } : {}),
        ...(find("minato")      ? { [find("minato").id]:      "369" } : {}),
      };
      const existing = (() => { try { return JSON.parse(localStorage.getItem("sch_pins")) || {}; } catch { return {}; } })();
      try { localStorage.setItem("sch_pins", JSON.stringify({ ...existing, ...pinMap })); } catch {}
      try { localStorage.setItem(seedPins2Key, "1"); } catch {}
    }

    // Seed PIN dipendenti – terzo gruppo
    const seedPins3Key = "sch_seed_pins_v3";
    if (!localStorage.getItem(seedPins3Key)) {
      const ce = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const find = kw => ce.find(e => e.name.toLowerCase().includes(kw.toLowerCase()));
      const pinMap = {
        ...(find("rotino")        ? { [find("rotino").id]:        "951" } : {}),
        ...(find("mattia piccolo")? { [find("mattia piccolo").id]:"489" } : {}),
        ...(find("nicola")        ? { [find("nicola").id]:        "872" } : {}),
        ...(find("poloni")        ? { [find("poloni").id]:        "666" } : {}),
        ...(find("loris")         ? { [find("loris").id]:         "700" } : {}),
        ...(find("mirko")         ? { [find("mirko").id]:         "081" } : {}),
      };
      const existing = (() => { try { return JSON.parse(localStorage.getItem("sch_pins")) || {}; } catch { return {}; } })();
      try { localStorage.setItem("sch_pins", JSON.stringify({ ...existing, ...pinMap })); } catch {}
      try { localStorage.setItem(seedPins3Key, "1"); } catch {}
    }

    // Seed PIN dipendenti – quarto gruppo + correzione Mirko
    const seedPins4Key = "sch_seed_pins_v4";
    if (!localStorage.getItem(seedPins4Key)) {
      const ce = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const find = kw => ce.find(e => e.name.toLowerCase().includes(kw.toLowerCase()));
      const pinMap = {
        ...(find("fabio")  ? { [find("fabio").id]:  "706" } : {}),
        ...(find("sergio") ? { [find("sergio").id]: "609" } : {}),
        ...(find("thomas") ? { [find("thomas").id]: "111" } : {}),
        ...(find("mirko")  ? { [find("mirko").id]:  "198" } : {}),
      };
      const existing = (() => { try { return JSON.parse(localStorage.getItem("sch_pins")) || {}; } catch { return {}; } })();
      try { localStorage.setItem("sch_pins", JSON.stringify({ ...existing, ...pinMap })); } catch {}
      try { localStorage.setItem(seedPins4Key, "1"); } catch {}
    }

    // Seed nuova commessa 800 – Costruzioni MGR Istrana
    const seedCom800Key = "sch_seed_com800_mgr";
    if (!localStorage.getItem(seedCom800Key)) {
      const cc = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(), codice: "COM-800",
        cliente: "Costruzioni MGR Istrana",
        indirizzo: "Via San Giovanni Battista, Istrana",
        telefono: "", descrizione: "",
        importo: "70638",
        pagamento: "nessuno", notePag: "acconto non ancora fatto", note: "",
      };
      const upd = [...cc, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(upd)); } catch {}
      setComs(upd);
      try { localStorage.setItem(seedCom800Key, "1"); } catch {}
    }

    // Seed commessa Savoia Francesca (eseguito una sola volta)
    const seedSavoiaKey = "sch_seed_savoia_francesca";
    if (!localStorage.getItem(seedSavoiaKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(),
        codice: "COM-795",
        cliente: "Savoia Francesca",
        indirizzo: "Via Alzaia 69, Treviso",
        telefono: "",
        descrizione: "serramenti su restauro abitazione",
        importo: "44672",
        pagamento: "acc_v",
        notePag: "Due acconti versati da € 9.800 ciascuno (totale acconti € 19.600)",
        note: "definire aperture e finiture — se falsitelai posati andare a fare misure per produrre esterni",
      };
      const newComs = [...currentComs, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(newComs)); } catch {}
      try { localStorage.setItem(seedSavoiaKey, "1"); } catch {}
      setComs(newComs);
    }

    // Seed commessa Severin Marco (eseguito una sola volta)
    const seedSeverinKey = "sch_seed_severin_marco";
    if (!localStorage.getItem(seedSeverinKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(),
        codice: "COM-791",
        cliente: "Severin Marco",
        indirizzo: "Via Feratine, Montebelluna",
        telefono: "",
        descrizione: "serramenti nuova costruzione",
        importo: "23684",
        pagamento: "",
        notePag: "Extracapitolato € 3.610,90 — importo capitolato € 23.684,00",
        note: "contratto: paga Giusti — extracapitolato: paga cliente finale",
      };
      const newComs = [...currentComs, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(newComs)); } catch {}
      try { localStorage.setItem(seedSeverinKey, "1"); } catch {}
      setComs(newComs);
    }

    // Seed evento Bernardi Falzè 19 giugno (eseguito una sola volta)
    const seedBernardiKey = "sch_seed_bernardi_falze_19giu";
    if (!localStorage.getItem(seedBernardiKey)) {
      const currentEvts8 = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();
      const currentEmps8 = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const filippo8 = currentEmps8.find(e => e.name.toLowerCase().includes("filippo"));
      const newEvt = {
        id: uid(),
        date: "2026-06-19",
        title: "Preventivo da Bernardi Luca – rif. 07640",
        commessaId: "",
        interventoId: "",
        empIds: [filippo8 && filippo8.id].filter(Boolean),
        vehIds: [],
        timeStart: "08:30",
        timeEnd: "09:30",
        notes: "Via 4 Novembre 12, Falzè – preventivo n. 07640",
      };
      const newEvts8 = [...currentEvts8, newEvt];
      try { localStorage.setItem("sch_ev", JSON.stringify(newEvts8)); } catch {}
      try { localStorage.setItem(seedBernardiKey, "1"); } catch {}
      setEvts(newEvts8);
    }

    // Seed intervento Paolo Rizzardo + evento 22 giugno
    const seedRizzardoKey = "sch_seed_rizzardo_22giu";
    if (!localStorage.getItem(seedRizzardoKey)) {
      const ce = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const ci = (() => { try { return JSON.parse(localStorage.getItem("sch_int")) || []; } catch { return []; } })();
      const cv = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();

      const newInt = {
        id: uid(), cliente: "Paolo Rizzardo",
        indirizzo: "Via 24 Maggio, Falzè",
        telefono: "3408300294", tipo: "pagamento",
        descrizione: "", note: "",
        dataRichiesta: "2026-06-15",
        stato: "aperto", pagamento: "", importo: "", fatture: [],
        dataProgrammata: "2026-06-22", orarioInizio: "08:00", orarioFine: "10:00",
      };
      const newInts = [...ci, newInt];
      try { localStorage.setItem("sch_int", JSON.stringify(newInts)); } catch {}
      setInts(newInts);

      const francesco = ce.find(e => e.name.toLowerCase().includes("rotino") || (e.name.toLowerCase().includes("francesco") && !e.name.toLowerCase().includes("filippo")));
      const loris = ce.find(e => e.name.toLowerCase().includes("loris"));
      const empIds = [francesco&&francesco.id, loris&&loris.id].filter(Boolean);

      const newEvt = {
        id: uid(), date: "2026-06-22",
        title: "Intervento – Paolo Rizzardo (Via 24 Maggio, Falzè)",
        interventoId: newInt.id, commessaId: "",
        empIds, vehIds: [], timeStart: "08:00", timeEnd: "10:00",
        notes: "",
      };
      const newEvts = [...cv, newEvt];
      try { localStorage.setItem("sch_ev", JSON.stringify(newEvts)); } catch {}
      setEvts(newEvts);

      try { localStorage.setItem(seedRizzardoKey, "1"); } catch {}
    }

    // Seed commessa Real Matt Abano Terme (eseguito una sola volta)
    const seedRealMattKey = "sch_seed_realmatt_abano";
    if (!localStorage.getItem(seedRealMattKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(),
        codice: "COM-731",
        cliente: "Real Matt Abano Terme",
        indirizzo: "Abano Terme",
        telefono: "392 8345180",
        descrizione: "serramenti nuova costruzione",
        importo: "105129",
        pagamento: "acc_v",
        notePag: "Importo acconto da verificare",
        note: "Alex Retani",
      };
      const newComs = [...currentComs, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(newComs)); } catch {}
      try { localStorage.setItem(seedRealMattKey, "1"); } catch {}
      setComs(newComs);
    }

    // Seed evento Caverzan 18 giugno (eseguito una sola volta)
    const seedCaverzanKey = "sch_seed_caverzan_18giu";
    if (!localStorage.getItem(seedCaverzanKey)) {
      const currentEvts9 = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();
      const currentEmps9 = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const filippo9 = currentEmps9.find(e => e.name.toLowerCase().includes("filippo"));
      const newEvt = {
        id: uid(),
        date: "2026-06-18",
        title: "Caverzan – visionare scuri da modificare",
        commessaId: "",
        interventoId: "",
        empIds: [filippo9 && filippo9.id].filter(Boolean),
        vehIds: [],
        timeStart: "14:00",
        timeEnd: "15:00",
        notes: "Via Cornell 4, Montebelluna",
      };
      const newEvts9 = [...currentEvts9, newEvt];
      try { localStorage.setItem("sch_ev", JSON.stringify(newEvts9)); } catch {}
      try { localStorage.setItem(seedCaverzanKey, "1"); } catch {}
      setEvts(newEvts9);
    }

    // Seed malattia Stefano Marin settimana 15-21 giugno (eseguito una sola volta)
    const seedStefanoMalKey = "sch_seed_stefano_marin_malattia";
    if (!localStorage.getItem(seedStefanoMalKey)) {
      const currentLeaves = (() => { try { return JSON.parse(localStorage.getItem("sch_l")) || []; } catch { return []; } })();
      const currentEmps10 = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const stefano = currentEmps10.find(e => e.name.toLowerCase().includes("stefano marin"));
      if (stefano) {
        const newLeaf = { id: uid(), empId: stefano.id, type: "malattia", dateStart: "2026-06-15", dateEnd: "2026-06-21", notes: "" };
        const newLeaves = [...currentLeaves, newLeaf];
        try { localStorage.setItem("sch_l", JSON.stringify(newLeaves)); } catch {}
        setLeaves(newLeaves);
      }
      try { localStorage.setItem(seedStefanoMalKey, "1"); } catch {}
    }

    // Seed ferie Martina + eventi Mirko/Mattia Galileo (eseguito una sola volta)
    const seedSettGiu15Key = "sch_seed_sett_15giu";
    if (!localStorage.getItem(seedSettGiu15Key)) {
      const ce = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const cv = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();
      const cl = (() => { try { return JSON.parse(localStorage.getItem("sch_l")) || []; } catch { return []; } })();
      const cc = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();

      const martina = ce.find(e => e.name.toLowerCase().includes("martina"));
      const mirko   = ce.find(e => e.name.toLowerCase().includes("mirko"));
      const mattia  = ce.find(e => e.name.toLowerCase().includes("mattia piccolo"));
      const galileo = cc.find(c => c.codice === "COM-664");

      // Ferie Martina 15-21 giugno
      let newLeaves = [...cl];
      if (martina) {
        newLeaves = [...newLeaves, { id:uid(), empId:martina.id, type:"ferie", dateStart:"2026-06-15", dateEnd:"2026-06-21", notes:"" }];
        try { localStorage.setItem("sch_l", JSON.stringify(newLeaves)); } catch {}
        setLeaves(newLeaves);
      }

      // Eventi Mirko + Mattia Piccolo: lun 15 → gio 18 giugno, commessa Galileo
      const giorniGalileo = ["2026-06-15","2026-06-16","2026-06-17","2026-06-18"];
      const empIds = [mirko&&mirko.id, mattia&&mattia.id].filter(Boolean);
      const nuoviEvt = giorniGalileo.map(date => ({
        id: uid(), date, title: "Posa – Galileo Molino Stecca (Biadene)",
        commessaId: galileo ? galileo.id : "",
        interventoId: "", empIds, vehIds: [], timeStart:"08:00", timeEnd:"18:00",
        notes: "Biadene di Montebelluna – COM-664",
      }));
      const newEvts = [...cv, ...nuoviEvt];
      try { localStorage.setItem("sch_ev", JSON.stringify(newEvts)); } catch {}
      setEvts(newEvts);

      try { localStorage.setItem(seedSettGiu15Key, "1"); } catch {}
    }

    // Migrazione orari: imposta 08:00-18:00 su tutti gli eventi senza orario
    const migOrarKey = "sch_mig_orari_v1";
    if (!localStorage.getItem(migOrarKey)) {
      const evAll = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();
      const evUpd = evAll.map(e => ({
        ...e,
        timeStart: e.timeStart && e.timeStart !== "" ? e.timeStart : "08:00",
        timeEnd:   e.timeEnd   && e.timeEnd   !== "" ? e.timeEnd   : "18:00",
      }));
      try { localStorage.setItem("sch_ev", JSON.stringify(evUpd)); } catch {}
      setEvts(evUpd);
      try { localStorage.setItem(migOrarKey, "1"); } catch {}
    }

    // Seed commessa Gemme Blocco A (eseguito una sola volta)
    const seedGemmeKey = "sch_seed_gemme_blocco_a";
    if (!localStorage.getItem(seedGemmeKey)) {
      const currentComs = (() => { try { return JSON.parse(localStorage.getItem("sch_c")) || []; } catch { return []; } })();
      const newCom = {
        id: uid(),
        codice: "COM-769",
        cliente: "Gemme Blocco A",
        indirizzo: "Signoressa",
        descrizione: "Nuova costruzione",
        importo: "82738",
        pagamento: "acc_r",
        notePag: "",
        note: "",
      };
      const newComs = [...currentComs, newCom];
      try { localStorage.setItem("sch_c", JSON.stringify(newComs)); } catch {}
      try { localStorage.setItem(seedGemmeKey, "1"); } catch {}
      setComs(newComs);
    } else {
      const cc = load("sch_c"); if (cc) setComs(cc);
    }

    // Seed intervento Pontello Casa 9 (eseguito una sola volta)
    const seedPontelloKey = "sch_seed_pontello_casa9";
    if (!localStorage.getItem(seedPontelloKey)) {
      const currentInts = (() => { try { return JSON.parse(localStorage.getItem("sch_int")) || []; } catch { return []; } })();
      const currentEvts = (() => { try { return JSON.parse(localStorage.getItem("sch_ev")) || []; } catch { return []; } })();
      const currentEmps = (() => { try { return JSON.parse(localStorage.getItem("sch_e")) || DEFAULT_EMPS; } catch { return DEFAULT_EMPS; } })();
      const currentVehs = (() => { try { return JSON.parse(localStorage.getItem("sch_v")) || DEFAULT_VEHS; } catch { return DEFAULT_VEHS; } })();

      const mirko  = currentEmps.find(e => e.name.toLowerCase().includes("mirko"));
      const mattia = currentEmps.find(e => e.name.toLowerCase().includes("mattia piccolo"));
      const iveco  = currentVehs.find(v => v.name.toLowerCase().includes("mirko"));

      const intId = uid();
      const newInt = {
        id: intId,
        codice: `INT-${String(currentInts.length + 1).padStart(3, "0")}`,
        tipo: "garanzia",
        cliente: "Pontello Casa 9",
        telefono: "339 8170444",
        indirizzo: "Via Foscolo, Trevignano",
        dataRichiesta: "2026-06-19",
        descrizione: "sostituzione tre tapparelle Pasini difettose",
        stato: "aperto",
        pagamento: "",
        importo: "",
        note: "sostituzione in garanzia in accordo con Paolo Venturini",
      };
      const newEvt = {
        id: uid(),
        date: "2026-06-19",
        title: "Pontello Casa 9 – tapparelle Pasini",
        commessaId: "",
        empIds: [mirko && mirko.id, mattia && mattia.id].filter(Boolean),
        vehIds: iveco ? [iveco.id] : [],
        timeStart: "08:00",
        timeEnd: "12:00",
        notes: `Intervento INT: sostituzione tre tapparelle Pasini difettose. ${newInt.note}`,
      };

      const newInts = [...currentInts, newInt];
      const newEvts = [...currentEvts, newEvt];
      try { localStorage.setItem("sch_int", JSON.stringify(newInts)); } catch {}
      try { localStorage.setItem("sch_ev",  JSON.stringify(newEvts)); } catch {}
      try { localStorage.setItem(seedPontelloKey, "1"); } catch {}
      setInts(newInts);
      setEvts(newEvts);
    } else {
      if (i) setInts(i);
      const ev2 = load("sch_ev"); if (ev2) setEvts(ev2);
    }

    // Seed intervento Franco Paolo (eseguito una sola volta)
    const seedKey = "sch_seed_franco_paolo";
    if (!localStorage.getItem(seedKey)) {
      const nuovoInt = {
        id: uid(),
        codice: `INT-${String(((i||[]).length)+1).padStart(3,"0")}`,
        tipo: "pagamento",
        cliente: "Franco Paolo",
        telefono: "",
        indirizzo: "",
        dataRichiesta: "2026-06-05",
        descrizione: "fornitura maniglia e serratura porta scorrevole",
        stato: "aperto",
        pagamento: "",
        importo: "75",
        note: "quando viene consegnata avvisare cliente che passa a ritirare e pagare",
      };
      const latestInts = (() => { try { return JSON.parse(localStorage.getItem("sch_int")) || []; } catch { return []; } })();
      const nuovaLista = [...latestInts, nuovoInt];
      setInts(nuovaLista);
      try { localStorage.setItem("sch_int", JSON.stringify(nuovaLista)); } catch {}
      try { localStorage.setItem(seedKey, "1"); } catch {}
    } else {
      const latestInts = (() => { try { return JSON.parse(localStorage.getItem("sch_int")) || []; } catch { return []; } })();
      if (latestInts.length > 0) setInts(latestInts); else if (i) setInts(i);
    }

    // Seed messaggio bacheca "Direttive Ufficio 2025" v2 — elenco numerato
    const seedBacKey = "sch_seed_direttive_2025_v2";
    if (!localStorage.getItem(seedBacKey)) {
      const direttiveText =
`📋 DIRETTIVE UFFICIO — FALEGNAMERIA SCHIAVON 2025

1. QUANDO SI PRENDE IN CARICO UNA COMMESSA ORDINARE E MANDARE IN PRODUZIONE TUTTO PER TEMPO INDICANDO LA DATA DI CONSEGNA PREVISTA.

2. CHI RICEVE RICHIESTE TELEFONICHE/WHATSAPP DA CLIENTE È RESPONSABILE. DEVE QUINDI ASSICURARSI CHE LA RICHIESTA VENGA SODDISFATTA.

3. ACCONTI/SALDI SONO ALLA BASE PER NON FALLIRE. È NECESSARIO GESTIRE TUTTO PER TEMPO EVITANDO CONTESTAZIONI, RICHIESTE DI SCONTI O RICATTI DA PARTE DEL CLIENTE SUI PAGAMENTI.

4. TENERE SEMPRE IN ORDINE UFFICIO E SHOWROOM. CAMPIONATURE, PORTE, MANIGLIERIA DEVONO ESSERE ETICHETTATI CON NOME DEL FORNITORE IN MODO CHE TUTTI SAPPIANO DOVE TROVARE IL MATERIALE. SE QUALCOSA VIENE PRESTATO DEVE TORNARE INDIETRO.

5. DEFINIRE LO STANDARD PER PRODUZIONE.
   Es.: UNI-V SU IMAGO E GUARNIZIONE MAGNETICA SU HS MINIMAL. CICLI DI VERNICIATURA: LISCIO — PORO APERTO — SPAZZOLATO, ECC.

6. PRIMA DI ORDINARE MATERIALE VERIFICARE DI NON AVERLO GIÀ IN CASA. SOPRATTUTTO MANIGLIERIA, MOTORI, FERRAMENTA NON A ROTAZIONE.

7. I POSATORI DEVONO TROVARE TUTTO PRONTO PER ANDARE IN CANTIERE, COSÌ DA EVITARE CHE METTANO LE MANI AUTONOMAMENTE IN MAGAZZINO/FABBRICA.

8. TUTTI GLI ACQUISTI DEVONO AVERE UN RIFERIMENTO PER FACILITARE LO SMISTAMENTO DELLA MERCE IN CONSEGNA A CHI RITIRA.

9. IL GESTIONALE VA AGGIORNATO SULL'AVANZAMENTO DEI DOCUMENTI (CONSEGNATO — TRATTATIVA — ORDINE — LAVORO FINITO, ECC.). TUTTI I CLIENTI DEVONO AVERE SCHEDA ANAGRAFICA COMPLETA DI INDIRIZZO, MAIL, TELEFONO E TUTTI I DATI POSSIBILI. VERIFICARE CHE NON ESISTANO PROFILI DOPPI.

10. INSERIRE SE POSSIBILE DISTINTA MISURE CORNICI SU NOTA PRODUZIONE.

⚠️ PER PRETENDERE ORDINE, PUNTUALITÀ E PRECISIONE IN PRODUZIONE OCCORRE DARE IL BUON ESEMPIO PARTENDO DALL'UFFICIO.`;

      const existingMsgs = (() => { try { return JSON.parse(localStorage.getItem("sch_msgs")) || []; } catch { return []; } })();
      // Rimuove eventuali versioni precedenti dello stesso messaggio fissato
      const filteredMsgs = existingMsgs.filter(m => m.author !== "📌 Direzione");
      const seedMsg = {
        id: uid(),
        author: "📌 Direzione",
        text: direttiveText,
        ts: new Date("2025-01-01T08:00:00").toISOString(),
        pinned: true,
      };
      const nuoviMsgs = [seedMsg, ...filteredMsgs];
      try { localStorage.setItem("sch_msgs", JSON.stringify(nuoviMsgs)); } catch {}
      try { localStorage.setItem(seedBacKey, "1"); } catch {}
    }

    setReady(true);
  }, []);

  const persist = (k, data) => { try { localStorage.setItem(k, JSON.stringify(data)); } catch {} };
  const setE  = d => { setEmps(d);   persist("sch_e",   d); };
  const setV  = d => { setVehs(d);   persist("sch_v",   d); };
  const setC  = d => { setComs(d);   persist("sch_c",   d); };
  const setEv = d => { setEvts(d);   persist("sch_ev",  d); };
  const setL  = d => { setLeaves(d); persist("sch_l",   d); };
  const setMt = d => { setMaints(d); persist("sch_m",   d); };
  const setIt = d => { setInts(d);   persist("sch_int", d); };

  const handleLogoUpload = e => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => { const data = ev.target.result; setLogo(data); try { localStorage.setItem("sch_logo", JSON.stringify(data)); } catch {} };
    reader.readAsDataURL(file); e.target.value = "";
  };

  const exportData = () => {
    const payload = { version:1, exportedAt:new Date().toISOString(), emps, vehs, coms, evts, leaves, maints, ints };
    const blob = new Blob([JSON.stringify(payload,null,2)], { type:"application/json" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = `schiavon_backup_${todayISO}.json`; a.click(); URL.revokeObjectURL(url);
  };
  const importData = e => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const d = JSON.parse(ev.target.result); if (!d.version) throw new Error("Formato non riconosciuto");
        if (d.emps)   setE(d.emps);   if (d.vehs)   setV(d.vehs);
        if (d.coms)   setC(d.coms);   if (d.evts)   setEv(d.evts);
        if (d.leaves) setL(d.leaves); if (d.maints) setMt(d.maints); if (d.ints) setIt(d.ints);
        alert("Importazione completata!");
      } catch(err) { alert("File non valido: " + err.message); }
    };
    reader.readAsText(file); e.target.value = "";
  };

  /* ── CRUD ── */
  const saveEvt  = (f,id) => { id ? setEv(evts.map(e=>e.id===id?{...e,...f}:e))     : setEv([...evts,{id:uid(),...f}]);     setEM(null);    };
  const delEvt   = id     => { if(confirm("Eliminare?"))                { setEv(evts.filter(e=>e.id!==id));     setEM(null);    }};
  const saveEmp  = (f,id) => { id ? setE(emps.map(e=>e.id===id?{...e,...f}:e))       : setE([...emps,{id:uid(),...f}]);       setEmpM(null);  };
  const delEmp   = id     => { if(confirm("Eliminare dipendente?"))     { setE(emps.filter(e=>e.id!==id));       setEmpM(null);  }};
  const saveVeh  = (f,id) => { id ? setV(vehs.map(v=>v.id===id?{...v,...f}:v))       : setV([...vehs,{id:uid(),...f}]);       setVehM(null);  };
  const delVeh   = id     => { if(confirm("Eliminare mezzo?"))         { setV(vehs.filter(v=>v.id!==id));       setVehM(null);  }};
  const saveCom  = (f,id) => { id ? setC(coms.map(c=>c.id===id?{...c,...f}:c))       : setC([...coms,{id:uid(),...f}]);       setComM(null);  };
  const delCom   = id     => { if(confirm("Eliminare commessa?"))      { setC(coms.filter(c=>c.id!==id));       setComM(null);  }};
  const saveLeaf = (f,id) => { id ? setL(leaves.map(l=>l.id===id?{...l,...f}:l))     : setL([...leaves,{id:uid(),...f}]);     setLeafM(null); };
  const delLeaf  = id     => { if(confirm("Eliminare assenza?"))       { setL(leaves.filter(l=>l.id!==id));     setLeafM(null); }};
  const saveMaint= (f,id) => { id ? setMt(maints.map(m=>m.id===id?{...m,...f}:m))   : setMt([...maints,{id:uid(),...f}]);   setMaintM(null);};
  const delMaint = id     => { if(confirm("Eliminare manutenzione?")) { setMt(maints.filter(m=>m.id!==id));   setMaintM(null);}};
  const saveInt  = (f,id) => { id ? setIt(ints.map(i=>i.id===id?{...i,...f}:i))     : setIt([...ints,{id:uid(),...f}]);     setIntM(null);  };
  const delInt   = id     => { if(confirm("Eliminare intervento?"))   { setIt(ints.filter(i=>i.id!==id));     setIntM(null);  }};

  /* ── Calendar helpers ── */
  const y = month.getFullYear(), mo = month.getMonth();
  const startOff = (new Date(y,mo,1).getDay()+6)%7;
  const dInM     = new Date(y,mo+1,0).getDate();
  const evtMatchFilter = e => calEmpFilter.length === 0 || calEmpFilter.some(id => (e.empIds||[]).includes(id));
  const getDE    = day => { const ds=`${y}-${String(mo+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`; return evts.filter(e=>e.date===ds&&evtMatchFilter(e)).sort((a,b)=>a.timeStart>b.timeStart?1:-1); };
  const getDL    = day => { const ds=`${y}-${String(mo+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`; if (isWeekend(ds)) return []; const filt=calEmpFilter; return leaves.filter(l=>l.dateStart<=ds&&l.dateEnd>=ds&&(filt.length===0||filt.includes(l.empId))).map(l=>({...l,emp:emps.find(e=>e.id===l.empId)})).filter(l=>l.emp); };
  const getDEbyISO = ds => evts.filter(e=>e.date===ds&&evtMatchFilter(e)).sort((a,b)=>a.timeStart>b.timeStart?1:-1);
  const getDLbyISO = ds => { if (isWeekend(ds)) return []; const filt=calEmpFilter; return leaves.filter(l=>l.dateStart<=ds&&l.dateEnd>=ds&&(filt.length===0||filt.includes(l.empId))).map(l=>({...l,emp:emps.find(e=>e.id===l.empId)})).filter(l=>l.emp); };

  const maintAlerts = maints.filter(m=>m.nextDate).map(m=>({...m, veh:vehs.find(x=>x.id===m.vehId), daysToNext:Math.round((new Date(m.nextDate)-new Date(todayISO))/(1000*60*60*24))})).filter(m=>m.veh&&m.daysToNext<=30).sort((a,b)=>a.daysToNext-b.daysToNext);

  const weekDays  = getWeekDays(weekDate);
  const weekStart = weekDays[0], weekEnd = weekDays[6];
  const prevWeek  = () => { const d=new Date(weekDate); d.setDate(d.getDate()-7); setWeekDate(d); };
  const nextWeek  = () => { const d=new Date(weekDate); d.setDate(d.getDate()+7); setWeekDate(d); };
  const goToday   = () => { setWeekDate(new Date()); setMonth(new Date()); };

  const comCodeNum = c => parseInt((c.codice||"").replace(/\D/g,""))||0;
  const filteredInts  = ints.filter(i=>(intFilter==="tutti"||i.tipo===intFilter) && i.stato!=="completato").sort((a,b)=>a.dataRichiesta>b.dataRichiesta?1:a.dataRichiesta<b.dataRichiesta?-1:0);
  const completedInts = ints.filter(i=>(intFilter==="tutti"||i.tipo===intFilter) && i.stato==="completato").sort((a,b)=>a.dataRichiesta>b.dataRichiesta?1:a.dataRichiesta<b.dataRichiesta?-1:0);
  const sortedComs = [...coms].sort((a,b)=>comCodeNum(a)-comCodeNum(b));
  const activeIntsCnt = ints.filter(i=>i.stato==="aperto"||i.stato==="in_corso").length;
  const pendingPayCnt = coms.filter(c=>c.pagamento!==""&&c.pagamento!=="pag").length + ints.filter(i=>i.tipo==="pagamento"&&i.pagamento!==""&&i.pagamento!=="pag").length;

  const tabs = [
    { id:"cal", icon:"📅", label:"Calendario" },
    { id:"int", icon:"🛠️", label:"Interventi",  count:activeIntsCnt, accent:"#F97316" },
    { id:"com", icon:"🔨", label:"Commesse",    count:coms.length },
    { id:"rep", icon:"💰", label:"Pagamenti",   count:pendingPayCnt, accent:"#8B5CF6" },
    { id:"bac", icon:"💬", label:"Bacheca" },
    { id:"mod", icon:"📄", label:"Moduli" },
    { id:"emp", icon:"👷", label:"Dipendenti",  count:emps.length },
    { id:"veh", icon:"🚐", label:"Mezzi",       count:vehs.length },
  ];

  if (!ready) return <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:"100vh" }}><div style={{ color:"#9CA3AF" }}>Caricamento...</div></div>;

  const btnStyle = active => ({ display:"flex", alignItems:"center", gap:"6px", padding:"10px 12px", fontSize:"0.875rem", fontWeight:500, color:active?"#D97706":"#6B7280", background:"none", border:"none", borderBottom:`2px solid ${active?"#F59E0B":"transparent"}`, cursor:"pointer", whiteSpace:"nowrap" });

  return (
    <div style={{ minHeight:"100vh", background:"#F9FAFB", fontFamily:"system-ui,sans-serif" }}>

      {/* ── HEADER ── */}
      <div style={{ background:"#fff", borderBottom:"1px solid #E5E7EB", boxShadow:"0 1px 3px rgba(0,0,0,0.06)", position:"sticky", top:0, zIndex:40 }}>
        <div style={{ maxWidth:"1400px", margin:"0 auto", padding:"0 12px" }}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"12px 0" }}>
            <div style={{ display:"flex", alignItems:"center", gap:"12px" }}>
              <label style={{ cursor:"pointer", flexShrink:0 }}>
                <div style={{ width:"48px", height:"48px", borderRadius:"12px", overflow:"hidden", border:"2px solid #FDE68A", display:"flex", alignItems:"center", justifyContent:"center", background:logo?"#fff":"#92400e" }}>
                  {logo ? <img src={logo} style={{ width:"100%", height:"100%", objectFit:"contain", padding:"2px" }} alt="logo" /> : <span style={{ fontSize:"1.5rem" }}>🪟</span>}
                </div>
                <input type="file" accept="image/*" onChange={handleLogoUpload} style={{ display:"none" }} />
              </label>
              <div>
                <div style={{ fontWeight:700, color:"#111827", fontSize:"1rem", lineHeight:1.2 }}>Falegnameria Schiavon</div>
                <div style={{ fontSize:"0.75rem", color:"#9CA3AF" }}>Gestionale interno</div>
              </div>
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:"8px" }}>
              <span style={{ fontSize:"0.7rem", color:"#9CA3AF" }}>{today.toLocaleDateString("it-IT",{weekday:"short",day:"numeric",month:"long",year:"numeric"})}</span>
              <button onClick={exportData} style={{ padding:"6px 12px", borderRadius:"8px", background:"#F3F4F6", color:"#4B5563", fontSize:"0.75rem", fontWeight:600, border:"none", cursor:"pointer" }}>💾 Backup</button>
              <label style={{ padding:"6px 12px", borderRadius:"8px", background:"#FFFBEB", color:"#B45309", fontSize:"0.75rem", fontWeight:600, cursor:"pointer", border:"1px solid #FDE68A" }}>
                📂 Ripristina
                <input type="file" accept=".json" onChange={importData} style={{ display:"none" }} />
              </label>
            </div>
          </div>
          <div style={{ display:"flex", borderTop:"1px solid #F3F4F6", overflowX:"auto" }}>
            {tabs.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)} style={btnStyle(tab===t.id)}>
                <span>{t.icon}</span>
                <span style={{ fontSize:"0.8rem" }}>{t.label}</span>
                {t.count > 0 && <span style={{ fontSize:"0.65rem", padding:"2px 5px", borderRadius:"9999px", background:t.accent?`${t.accent}20`:"#F3F4F6", color:t.accent||"#6B7280", lineHeight:1, fontWeight:700 }}>{t.count}</span>}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ maxWidth:"1400px", margin:"0 auto", padding:"16px 12px" }}>

        {/* manutenzione alerts */}
        {maintAlerts.length > 0 && tab === "cal" && (
          <div style={{ marginBottom:"16px", padding:"12px", borderRadius:"12px", border:"1px solid #FED7AA", background:"#FFF7ED" }}>
            <p style={{ fontSize:"0.75rem", fontWeight:700, color:"#C2410C", marginBottom:"8px" }}>⚠️ Manutenzioni in scadenza</p>
            <div style={{ display:"flex", flexWrap:"wrap", gap:"8px" }}>
              {maintAlerts.map(m => (
                <span key={m.id} onClick={() => setMaintM({mode:"edit",vehId:m.vehId,data:m})} style={{ fontSize:"0.75rem", padding:"4px 10px", borderRadius:"9999px", fontWeight:600, cursor:"pointer", background:m.daysToNext<0?"#FEE2E2":"#FFEDD5", color:m.daysToNext<0?"#DC2626":"#EA580C" }}>
                  🚐 {m.veh.name} · {m.type} · {m.daysToNext<0?`scaduto ${Math.abs(m.daysToNext)}gg fa`:`tra ${m.daysToNext}gg`}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── TAB: REPORT ── */}
        {tab === "rep" && <TabReport coms={coms} ints={ints} onOpenCom={c=>{setComM({mode:"edit",data:c});}} onOpenInt={i=>{setIntM({mode:"edit",data:i});}} />}

        {/* ── TAB: BACHECA ── */}
        {tab === "bac" && <TabBacheca emps={emps} />}

        {/* ── TAB: MODULI ── */}
        {tab === "mod" && <TabModuli emps={emps} />}

        {/* ── TAB: CALENDARIO ── */}
        {tab === "cal" && (
          <div>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"16px", gap:"8px", flexWrap:"wrap" }}>
              <div style={{ display:"flex", background:"#F3F4F6", borderRadius:"12px", padding:"4px", gap:"4px" }}>
                {[["month","📅 Mese"],["week","📋 Settimana"]].map(([v,l]) => (
                  <button key={v} onClick={() => setCalView(v)} style={{ padding:"6px 12px", borderRadius:"8px", fontSize:"0.75rem", fontWeight:600, background:calView===v?"#fff":"transparent", color:calView===v?"#D97706":"#6B7280", border:"none", cursor:"pointer", boxShadow:calView===v?"0 1px 3px rgba(0,0,0,0.1)":"none" }}>{l}</button>
                ))}
              </div>
              {calView === "month" ? (
                <div style={{ display:"flex", alignItems:"center", gap:"8px" }}>
                  <button onClick={() => setMonth(new Date(y,mo-1,1))} style={{ width:"36px", height:"36px", borderRadius:"10px", background:"#fff", border:"1px solid #E5E7EB", cursor:"pointer", fontSize:"1.25rem", fontWeight:700, color:"#4B5563" }}>‹</button>
                  <div style={{ textAlign:"center", minWidth:"140px" }}><h2 style={{ fontSize:"1rem", fontWeight:700, color:"#111827", margin:0 }}>{MONTHS[mo]} {y}</h2></div>
                  <button onClick={() => setMonth(new Date(y,mo+1,1))} style={{ width:"36px", height:"36px", borderRadius:"10px", background:"#fff", border:"1px solid #E5E7EB", cursor:"pointer", fontSize:"1.25rem", fontWeight:700, color:"#4B5563" }}>›</button>
                </div>
              ) : (
                <div style={{ display:"flex", alignItems:"center", gap:"8px" }}>
                  <button onClick={prevWeek} style={{ width:"36px", height:"36px", borderRadius:"10px", background:"#fff", border:"1px solid #E5E7EB", cursor:"pointer", fontSize:"1.25rem", fontWeight:700, color:"#4B5563" }}>‹</button>
                  <div style={{ textAlign:"center", minWidth:"160px" }}><h2 style={{ fontSize:"1rem", fontWeight:700, color:"#111827", margin:0 }}>{weekStart.getDate()} {MONTHS[weekStart.getMonth()].slice(0,3)}{weekStart.getMonth()!==weekEnd.getMonth()?` – ${weekEnd.getDate()} ${MONTHS[weekEnd.getMonth()].slice(0,3)}`:`–${weekEnd.getDate()}`} {weekEnd.getFullYear()}</h2></div>
                  <button onClick={nextWeek} style={{ width:"36px", height:"36px", borderRadius:"10px", background:"#fff", border:"1px solid #E5E7EB", cursor:"pointer", fontSize:"1.25rem", fontWeight:700, color:"#4B5563" }}>›</button>
                </div>
              )}
              <button onClick={goToday} style={{ padding:"6px 12px", background:"#fff", border:"1px solid #E5E7EB", borderRadius:"10px", fontSize:"0.75rem", fontWeight:600, color:"#4B5563", cursor:"pointer" }}>Oggi</button>
            </div>

            {/* ── Filtro dipendenti ── */}
            <div style={{ marginBottom:"12px", padding:"10px 12px", background:"#fff", borderRadius:"12px", border:"1px solid #F3F4F6" }}>
              <div style={{ display:"flex", alignItems:"center", gap:"8px", flexWrap:"wrap" }}>
                <span style={{ fontSize:"0.72rem", fontWeight:700, color:"#9CA3AF", flexShrink:0 }}>👤 Filtra:</span>
                <button onClick={() => setCalEmpFilter([])} style={{ padding:"3px 10px", borderRadius:"9999px", fontSize:"0.72rem", fontWeight:700, border:"2px solid #6B7280", background:calEmpFilter.length===0?"#6B7280":"white", color:calEmpFilter.length===0?"white":"#6B7280", cursor:"pointer" }}>Tutti</button>
                {emps.map(e => {
                  const sel = calEmpFilter.includes(e.id);
                  return (
                    <button key={e.id} onClick={() => setCalEmpFilter(sel ? calEmpFilter.filter(x=>x!==e.id) : [...calEmpFilter, e.id])} style={{ padding:"3px 10px", borderRadius:"9999px", fontSize:"0.72rem", fontWeight:700, border:`2px solid ${e.color}`, background:sel?e.color:"white", color:sel?"white":e.color, cursor:"pointer" }}>
                      {e.name.split(" ")[0]}
                    </button>
                  );
                })}
              </div>
            </div>

            {calView === "month" && (
              <>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", gap:"4px" }}>
                  {DAYS.map(d => <div key={d} style={{ textAlign:"center", fontSize:"0.75rem", fontWeight:700, color:"#9CA3AF", padding:"4px 2px" }}>{d}</div>)}
                  {Array(startOff).fill(null).map((_,i) => <div key={"x"+i} style={{ borderRadius:"12px", background:"#F9FAFB", minHeight:"120px" }} />)}
                  {Array(dInM).fill(null).map((_,i) => {
                    const day=i+1; const de=getDE(day); const dl=getDL(day);
                    const ds=`${y}-${String(mo+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
                    const isToday=today.getFullYear()===y&&today.getMonth()===mo&&today.getDate()===day;
                    const isPast=ds<todayISO;
                    const holiday=getHolidayMap(y)[ds];
                    const isWe=isWeekend(ds);
                    return (
                      <div key={day} onClick={() => setEM({mode:"new",data:{date:ds}})} style={{ borderRadius:"12px", padding:"4px", cursor:"pointer", border:`1px solid ${isToday?"#FCD34D":holiday?"#FECACA":"#F3F4F6"}`, background:isToday?"#FFFBEB":holiday?"#FFF5F5":isWe?"#F9FAFB":isPast?"#F9FAFB":"#fff", minHeight:"120px", outline:isToday?"2px solid #F59E0B":"none", outlineOffset:"1px" }}>
                        <div style={{ fontSize:"0.75rem", fontWeight:700, width:"24px", height:"24px", display:"flex", alignItems:"center", justifyContent:"center", borderRadius:"50%", marginBottom:"2px", background:isToday?"#F59E0B":holiday?"#EF4444":"transparent", color:isToday?"#fff":holiday?"#fff":isWe?"#D1D5DB":"#4B5563" }}>{day}</div>
                        {holiday && <div style={{ fontSize:"0.55rem", fontWeight:700, color:"#EF4444", lineHeight:1.1, marginBottom:"2px", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>🔴 {holiday}</div>}
                        {dl.length>0 && <div style={{ display:"flex", flexWrap:"wrap", gap:"2px", marginBottom:"2px" }}>{dl.slice(0,4).map(l => <LeaveDot key={l.id} l={l} onClick={l=>setLeafM({mode:"edit",empId:l.empId,data:l})} />)}</div>}
                        <div style={{ display:"flex", flexDirection:"column", gap:"2px" }}>
                          {de.slice(0,10).map(ev => { const ec=emps.find(e=>ev.empIds&&ev.empIds[0]===e.id); return <div key={ev.id} onClick={e=>{e.stopPropagation();setEM({mode:"edit",data:ev});}} style={{ padding:"2px 4px", borderRadius:"4px", fontWeight:600, fontSize:"0.6rem", color:"#fff", background:ec?ec.color:"#6366F1", overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis", cursor:"pointer" }}>{ev.timeStart&&<span style={{opacity:0.85}}>{ev.timeStart} </span>}{ev.title}</div>; })}
                          {de.length>10 && <div style={{ fontSize:"0.6rem", color:"#9CA3AF", padding:"0 2px" }}>+{de.length-10} altri</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {calView === "week" && (
              <div style={{ background:"#fff", borderRadius:"16px", border:"1px solid #E5E7EB", overflow:"hidden" }}>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", borderBottom:"1px solid #E5E7EB" }}>
                  {weekDays.map((d,i) => {
                    const ds=toISO(d); const isToday=ds===todayISO; const isPast=ds<todayISO; const dl=getDLbyISO(ds); const holiday=getHolidayMap(d.getFullYear())[ds];
                    return (
                      <div key={i} style={{ textAlign:"center", padding:"10px 4px", borderRight:i<6?"1px solid #E5E7EB":"none", background:isToday?"#FFFBEB":holiday?"#FFF5F5":isPast?"#F9FAFB":"#fff" }}>
                        <div style={{ fontSize:"0.7rem", fontWeight:700, textTransform:"uppercase", letterSpacing:"0.05em", marginBottom:"4px", color:isToday?"#F59E0B":holiday?"#EF4444":isPast?"#D1D5DB":"#9CA3AF" }}>{DAYS[i]}</div>
                        <div style={{ fontSize:"1.1rem", fontWeight:700, width:"36px", height:"36px", display:"flex", alignItems:"center", justifyContent:"center", borderRadius:"50%", margin:"0 auto", background:isToday?"#F59E0B":holiday?"#EF4444":"transparent", color:isToday||holiday?"#fff":isPast?"#D1D5DB":"#1F2937" }}>{d.getDate()}</div>
                        {holiday && <div style={{ fontSize:"0.6rem", fontWeight:700, color:"#EF4444", marginTop:"4px", lineHeight:1.1 }}>{holiday}</div>}
                        {dl.length>0 && <div style={{ display:"flex", justifyContent:"center", gap:"2px", marginTop:"4px", flexWrap:"wrap" }}>{dl.slice(0,4).map(l=>{ const lt=LEAVE_TYPES.find(t=>t.v===l.type)||LEAVE_TYPES[0]; return <div key={l.id} title={l.emp.name} onClick={e=>{e.stopPropagation();setLeafM({mode:"edit",empId:l.empId,data:l});}} style={{ width:"20px", height:"20px", borderRadius:"50%", background:l.emp.color, display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:"0.5rem", fontWeight:700, cursor:"pointer", outline:`1.5px solid ${lt.c}`, outlineOffset:"1px", letterSpacing:"-0.5px" }}>{empInitials(l.emp.name)}</div>; })}</div>}
                      </div>
                    );
                  })}
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(7,1fr)", minHeight:"400px" }}>
                  {weekDays.map((d,i) => {
                    const ds=toISO(d); const isToday=ds===todayISO; const isPast=ds<todayISO; const de=getDEbyISO(ds); const holiday2=getHolidayMap(d.getFullYear())[ds];
                    return (
                      <div key={i} onClick={() => setEM({mode:"new",data:{date:ds}})} style={{ padding:"6px", cursor:"pointer", borderRight:i<6?"1px solid #E5E7EB":"none", background:isToday?"#FFFBEB":holiday2?"#FFF5F5":isPast?"#F9FAFB":"#fff" }}>
                        <div style={{ display:"flex", flexDirection:"column", gap:"4px" }}>
                          {de.map(ev => {
                            const ec=emps.find(e=>ev.empIds&&ev.empIds[0]===e.id); const color=ec?ec.color:"#6366F1";
                            return (
                              <div key={ev.id} onClick={e=>{e.stopPropagation();setEM({mode:"edit",data:ev});}} style={{ borderRadius:"8px", padding:"6px", cursor:"pointer", background:`${color}18`, borderLeft:`3px solid ${color}` }}>
                                {ev.timeStart && <div style={{ fontSize:"0.7rem", fontWeight:700, marginBottom:"2px", color }}>{ev.timeStart}{ev.timeEnd?`–${ev.timeEnd}`:""}</div>}
                                <div style={{ fontSize:"0.75rem", fontWeight:600, color:"#1F2937", wordBreak:"break-word", lineHeight:1.3 }}>{ev.title}</div>
                                {ev.interventoId && (() => { const int=ints.find(x=>x.id===ev.interventoId); return int ? <div style={{ fontSize:"0.65rem", color:"#7C3AED", fontWeight:600, marginTop:"2px" }}>🛠️ {int.codice} {int.cliente}</div> : null; })()}
                                {ev.empIds&&ev.empIds.length>0 && (
                                  <div style={{ display:"flex", gap:"2px", marginTop:"4px", flexWrap:"wrap" }}>
                                    {ev.empIds.map(eid => { const emp=emps.find(e=>e.id===eid); return emp ? <div key={eid} title={emp.name} style={{ height:"20px", borderRadius:"10px", background:emp.color, display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:"0.55rem", fontWeight:700, flexShrink:0, padding:"0 5px", letterSpacing:"-0.3px" }}>{empInitials(emp.name)}</div> : null; })}
                                    {(ev.vehIds||[ev.vehId].filter(Boolean)).map(vid => { const vv=vehs.find(v=>v.id===vid); return vv ? <span key={vid} title={vv.name} style={{ fontSize:"0.65rem", background:"#FEF3C7", color:"#92400E", borderRadius:"4px", padding:"0 3px", fontWeight:600 }}>🚐{vv.name.split(" ").pop()}</span> : null; })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {emps.length > 0 && (
              <div style={{ marginTop:"12px", padding:"12px", background:"#fff", borderRadius:"12px", border:"1px solid #F3F4F6" }}>
                <div style={{ display:"flex", flexWrap:"wrap", gap:"12px 16px", alignItems:"center" }}>
                  <span style={{ fontSize:"0.75rem", fontWeight:700, color:"#9CA3AF" }}>Legenda:</span>
                  {emps.map(e => (
                    <div key={e.id} style={{ display:"flex", alignItems:"center", gap:"6px" }}>
                      <div style={{ width:"10px", height:"10px", borderRadius:"50%", background:e.color, flexShrink:0 }} />
                      <span style={{ fontSize:"0.75rem", color:"#4B5563" }}>{e.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── TAB: INTERVENTI ── */}
        {tab === "int" && (
          <div>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"16px" }}>
              <div><h2 style={{ fontSize:"1.25rem", fontWeight:700, color:"#111827", margin:0 }}>Interventi</h2><p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:0 }}>{ints.length} totali</p></div>
              <button onClick={() => setIntM({mode:"new"})} style={{ background:"#F59E0B", color:"#fff", padding:"8px 16px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:600, border:"none", cursor:"pointer" }}>+ Nuovo</button>
            </div>
            <div style={{ display:"flex", gap:"8px", marginBottom:"16px", flexWrap:"wrap" }}>
              {[{v:"tutti",l:"Tutti",c:"#6B7280"},{v:"garanzia",l:"🛡️ Garanzia",c:"#F97316"},{v:"pagamento",l:"💶 A pagamento",c:"#10B981"}].map(fi => (
                <button key={fi.v} onClick={() => setIntFilter(fi.v)} style={{ padding:"6px 12px", borderRadius:"9999px", fontSize:"0.75rem", fontWeight:700, border:`2px solid ${fi.c}`, background:intFilter===fi.v?fi.c:"white", color:intFilter===fi.v?"white":fi.c, cursor:"pointer" }}>{fi.l}</button>
              ))}
            </div>
            {filteredInts.length===0 && <div style={{ background:"#fff", borderRadius:"16px", border:"2px dashed #E5E7EB", padding:"40px", textAlign:"center" }}><div style={{ fontSize:"3rem", marginBottom:"12px" }}>🛠️</div><p style={{ color:"#6B7280", fontWeight:500 }}>Nessun intervento</p></div>}
            <div style={{ display:"flex", flexDirection:"column", gap:"8px" }}>
              {filteredInts.map(int => {
                const stato=STATO_INT.find(s=>s.v===int.stato)||STATO_INT[0]; const pay=int.tipo==="pagamento"?(PAY.find(p=>p.v===int.pagamento)||PAY[0]):null; const isGar=int.tipo==="garanzia";
                return (
                  <div key={int.id} onClick={() => setIntM({mode:"edit",data:int})} style={{ background:"#fff", borderRadius:"16px", border:"1px solid #E5E7EB", padding:"16px", cursor:"pointer" }}>
                    <div style={{ display:"flex", alignItems:"flex-start", gap:"12px" }}>
                      <div style={{ padding:"4px 10px", borderRadius:"8px", fontSize:"0.75rem", fontWeight:700, flexShrink:0, marginTop:"2px", background:isGar?"#FFEDD5":"#D1FAE5", color:isGar?"#EA580C":"#059669" }}>{isGar?"🛡️ GAR":"💶 PAG"}</div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ display:"flex", alignItems:"center", gap:"8px", flexWrap:"wrap", marginBottom:"2px" }}>
                          <span style={{ fontSize:"0.75rem", fontFamily:"monospace", fontWeight:700, color:"#9CA3AF" }}>{int.codice}</span>
                          <span style={{ fontWeight:700, color:"#111827" }}>{int.cliente}</span>
                          {int.telefono && <span style={{ fontSize:"0.75rem", color:"#9CA3AF" }}>📞 {int.telefono}</span>}
                        </div>
                        {int.indirizzo && <p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:"0 0 4px" }}>📍 {int.indirizzo}</p>}
                        <p style={{ fontSize:"0.875rem", color:"#4B5563", margin:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{int.descrizione}</p>
                        {int.fatture && int.fatture.length > 0 && <p style={{ fontSize:"0.72rem", color:"#10B981", margin:"4px 0 0", fontWeight:600 }}>🧾 {int.fatture.map(f=>`Ft. ${f.numero}${f.importo?` — € ${Number(f.importo).toLocaleString("it-IT")}`:""}`).join(" · ")}</p>}
                      </div>
                      <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:"6px", flexShrink:0 }}>
                        <span style={{ padding:"4px 10px", borderRadius:"9999px", fontSize:"0.75rem", fontWeight:700, color:"#fff", background:stato.c }}>{stato.icon} {stato.l}</span>
                        {pay&&int.importo && <span style={{ fontSize:"0.875rem", fontWeight:700, color:"#374151" }}>€ {Number(int.importo).toLocaleString("it-IT")} <span style={{fontSize:"0.65rem",fontWeight:600,color:"#9CA3AF"}}>+IVA</span></span>}
                        {pay && <span style={{ padding:"2px 8px", borderRadius:"9999px", fontSize:"0.7rem", fontWeight:700, background:`${pay.c}20`, color:pay.c }}>{pay.l}</span>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Sezione Completati */}
            {completedInts.length > 0 && (
              <div style={{ marginTop:"16px" }}>
                <button onClick={() => setShowCompletati(v=>!v)}
                  style={{ width:"100%", display:"flex", alignItems:"center", justifyContent:"space-between", padding:"12px 16px", borderRadius:"12px", border:"1px solid #D1FAE5", background:"#F0FDF4", cursor:"pointer" }}>
                  <span style={{ fontWeight:700, fontSize:"0.85rem", color:"#059669" }}>✅ Interventi completati ({completedInts.length})</span>
                  <span style={{ fontSize:"1rem", color:"#059669" }}>{showCompletati ? "▲" : "▼"}</span>
                </button>
                {showCompletati && (
                  <div style={{ display:"flex", flexDirection:"column", gap:"8px", marginTop:"8px" }}>
                    {completedInts.map(int => {
                      const pay=int.tipo==="pagamento"?(PAY.find(p=>p.v===int.pagamento)||PAY[0]):null; const isGar=int.tipo==="garanzia";
                      return (
                        <div key={int.id} onClick={() => setIntM({mode:"edit",data:int})} style={{ background:"#F9FAFB", borderRadius:"16px", border:"1px solid #E5E7EB", padding:"16px", cursor:"pointer", opacity:0.85 }}>
                          <div style={{ display:"flex", alignItems:"flex-start", gap:"12px" }}>
                            <div style={{ padding:"4px 10px", borderRadius:"8px", fontSize:"0.75rem", fontWeight:700, flexShrink:0, marginTop:"2px", background:isGar?"#FFEDD5":"#D1FAE5", color:isGar?"#EA580C":"#059669" }}>{isGar?"🛡️ GAR":"💶 PAG"}</div>
                            <div style={{ flex:1, minWidth:0 }}>
                              <div style={{ display:"flex", alignItems:"center", gap:"8px", flexWrap:"wrap", marginBottom:"2px" }}>
                                <span style={{ fontSize:"0.75rem", fontFamily:"monospace", fontWeight:700, color:"#9CA3AF" }}>{int.codice}</span>
                                <span style={{ fontWeight:700, color:"#374151" }}>{int.cliente}</span>
                                {int.telefono && <span style={{ fontSize:"0.75rem", color:"#9CA3AF" }}>📞 {int.telefono}</span>}
                              </div>
                              {int.indirizzo && <p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:"0 0 4px" }}>📍 {int.indirizzo}</p>}
                              <p style={{ fontSize:"0.875rem", color:"#6B7280", margin:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{int.descrizione}</p>
                              {int.fatture && int.fatture.length > 0 && <p style={{ fontSize:"0.72rem", color:"#10B981", margin:"4px 0 0", fontWeight:600 }}>🧾 {int.fatture.map(f=>`Ft. ${f.numero}${f.importo?` — € ${Number(f.importo).toLocaleString("it-IT")}`:""}`).join(" · ")}</p>}
                            </div>
                            <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:"6px", flexShrink:0 }}>
                              <span style={{ padding:"4px 10px", borderRadius:"9999px", fontSize:"0.75rem", fontWeight:700, color:"#fff", background:"#10B981" }}>✅ Completato</span>
                              {pay&&int.importo && <span style={{ fontSize:"0.875rem", fontWeight:700, color:"#374151" }}>€ {Number(int.importo).toLocaleString("it-IT")} <span style={{fontSize:"0.65rem",fontWeight:600,color:"#9CA3AF"}}>+IVA</span></span>}
                              {pay && <span style={{ padding:"2px 8px", borderRadius:"9999px", fontSize:"0.7rem", fontWeight:700, background:`${pay.c}20`, color:pay.c }}>{pay.l}</span>}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── TAB: COMMESSE ── */}
        {tab === "com" && (
          <div>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"16px" }}>
              <div><h2 style={{ fontSize:"1.25rem", fontWeight:700, color:"#111827", margin:0 }}>Commesse</h2><p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:0 }}>{coms.length} totali · {coms.filter(c=>c.pagamento==="pag").length} pagate</p></div>
              <button onClick={() => setComM({mode:"new"})} style={{ background:"#F59E0B", color:"#fff", padding:"8px 16px", borderRadius:"12px", fontSize:"0.875rem", fontWeight:600, border:"none", cursor:"pointer" }}>+ Nuova</button>
            </div>
            {coms.length===0 && <div style={{ background:"#fff", borderRadius:"16px", border:"2px dashed #E5E7EB", padding:"48px", textAlign:"center" }}><div style={{ fontSize:"3rem", marginBottom:"12px" }}>🔨</div><p style={{ color:"#6B7280", fontWeight:500 }}>Nessuna commessa inserita</p></div>}
            <div style={{ display:"flex", flexDirection:"column", gap:"8px" }}>
              {sortedComs.map(c => { const pay=PAY.find(p=>p.v===c.pagamento)||PAY[0]; const fut=evts.filter(e=>e.commessaId===c.id&&e.date>=todayISO).length; return (
                <div key={c.id} onClick={() => setComM({mode:"edit",data:c})} style={{ background:"#fff", borderRadius:"16px", border:"1px solid #E5E7EB", padding:"16px", cursor:"pointer" }}>
                  <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:"12px" }}>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:"8px", marginBottom:"2px" }}>
                        <span style={{ fontSize:"0.75rem", fontFamily:"monospace", fontWeight:700, color:"#9CA3AF", flexShrink:0 }}>{c.codice}</span>
                        <span style={{ fontWeight:700, color:"#111827", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.cliente}</span>
                      </div>
                      {c.indirizzo && <p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:"0 0 4px" }}>📍 {c.indirizzo}</p>}
                      {c.descrizione && <p style={{ fontSize:"0.875rem", color:"#4B5563", margin:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{c.descrizione}</p>}
                      {c.notePag && <p style={{ fontSize:"0.75rem", color:"#6B7280", margin:"4px 0 0", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>💬 {c.notePag}</p>}
                      {c.fatture && c.fatture.length > 0 && <p style={{ fontSize:"0.72rem", color:"#10B981", margin:"4px 0 0", fontWeight:600 }}>🧾 {c.fatture.map(f=>`Ft. ${f.numero}${f.importo?` — € ${Number(f.importo).toLocaleString("it-IT")}`:""}`).join(" · ")}</p>}
                      {fut>0 && <span style={{ fontSize:"0.75rem", color:"#3B82F6", fontWeight:500, marginTop:"4px", display:"block" }}>📅 {fut} impegni futuri</span>}
                    </div>
                    <div style={{ display:"flex", flexDirection:"column", alignItems:"flex-end", gap:"6px", flexShrink:0 }}>
                      <span style={{ padding:"4px 10px", borderRadius:"9999px", fontSize:"0.75rem", fontWeight:700, color:"#fff", background:pay.c, whiteSpace:"nowrap" }}>{pay.l}</span>
                      {c.importo && <span style={{ fontSize:"0.875rem", fontWeight:700, color:"#374151" }}>€ {Number(c.importo).toLocaleString("it-IT")} <span style={{fontSize:"0.65rem",fontWeight:600,color:"#9CA3AF"}}>+IVA</span></span>}
                    </div>
                  </div>
                </div>
              ); })}
            </div>
          </div>
        )}

        {/* ── TAB: DIPENDENTI ── */}
        {tab === "emp" && (
          <div>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"16px" }}>
              <div><h2 style={{ fontSize:"1.25rem", fontWeight:700, color:"#111827", margin:0 }}>Dipendenti</h2><p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:0 }}>{emps.length} totali · {leaves.filter(l=>l.dateStart<=todayISO&&l.dateEnd>=todayISO).length} oggi assenti</p></div>
              <div style={{ display:"flex", gap:"8px" }}>
                <button onClick={() => setLeafM({mode:"new"})} style={{ background:"#10B981", color:"#fff", padding:"8px 12px", borderRadius:"12px", fontSize:"0.75rem", fontWeight:600, border:"none", cursor:"pointer" }}>🌴 Assenza</button>
                <button onClick={() => setEmpM({mode:"new"})}  style={{ background:"#F59E0B", color:"#fff", padding:"8px 12px", borderRadius:"12px", fontSize:"0.75rem", fontWeight:600, border:"none", cursor:"pointer" }}>+ Dipendente</button>
              </div>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))", gap:"12px" }}>
              {emps.map(e => {
                const futEvts   = evts.filter(ev=>ev.empIds&&ev.empIds.includes(e.id)&&ev.date>=todayISO).length;
                const empLeaves = leaves.filter(l=>l.empId===e.id).sort((a,b)=>b.dateStart>a.dateStart?1:-1);
                const activeLeave = empLeaves.find(l=>l.dateStart<=todayISO&&l.dateEnd>=todayISO);
                const futLeaves   = empLeaves.filter(l=>l.dateEnd>=todayISO);
                const lt = activeLeave ? LEAVE_TYPES.find(t=>t.v===activeLeave.type) : null;
                return (
                  <div key={e.id} style={{ background:"#fff", borderRadius:"16px", border:"1px solid #E5E7EB", overflow:"hidden" }}>
                    <div onClick={() => setEmpM({mode:"edit",data:e})} style={{ padding:"16px", cursor:"pointer", display:"flex", alignItems:"center", gap:"12px" }}>
                      <div style={{ position:"relative", width:"48px", height:"48px", borderRadius:"16px", background:e.color, display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontWeight:700, fontSize:"1.25rem", flexShrink:0 }}>
                        {e.name.charAt(0).toUpperCase()}
                        {activeLeave && <span style={{ position:"absolute", top:"-6px", right:"-6px", fontSize:"1rem", lineHeight:1 }}>{lt?lt.icon:"🌴"}</span>}
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <p style={{ fontWeight:700, color:"#111827", margin:0 }}>{e.name}</p>
                        {e.role && <p style={{ fontSize:"0.875rem", color:"#6B7280", margin:0 }}>{e.role}</p>}
                        {activeLeave
                          ? <p style={{ fontSize:"0.75rem", fontWeight:600, margin:"2px 0 0", color:lt?lt.c:"#10B981" }}>{lt?lt.icon:"🌴"} {lt?lt.l:"Assenza"} fino al {activeLeave.dateEnd}</p>
                          : <p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:"2px 0 0" }}>{futEvts} impegni futuri</p>}
                      </div>
                      {futLeaves.length>0 && <span style={{ fontSize:"0.75rem", background:"#ECFDF5", color:"#059669", padding:"4px 8px", borderRadius:"9999px", fontWeight:500, flexShrink:0 }}>{futLeaves.length} ass.</span>}
                    </div>
                    <div style={{ borderTop:"1px solid #F3F4F6", padding:"10px 16px", background:"#F9FAFB" }}>
                      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"8px" }}>
                        <span style={{ fontSize:"0.75rem", fontWeight:700, color:"#6B7280" }}>🌴 Ferie & Permessi</span>
                        <button onClick={() => setLeafM({mode:"new",empId:e.id})} style={{ fontSize:"0.75rem", color:"#D97706", fontWeight:600, background:"none", border:"none", cursor:"pointer", textDecoration:"underline" }}>+ Aggiungi</button>
                      </div>
                      {empLeaves.length===0
                        ? <p style={{ fontSize:"0.75rem", color:"#9CA3AF", fontStyle:"italic", margin:0 }}>Nessuna assenza registrata</p>
                        : (
                          <div style={{ display:"flex", flexDirection:"column", gap:"4px" }}>
                            {empLeaves.slice(0,3).map(l => {
                              const ltype=LEAVE_TYPES.find(t=>t.v===l.type)||LEAVE_TYPES[0];
                              const isPast=l.dateEnd<todayISO;
                              const days=workDaysBetween(l.dateStart, l.dateEnd);
                              return (
                                <div key={l.id} onClick={() => setLeafM({mode:"edit",empId:e.id,data:l})} style={{ display:"flex", alignItems:"center", gap:"8px", padding:"8px 10px", borderRadius:"12px", cursor:"pointer", opacity:isPast?0.5:1, background:isPast?"transparent":`${ltype.c}10`, border:`1px solid ${ltype.c}30` }}>
                                  <span>{ltype.icon}</span>
                                  <div style={{ flex:1, minWidth:0 }}>
                                    <span style={{ fontSize:"0.75rem", fontWeight:700, color:ltype.c }}>{ltype.l}</span>
                                    <span style={{ fontSize:"0.75rem", color:"#6B7280", marginLeft:"8px" }}>
                                      {l.type==="permesso"
                                        ? <>{l.dateStart}{l.timeStart&&l.timeEnd ? ` · ${l.timeStart}–${l.timeEnd}` : ""}</>
                                        : <>{l.dateStart} → {l.dateEnd}</>}
                                    </span>
                                    {l.type!=="permesso" && <span style={{ fontSize:"0.75rem", color:"#9CA3AF", marginLeft:"4px" }}>({days}gg)</span>}
                                  </div>
                                  <span style={{ color:"#D1D5DB", fontSize:"0.75rem" }}>›</span>
                                </div>
                              );
                            })}
                            {empLeaves.length>3 && <p style={{ fontSize:"0.75rem", color:"#9CA3AF", textAlign:"center", padding:"4px", margin:0 }}>+{empLeaves.length-3} altre</p>}
                          </div>
                        )}
                    </div>
                    {/* PIN portale */}
                    <PinSection empId={e.id} empName={e.name} />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── TAB: MEZZI ── */}
        {tab === "veh" && (
          <div>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"16px" }}>
              <div><h2 style={{ fontSize:"1.25rem", fontWeight:700, color:"#111827", margin:0 }}>Mezzi aziendali</h2><p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:0 }}>{vehs.length} totali</p></div>
              <div style={{ display:"flex", gap:"8px" }}>
                <button onClick={() => setMaintM({mode:"new"})} style={{ background:"#3B82F6", color:"#fff", padding:"8px 12px", borderRadius:"12px", fontSize:"0.75rem", fontWeight:600, border:"none", cursor:"pointer" }}>🔧 Manutenzione</button>
                <button onClick={() => setVehM({mode:"new"})}   style={{ background:"#F59E0B", color:"#fff", padding:"8px 12px", borderRadius:"12px", fontSize:"0.75rem", fontWeight:600, border:"none", cursor:"pointer" }}>+ Mezzo</button>
              </div>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(300px,1fr))", gap:"12px" }}>
              {vehs.map(v => {
                const futUses  = evts.filter(e=>(e.vehIds||[e.vehId].filter(Boolean)).includes(v.id)&&e.date>=todayISO).length;
                const vMaints  = maints.filter(m=>m.vehId===v.id).sort((a,b)=>b.date>a.date?1:-1);
                const nextDue  = vMaints.map(m=>m.nextDate).filter(Boolean).sort()[0];
                const daysToNext = nextDue ? Math.round((new Date(nextDue)-new Date(todayISO))/(1000*60*60*24)) : null;
                const isOverdue = daysToNext!==null&&daysToNext<0;
                const isSoon    = daysToNext!==null&&daysToNext>=0&&daysToNext<=30;
                return (
                  <div key={v.id} style={{ background:"#fff", borderRadius:"16px", border:`1px solid ${isOverdue?"#FCA5A5":isSoon?"#FED7AA":"#E5E7EB"}`, overflow:"hidden" }}>
                    <div onClick={() => setVehM({mode:"edit",data:v})} style={{ padding:"16px", cursor:"pointer" }}>
                      <div style={{ display:"flex", alignItems:"center", gap:"12px" }}>
                        <div style={{ width:"48px", height:"48px", borderRadius:"16px", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"1.5rem", flexShrink:0, background:isOverdue?"#FEE2E2":isSoon?"#FFEDD5":"#F3F4F6" }}>🚐</div>
                        <div style={{ flex:1, minWidth:0 }}>
                          <p style={{ fontWeight:700, color:"#111827", margin:0 }}>{v.name}</p>
                          {v.plate && <span style={{ fontSize:"0.75rem", fontFamily:"monospace", color:"#4B5563", background:"#F3F4F6", padding:"2px 8px", borderRadius:"4px", display:"inline-block", marginTop:"2px" }}>{v.plate}</span>}
                        </div>
                        {isOverdue && <span style={{ fontSize:"0.75rem", background:"#FEE2E2", color:"#DC2626", padding:"4px 8px", borderRadius:"9999px", fontWeight:700, flexShrink:0 }}>Scaduto</span>}
                        {isSoon&&!isOverdue && <span style={{ fontSize:"0.75rem", background:"#FFEDD5", color:"#EA580C", padding:"4px 8px", borderRadius:"9999px", fontWeight:700, flexShrink:0 }}>{daysToNext}gg</span>}
                      </div>
                      <div style={{ display:"flex", gap:"12px", fontSize:"0.75rem", color:"#9CA3AF", marginTop:"8px" }}>
                        <span>📅 {futUses} utilizzi futuri</span>
                        {nextDue && <span>· Pross. scad: <span style={{ fontWeight:600, color:isOverdue?"#EF4444":isSoon?"#F97316":"#4B5563" }}>{nextDue}</span></span>}
                      </div>
                    </div>
                    <div style={{ borderTop:"1px solid #F3F4F6", padding:"10px 16px", background:"#F9FAFB" }}>
                      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"8px" }}>
                        <span style={{ fontSize:"0.75rem", fontWeight:700, color:"#6B7280" }}>🔧 Manutenzioni</span>
                        <button onClick={() => setMaintM({mode:"new",vehId:v.id})} style={{ fontSize:"0.75rem", color:"#D97706", fontWeight:600, background:"none", border:"none", cursor:"pointer", textDecoration:"underline" }}>+ Aggiungi</button>
                      </div>
                      {vMaints.length===0
                        ? <p style={{ fontSize:"0.75rem", color:"#9CA3AF", fontStyle:"italic", margin:0 }}>Nessuna manutenzione registrata</p>
                        : (
                          <div style={{ display:"flex", flexDirection:"column", gap:"4px" }}>
                            {vMaints.slice(0,4).map(m => {
                              const nd=m.nextDate; const ndDays=nd?Math.round((new Date(nd)-new Date(todayISO))/(1000*60*60*24)):null;
                              const nOver=ndDays!==null&&ndDays<0; const nSoon=ndDays!==null&&ndDays>=0&&ndDays<=30;
                              return (
                                <div key={m.id} onClick={() => setMaintM({mode:"edit",vehId:v.id,data:m})} style={{ display:"flex", alignItems:"flex-start", gap:"8px", padding:"8px 10px", borderRadius:"12px", cursor:"pointer", background:"#fff", border:"1px solid #F3F4F6" }}>
                                  <span style={{ fontSize:"1rem", marginTop:"2px" }}>🔧</span>
                                  <div style={{ flex:1, minWidth:0 }}>
                                    <div style={{ display:"flex", alignItems:"center", gap:"8px", flexWrap:"wrap" }}>
                                      <span style={{ fontSize:"0.75rem", fontWeight:700, color:"#374151" }}>{m.type}</span>
                                      <span style={{ fontSize:"0.75rem", color:"#9CA3AF" }}>{m.date}</span>
                                      {m.km   && <span style={{ fontSize:"0.75rem", color:"#9CA3AF" }}>{Number(m.km).toLocaleString("it-IT")} km</span>}
                                      {m.cost && <span style={{ fontSize:"0.75rem", fontWeight:600, color:"#4B5563" }}>€{Number(m.cost).toLocaleString("it-IT")}</span>}
                                    </div>
                                    {nd && <div style={{ fontSize:"0.75rem", marginTop:"2px", fontWeight:500, color:nOver?"#EF4444":nSoon?"#F97316":"#9CA3AF" }}>{nOver?"⚠️":"📅"} Scad: {nd} {ndDays!==null?`(${nOver?`${Math.abs(ndDays)}gg fa`:`tra ${ndDays}gg`})`:""}</div>}
                                    {m.notes && <p style={{ fontSize:"0.75rem", color:"#9CA3AF", margin:"2px 0 0", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{m.notes}</p>}
                                  </div>
                                  <span style={{ color:"#D1D5DB", fontSize:"0.75rem", marginTop:"2px" }}>›</span>
                                </div>
                              );
                            })}
                            {vMaints.length>4 && <p style={{ fontSize:"0.75rem", color:"#9CA3AF", textAlign:"center", padding:"4px", margin:0 }}>+{vMaints.length-4} altri interventi</p>}
                          </div>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </div>

      {/* ── MODALS ── */}
      {eM     && <EventModal emps={emps} vehs={vehs} coms={coms} ints={ints} modal={eM}     close={() => setEM(null)}     save={saveEvt}   del={delEvt}   />}
      {empM   && <EmpModal   emps={emps}              modal={empM}  close={() => setEmpM(null)}  save={saveEmp}   del={delEmp}   />}
      {vehM   && <VehModal                            modal={vehM}  close={() => setVehM(null)}  save={saveVeh}   del={delVeh}   />}
      {comM   && <ComModal   coms={coms}              modal={comM}  close={() => setComM(null)}  save={saveCom}   del={delCom}   />}
      {leafM  && <LeaveModal emps={emps}              modal={leafM} close={() => setLeafM(null)} save={saveLeaf}  del={delLeaf}  />}
      {maintM && <MaintModal vehs={vehs}              modal={maintM}close={() => setMaintM(null)}save={saveMaint} del={delMaint} />}
      {intM   && <IntModal   ints={ints}              modal={intM}  close={() => setIntM(null)}  save={saveInt}   del={delInt}   />}
    </div>
  );
}
