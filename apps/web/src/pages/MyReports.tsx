import { useQuery } from '@tanstack/react-query';
import { Navigate } from 'react-router-dom';
import { FileText, MapPin, Clock3, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useAuth } from '../App';
import type { Incident } from '../types';

export default function MyReports(){
 const {user}=useAuth();
 const query=useQuery({queryKey:['my-reports'],queryFn:async()=>(await api.get('/incidents/mine',{params:{limit:50}})).data.items as Incident[],enabled:!!user,retry:false});
 if(!user)return <Navigate to="/login" replace/>;
 return <div className="page-stack"><div className="admin-heading"><div><div className="eyebrow">CITIZEN ACCOUNT</div><h1>My reports</h1><p>Track the incidents you've submitted and review their latest status.</p></div><div className="admin-role"><FileText size={15}/> {query.data?.length||0} submissions</div></div>{query.isLoading&&<div className="admin-empty">Loading your reports…</div>}{query.isError&&<div className="error-message">Unable to load your reports. Please refresh and try again.</div>}{query.data?.length===0&&<div className="empty-state"><FileText size={28}/><b>No reports submitted yet</b><span>When you submit a city incident, it will appear here.</span></div>}<div className="my-report-list">{(query.data||[]).map(item=><article className="my-report-card" key={item._id}><div className="admin-incident-top"><span className={`severity-pill severity-${item.severity}`}>{item.severity}</span><span className={`status-pill status-${item.status}`}>{item.status.replace('_',' ')}</span><time>{new Date(item.createdAt).toLocaleString()}</time></div><h3>{item.title}</h3><p>{item.description}</p><div className="admin-incident-meta"><span><MapPin size={13}/>{item.location.label}, {item.location.city}</span><span><Clock3 size={13}/>{item.category}</span><span><ShieldCheck size={13}/>{item.verification}</span></div>{item.moderatorNote&&<div className="my-report-note"><b>Moderator update</b><span>{item.moderatorNote}</span></div>}</article>)}</div></div>;
}
