export type Role = 'citizen' | 'moderator' | 'admin' | 'authority';
export type IncidentStatus = 'reported' | 'under_review' | 'verified' | 'resolved' | 'rejected';
export type Severity = 'low' | 'moderate' | 'high' | 'critical';
export interface User { _id: string; name: string; email: string; role: Role; homeCity?: string; }
export interface Incident {
  _id: string; title: string; description: string; category: string; severity: Severity; status: IncidentStatus;
  verification: 'community' | 'corroborated' | 'official';
  location: { label: string; city: string; coordinates?: [number, number] };
  imageUrl?: string; createdAt: string; corroborationCount: number; moderatorNote?: string; reportedBy?: { name: string; role: Role };
}
export interface ApiList { success: boolean; items: Incident[]; pagination: { page: number; limit: number; total: number; pages: number }; }
