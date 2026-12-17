const rules = [
  { category: 'Water & Flooding', words: ['flood','waterlogging','water log','overflow','drain','rainwater','submerged'] },
  { category: 'Natural Disaster', words: ['earthquake','tremor','landslide','lightning','cyclone','storm'] },
  { category: 'Fire & Emergency', words: ['fire','smoke','explosion','gas leak','building collapse','trapped'] },
  { category: 'Transport', words: ['accident','collision','traffic','roadblock','pothole','signal failure','train'] },
  { category: 'Power & Utilities', words: ['power outage','electricity','blackout','transformer','water supply','pipeline'] },
  { category: 'Public Safety', words: ['unsafe','violence','missing','crowd','theft','harassment'] },
  { category: 'Infrastructure', words: ['bridge','road damage','construction','streetlight','footpath','building damage'] },
  { category: 'Environment', words: ['pollution','chemical','waste','tree fall','air quality'] }
];
const severityRules = [
  { severity: 'critical', words: ['trapped','collapse','multiple injured','major fire','explosion','life threatening','mass casualty'] },
  { severity: 'high', words: ['fire','flood','injured','live wire','gas leak','blocked highway','severe'] },
  { severity: 'moderate', words: ['outage','accident','waterlogging','roadblock','damage','disruption'] }
];
const words = s => String(s || '').toLowerCase();
const provider = () => ({ base:(process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''), key:process.env.AI_API_KEY, model:process.env.AI_MODEL || 'gpt-4o-mini' });

export async function classifyIncident({ title = '', description = '', category = 'Other', severity = 'moderate', imageDataUrl }) {
  const text = `${title} ${description}`.toLowerCase();
  const ai = provider();
  if (ai.key) {
    try {
      const userContent = [{type:'text',text:JSON.stringify({title,description,category,severity,instruction:'Understand the report even if it is written in a regional language. Summarize in concise English. If an image is supplied, describe only visible evidence and do not infer identities or certainty.'})}];
      if (imageDataUrl) userContent.push({type:'image_url',image_url:{url:imageDataUrl,detail:'low'}});
      const response = await fetch(`${ai.base}/chat/completions`, { method:'POST', headers:{Authorization:`Bearer ${ai.key}`,'Content-Type':'application/json'}, body:JSON.stringify({model:ai.model,temperature:0,response_format:{type:'json_object'},messages:[{role:'system',content:'Classify civic incident reports. Return JSON with suggestedCategory (one of Natural Disaster, Fire & Emergency, Transport, Power & Utilities, Water & Flooding, Public Safety, Infrastructure, Environment, Other), suggestedSeverity (low, moderate, high, critical), confidence (0..1), summary (max 50 words), safetySignals (array), imageObservations (array). This is decision support only; never claim an incident is verified.'},{role:'user',content:userContent}]}) });
      if (response.ok) {
        const data = await response.json(); const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
        const categories = ['Natural Disaster','Fire & Emergency','Transport','Power & Utilities','Water & Flooding','Public Safety','Infrastructure','Environment','Other']; const severities = ['low','moderate','high','critical'];
        if (categories.includes(parsed.suggestedCategory) && severities.includes(parsed.suggestedSeverity)) return { suggestedCategory:parsed.suggestedCategory, suggestedSeverity:parsed.suggestedSeverity, confidence:Math.round(Math.max(0,Math.min(1,Number(parsed.confidence)||0))*100), summary:String(parsed.summary||'').slice(0,400), matchedSignals:Array.isArray(parsed.safetySignals)?parsed.safetySignals.slice(0,8):[], imageObservations:Array.isArray(parsed.imageObservations)?parsed.imageObservations.slice(0,5):[], method:`llm:${ai.model}`, disclaimer:'AI decision support only. A human moderator must review evidence and approve public-safety decisions.' };
      }
    } catch (error) { console.error('AI provider unavailable; using local rules:', error.message); }
  }
  const scored = rules.map(rule => ({ category:rule.category, hits:rule.words.filter(w=>text.includes(w)) })).sort((a,b)=>b.hits.length-a.hits.length);
  const best = scored[0]; const severityRule = severityRules.find(rule=>rule.words.some(w=>text.includes(w)));
  const suggestedCategory = best?.hits.length ? best.category : category; const suggestedSeverity = severityRule?.severity || severity;
  const confidence = best?.hits.length ? Math.min(.94,.55+best.hits.length*.12) : .4;
  return { suggestedCategory, suggestedSeverity, confidence:Math.round(confidence*100), summary:'', matchedSignals:[...(best?.hits||[]),...(severityRule?.words.filter(w=>text.includes(w))||[])], imageObservations:[], method:'explainable-rules-v1', disclaimer:'Local keyword rules are not a trained AI model. A human moderator must review evidence and approve public-safety decisions.' };
}

export function similarityScore(a,b){
 const normalize=s=>words(s).replace(/[^a-z0-9 ]/g,' ').split(/\s+/).filter(w=>w.length>2); const aa=new Set(normalize(`${a.title} ${a.description}`)); const bb=new Set(normalize(`${b.title} ${b.description}`)); if(!aa.size||!bb.size)return 0; const intersection=[...aa].filter(x=>bb.has(x)).length; return Math.round(100*intersection/new Set([...aa,...bb]).size);
}
function cosine(a,b){let dot=0,na=0,nb=0;for(let i=0;i<Math.min(a.length,b.length);i++){dot+=a[i]*b[i];na+=a[i]*a[i];nb+=b[i]*b[i];}return na&&nb?dot/Math.sqrt(na*nb):0;}
export async function semanticSimilarityBatch(source,candidates){
 const ai=provider(); if(!ai.key||!candidates.length)return null;
 try{const input=[`${source.title}. ${source.description}`,...candidates.map(x=>`${x.title}. ${x.description}`)].slice(0,21);const response=await fetch(`${ai.base}/embeddings`,{method:'POST',headers:{Authorization:`Bearer ${ai.key}`,'Content-Type':'application/json'},body:JSON.stringify({model:process.env.AI_EMBEDDING_MODEL||'text-embedding-3-small',input})});if(!response.ok)return null;const data=await response.json();const vectors=(data.data||[]).sort((a,b)=>a.index-b.index).map(x=>x.embedding);if(vectors.length!==input.length)return null;return vectors.slice(1).map(v=>Math.round(cosine(vectors[0],v)*100));}catch(error){console.error('Embedding provider unavailable; using lexical similarity:',error.message);return null;}
}
