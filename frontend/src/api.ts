export const API_BASE=(import.meta.env.VITE_API_BASE_URL as string|undefined)?.replace(/\/$/,'')??'http://localhost:8080';
export interface Doc{id:string;title:string;sourceName:string;contentType?:string;fileSize:number;chunkCount:number;owner:string;access:string;sharedWith:string[];createdAt:string}
export interface Hit{documentId:string;title:string;chunkIndex:number;score:number;citation:string;excerpt:string}
export interface Audit{actor:string;action:string;detail:string;createdAt:string}
export interface Me{user:string;roles:string[];storageMode:string}
let cred=sessionStorage.getItem('docintel-auth')??'';
export function setCredentials(u:string,p:string){cred=btoa(`${u}:${p}`);sessionStorage.setItem('docintel-auth',cred);}
export function currentUser(){try{return atob(cred).split(':')[0];}catch{return '';}}
async function req<T>(path:string,init:RequestInit={}):Promise<T>{
 const res=await fetch(`${API_BASE}${path}`,{...init,headers:{...(init.body instanceof FormData?{}:{'Content-Type':'application/json'}),...(cred?{Authorization:`Basic ${cred}`}:{}),...(init.headers??{})}});
 if(!res.ok)throw new Error(`${res.status} ${(await res.text()).slice(0,180)}`);
 return res.status===204?(undefined as T):res.json() as Promise<T>;}
export const api={
 me:()=>req<Me>('/api/me'), list:()=>req<Doc[]>('/api/documents'),
 search:(q:string)=>req<Hit[]>(`/api/documents/search?q=${encodeURIComponent(q)}`),
 upload:(title:string,file:File)=>{const f=new FormData();f.append('file',file);if(title)f.append('title',title);
  return req<Doc>('/api/documents/upload',{method:'POST',body:f});},
 ingest:(title:string,text:string)=>req<Doc>('/api/documents',{method:'POST',body:JSON.stringify({title,sourceName:title+'.txt',text})}),
 share:(id:string,subject:string,permission:string)=>req<Doc>(`/api/documents/${id}/share`,{method:'POST',body:JSON.stringify({subject,permission})}),
 remove:(id:string)=>req<void>(`/api/documents/${id}`,{method:'DELETE'}),
 audit:()=>req<Audit[]>('/api/audit')};
