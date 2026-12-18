import {useCallback,useEffect,useState} from 'react';
import {getBridge,unwrap,type RuntimeStatus,type Provider} from '../services/aiClient';

export default function AIControlPanel({compact}:{compact:boolean}) {
  const bridge=getBridge();
  const [status,setStatus]=useState<RuntimeStatus|null>(null);
  const [error,setError]=useState('');
  const [working,setWorking]=useState(false);
  const [expanded,setExpanded]=useState(!compact);
  const [key,setKey]=useState('');
  const refresh=useCallback(async()=>{
    const api=getBridge(); if(!api)return;
    setWorking(true);setError('');
    try{setStatus(await unwrap(api.refresh()));}catch(e){setError(String(e));}finally{setWorking(false);}
  },[]);
  useEffect(()=>{
    if (!getBridge()) return;
    void refresh();
    const timer=window.setInterval(()=>{const api=getBridge();if(api)void unwrap(api.status()).then(setStatus).catch(()=>{});},2000);
    return ()=>window.clearInterval(timer);
  },[refresh]);
  useEffect(()=>setExpanded(!compact),[compact]);
  async function configure(input:{provider?:Provider;model?:string;key?:string}){
    if(!bridge)return;
    setError('');
    try{setStatus(await unwrap(bridge.configure(input)));setKey('');}catch(e){setError(e instanceof Error?e.message:String(e));}
  }
  if(!bridge)return null;
  const local=status?.provider!=='gemini';
  const model=status?.models.find(m=>m.name===status.model);
  const label=local ? status?.checked?.ok ? (model?'Ollama connected':'No model installed') : status?.checked?'Ollama unavailable':'Checking Ollama…' : status?.geminiConfigured?'Gemini key configured':'Gemini key required';
  return <section className="bert-runtime" aria-label="AI runtime">
    <div className="bert-runtime-top">
      <div className="bert-runtime-heading"><span className={'bert-status-dot '+(local&&status?.checked?.ok&&model?'online':!local&&status?.geminiConfigured?'cloud':'')}/><div><h2>AI runtime</h2><p>{label}{status?.busy?' · Processing request':''}</p></div></div>
      <div className="bert-runtime-actions">
        <button className="bert-secondary" onClick={refresh} disabled={working||status?.busy}>{working?'Checking…':'Refresh connection'}</button>
        <button className="bert-secondary" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?'Hide details':'AI settings'}</button>
      </div>
    </div>
    {expanded&&<div className="bert-runtime-body">
      <div className="bert-runtime-fields">
        <label>AI provider<select aria-label="AI provider" value={status?.provider??'ollama'} disabled={status?.busy||working||!status} onChange={e=>void configure({provider:e.target.value as Provider})}><option value="ollama">Jarlhalla local AI / Ollama</option><option value="gemini">Gemini · cloud reserve</option></select></label>
        {local?<label>Local model<select aria-label="Local model" value={status?.model??''} disabled={working||status?.busy||!status?.models.length} onChange={e=>void configure({model:e.target.value})}>{!status?.models.length&&<option value="">No installed model</option>}{status?.models.map(m=><option key={m.name}>{m.name}</option>)}</select></label>:
          <label>Gemini API key (session only)<div className="bert-key"><input type="password" value={key} autoComplete="off" placeholder={status?.geminiConfigured?'Key configured':'Enter your key'} onChange={e=>setKey(e.target.value)} /><button className="bert-secondary" disabled={!key.trim()||status?.busy} onClick={()=>void configure({key})}>Set</button>{status?.geminiConfigured&&<button className="bert-secondary" onClick={()=>void configure({key:''})} disabled={status.busy}>Clear</button>}</div></label>}
        <div className="bert-runtime-note">{local?'Local endpoint only. No automatic cloud fallback.':'Prompts and documents are sent to Google while Gemini is selected. Switch back to Ollama for local processing.'}</div>
      </div>
      <dl className="bert-metrics">
        <div><dt>Endpoint</dt><dd>{local?'127.0.0.1:11434':'Google Gemini API'}</dd></div>
        <div><dt>Ollama connection</dt><dd>{status?.checked?status.checked.ms+' ms':'—'}</dd></div>
        <div><dt>Model size</dt><dd>{model?(model.size/1e9).toFixed(2)+' GB':'—'}</dd></div>
        <div><dt>Parameters / quantization</dt><dd>{model?[model.parameters,model.quantization].filter(Boolean).join(' / ')||'—':'—'}</dd></div>
        <div><dt>Last inference</dt><dd>{status?.last?(status.last.ok?'✓ ':'Failed · ')+(status.last.ms/1000).toFixed(2)+' s':'—'}</dd></div>
        <div><dt>Generation speed</dt><dd>{status?.last?.tokensPerSecond!==undefined?status.last.tokensPerSecond+' tok/s':'—'}</dd></div>
      </dl>
      {status?.last&&<p className="bert-detail">Last request: {status.last.provider} / {status.last.model||'—'} · {new Date(status.last.at).toLocaleTimeString()}{status.last.tokens!==undefined?' · '+status.last.tokens+' output tokens':''}</p>}
      {local&&status?.checked&&!status.checked.ok&&<p role="status" className="bert-notice">{status.checked.message}</p>}
      {local&&status?.checked?.ok&&!model&&<p role="status" className="bert-notice">Install a suitable model using Ollama, then refresh.</p>}
      {status?.last&&!status.last.ok&&<p className="bert-notice">Last request: {status.last.message}</p>}
      {error&&<p role="alert" className="bert-notice">{error}</p>}
    </div>}
  </section>;
}
