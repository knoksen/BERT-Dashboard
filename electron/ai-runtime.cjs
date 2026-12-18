const { performance } = require('node:perf_hooks');
const ENDPOINT = 'http://127.0.0.1:11434';
const safeError = message => new Error(message);
const isLocalModel = m => typeof m?.name === 'string' && !m.remote_host && !m.remote_model && !/(?:[:\-])cloud(?:$|[:\-])/i.test(m.name);
function jsonSchema(schema) {
  if (!schema || typeof schema !== 'object') return undefined;
  const result = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === 'type') result.type = String(value).toLowerCase();
    else if (key === 'properties') result.properties = Object.fromEntries(Object.entries(value).map(([k,v]) => [k,jsonSchema(v)]));
    else if (key === 'items') result.items = jsonSchema(value);
    else if (['description','required','enum','minimum','maximum','minItems','maxItems'].includes(key)) result[key] = value;
    else if (key === 'nullable' && value) result.type = [result.type,'null'];
  }
  return result;
}
function toMessages(contents, systemInstruction) {
  const messages = [];
  if (systemInstruction) messages.push({ role:'system', content: String(systemInstruction) });
  if (typeof contents === 'string') messages.push({ role:'user',content:contents });
  else if (Array.isArray(contents)) {
    for (const entry of contents) {
      if (!['user','model'].includes(entry.role) || !Array.isArray(entry.parts) ||
          entry.parts.some(p => typeof p.text !== 'string')) throw safeError('This local workflow supports text input only.');
      messages.push({role:entry.role === 'model' ? 'assistant':'user',content:entry.parts.map(p=>p.text).join('\n')});
    }
  }
  if (!messages.some(m=>m.role==='user')) throw safeError('No text was provided to the AI model.');
  return messages;
}
function createRuntime({ fetchImpl = fetch, key = process.env.GEMINI_API_KEY || '' } = {}) {
  let provider = 'ollama', model = '', models = [], last = null, checked = null, sessionKey = key;
  let inFlight = 0;
  async function request(route, body, timeout) {
    let response;
    try {
      response = await fetchImpl(ENDPOINT + route, {
        method: body ? 'POST' : 'GET',
        headers: {'Content-Type':'application/json'},
        ...(body ? {body:JSON.stringify(body)} : {}),
        redirect:'error', signal:AbortSignal.timeout(timeout)
      });
    } catch (error) {
      throw safeError(error.name === 'TimeoutError' || error.name === 'AbortError'
        ? 'Ollama timed out. Try a smaller model or a shorter input.'
        : 'Cannot reach Ollama at 127.0.0.1:11434. Start the Ollama application and try again.');
    }
    if (!response.ok) throw safeError(response.status === 404 ? 'Ollama model or API not found. Refresh the model list.' : 'Ollama returned HTTP ' + response.status + '. Check the Ollama logs.');
    try { return await response.json(); } catch { throw safeError('Ollama returned invalid JSON.'); }
  }
  const snapshot = () => ({provider, model, models, endpoint:ENDPOINT, geminiConfigured:!!sessionKey, checked, last, busy:inFlight>0});
  async function refresh() {
    const start=performance.now();
    try {
      const response=await request('/api/tags',null,5000);
      if (!Array.isArray(response.models)) throw safeError('Ollama model list is invalid.');
      models=response.models.filter(isLocalModel).map(m=>({name:m.name,size:Number(m.size)||0, family:typeof m.details?.family==='string'?m.details.family:'',quantization:typeof m.details?.quantization_level==='string'?m.details.quantization_level:'',parameters:typeof m.details?.parameter_size==='string'?m.details.parameter_size:''}));
      if (!models.some(m=>m.name===model)) model=models.find(m=>m.name==='qwen3.5:4b')?.name || models[0]?.name || '';
      checked={ok:true,ms:Math.round(performance.now()-start),at:new Date().toISOString(),message:models.length?'Ollama is reachable':'Ollama is running, but no local model is installed.'};
    } catch(error) {
      models=[]; model='';
      checked={ok:false,ms:Math.round(performance.now()-start),at:new Date().toISOString(),message:error.message};
    }
    return snapshot();
  }
  async function configure(input) {
    if (inFlight) throw safeError('Wait for the current AI request to finish before switching providers.');
    if (!input || typeof input !== 'object') throw safeError('Invalid AI settings.');
    if (input.provider !== undefined && !['ollama','gemini'].includes(input.provider)) throw safeError('Unknown AI provider.');
    if (input.model !== undefined && !models.some(m=>m.name===input.model)) throw safeError('Select an installed local model.');
    if (input.key !== undefined && (typeof input.key !== 'string' || input.key.length>512)) throw safeError('Invalid Gemini key.');
    if (input.provider) provider=input.provider;
    if (input.model) model=input.model;
    if (input.key !== undefined) sessionKey=input.key.trim();
    return snapshot();
  }
  async function generate(input, image=false) {
    const chosen=provider;
    const start=performance.now();
    let chosenModel = chosen==='ollama'?model:input?.model;
    inFlight++;
    try {
      if (!input || typeof input !== 'object' || JSON.stringify(input).length>2_000_000) throw safeError('AI input is too large or invalid.');
      if (chosen==='gemini') {
        if (!sessionKey) throw safeError('Gemini is selected but no API key is configured. Add a session key in AI settings.');
        const {GoogleGenAI}=await import('@google/genai');
        const ai=new GoogleGenAI({apiKey:sessionKey, httpOptions:{timeout:180000}});
        try {
          const response=image?await ai.models.generateImages(input):await ai.models.generateContent(input);
          const result=image?{generatedImages:response.generatedImages}:{text:response.text,candidates:response.candidates};
          last={ok:true,provider:chosen,model:chosenModel,ms:Math.round(performance.now()-start),at:new Date().toISOString()};
          return JSON.parse(JSON.stringify(result));
        } catch(e) { throw safeError('Gemini request failed. Check the API key, model availability and Google API quota.'); }
      }
      if (image || input.config?.tools?.length) throw safeError('This feature requires Gemini (image generation or live web search). Select Gemini explicitly in AI settings.');
      await refresh();
      if (!checked.ok) throw safeError(checked.message);
      if (!model) throw safeError('No local model is installed. Open Ollama and install a model, then refresh.');
      chosenModel=model;
      const schema=jsonSchema(input.config?.responseSchema);
      const messages=toMessages(input.contents,input.config?.systemInstruction);
      if (schema) messages.unshift({role:'system',content:'Return only valid JSON matching this schema. Do not include Markdown or commentary. '+JSON.stringify(schema)});
      const response=await request('/api/chat',{model:chosenModel,messages,stream:false,...(schema?{format:schema,options:{temperature:0.2}}:{})},180000);
      const result=response.message?.content;
      if (typeof result!=='string'||!result.trim()) throw safeError('The local model returned no text. Choose a different model or try again.');
      if(schema) { try { JSON.parse(result); } catch { throw safeError('The local model returned invalid structured JSON. Try again or select a more capable model.'); } }
      last={ok:true,provider:chosen,model:chosenModel,ms:Math.round(performance.now()-start),at:new Date().toISOString(),tokens:Number(response.eval_count)||undefined,tokensPerSecond:response.eval_duration>0?Math.round(response.eval_count/(response.eval_duration/1e9)*10)/10:undefined};
      return {text:result};
    } catch(error) {
      last={ok:false,provider:chosen,model:chosenModel,ms:Math.round(performance.now()-start),at:new Date().toISOString(),message:error.message};
      throw error;
    } finally {inFlight--;}
  }
  return {snapshot,refresh,configure,generate};
}
module.exports={createRuntime,jsonSchema,toMessages,isLocalModel,ENDPOINT};
