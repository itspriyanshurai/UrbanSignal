import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Settings2, RefreshCw } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { api } from '../lib/api';
import { socket } from '../lib/socket';
import { useAuth } from '../App';
type Notice={_id:string;type:string;title:string;message:string;createdAt:string;readAt:string|null;incident?:{_id:string;title:string;status:string}};
export default function Notifications(){
 const {user}=useAuth();const qc=useQueryClient();const [prefs,setPrefs]=useState({inApp:true,nearby:true,email:false});
 const query=useQuery({queryKey:['notifications'],queryFn:async()=>(await api.get('/notifications')).data as {items:Notice[];unread:number},enabled:!!user,refetchInterval:30000});
 useEffect(()=>{if(!user)return;socket.on('notification:new',()=>qc.invalidateQueries({queryKey:['notifications']}));return()=>{socket.off('notification:new')};},[user,qc]);
 const read=useMutation({mutationFn:(id:string)=>api.patch(`/notifications/${id}/read`),onSuccess:()=>qc.invalidateQueries({queryKey:['notifications']})});
 const readAll=useMutation({mutationFn:()=>api.patch('/notifications/read-all'),onSuccess:()=>qc.invalidateQueries({queryKey:['notifications']})});
 const savePrefs=useMutation({mutationFn:()=>api.patch('/notifications/preferences',prefs)});
 if(!user)return <Navigate to="/login" replace/>;
 return <div className="page-stack notifications-page"><div className="page-heading"><div><div className="eyebrow">YOUR ACCOUNT</div><h1>Notifications</h1><p>Incident updates, assignments and city alerts relevant to your account.</p></div><div className="unread-count"><Bell size={16}/>{query.data?.unread??0} unread</div></div>
 <section className="admin-panel"><div className="admin-panel-head"><div><div className="eyebrow">ACTIVITY CENTER</div><h2>Recent notifications</h2><p>Personal notifications are stored in your account.</p></div><div className="inline-actions"><button className="admin-refresh" onClick={()=>query.refetch()}><RefreshCw size={15}/></button><button className="ops-primary" disabled={!query.data?.unread||readAll.isPending} onClick={()=>readAll.mutate()}><CheckCheck size={15}/> Mark all read</button></div></div>
 {query.isLoading&&<div className="admin-empty">Loading notifications…</div>}{query.isError&&<div className="error-message">Could not load notifications. Please retry.</div>}
 {(query.data?.items||[]).map(n=><article className={`notice-row ${n.readAt?'is-read':'is-unread'}`} key={n._id}><div className="notice-icon"><Bell size={17}/></div><div className="notice-copy"><b>{n.title}</b><p>{n.message}</p><small>{new Date(n.createdAt).toLocaleString()}{n.incident?.title?` · ${n.incident.title}`:''}</small></div>{!n.readAt&&<button onClick={()=>read.mutate(n._id)}>Mark read</button>}</article>)}
 {query.data?.items.length===0&&<div className="admin-empty">You're all caught up. New report updates will appear here.</div>}
 </section>
 <section className="admin-panel"><div className="eyebrow"><Settings2 size={14}/> PREFERENCES</div><h2>Notification preferences</h2><p>Choose which optional notifications you want to receive.</p><div className="preference-list">{(['inApp','nearby','email'] as const).map(k=><label key={k}><span>{k==='inApp'?'In-app notifications':k==='nearby'?'Nearby incident alerts':'Email notifications'}</span><input type="checkbox" checked={prefs[k]} onChange={e=>setPrefs(v=>({...v,[k]:e.target.checked}))}/></label>)}</div><button className="ops-primary" onClick={()=>savePrefs.mutate()} disabled={savePrefs.isPending}>Save preferences</button>{savePrefs.isSuccess&&<span className="success-message">Preferences saved.</span>}{savePrefs.isError&&<span className="error-message">Could not save preferences.</span>}</section></div>;
}
