const test=require('node:test');
const assert=require('node:assert/strict');
const {createRuntime,jsonSchema}=require('../electron/ai-runtime.cjs');
const response=(json,status=200)=>({ok:status<400,status,json:async()=>json});
const tags={models:[{name:'qwen3.5:4b',size:2e9,details:{parameter_size:'4B',quantization_level:'Q4'}},{name:'example:cloud',remote_host:'https://cloud.invalid'}]};
const schema={type:'OBJECT',properties:{dishName:{type:'STRING'},ingredients:{type:'ARRAY',items:{type:'STRING'}}},required:['dishName','ingredients']};
test('schema conversion supports nested arrays and objects',()=>{assert.deepEqual(jsonSchema(schema),{type:'object',properties:{dishName:{type:'string'},ingredients:{type:'array',items:{type:'string'}}},required:['dishName','ingredients']});});
test('Ollama default, filtered cloud models, structured recipe and measured metrics',async()=>{
  const calls=[]; const runtime=createRuntime({fetchImpl:async(url,opts)=>{calls.push([url,opts]);return url.endsWith('/tags')?response(tags):response({message:{content:'{"dishName":"Rice","ingredients":["rice"]}'},eval_count:12,eval_duration:2e9});},key:''});
  const status=await runtime.refresh(); assert.equal(status.provider,'ollama');assert.equal(status.model,'qwen3.5:4b');assert.equal(status.models.length,1);
  const out=await runtime.generate({model:'gemini-2.5-flash',contents:'Make a recipe',config:{responseSchema:schema}});
  assert.equal(JSON.parse(out.text).dishName,'Rice');assert.equal(runtime.snapshot().last.tokensPerSecond,6);
  assert.equal(JSON.parse(calls.at(-1)[1].body).format.type,'object');assert.ok(calls.every(c=>c[0].startsWith('http://127.0.0.1:11434/')));
});
test('offline, missing model and malformed JSON produce actionable errors',async()=>{
  await assert.rejects(createRuntime({fetchImpl:async()=>{throw Error('offline')}}).generate({contents:'test'}),/Cannot reach Ollama/);
  await assert.rejects(createRuntime({fetchImpl:async()=>response({models:[]})}).generate({contents:'test'}),/No local model/);
  await assert.rejects(createRuntime({fetchImpl:async(url)=>url.endsWith('/tags')?response(tags):response({message:{content:'not JSON'}})}).generate({contents:'test',config:{responseSchema:schema}}),/invalid structured JSON/);
});
test('cloud-only features never automatically send data outside Ollama',async()=>{
  const runtime=createRuntime({fetchImpl:async()=>{throw Error('unexpected network')},key:''});
  await assert.rejects(runtime.generate({contents:'private',config:{tools:[{googleSearch:{}}]}}),/Select Gemini explicitly/);
  await assert.rejects(runtime.generate({prompt:'private'},true),/Select Gemini explicitly/);
  assert.equal(runtime.snapshot().provider,'ollama');
  await runtime.configure({provider:'gemini'});await assert.rejects(runtime.generate({contents:'test'}),/no API key/);
  await runtime.configure({provider:'ollama'});assert.equal(runtime.snapshot().provider,'ollama');
});
test('invalid provider and uninstalled local models are rejected',async()=>{
  const runtime=createRuntime({fetchImpl:async()=>response(tags)});
  await runtime.refresh();await assert.rejects(runtime.configure({provider:'unknown'}),/Unknown AI provider/);await assert.rejects(runtime.configure({model:'example:cloud'}),/installed local model/);
});
