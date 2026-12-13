import {useEffect,useState} from 'react';
import {api,setCredentials,currentUser,API_BASE,type Doc,type Hit,type Audit,type Me} from './api';
const USERS=[{u:'admin',p:'demo-admin',l:'Admin (sees all + audit)'},{u:'editor',p:'demo-editor',l:'Editor (upload + share)'},{u:'viewer',p:'demo-viewer',l:'Viewer (read-only, shared docs)'}];
export default function App(){
 const[user,setUser]=useState(currentUser());const[docs,setDocs]=useState<Doc[]>([]);const[hits,setHits]=useState<Hit[]>([]);
 const[q,setQ]=useState('encryption');const[err,setErr]=useState('');const[me,setMe]=useState<Me|null>(null);
 const[audit,setAudit]=useState<Audit[]>([]);const[title,setTitle]=useState('');const[text,setText]=useState('');
 async function load(){try{setDocs(await api.list());setMe(await api.me());setErr('');}
  catch(e){setErr(`Backend unreachable at ${API_BASE} — free-tier wake-up can take 30-60s, press Refresh. ${String(e).slice(0,140)}`);}}
 useEffect(()=>{if(user)load();},[user]);
 async function act(fn:()=>Promise<unknown>){try{await fn();await load();}catch(e){setErr(String(e));}}
 if(!user)return(<main className="min-h-screen grid place-items-center p-6"><div className="max-w-md w-full bg-slate-900 border border-slate-700 rounded-2xl p-8">
  <h1 className="text-3xl font-bold">🔐 Secure Document Intelligence</h1>
  <p className="text-slate-400 mt-2">Upload PDF/DOCX/TXT, search with citations. Chunks encrypted AES-256-GCM, ACL per document, full audit log. Sign in with a demo role:</p>
  <div className="grid gap-3 mt-6">{USERS.map(d=><button key={d.u} className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-lg py-3"
   onClick={()=>{setCredentials(d.u,d.p);setUser(d.u);}}>{d.l}</button>)}</div>
  <p className="text-xs text-slate-500 mt-4">Demo passwords documented in README, changeable via env. Production: OIDC/JWT profile.</p></div></main>);
 return(<main className="max-w-5xl mx-auto p-6">
  <header className="flex flex-wrap gap-3 items-center justify-between"><h1 className="text-2xl font-bold">🔐 Document Workspace</h1>
   <span className="text-slate-400 text-sm">{user} · {me?.storageMode}</span>
   <button className="bg-slate-800 rounded-lg px-4 py-2" onClick={load}>Refresh</button></header>
  {err&&<p className="bg-red-950 border border-red-800 rounded-lg p-3 mt-4 text-sm">{err}</p>}
  <section className="bg-slate-900 border border-slate-700 rounded-xl p-5 mt-6"><h2 className="font-bold text-lg">Search with citations</h2>
   <div className="flex gap-2 mt-3"><input className="flex-1 bg-slate-800 rounded-lg px-3 py-2" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search your + shared documents"/>
   <button className="bg-emerald-500 text-black font-semibold rounded-lg px-5" onClick={()=>act(async()=>setHits(await api.search(q)))}>Search</button></div>
   {hits.map((h,i)=><div key={i} className="border-t border-slate-800 py-3"><b>{h.title}</b> <span className="text-emerald-300 text-sm">[{h.citation}]</span>
    <p className="text-slate-300 text-sm mt-1">{h.excerpt}</p></div>)}</section>
  {user!=='viewer'&&<section className="bg-slate-900 border border-slate-700 rounded-xl p-5 mt-6"><h2 className="font-bold text-lg">Add document</h2>
   <input className="w-full bg-slate-800 rounded-lg px-3 py-2 mt-3" placeholder="Title (optional for upload)" value={title} onChange={e=>setTitle(e.target.value)}/>
   <input type="file" accept=".pdf,.docx,.txt,.md" className="mt-3 block" onChange={e=>{const f=e.target.files?.[0];if(f)act(()=>api.upload(title,f));}}/>
   <textarea className="w-full bg-slate-800 rounded-lg px-3 py-2 mt-3" rows={3} placeholder="…or paste text" value={text} onChange={e=>setText(e.target.value)}/>
   <button className="bg-emerald-500 text-black font-semibold rounded-lg px-5 py-2 mt-2" onClick={()=>act(async()=>{await api.ingest(title||'Pasted note',text);setText('');})}>Save text</button></section>}
  <section className="mt-6"><h2 className="font-bold text-lg">Documents ({docs.length})</h2>
   {docs.map(d=><div key={d.id} className="bg-slate-900 border border-slate-700 rounded-xl p-4 mt-3">
    <div className="flex flex-wrap justify-between gap-2"><b>{d.title}</b><span className="text-xs bg-slate-800 rounded px-2 py-1">{d.access}</span></div>
    <p className="text-slate-400 text-sm">{d.sourceName} · {d.chunkCount} encrypted chunks · owner {d.owner}{d.sharedWith.length?` · shared: ${d.sharedWith.join(', ')}`:''}</p>
    {user!=='viewer'&&<div className="flex gap-2 mt-2">
     <button className="bg-slate-800 rounded px-3 py-1 text-sm" onClick={()=>act(()=>api.share(d.id,'viewer','VIEW'))}>Share VIEW to viewer</button>
     <button className="bg-red-900 rounded px-3 py-1 text-sm" onClick={()=>act(()=>api.remove(d.id))}>Delete</button></div>}
   </div>)}</section>
  <section className="bg-slate-900 border border-slate-700 rounded-xl p-5 mt-6"><h2 className="font-bold">Audit log</h2>
   <button className="bg-slate-800 rounded px-3 py-1 text-sm mt-2" onClick={()=>act(async()=>setAudit(await api.audit()))}>Load audit</button>
   {audit.map((a,i)=><p key={i} className="text-sm text-slate-300 border-t border-slate-800 py-2">{new Date(a.createdAt).toLocaleString()} · {a.actor} · {a.action} · {a.detail}</p>)}</section>
  <p className="text-xs text-slate-500 mt-6">Phase 1: keyword search with citations (semantic Q&A is Phase 2). Demo documents are synthetic.</p>
 </main>);}
