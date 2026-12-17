import { useEffect, useState } from 'react';
import { ArrowUpRight, Clock3, MapPin, ShieldCheck, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { formatDistanceToNow } from 'date-fns';
import type { Incident } from '../types';
import { mediaUrl } from '../lib/api';

const categoryIcon: Record<string,string> = { 'Natural Disaster':'🌩️','Fire & Emergency':'🔥','Transport':'🚦','Power & Utilities':'⚡','Water & Flooding':'🌊','Public Safety':'🛡️','Infrastructure':'🏗️','Environment':'🌿','Other':'📍' };
const statusLabel: Record<string,string> = { reported:'Community reported', under_review:'Under review', verified:'Verified', resolved:'Resolved', rejected:'Rejected' };
export default function IncidentCard({ item, compact=false, actions }: { item: Incident; compact?: boolean; actions?: ReactNode }) {
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => setImageFailed(false), [item.imageUrl]);
  return <article className={`incident-card ${compact?'incident-card-compact':''}`}>
    <div className="incident-card-head"><div className="category-icon">{categoryIcon[item.category] || '📍'}</div><div className="incident-card-heading"><div className="incident-tags"><span className="category-label">{item.category}</span><span className={`severity severity-${item.severity}`}>{item.severity}</span></div><h3>{item.title}</h3></div><span className="card-arrow" aria-hidden="true"><ArrowUpRight size={17}/></span></div>
    {item.imageUrl && !imageFailed && <div className="incident-image-wrap"><img className="incident-image" src={mediaUrl(item.imageUrl)} alt={`Photo attached to ${item.title}`} loading="lazy" onError={() => setImageFailed(true)} /><span className="incident-image-caption">Community photo</span></div>}
    {!compact && <p className="incident-description">{item.description}</p>}
    <div className="incident-meta"><span><MapPin size={13}/>{item.location.label}, {item.location.city}</span><span><Clock3 size={13}/>{formatDistanceToNow(new Date(item.createdAt),{addSuffix:true})}</span></div>
    <div className="incident-card-foot"><span className={`status-pill status-${item.status}`}><i/>{statusLabel[item.status] || item.status}</span><span className="verification-label">{item.verification === 'official' ? <ShieldCheck size={13}/> : <Users size={13}/>} {item.verification === 'official' ? 'Official source' : `${item.corroborationCount || 0} confirmations`}</span></div>
    {actions && <div className="incident-actions">{actions}</div>}
  </article>;
}
