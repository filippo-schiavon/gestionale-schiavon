import React, { useState, useEffect } from 'react';

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
const toISO = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const todayISO = toISO(new Date());

const TIME_STEPS = [];
for (let h = 0; h < 24; h++)
  for (let m = 0; m < 60; m += 15)
    TIME_STEPS.push(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`);

const minutesDiff = (a, b) => {
  const [ah,am] = a.split(':').map(Number);
  const [bh,bm] = b.split(':').map(Number);
  return (bh*60+bm) - (ah*60+am);
};
const fmtMin = m => { const h=Math.floor(m/60), min=m%60; return min===0?`${h}h`:`${h}h ${min}min`; };

const MONTHS = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
const ASS_TYPES = [{v:'ferie',label:'Ferie'},{v:'permesso',label:'Permesso'},{v:'malattia',label:'Malattia'}];
const ASS_BG   = {ferie:'#D1FAE5',permesso:'#DBEAFE',malattia:'#FEE2E2'};
const ASS_COL  = {ferie:'#065F46',permesso:'#1E40AF',malattia:'#991B1B'};

function ls(k,d){ try{ const v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch{ return d; } }
function lsSet(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch{} }

const inp = { width:'100%', padding:'10px 12px', borderRadius:'10px', border:'1px solid #E5E7EB', fontSize:'0.9rem', outline:'none', background:'#fff', color:'#111' };
const btn = (extra={}) => ({ padding:'10px 20px', borderRadius:'10px', border:'none', cursor:'pointer', fontWeight:600, fontSize:'0.85rem', background:'#D97706', color:'#fff', ...extra });

export default function Portale() {
  const [emps,setEmps]       = useState([]);
  const [coms,setComs]       = useState([]);
  const [ints,setInts]       = useState([]);
  const [pins,setPins]       = useState({});
  const [ore,setOre]         = useState([]);
  const [leaves,setLeaves]   = useState([]);

  const [loggedEmp,setLoggedEmp] = useState(null);
  const [tab,setTab]         = useState('ore');
  const [selEmp,setSelEmp]   = useState(null);
  const [pin,setPin]         = useState('');
  const [pinErr,setPinErr]   = useState('');

  // ore form
  const [oDate,setODate]   = useState(todayISO);
  const [oStart,setOStart] = useState('08:00');
  const [oEnd,setOEnd]     = useState('12:00');
  const [oType,setOType]   = useState('commessa');
  const [oComId,setOComId] = useState('');
  const [oIntId,setOIntId] = useState('');
  const [oNote,setONote]   = useState('');

  // riepilogo
  const [rMo,setRMo] = useState(new Date().getMonth());
  const [rY,setRY]   = useState(new Date().getFullYear());

  // assenza form
  const [aStart,setAStart] = useState(todayISO);
  const [aEnd,setAEnd]     = useState(todayISO);
  const [aType,setAType]   = useState('ferie');
  const [aNote,setANote]   = useState('');

  useEffect(() => {
    setEmps(ls('sch_e',[]));
    setComs(ls('sch_c',[]));
    setInts(ls('sch_int',[]));
    setPins(ls('sch_pins',{}));
    setOre(ls('sch_ore',[]));
    setLeaves(ls('sch_l',[]));
  }, []);

  const empCol = e => e.color||'#6366F1';
  const initials = name => name.trim().split(/\s+/).map(p=>p[0]).join('').slice(0,2).toUpperCase();

  // PIN login
  const handleDigit = d => {
    if (pin.length >= 3) return;
    const next = pin + d;
    setPin(next); setPinErr('');
    if (next.length === 3) {
      const saved = pins[selEmp.id];
      if (!saved) { setPinErr('PIN non impostato. Contatta l\'amministratore.'); setPin(''); return; }
      if (next === saved) { setLoggedEmp(selEmp); setPin(''); setSelEmp(null); }
      else { setPinErr('PIN errato'); setTimeout(()=>setPin(''),400); }
    }
  };
  const logout = () => { setLoggedEmp(null); setTab('ore'); };

  // Salva ore
  const saveOra = () => {
    const mins = minutesDiff(oStart, oEnd);
    if (mins < 15) { alert('Durata minima 15 minuti'); return; }
    if (oType==='commessa' && !oComId) { alert('Seleziona una commessa'); return; }
    if (oType==='intervento' && !oIntId) { alert('Seleziona un intervento'); return; }
    const entry = { id:uid(), empId:loggedEmp.id, date:oDate, timeStart:oStart, timeEnd:oEnd, minutes:mins,
      commessaId: oType==='commessa'?oComId:'', interventoId: oType==='intervento'?oIntId:'', note:oNote };
    const upd = [...ore, entry]; setOre(upd); lsSet('sch_ore',upd); setONote('');
  };
  const delOra = id => { const upd=ore.filter(o=>o.id!==id); setOre(upd); lsSet('sch_ore',upd); };

  // Salva assenza
  const saveAss = () => {
    if (aEnd < aStart) { alert('Data fine precedente alla data inizio'); return; }
    const entry = { id:uid(), empId:loggedEmp.id, type:aType, dateStart:aStart, dateEnd:aEnd, notes:aNote };
    const upd = [...leaves, entry]; setLeaves(upd); lsSet('sch_l',upd); setANote('');
  };
  const delAss = id => { const upd=leaves.filter(l=>l.id!==id); setLeaves(upd); lsSet('sch_l',upd); };

  // ── SCHERMATA SELEZIONE DIPENDENTE ──
  if (!loggedEmp && !selEmp) return (
    <div style={{minHeight:'100vh',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',padding:'24px',background:'#F3F4F6'}}>
      <div style={{marginBottom:'32px',textAlign:'center'}}>
        <div style={{fontSize:'1.8rem',fontWeight:800,color:'#111827'}}>Falegnameria Schiavon</div>
        <div style={{color:'#6B7280',marginTop:'4px'}}>Portale Dipendenti — seleziona il tuo nome</div>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(140px,1fr))',gap:'12px',width:'100%',maxWidth:'580px'}}>
        {emps.map(e=>(
          <button key={e.id} onClick={()=>{setSelEmp(e);setPin('');setPinErr('');}}
            style={{padding:'20px 12px',borderRadius:'16px',border:'none',cursor:'pointer',background:'#fff',
              boxShadow:'0 2px 8px rgba(0,0,0,0.08)',display:'flex',flexDirection:'column',alignItems:'center',gap:'10px'}}>
            <div style={{width:'48px',height:'48px',borderRadius:'50%',background:empCol(e),
              display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',fontSize:'1rem',fontWeight:700}}>
              {initials(e.name)}
            </div>
            <span style={{fontSize:'0.82rem',fontWeight:600,color:'#111827',textAlign:'center'}}>{e.name}</span>
          </button>
        ))}
      </div>
    </div>
  );

  // ── SCHERMATA PIN ──
  if (!loggedEmp && selEmp) return (
    <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',padding:'24px',background:'#F3F4F6'}}>
      <div style={{background:'#fff',borderRadius:'24px',padding:'32px',boxShadow:'0 4px 24px rgba(0,0,0,0.1)',width:'100%',maxWidth:'300px',textAlign:'center'}}>
        <div style={{width:'60px',height:'60px',borderRadius:'50%',background:empCol(selEmp),
          display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',fontSize:'1.2rem',fontWeight:700,margin:'0 auto 10px'}}>
          {initials(selEmp.name)}
        </div>
        <div style={{fontWeight:700,fontSize:'1.05rem',color:'#111827',marginBottom:'2px'}}>{selEmp.name}</div>
        <div style={{color:'#6B7280',fontSize:'0.78rem',marginBottom:'20px'}}>Inserisci PIN (3 cifre)</div>
        <div style={{display:'flex',justifyContent:'center',gap:'14px',marginBottom:'20px'}}>
          {[0,1,2].map(i=>(
            <div key={i} style={{width:'14px',height:'14px',borderRadius:'50%',background:pin.length>i?'#D97706':'#E5E7EB'}}/>
          ))}
        </div>
        {pinErr && <div style={{color:'#EF4444',fontSize:'0.78rem',marginBottom:'10px'}}>{pinErr}</div>}
        <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:'8px',marginBottom:'12px'}}>
          {[1,2,3,4,5,6,7,8,9].map(d=>(
            <button key={d} onClick={()=>handleDigit(String(d))}
              style={{padding:'14px',borderRadius:'10px',border:'1px solid #E5E7EB',background:'#F9FAFB',fontSize:'1.1rem',fontWeight:700,cursor:'pointer',color:'#111827'}}>
              {d}
            </button>
          ))}
          <button onClick={()=>setPin(p=>p.slice(0,-1))}
            style={{padding:'14px',borderRadius:'10px',border:'1px solid #E5E7EB',background:'#FEF2F2',fontSize:'1rem',cursor:'pointer',color:'#EF4444',fontWeight:700}}>
            ←
          </button>
          <button onClick={()=>handleDigit('0')}
            style={{padding:'14px',borderRadius:'10px',border:'1px solid #E5E7EB',background:'#F9FAFB',fontSize:'1.1rem',fontWeight:700,cursor:'pointer',color:'#111827'}}>
            0
          </button>
          <button onClick={()=>{setSelEmp(null);setPin('');setPinErr('');}}
            style={{padding:'14px',borderRadius:'10px',border:'1px solid #E5E7EB',background:'#F9FAFB',fontSize:'0.68rem',cursor:'pointer',color:'#6B7280',fontWeight:600}}>
            Annulla
          </button>
        </div>
      </div>
    </div>
  );

  // dati per le tab
  const oreGiorno = ore.filter(o=>o.empId===loggedEmp.id&&o.date===oDate).sort((a,b)=>a.timeStart>b.timeStart?1:-1);
  const totGiorno = oreGiorno.reduce((s,o)=>s+o.minutes,0);
  const oreMese   = ore.filter(o=>{ if(o.empId!==loggedEmp.id) return false; const[y,m]=o.date.split('-').map(Number); return y===rY&&m===rMo+1; });
  const totMese   = oreMese.reduce((s,o)=>s+o.minutes,0);
  const perGiorno = {}; oreMese.forEach(o=>{ if(!perGiorno[o.date]) perGiorno[o.date]=[]; perGiorno[o.date].push(o); });
  const myLeaves  = leaves.filter(l=>l.empId===loggedEmp.id).sort((a,b)=>b.dateStart>a.dateStart?1:-1);
  const sortedComs = [...coms].sort((a,b)=>(parseInt((a.codice||'').replace(/\D/g,''))||0)-(parseInt((b.codice||'').replace(/\D/g,''))||0));

  const tabBtn = v => ({
    padding:'10px 0',flex:1,borderRadius:'10px',border:'none',cursor:'pointer',fontWeight:600,fontSize:'0.82rem',
    background:tab===v?'#fff':'transparent', color:tab===v?'#D97706':'#6B7280',
    boxShadow:tab===v?'0 1px 3px rgba(0,0,0,0.1)':'none',
  });

  return (
    <div style={{minHeight:'100vh',background:'#F3F4F6'}}>
      {/* Header */}
      <div style={{background:'#fff',borderBottom:'1px solid #E5E7EB',position:'sticky',top:0,zIndex:10}}>
        <div style={{maxWidth:'680px',margin:'0 auto',padding:'12px 16px',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
          <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
            <div style={{width:'34px',height:'34px',borderRadius:'50%',background:empCol(loggedEmp),
              display:'flex',alignItems:'center',justifyContent:'center',color:'#fff',fontWeight:700,fontSize:'0.8rem'}}>
              {initials(loggedEmp.name)}
            </div>
            <div>
              <div style={{fontWeight:700,fontSize:'0.9rem',color:'#111827'}}>{loggedEmp.name}</div>
              <div style={{fontSize:'0.68rem',color:'#9CA3AF'}}>Falegnameria Schiavon</div>
            </div>
          </div>
          <button onClick={logout} style={{padding:'6px 14px',borderRadius:'8px',border:'1px solid #E5E7EB',background:'#fff',color:'#6B7280',fontSize:'0.78rem',cursor:'pointer',fontWeight:600}}>
            Esci
          </button>
        </div>
      </div>

      <div style={{maxWidth:'680px',margin:'0 auto',padding:'16px'}}>
        {/* Tab bar */}
        <div style={{display:'flex',background:'#E5E7EB',borderRadius:'14px',padding:'4px',gap:'4px',marginBottom:'20px'}}>
          <button onClick={()=>setTab('ore')} style={tabBtn('ore')}>⏱ Ore lavorate</button>
          <button onClick={()=>setTab('riepilogo')} style={tabBtn('riepilogo')}>📊 Riepilogo</button>
          <button onClick={()=>setTab('assenze')} style={tabBtn('assenze')}>🌴 Assenze</button>
        </div>

        {/* ── ORE ── */}
        {tab==='ore' && (
          <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
            <div style={{background:'#fff',borderRadius:'16px',border:'1px solid #E5E7EB',padding:'20px'}}>
              <h3 style={{margin:'0 0 16px',fontWeight:700,color:'#111827'}}>Registra ore</h3>
              <div style={{display:'flex',flexDirection:'column',gap:'12px'}}>
                <div>
                  <label style={{fontSize:'0.78rem',fontWeight:600,color:'#6B7280',display:'block',marginBottom:'4px'}}>Data</label>
                  <input type="date" value={oDate} onChange={e=>setODate(e.target.value)} style={inp}/>
                </div>
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'12px'}}>
                  <div>
                    <label style={{fontSize:'0.78rem',fontWeight:600,color:'#6B7280',display:'block',marginBottom:'4px'}}>Dalle</label>
                    <select value={oStart} onChange={e=>setOStart(e.target.value)} style={inp}>
                      {TIME_STEPS.map(t=><option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={{fontSize:'0.78rem',fontWeight:600,color:'#6B7280',display:'block',marginBottom:'4px'}}>Alle</label>
                    <select value={oEnd} onChange={e=>setOEnd(e.target.value)} style={inp}>
                      {TIME_STEPS.map(t=><option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                </div>
                {minutesDiff(oStart,oEnd) > 0 && (
                  <div style={{fontSize:'0.8rem',color:'#059669',fontWeight:600}}>
                    Durata: {fmtMin(minutesDiff(oStart,oEnd))}
                  </div>
                )}
                <div>
                  <label style={{fontSize:'0.78rem',fontWeight:600,color:'#6B7280',display:'block',marginBottom:'6px'}}>Assegna a</label>
                  <div style={{display:'flex',gap:'8px',marginBottom:'8px'}}>
                    {[['commessa','Commessa'],['intervento','Intervento']].map(([v,l])=>(
                      <button key={v} onClick={()=>setOType(v)}
                        style={{padding:'6px 16px',borderRadius:'8px',border:`1px solid ${oType===v?'#FCD34D':'#E5E7EB'}`,cursor:'pointer',fontWeight:600,fontSize:'0.8rem',
                          background:oType===v?'#FFFBEB':'#fff',color:oType===v?'#D97706':'#6B7280'}}>
                        {l}
                      </button>
                    ))}
                  </div>
                  {oType==='commessa' && (
                    <select value={oComId} onChange={e=>setOComId(e.target.value)} style={inp}>
                      <option value="">-- Seleziona commessa --</option>
                      {sortedComs.map(c=><option key={c.id} value={c.id}>{c.codice} · {c.cliente}</option>)}
                    </select>
                  )}
                  {oType==='intervento' && (
                    <select value={oIntId} onChange={e=>setOIntId(e.target.value)} style={inp}>
                      <option value="">-- Seleziona intervento --</option>
                      {ints.map(i=><option key={i.id} value={i.id}>{i.cliente} — {i.indirizzo}</option>)}
                    </select>
                  )}
                </div>
                <div>
                  <label style={{fontSize:'0.78rem',fontWeight:600,color:'#6B7280',display:'block',marginBottom:'4px'}}>Note (opzionale)</label>
                  <input value={oNote} onChange={e=>setONote(e.target.value)} placeholder="Es. montaggio porte interne..." style={inp}/>
                </div>
                <button onClick={saveOra} style={btn()}>+ Aggiungi ore</button>
              </div>
            </div>

            <div style={{background:'#fff',borderRadius:'16px',border:'1px solid #E5E7EB',padding:'20px'}}>
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'12px'}}>
                <h3 style={{margin:0,fontWeight:700,color:'#111827',fontSize:'0.95rem'}}>
                  {new Date(oDate+'T12:00:00').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'})}
                </h3>
                {totGiorno>0 && (
                  <span style={{background:'#FFFBEB',color:'#D97706',fontWeight:700,fontSize:'0.78rem',padding:'3px 10px',borderRadius:'8px',border:'1px solid #FCD34D'}}>
                    {fmtMin(totGiorno)}
                  </span>
                )}
              </div>
              {oreGiorno.length===0 && <div style={{textAlign:'center',color:'#9CA3AF',padding:'20px 0',fontSize:'0.82rem'}}>Nessuna ora per questo giorno</div>}
              {oreGiorno.map(o=>{
                const com=coms.find(c=>c.id===o.commessaId);
                const int=ints.find(i=>i.id===o.interventoId);
                return (
                  <div key={o.id} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'10px 12px',borderRadius:'10px',background:'#F9FAFB',marginBottom:'8px',border:'1px solid #F3F4F6'}}>
                    <div>
                      <div style={{fontWeight:700,fontSize:'0.85rem',color:'#111827'}}>
                        {o.timeStart} – {o.timeEnd} <span style={{color:'#D97706'}}>({fmtMin(o.minutes)})</span>
                      </div>
                      <div style={{fontSize:'0.73rem',color:'#6B7280',marginTop:'2px'}}>
                        {com?`${com.codice} · ${com.cliente}`:int?`${int.cliente} — ${int.indirizzo}`:''}
                        {o.note&&` · ${o.note}`}
                      </div>
                    </div>
                    <button onClick={()=>delOra(o.id)} style={{border:'none',background:'none',cursor:'pointer',color:'#EF4444',fontSize:'1.1rem',padding:'4px 8px'}}>×</button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── RIEPILOGO ── */}
        {tab==='riepilogo' && (
          <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
            <div style={{background:'#fff',borderRadius:'16px',border:'1px solid #E5E7EB',padding:'20px'}}>
              <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'16px'}}>
                <h3 style={{margin:0,fontWeight:700,color:'#111827'}}>Riepilogo ore</h3>
                <div style={{display:'flex',alignItems:'center',gap:'6px'}}>
                  <button onClick={()=>{let m=rMo-1,y=rY;if(m<0){m=11;y--;}setRMo(m);setRY(y);}}
                    style={{width:'30px',height:'30px',borderRadius:'8px',border:'1px solid #E5E7EB',background:'#fff',cursor:'pointer',fontWeight:700}}>‹</button>
                  <span style={{fontWeight:700,fontSize:'0.85rem',minWidth:'110px',textAlign:'center'}}>{MONTHS[rMo]} {rY}</span>
                  <button onClick={()=>{let m=rMo+1,y=rY;if(m>11){m=0;y++;}setRMo(m);setRY(y);}}
                    style={{width:'30px',height:'30px',borderRadius:'8px',border:'1px solid #E5E7EB',background:'#fff',cursor:'pointer',fontWeight:700}}>›</button>
                </div>
              </div>
              <div style={{background:'#FFFBEB',borderRadius:'12px',padding:'16px',marginBottom:'20px',textAlign:'center',border:'1px solid #FCD34D'}}>
                <div style={{fontSize:'2rem',fontWeight:800,color:'#D97706'}}>{fmtMin(totMese)}</div>
                <div style={{fontSize:'0.78rem',color:'#92400E'}}>totale ore {MONTHS[rMo]} {rY}</div>
              </div>
              {Object.keys(perGiorno).sort().map(date=>{
                const entries=perGiorno[date];
                const tot=entries.reduce((s,o)=>s+o.minutes,0);
                return (
                  <div key={date} style={{marginBottom:'14px'}}>
                    <div style={{fontWeight:700,fontSize:'0.78rem',color:'#6B7280',marginBottom:'4px',display:'flex',alignItems:'center',gap:'8px'}}>
                      {new Date(date+'T12:00:00').toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'})}
                      <span style={{color:'#D97706',background:'#FFFBEB',padding:'2px 8px',borderRadius:'6px',border:'1px solid #FCD34D'}}>{fmtMin(tot)}</span>
                    </div>
                    {entries.sort((a,b)=>a.timeStart>b.timeStart?1:-1).map(o=>{
                      const com=coms.find(c=>c.id===o.commessaId);
                      const int=ints.find(i=>i.id===o.interventoId);
                      return (
                        <div key={o.id} style={{padding:'8px 12px',borderRadius:'8px',background:'#F9FAFB',marginBottom:'4px',fontSize:'0.78rem',color:'#374151',border:'1px solid #F3F4F6',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                          <span>
                            <span style={{fontWeight:600}}>{o.timeStart}–{o.timeEnd}</span>
                            {' · '}
                            {com?`${com.codice} · ${com.cliente}`:int?int.cliente:'—'}
                            {o.note&&<span style={{color:'#9CA3AF'}}> · {o.note}</span>}
                          </span>
                          <button onClick={()=>delOra(o.id)} style={{border:'none',background:'none',cursor:'pointer',color:'#EF4444',fontSize:'1rem',padding:'0 4px'}}>×</button>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
              {oreMese.length===0 && <div style={{textAlign:'center',color:'#9CA3AF',padding:'32px 0',fontSize:'0.85rem'}}>Nessuna ora per {MONTHS[rMo]} {rY}</div>}
            </div>
          </div>
        )}

        {/* ── ASSENZE ── */}
        {tab==='assenze' && (
          <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
            <div style={{background:'#fff',borderRadius:'16px',border:'1px solid #E5E7EB',padding:'20px'}}>
              <h3 style={{margin:'0 0 16px',fontWeight:700,color:'#111827'}}>Segnala assenza</h3>
              <div style={{display:'flex',flexDirection:'column',gap:'12px'}}>
                <div>
                  <label style={{fontSize:'0.78rem',fontWeight:600,color:'#6B7280',display:'block',marginBottom:'6px'}}>Tipo</label>
                  <div style={{display:'flex',gap:'8px'}}>
                    {ASS_TYPES.map(({v,label})=>(
                      <button key={v} onClick={()=>setAType(v)}
                        style={{padding:'8px 16px',borderRadius:'10px',border:`1px solid ${aType===v?'#FCD34D':'#E5E7EB'}`,cursor:'pointer',fontWeight:600,fontSize:'0.8rem',
                          background:aType===v?'#FFFBEB':'#fff',color:aType===v?'#D97706':'#6B7280'}}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'12px'}}>
                  <div>
                    <label style={{fontSize:'0.78rem',fontWeight:600,color:'#6B7280',display:'block',marginBottom:'4px'}}>Dal</label>
                    <input type="date" value={aStart} onChange={e=>setAStart(e.target.value)} style={inp}/>
                  </div>
                  <div>
                    <label style={{fontSize:'0.78rem',fontWeight:600,color:'#6B7280',display:'block',marginBottom:'4px'}}>Al</label>
                    <input type="date" value={aEnd} onChange={e=>setAEnd(e.target.value)} style={inp}/>
                  </div>
                </div>
                <div>
                  <label style={{fontSize:'0.78rem',fontWeight:600,color:'#6B7280',display:'block',marginBottom:'4px'}}>Note (opzionale)</label>
                  <input value={aNote} onChange={e=>setANote(e.target.value)} placeholder="Es. visita medica..." style={inp}/>
                </div>
                <button onClick={saveAss} style={btn()}>+ Segnala assenza</button>
              </div>
            </div>
            <div style={{background:'#fff',borderRadius:'16px',border:'1px solid #E5E7EB',padding:'20px'}}>
              <h3 style={{margin:'0 0 12px',fontWeight:700,color:'#111827'}}>Le mie assenze</h3>
              {myLeaves.length===0 && <div style={{textAlign:'center',color:'#9CA3AF',padding:'20px 0',fontSize:'0.82rem'}}>Nessuna assenza registrata</div>}
              {myLeaves.map(l=>{
                const tipo=ASS_TYPES.find(t=>t.v===l.type)||{label:l.type};
                return (
                  <div key={l.id} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'10px 12px',borderRadius:'10px',background:'#F9FAFB',marginBottom:'8px',border:'1px solid #F3F4F6'}}>
                    <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
                      <span style={{padding:'3px 10px',borderRadius:'6px',fontSize:'0.73rem',fontWeight:700,
                        background:ASS_BG[l.type]||'#F3F4F6',color:ASS_COL[l.type]||'#374151'}}>
                        {tipo.label}
                      </span>
                      <div>
                        <div style={{fontWeight:600,fontSize:'0.83rem',color:'#111827'}}>
                          {l.dateStart===l.dateEnd
                            ? new Date(l.dateStart+'T12:00:00').toLocaleDateString('it-IT',{day:'numeric',month:'long',year:'numeric'})
                            : `${new Date(l.dateStart+'T12:00:00').toLocaleDateString('it-IT',{day:'numeric',month:'short'})} – ${new Date(l.dateEnd+'T12:00:00').toLocaleDateString('it-IT',{day:'numeric',month:'short',year:'numeric'})}`
                          }
                        </div>
                        {l.notes&&<div style={{fontSize:'0.72rem',color:'#6B7280'}}>{l.notes}</div>}
                      </div>
                    </div>
                    <button onClick={()=>delAss(l.id)} style={{border:'none',background:'none',cursor:'pointer',color:'#EF4444',fontSize:'1.1rem',padding:'4px 8px'}}>×</button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
