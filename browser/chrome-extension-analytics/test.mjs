import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("background.js", import.meta.url), "utf8");
const {createController} = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

function fixture() {
  let saved = {}, id = 0, clock = 1796227200000;
  const calls = [];
  let reply = {status: 200};
  const storage = {
    async get() { return structuredClone(saved); },
    async set(value) { saved = structuredClone(value); }
  };
  const fetcher = async (url, options) => {
    calls.push({url, options, body: JSON.parse(options.body)});
    if (reply.error) throw reply.error;
    return {status: reply.status, json: async () => reply.body || {
      code: 200, events_ingested: JSON.parse(options.body).events.length}};
  };
  const options = {storage, fetcher, uuid: () => `synthetic-install-or-event-${++id}`,
    now: () => clock, version: "1.0.0"};
  let controller = createController(options);
  return {calls, storage, options,
    send: message => controller(message),
    configure: (zone = "US") => controller({type:"SAVE_CONFIG", apiKey:"test-api-key", zone, enabled:true}),
    response: value => { reply = value; },
    restart: () => { controller = createController(options); },
    advance: ms => { clock += ms; }};
}

test("disabled analytics leaves the local action usable without requests", async () => {
  const f=fixture(); const s=await f.send({type:"COMPLETE_TASK"});
  assert.equal(s.completed,1);assert.equal(s.pending.length,0);assert.equal(f.calls.length,0);
});
test("US completion sends only the allowed event fields and confirms ingestion", async () => {
  const f=fixture();await f.configure();const s=await f.send({type:"COMPLETE_TASK",url:"https://private.invalid",note:"secret"});
  assert.equal(f.calls[0].url,"https://api2.amplitude.com/2/httpapi");
  const event=f.calls[0].body.events[0];
  assert.deepEqual(Object.keys(event).sort(),["device_id","event_properties","event_type","insert_id","session_id","time"].sort());
  assert.deepEqual(event.event_properties,{surface:"popup",completion_number:1,extension_version:"1.0.0"});
  assert.equal(event.event_type,"Extension Task Completed");assert.equal(event.session_id,-1);
  assert.equal(s.pending.length,0);assert.match(s.status,/accepted/);assert.equal(s.completed,1);
});
test("EU configuration selects the EU ingestion endpoint", async () => {
  const f=fixture();await f.configure("EU");await f.send({type:"COMPLETE_TASK"});
  assert.equal(f.calls[0].url,"https://api.eu.amplitude.com/2/httpapi");
});
test("worker recreation retains identity, completion count and pending insert ID/time", async () => {
  const f=fixture();await f.configure();f.response({error:new Error("offline")});
  const first=await f.send({type:"COMPLETE_TASK"});f.restart();
  const restored=await f.send({type:"GET_STATE"});assert.deepEqual(restored,first);
  f.advance(10000);f.response({status:200});await f.send({type:"RETRY_PENDING"});
  assert.deepEqual(f.calls[0].body.events,f.calls[1].body.events);
});
test("concurrent messages serialize initialization and count updates", async () => {
  const f=fixture();await f.configure();
  const results=await Promise.all(Array.from({length:5},()=>f.send({type:"COMPLETE_TASK"})));
  assert.deepEqual(results.map(s=>s.completed),[1,2,3,4,5]);
  assert.equal(new Set(f.calls.map(c=>c.body.events[0].device_id)).size,1);
  assert.equal(new Set(f.calls.map(c=>c.body.events[0].insert_id)).size,5);
});
test("HTTP rejection retains the already-saved completion and queue", async () => {
  const f=fixture();await f.configure();f.response({status:400});
  const s=await f.send({type:"COMPLETE_TASK"});assert.equal(s.completed,1);assert.equal(s.pending.length,1);assert.match(s.status,/HTTP 400/);
});
test("HTTP 200 without ingestion confirmation does not clear the queue", async () => {
  const f=fixture();await f.configure();f.response({status:200,body:{code:200,events_ingested:0}});
  const s=await f.send({type:"COMPLETE_TASK"});assert.equal(s.pending.length,1);assert.match(s.status,/not confirmed/);
});
test("rate limiting defers requests for 60 seconds", async () => {
  const f=fixture();await f.configure();f.response({status:429});await f.send({type:"COMPLETE_TASK"});
  await f.send({type:"RETRY_PENDING"});assert.equal(f.calls.length,1);
  f.advance(60000);f.response({status:200});const s=await f.send({type:"RETRY_PENDING"});assert.equal(f.calls.length,2);assert.equal(s.pending.length,0);
});
test("bounded offline queue does not block product actions or exceed ten events", async () => {
  const f=fixture();await f.configure();f.response({error:new Error("offline")});let s;
  for(let i=0;i<11;i++)s=await f.send({type:"COMPLETE_TASK"});
  assert.equal(s.completed,11);assert.equal(s.pending.length,10);assert.match(s.status,/not tracked/);
  assert.ok(f.calls.every(c=>c.body.events.length<=10));
});
test("disabling analytics clears pending data and future completions send nothing", async () => {
  const f=fixture();await f.configure();f.response({error:new Error("offline")});await f.send({type:"COMPLETE_TASK"});
  const s=await f.send({type:"SAVE_CONFIG",apiKey:"test-api-key",zone:"US",enabled:false});
  assert.equal(s.pending.length,0);await f.send({type:"COMPLETE_TASK"});assert.equal(f.calls.length,1);
});
test("changing project or region discards old queue and changes identity", async () => {
  const f=fixture();await f.configure();f.response({error:new Error("offline")});const before=await f.send({type:"COMPLETE_TASK"});
  const after=await f.configure("EU");assert.equal(after.pending.length,0);assert.notEqual(before.deviceId,after.deviceId);
});
test("invalid configuration is rejected and does not poison later messages", async () => {
  const f=fixture();await assert.rejects(f.send({type:"SAVE_CONFIG",apiKey:"x",zone:"elsewhere",enabled:true}),/Choose US or EU/);
  await assert.rejects(f.send({type:"SAVE_CONFIG",apiKey:"",zone:"US",enabled:true}),/API key/);
  assert.equal((await f.send({type:"COMPLETE_TASK"})).completed,1);
});
test("listener accepts only the packaged popup and returns literal true", async () => {
  let listener;
  const f=fixture();const chrome={storage:{local:f.storage},runtime:{id:"fixture",getURL:p=>`chrome-extension://fixture/${p}`,
    getManifest:()=>({version:"1.0.0"}),onMessage:{addListener:fn=>listener=fn}}};
  vm.runInNewContext(source.replace("export function createController","function createController"),{
    chrome,fetch:async()=>{},crypto:{randomUUID:()=>"synthetic-install"},Date,AbortController,setTimeout,clearTimeout,Object,Promise
  });
  assert.equal(listener({type:"GET_STATE"},{id:"other",url:"https://example.com"},()=>assert.fail()),undefined);
  assert.equal(listener({type:"GET_STATE"},{id:"fixture",url:"https://example.com"},()=>assert.fail()),undefined);
  let resolve;const result=new Promise(r=>resolve=r);
  assert.equal(listener({type:"GET_STATE"},{id:"fixture",url:chrome.runtime.getURL("popup.html")},resolve),true);
  assert.equal((await result).ok,true);
});
test("manifest declares only storage and the two supported API origins", async () => {
  const m=JSON.parse(await readFile(new URL("manifest.json",import.meta.url),"utf8"));
  assert.equal(m.manifest_version,3);assert.deepEqual(m.permissions,["storage"]);
  assert.deepEqual(m.host_permissions,["https://api2.amplitude.com/*","https://api.eu.amplitude.com/*"]);
  assert.equal(m.content_scripts,undefined);assert.equal(m.externally_connectable,undefined);
});

test("400 and 403 pause delivery until rejected data is explicitly cleared", async () => {
  for (const code of [400,403]) {
    const f=fixture();await f.configure();f.response({status:code});
    const rejected=await f.send({type:"COMPLETE_TASK"});assert.equal(rejected.retryBlocked,true);
    f.advance(120000);await f.send({type:"RETRY_PENDING"});await f.send({type:"COMPLETE_TASK"});
    assert.equal(f.calls.length,1);
    await f.send({type:"SAVE_CONFIG",apiKey:"test-api-key",zone:"US",enabled:false});
    await f.configure();f.response({status:200});assert.equal((await f.send({type:"COMPLETE_TASK"})).pending.length,0);
  }
});
test("network failures defer retries with a bounded exponential delay", async () => {
  const f=fixture();await f.configure();f.response({error:new Error("offline")});
  const first=await f.send({type:"COMPLETE_TASK"});assert.equal(first.failures,1);
  await f.send({type:"RETRY_PENDING"});assert.equal(f.calls.length,1);
  f.advance(1000);const second=await f.send({type:"RETRY_PENDING"});assert.equal(second.failures,2);
  assert.ok(second.retryAt>first.retryAt);assert.equal(f.calls.length,2);
});
