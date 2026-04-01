import React, { useState, useEffect, useCallback } from 'react';
import { api } from './utils/api';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';

const COLORS = ['#6c5ce7','#00cec9','#54a0ff','#feca57','#ff6b6b','#a29bfe','#fd79a8','#55efc4'];

const CT = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:'#1a1a24', border:'1px solid #2a2a3a', borderRadius:8, padding:'10px 14px', boxShadow:'0 4px 20px rgba(0,0,0,0.5)' }}>
      <div style={{ fontSize:'0.75rem', color:'#8888a0', marginBottom:4 }}>{label}</div>
      {payload.map((p,i) => (
        <div key={i} style={{ display:'flex', alignItems:'center', gap:6, fontSize:'0.85rem' }}>
          <span style={{ width:8, height:8, borderRadius:'50%', background:p.color }} />
          <span style={{ color:'#c0c0d0' }}>{p.name}:</span>
          <strong style={{ color:'#f0f0f5' }}>{Number(p.value).toLocaleString()}</strong>
        </div>
      ))}
    </div>
  );
};

function fmt(n) { if(n>=1e6) return (n/1e6).toFixed(1)+'M'; if(n>=1e3) return (n/1e3).toFixed(1)+'K'; return Number(n||0).toLocaleString(); }
function dur(s) { if(!s||s<1) return '0s'; if(s<60) return Math.round(s)+'s'; return Math.floor(s/60)+'m '+Math.round(s%60)+'s'; }

function StatCard({ label, value, change, suffix }) {
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{typeof value==='number'?fmt(value):value}{suffix}</div>
      {change!==undefined&&change!==null&&<div className={`stat-change ${change>=0?'up':'down'}`}>{change>=0?'↑':'↓'} {Math.abs(change)}%</div>}
    </div>
  );
}

function Skeleton() {
  return (<div><div className="stats-grid">{[...Array(4)].map((_,i)=><div key={i} className="skeleton" style={{height:100}}/>)}</div><div className="skeleton" style={{height:300,marginBottom:16}}/><div className="grid-2"><div className="skeleton" style={{height:250}}/><div className="skeleton" style={{height:250}}/></div></div>);
}

// ── Overview ──
function Overview({ pid, period }) {
  const [s, setS] = useState(null);
  const [ts, setTs] = useState([]);
  const [pg, setPg] = useState([]);
  const [rf, setRf] = useState([]);
  const [dv, setDv] = useState(null);
  const [lv, setLv] = useState(null);

  const load = useCallback(async () => {
    if (!pid) return;
    const [a,b,c,d,e,f] = await Promise.all([
      api.getOverview(pid,period), api.getTimeseries(pid,period,period==='24h'?'hour':'day'),
      api.getPages(pid,period), api.getReferrers(pid,period), api.getDevices(pid,period), api.getLive(pid)
    ]);
    setS(a); setTs(b.data); setPg(c.pages); setRf(d.referrers); setDv(e); setLv(f);
  }, [pid,period]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { const iv = setInterval(async()=>{ if(pid){ setLv(await api.getLive(pid)); }}, 30000); return ()=>clearInterval(iv); }, [pid]);

  if (!s) return <Skeleton />;
  const mxP = pg.length ? Math.max(...pg.map(p=>p.views)) : 1;
  const mxR = rf.length ? Math.max(...rf.map(r=>r.visits)) : 1;

  return (<>
    {lv && <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:16,padding:'10px 16px',background:'var(--green-dim)',borderRadius:'var(--radius-sm)',fontSize:'0.85rem',color:'var(--green)'}}>
      <span className="live-dot"/><strong>{lv.active_visitors}</strong> active visitor{lv.active_visitors!==1?'s':''} right now
    </div>}

    <div className="stats-grid">
      <StatCard label="Sessions" value={s.unique_sessions} change={s.sessions_change}/>
      <StatCard label="Pageviews" value={s.pageviews}/>
      <StatCard label="Avg Duration" value={dur(s.avg_duration)}/>
      <StatCard label="Bounce Rate" value={s.bounce_rate} suffix="%"/>
      <StatCard label="Custom Events" value={s.custom_events}/>
      <StatCard label="Unique Pages" value={s.unique_pages}/>
    </div>

    <div className="card mb-16">
      <div className="card-header"><span className="card-title">Traffic Over Time</span></div>
      <div className="card-body" style={{height:300}}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={ts}>
            <defs>
              <linearGradient id="gS" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6c5ce7" stopOpacity={0.3}/><stop offset="95%" stopColor="#6c5ce7" stopOpacity={0}/></linearGradient>
              <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#00cec9" stopOpacity={0.3}/><stop offset="95%" stopColor="#00cec9" stopOpacity={0}/></linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e"/>
            <XAxis dataKey="bucket" tick={{fill:'#555568',fontSize:11}} tickFormatter={v=>v?.slice(5,10)}/>
            <YAxis tick={{fill:'#555568',fontSize:11}}/>
            <Tooltip content={<CT/>}/><Legend wrapperStyle={{fontSize:'0.8rem',color:'#8888a0'}}/>
            <Area type="monotone" dataKey="sessions" name="Sessions" stroke="#6c5ce7" fillOpacity={1} fill="url(#gS)" strokeWidth={2}/>
            <Area type="monotone" dataKey="pageviews" name="Pageviews" stroke="#00cec9" fillOpacity={1} fill="url(#gP)" strokeWidth={2}/>
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>

    <div className="grid-2">
      <div className="card"><div className="card-header"><span className="card-title">Top Pages</span></div>
        <div className="card-body" style={{padding:0}}><table className="data-table"><thead><tr><th>Page</th><th>Views</th><th>Visitors</th></tr></thead><tbody>
          {pg.slice(0,8).map((p,i)=><tr key={i}><td><span className="mono">{p.url}</span></td><td><span className="bar" style={{width:Math.max(4,(p.views/mxP)*80)}}/>{fmt(p.views)}</td><td>{fmt(p.visitors)}</td></tr>)}
        </tbody></table></div>
      </div>
      <div className="card"><div className="card-header"><span className="card-title">Top Referrers</span></div>
        <div className="card-body" style={{padding:0}}><table className="data-table"><thead><tr><th>Source</th><th>Visits</th><th>Unique</th></tr></thead><tbody>
          {rf.slice(0,8).map((r,i)=><tr key={i}><td>{r.source?.replace('https://','')}</td><td><span className="bar" style={{width:Math.max(4,(r.visits/mxR)*80),background:'#00cec9'}}/>{fmt(r.visits)}</td><td>{fmt(r.unique_visitors)}</td></tr>)}
        </tbody></table></div>
      </div>
    </div>

    {dv && <div className="grid-3" style={{marginTop:16}}>
      <div className="card"><div className="card-header"><span className="card-title">Devices</span></div>
        <div className="card-body" style={{height:220}}><ResponsiveContainer width="100%" height="100%"><PieChart>
          <Pie data={dv.devices} dataKey="count" nameKey="device" cx="50%" cy="50%" outerRadius={70} innerRadius={40} paddingAngle={3}>
            {dv.devices.map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]}/>)}
          </Pie><Tooltip content={<CT/>}/><Legend wrapperStyle={{fontSize:'0.75rem'}}/>
        </PieChart></ResponsiveContainer></div>
      </div>
      <div className="card"><div className="card-header"><span className="card-title">Browsers</span></div>
        <div className="card-body" style={{height:220}}><ResponsiveContainer width="100%" height="100%"><BarChart data={dv.browsers?.slice(0,5)} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e"/><XAxis type="number" tick={{fill:'#555568',fontSize:11}}/>
          <YAxis dataKey="browser" type="category" width={70} tick={{fill:'#8888a0',fontSize:11}}/><Tooltip content={<CT/>}/>
          <Bar dataKey="count" name="Users" fill="#54a0ff" radius={[0,4,4,0]}/>
        </BarChart></ResponsiveContainer></div>
      </div>
      <div className="card"><div className="card-header"><span className="card-title">OS</span></div>
        <div className="card-body" style={{height:220}}><ResponsiveContainer width="100%" height="100%"><BarChart data={dv.os?.slice(0,5)} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e"/><XAxis type="number" tick={{fill:'#555568',fontSize:11}}/>
          <YAxis dataKey="os" type="category" width={70} tick={{fill:'#8888a0',fontSize:11}}/><Tooltip content={<CT/>}/>
          <Bar dataKey="count" name="Users" fill="#feca57" radius={[0,4,4,0]}/>
        </BarChart></ResponsiveContainer></div>
      </div>
    </div>}
  </>);
}

// ── Pages ──
function PagesPage({ pid, period }) {
  const [d, setD] = useState(null);
  useEffect(()=>{ if(pid) api.getPages(pid,period).then(r=>setD(r.pages)); },[pid,period]);
  if(!d) return <Skeleton/>;
  const mx = d.length ? Math.max(...d.map(p=>p.views)) : 1;
  return (<div className="card"><div className="card-header"><span className="card-title">All Pages</span></div>
    <div className="card-body" style={{padding:0}}><table className="data-table"><thead><tr><th>URL</th><th>Views</th><th>Visitors</th><th>Avg Duration</th><th style={{width:'20%'}}>%</th></tr></thead><tbody>
      {d.map((p,i)=><tr key={i}><td><span className="mono">{p.url}</span></td><td><strong>{fmt(p.views)}</strong></td><td>{fmt(p.visitors)}</td><td>{dur(p.avg_duration)}</td>
        <td><div style={{background:'var(--bg-2)',borderRadius:3,overflow:'hidden',height:6}}><div style={{width:`${(p.views/mx)*100}%`,height:'100%',background:'var(--accent)',borderRadius:3}}/></div></td></tr>)}
    </tbody></table></div></div>);
}

// ── Geo ──
function GeoPage({ pid, period }) {
  const [d, setD] = useState(null);
  useEffect(()=>{ if(pid) api.getGeo(pid,period).then(setD); },[pid,period]);
  if(!d) return <Skeleton/>;
  const mx = d.countries.length ? Math.max(...d.countries.map(c=>c.count)) : 1;
  return (<div className="card"><div className="card-header"><span className="card-title">Visitors by Country</span></div>
    <div className="card-body" style={{padding:0}}><table className="data-table"><thead><tr><th>Country</th><th>Events</th><th>Visitors</th><th style={{width:'35%'}}>Distribution</th></tr></thead><tbody>
      {d.countries.map((c,i)=><tr key={i}><td><strong>{c.country}</strong></td><td>{fmt(c.count)}</td><td>{fmt(c.visitors)}</td>
        <td><div style={{background:'var(--bg-2)',borderRadius:3,overflow:'hidden',height:8}}><div style={{width:`${(c.count/mx)*100}%`,height:'100%',background:'var(--accent)',borderRadius:3,transition:'width 0.5s ease'}}/></div></td></tr>)}
    </tbody></table></div></div>);
}

// ── Devices ──
function DevicesPage({ pid, period }) {
  const [d, setD] = useState(null);
  useEffect(()=>{ if(pid) api.getDevices(pid,period).then(setD); },[pid,period]);
  if(!d) return <Skeleton/>;
  return (<div className="grid-2">
    <div className="card"><div className="card-header"><span className="card-title">Device Breakdown</span></div>
      <div className="card-body" style={{height:300}}><ResponsiveContainer width="100%" height="100%"><PieChart>
        <Pie data={d.devices} dataKey="count" nameKey="device" cx="50%" cy="50%" outerRadius={100} innerRadius={55} paddingAngle={4}>
          {d.devices.map((_,i)=><Cell key={i} fill={COLORS[i%COLORS.length]}/>)}</Pie><Tooltip content={<CT/>}/><Legend wrapperStyle={{fontSize:'0.8rem'}}/>
      </PieChart></ResponsiveContainer></div></div>
    <div>
      <div className="card mb-16"><div className="card-header"><span className="card-title">Browsers</span></div>
        <div className="card-body" style={{height:200}}><ResponsiveContainer width="100%" height="100%"><BarChart data={d.browsers?.slice(0,6)}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e"/><XAxis dataKey="browser" tick={{fill:'#8888a0',fontSize:11}}/><YAxis tick={{fill:'#555568',fontSize:11}}/><Tooltip content={<CT/>}/>
          <Bar dataKey="count" name="Users" fill="#54a0ff" radius={[4,4,0,0]}/>
        </BarChart></ResponsiveContainer></div></div>
      <div className="card"><div className="card-header"><span className="card-title">Operating Systems</span></div>
        <div className="card-body" style={{height:200}}><ResponsiveContainer width="100%" height="100%"><BarChart data={d.os?.slice(0,6)}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e"/><XAxis dataKey="os" tick={{fill:'#8888a0',fontSize:11}}/><YAxis tick={{fill:'#555568',fontSize:11}}/><Tooltip content={<CT/>}/>
          <Bar dataKey="count" name="Users" fill="#feca57" radius={[4,4,0,0]}/>
        </BarChart></ResponsiveContainer></div></div>
    </div>
  </div>);
}

// ── Referrers ──
function ReferrersPage({ pid, period }) {
  const [d, setD] = useState(null);
  useEffect(()=>{ if(pid) api.getReferrers(pid,period).then(r=>setD(r.referrers)); },[pid,period]);
  if(!d) return <Skeleton/>;
  return (<div className="grid-2">
    <div className="card"><div className="card-header"><span className="card-title">Referrer Chart</span></div>
      <div className="card-body" style={{height:350}}><ResponsiveContainer width="100%" height="100%"><BarChart data={d} layout="vertical">
        <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e"/><XAxis type="number" tick={{fill:'#555568',fontSize:11}}/>
        <YAxis dataKey="source" type="category" width={120} tick={{fill:'#8888a0',fontSize:11}} tickFormatter={v=>v?.replace('https://','').slice(0,18)}/>
        <Tooltip content={<CT/>}/><Bar dataKey="visits" name="Visits" fill="#6c5ce7" radius={[0,4,4,0]}/>
      </BarChart></ResponsiveContainer></div></div>
    <div className="card"><div className="card-header"><span className="card-title">All Referrers</span></div>
      <div className="card-body" style={{padding:0}}><table className="data-table"><thead><tr><th>Source</th><th>Visits</th><th>Unique</th></tr></thead><tbody>
        {d.map((r,i)=><tr key={i}><td>{r.source?.replace('https://','')}</td><td><strong>{fmt(r.visits)}</strong></td><td>{fmt(r.unique_visitors)}</td></tr>)}
      </tbody></table></div></div>
  </div>);
}

// ── Campaigns ──
function CampaignsPage({ pid, period }) {
  const [d, setD] = useState(null);
  useEffect(()=>{ if(pid) api.getCampaigns(pid,period).then(setD); },[pid,period]);
  if(!d) return <Skeleton/>;
  return (<div className="card"><div className="card-header"><span className="card-title">UTM Campaigns</span></div>
    <div className="card-body" style={{padding:0}}><table className="data-table"><thead><tr><th>Source</th><th>Medium</th><th>Campaign</th><th>Visits</th><th>Visitors</th></tr></thead><tbody>
      {d.campaigns.map((c,i)=><tr key={i}><td><span className="mono">{c.source||'—'}</span></td><td>{c.medium||'—'}</td><td>{c.campaign||'—'}</td><td><strong>{fmt(c.visits)}</strong></td><td>{fmt(c.visitors)}</td></tr>)}
      {d.campaigns.length===0&&<tr><td colSpan={5} style={{textAlign:'center',color:'var(--text-3)',padding:40}}>No campaign data</td></tr>}
    </tbody></table></div></div>);
}

// ── Live ──
function LivePage({ pid }) {
  const [d, setD] = useState(null);
  useEffect(()=>{ if(!pid) return; const f=()=>api.getLive(pid).then(setD); f(); const iv=setInterval(f,5000); return ()=>clearInterval(iv); },[pid]);
  if(!d) return <Skeleton/>;
  return (<>
    <div style={{display:'flex',alignItems:'center',gap:16,marginBottom:24}}>
      <div style={{fontSize:'3rem',fontWeight:800,color:'var(--green)',fontVariantNumeric:'tabular-nums'}}>{d.active_visitors}</div>
      <div><div style={{fontWeight:600}}>Active Visitors</div><div style={{fontSize:'0.8rem',color:'var(--text-2)'}}>Refreshes every 5s</div></div>
      <span className="live-dot" style={{width:14,height:14,marginLeft:8}}/>
    </div>
    <div className="card"><div className="card-header"><span className="card-title">Recent Events (5 min)</span></div>
      <div className="card-body" style={{padding:0}}><table className="data-table"><thead><tr><th>Event</th><th>URL</th><th>Device</th><th>Country</th><th>Time</th></tr></thead><tbody>
        {d.recent_events?.map((e,i)=><tr key={i}><td><span style={{padding:'2px 8px',borderRadius:4,fontSize:'0.75rem',fontWeight:600,background:e.event_name==='pageview'?'var(--accent-dim)':'var(--green-dim)',color:e.event_name==='pageview'?'var(--accent-light)':'var(--green)'}}>{e.event_name}</span></td>
          <td><span className="mono">{e.url||'—'}</span></td><td>{e.device}</td><td>{e.country||'—'}</td><td style={{color:'var(--text-3)',fontSize:'0.8rem'}}>{e.created_at?.slice(11,19)}</td></tr>)}
        {(!d.recent_events||d.recent_events.length===0)&&<tr><td colSpan={5} style={{textAlign:'center',color:'var(--text-3)',padding:40}}>No recent events</td></tr>}
      </tbody></table></div></div>
  </>);
}

// ── Health ──
function HealthPage() {
  const [d, setD] = useState(null);
  useEffect(()=>{ api.getHealth().then(setD); },[]);
  if(!d) return <Skeleton/>;
  return (<>
    <div className="stats-grid">
      <StatCard label="Status" value={d.status==='healthy'?'● Healthy':'● Down'}/>
      <StatCard label="Uptime" value={dur(d.uptime)}/>
      <StatCard label="DB Size" value={d.db_size_mb+' MB'}/>
      <StatCard label="Total Events" value={d.total_events}/>
      <StatCard label="Users" value={d.total_users}/>
      <StatCard label="Projects" value={d.total_projects}/>
    </div>
    <div className="card"><div className="card-header"><span className="card-title">API Performance (24h)</span></div>
      <div className="card-body"><div className="stats-grid">
        <StatCard label="Requests" value={d.api_24h?.total_requests||0}/>
        <StatCard label="Avg Latency" value={(d.api_24h?.avg_latency||0)+'ms'}/>
        <StatCard label="5xx Errors" value={d.api_24h?.errors||0}/>
      </div></div></div>
  </>);
}

// ── Settings ──
function SettingsPage({ project }) {
  const [show, setShow] = useState(false);
  if(!project) return <p style={{color:'var(--text-2)'}}>Select a project first</p>;
  const snip = `<script>\n!function(){var k="${project.api_key}",u=location.origin+"/api/analytics/collect";\nvar s=crypto.randomUUID();\nfunction t(e,d){fetch(u,{method:"POST",headers:{"Content-Type":"application/json","X-API-Key":k},\nbody:JSON.stringify({...d,session_id:s,event_name:e,url:location.href,referrer:document.referrer,\ndevice:innerWidth<768?"mobile":innerWidth<1024?"tablet":"desktop"})});}\nt("pageview");window.pulse={track:function(e,d){t(e,d)}};}();\n</script>`;
  return (<div style={{maxWidth:700}}>
    <div className="card mb-16"><div className="card-header"><span className="card-title">Project Info</span></div>
      <div className="card-body">
        <div style={{marginBottom:12}}><span style={{color:'var(--text-3)',fontSize:'0.8rem'}}>Name</span><div style={{fontSize:'1.1rem',fontWeight:600}}>{project.name}</div></div>
        <div style={{marginBottom:12}}><span style={{color:'var(--text-3)',fontSize:'0.8rem'}}>Domain</span><div style={{fontFamily:'var(--font-mono)',fontSize:'0.9rem'}}>{project.domain||'—'}</div></div>
        <div><span style={{color:'var(--text-3)',fontSize:'0.8rem'}}>API Key</span>
          <div style={{display:'flex',alignItems:'center',gap:8}}><code style={{fontFamily:'var(--font-mono)',fontSize:'0.85rem',background:'var(--bg-2)',padding:'6px 10px',borderRadius:4,flex:1,overflow:'hidden',textOverflow:'ellipsis'}}>{show?project.api_key:'••••••••••••••••••••••'}</code>
            <button className="btn btn-ghost" onClick={()=>setShow(!show)}>{show?'Hide':'Show'}</button></div></div>
      </div></div>
    <div className="card"><div className="card-header"><span className="card-title">Tracking Snippet</span></div>
      <div className="card-body"><p style={{color:'var(--text-2)',fontSize:'0.85rem',marginBottom:12}}>Paste before <code style={{fontFamily:'var(--font-mono)',background:'var(--bg-2)',padding:'2px 6px',borderRadius:3}}>&lt;/head&gt;</code></p>
        <pre style={{background:'var(--bg-2)',border:'1px solid var(--border)',borderRadius:'var(--radius-sm)',padding:16,overflow:'auto',fontSize:'0.78rem',fontFamily:'var(--font-mono)',color:'var(--text-1)',lineHeight:1.6}}>{snip}</pre>
        <button className="btn btn-primary" style={{marginTop:12,width:'auto'}} onClick={()=>navigator.clipboard?.writeText(snip)}>Copy Snippet</button>
      </div></div>
  </div>);
}

// ═══════════════════════════════════════════════════════════════════
//  LOGIN
// ═══════════════════════════════════════════════════════════════════
function LoginPage({ onLogin }) {
  const [email,setEmail]=useState('admin@pulse.dev');
  const [pw,setPw]=useState('password123');
  const [name,setName]=useState('');
  const [reg,setReg]=useState(false);
  const [err,setErr]=useState('');
  const [busy,setBusy]=useState(false);

  const go = async(e)=>{
    e.preventDefault(); setErr(''); setBusy(true);
    try { const r=reg?await api.register(email,name,pw):await api.login(email,pw); api.setToken(r.token); onLogin(r.user); }
    catch(e){ setErr(e.message); } finally { setBusy(false); }
  };

  return (<div className="login-page"><div className="login-card">
    <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:6}}>
      <div style={{width:12,height:12,borderRadius:'50%',background:'#6c5ce7',boxShadow:'0 0 16px rgba(108,92,231,0.5)'}}/><span style={{fontSize:'1.1rem',fontWeight:700,letterSpacing:'-0.02em'}}>Pulse Analytics</span></div>
    <h1>{reg?'Create Account':'Welcome back'}</h1>
    <p className="subtitle">{reg?'Start tracking analytics':'Sign in to your dashboard'}</p>
    {err&&<div className="error-msg">{err}</div>}
    <form onSubmit={go}>
      {reg&&<div className="form-group"><label className="form-label">Name</label><input className="form-input" value={name} onChange={e=>setName(e.target.value)} required/></div>}
      <div className="form-group"><label className="form-label">Email</label><input className="form-input" type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></div>
      <div className="form-group"><label className="form-label">Password</label><input className="form-input" type="password" value={pw} onChange={e=>setPw(e.target.value)} required/></div>
      <button className="btn btn-primary" disabled={busy}>{busy?'Please wait...':reg?'Create Account':'Sign In'}</button>
    </form>
    <div style={{textAlign:'center',marginTop:16}}><button className="btn btn-ghost" onClick={()=>{setReg(!reg);setErr('');}}>{reg?'Already have an account? Sign in':"No account? Register"}</button></div>
  </div></div>);
}

// ═══════════════════════════════════════════════════════════════════
//  APP SHELL
// ═══════════════════════════════════════════════════════════════════
export default function App() {
  const [user,setUser]=useState(null);
  const [projects,setProjects]=useState([]);
  const [active,setActive]=useState(null);
  const [page,setPage]=useState('overview');
  const [period,setPeriod]=useState('30d');
  const [loading,setLoading]=useState(true);

  useEffect(()=>{
    if(api.token){
      api.getMe().then(d=>{setUser(d.user);return api.getProjects();}).then(d=>{setProjects(d.projects);if(d.projects.length)setActive(d.projects[0]);}).catch(()=>api.setToken(null)).finally(()=>setLoading(false));
    } else setLoading(false);
  },[]);

  const handleLogin=async(u)=>{setUser(u);const d=await api.getProjects();setProjects(d.projects);if(d.projects.length)setActive(d.projects[0]);};
  const handleLogout=()=>{api.logout();setUser(null);setProjects([]);setActive(null);};

  if(loading) return <div style={{display:'flex',alignItems:'center',justifyContent:'center',height:'100vh',color:'var(--text-3)'}}>Loading...</div>;
  if(!user) return <LoginPage onLogin={handleLogin}/>;

  const nav=[
    {id:'overview',label:'Overview',icon:'📊'},{id:'pages',label:'Pages',icon:'📄'},
    {id:'geo',label:'Geography',icon:'🌍'},{id:'devices',label:'Devices',icon:'💻'},
    {id:'referrers',label:'Referrers',icon:'🔗'},{id:'campaigns',label:'Campaigns',icon:'📈'},
    {id:'live',label:'Live View',icon:'⚡'},
  ];
  const sys=[{id:'health',label:'System Health',icon:'🏥'},{id:'settings',label:'Settings',icon:'⚙️'}];
  const titles={overview:'Dashboard',pages:'Top Pages',geo:'Geography',devices:'Devices & Tech',referrers:'Referrers',campaigns:'UTM Campaigns',live:'Live View',health:'System Health',settings:'Settings'};

  const P = ()=>{
    const pid=active?.id;
    switch(page){
      case 'overview': return <Overview pid={pid} period={period}/>;
      case 'pages': return <PagesPage pid={pid} period={period}/>;
      case 'geo': return <GeoPage pid={pid} period={period}/>;
      case 'devices': return <DevicesPage pid={pid} period={period}/>;
      case 'referrers': return <ReferrersPage pid={pid} period={period}/>;
      case 'campaigns': return <CampaignsPage pid={pid} period={period}/>;
      case 'live': return <LivePage pid={pid}/>;
      case 'health': return <HealthPage/>;
      case 'settings': return <SettingsPage project={active}/>;
      default: return <Overview pid={pid} period={period}/>;
    }
  };

  return (<div className="app-layout">
    <aside className="sidebar">
      <div className="sidebar-header"><div className="sidebar-logo"><div className="pulse-dot"/>Pulse Analytics</div></div>
      {projects.length>0&&<div style={{padding:'12px 12px 0'}}>
        <select value={active?.id||''} onChange={e=>setActive(projects.find(p=>p.id===e.target.value))}
          style={{width:'100%',padding:'8px 10px',background:'var(--bg-2)',border:'1px solid var(--border)',borderRadius:'var(--radius-sm)',color:'var(--text-0)',fontFamily:'var(--font-sans)',fontSize:'0.85rem',cursor:'pointer'}}>
          {projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select></div>}
      <nav className="sidebar-nav">
        <div className="nav-section-label">Analytics</div>
        {nav.map(n=><button key={n.id} className={`nav-item ${page===n.id?'active':''}`} onClick={()=>setPage(n.id)}>
          <span style={{fontSize:'1rem',width:20,textAlign:'center'}}>{n.icon}</span>{n.label}
          {n.id==='live'&&<span className="live-dot" style={{marginLeft:'auto'}}/>}
        </button>)}
        <div className="nav-section-label">System</div>
        {sys.map(n=><button key={n.id} className={`nav-item ${page===n.id?'active':''}`} onClick={()=>setPage(n.id)}>
          <span style={{fontSize:'1rem',width:20,textAlign:'center'}}>{n.icon}</span>{n.label}
        </button>)}
      </nav>
      <div className="sidebar-footer">
        <div className="user-pill" onClick={handleLogout} title="Click to sign out">
          <div className="user-avatar">{user.name?.[0]?.toUpperCase()}</div>
          <div className="user-info"><div className="user-name">{user.name}</div><div className="user-role">{user.role}</div></div>
        </div>
      </div>
    </aside>

    <main className="main-content">
      <header className="page-header">
        <h1 className="page-title">{titles[page]}</h1>
        {!['live','health','settings'].includes(page)&&<div className="period-selector">
          {['24h','7d','30d','90d','12m'].map(p=><button key={p} className={`period-btn ${period===p?'active':''}`} onClick={()=>setPeriod(p)}>{p}</button>)}
        </div>}
      </header>
      <div className="page-body"><P/></div>
    </main>
  </div>);
}
