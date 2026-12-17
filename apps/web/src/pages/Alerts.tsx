import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Filter, Search, SlidersHorizontal, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { api as client } from '../lib/api';
import type { Incident } from '../types';
import IncidentCard from '../components/IncidentCard';
import SectionTitle from '../components/SectionTitle';
import { useAuth } from '../App';
const categories = ['All categories','Natural Disaster','Fire & Emergency','Transport','Power & Utilities','Water & Flooding','Public Safety','Infrastructure','Environment','Other'];
export default function Alerts() {
  const [params,setParams] = useSearchParams();
  const [q,setQ] = useState(params.get('q') || '');
  const [category,setCategory] = useState('All categories');
  const [status,setStatus] = useState('All statuses');
  const {user} = useAuth();
  const qc = useQueryClient();
  const query = useQuery({queryKey:['incidents','alerts',q,category,status],queryFn:async()=> (await client.get('/incidents',{params:{limit:30,q:q||undefined,category:category==='All categories'?undefined:category,status:status==='All statuses'?undefined:status}})).data.items as Incident[],retry:false});
  const moderation = useMutation({mutationFn:async({id,status,verification}:{id:string;status:string;verification?:string})=>client.patch(`/incidents/${id}/status`,{status,verification}),onSuccess:()=>{qc.invalidateQueries({queryKey:['incidents']});qc.invalidateQueries({queryKey:['stats']});}});
  const demo: Incident[] = [{_id:'a1',title:'Heavy waterlogging reported near FC Road',description:'Residents have reported significant waterlogging after heavy rainfall. Please use alternate routes and follow official advisories.',category:'Water & Flooding',severity:'high',status:'reported',verification:'community',location:{label:'Deccan Gymkhana',city:'Pune'},createdAt:new Date(Date.now()-480000).toISOString(),corroborationCount:8},{_id:'a2',title:'Traffic disruption near University Circle',description:'Slow-moving traffic and a temporary road obstruction have been reported by commuters.',category:'Transport',severity:'moderate',status:'under_review',verification:'community',location:{label:'University Circle',city:'Pune'},createdAt:new Date(Date.now()-1400000).toISOString(),corroborationCount:4},{_id:'a3',title:'Power interruption in Aundh locality',description:'Multiple residents report a local electricity interruption. Restoration timing has not been confirmed.',category:'Power & Utilities',severity:'moderate',status:'reported',verification:'community',location:{label:'Aundh',city:'Pune'},createdAt:new Date(Date.now()-3240000).toISOString(),corroborationCount:11}];
  const items = query.data?.length ? query.data : demo.filter(x=>(category==='All categories'||x.category===category)&&(status==='All statuses'||x.status===status)&&(!q||x.title.toLowerCase().includes(q.toLowerCase())));
  const canModerate = user?.role === 'moderator' || user?.role === 'admin';
  return <div className="page-stack"><SectionTitle eyebrow="LIVE CITY FEED" title="Community alerts" description="Explore incidents shared by people across Pune. Reports are community-submitted unless explicitly verified."/>
    {canModerate && <div className="moderator-banner"><ShieldCheck size={16}/> Moderator tools enabled · Review reports carefully before changing their status.</div>}
    <div className="feed-toolbar"><label className="feed-search"><Search size={17}/><input value={q} onChange={e=>{setQ(e.target.value);setParams(e.target.value?{q:e.target.value}:{})}} placeholder="Search incidents, locations or keywords..."/></label><label className="filter-select"><Filter size={15}/><select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(x=><option key={x}>{x}</option>)}</select></label><label className="filter-select"><SlidersHorizontal size={15}/><select value={status} onChange={e=>setStatus(e.target.value)}>{['All statuses','reported','under_review','verified','resolved'].map(x=><option key={x} value={x}>{x==='All statuses'?x:x.replace('_',' ')}</option>)}</select></label></div>
    {!query.data?.length&&<div className="demo-banner"><span><i/> SAMPLE FEED</span> Displaying illustrative reports until the API is connected. Sample cards cannot be moderated.</div>}
    <div className="feed-summary"><span><b>{items.length}</b> reports shown</span><span>Sorted by newest first</span></div>
    <div className="feed-list">{items.map(item=><IncidentCard key={item._id} item={item} actions={canModerate && query.data?.length ? <><button className="mini-action" disabled={moderation.isPending||item.status==='verified'} onClick={()=>moderation.mutate({id:item._id,status:'verified',verification:'corroborated'})}><CheckCircle2 size={13}/> Verify</button><button className="mini-action" disabled={moderation.isPending||item.status==='resolved'} onClick={()=>moderation.mutate({id:item._id,status:'resolved'})}>Mark resolved</button>{user?.role==='admin'&&<button className="mini-action official-action" disabled={moderation.isPending||item.verification==='official'} onClick={()=>moderation.mutate({id:item._id,status:'verified',verification:'official'})}><ShieldCheck size={13}/> Official</button>}</>:undefined}/> )}</div>
    {moderation.isError&&<div className="error-message">{(moderation.error as any)?.response?.data?.message||'Moderation update failed.'}</div>}
    {items.length===0&&<div className="empty-state"><Search size={28}/><b>No matching reports</b><span>Try a different search or remove a filter.</span></div>}
  </div>;
}
