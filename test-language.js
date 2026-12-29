'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process'),assert=require('node:assert/strict');
const chrome='C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'papercast-lang-'));
const proc=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--disable-default-apps','--remote-debugging-port=0','--user-data-dir='+profile,'--window-size=1280,950','http://127.0.0.1:8766/'],{windowsHide:true,stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));let ws;
(async()=>{try{let port;for(let i=0;i<60;i++){try{port=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split(/\r?\n/)[0];break}catch{await wait(200)}}assert.ok(port,'Chrome debug port');let tab;for(let i=0;i<30;i++){const ts=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();tab=ts.find(t=>t.url==='http://127.0.0.1:8766/');if(tab)break;await wait(200)}assert.ok(tab);
ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});let id=0;
function cdp(method,params={}){return new Promise((ok,no)=>{const n=++id,t=setTimeout(()=>no(Error('CDP timeout')),8000);const h=e=>{let v=JSON.parse(e.data);if(v.id===n){ws.removeEventListener('message',h);clearTimeout(t);if(v.error)no(Error(v.error.message));else ok(v.result)}};ws.addEventListener('message',h);ws.send(JSON.stringify({id:n,method,params}))})}
async function ev(expression){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||'browser JS error');return r.result.value;}
for(let i=0;i<50;i++){if(await ev("typeof applyLanguage==='function' && document.querySelector('#local').options[0]?.value"))break;await wait(200)}
let result=await ev("(()=>{const q=document.querySelector.bind(document);const before=q('#preview').toDataURL();q('#panel').value='192.168.1.100';q('#mac').value='02:00:00:00:00:99';q('#lang').value='en';q('#lang').dispatchEvent(new Event('change'));return {lang:document.documentElement.lang,heading:q('h1').textContent,button:q('#send').textContent,mode:q('#mode').options[0].textContent,panel:q('#panel').value,mac:q('#mac').value,same:before===q('#preview').toDataURL(),status:q('#state').textContent,stored:localStorage.getItem('papercast-language'),placeholder:q('#key').placeholder}})()");
assert.equal(result.lang,'en');assert.equal(result.heading,'Bring your ideas to e-paper');assert.equal(result.button,'Send to display');assert.ok(result.mode.startsWith('Six colors'));assert.equal(result.panel,'192.168.1.100');assert.equal(result.mac,'02:00:00:00:00:99');assert.ok(result.same);assert.equal(result.stored,'en');assert.equal(result.placeholder,'Used for this transfer only');assert.equal(result.status,'Ready.');
assert.equal(await ev("setState('设备返回 result=200，图像已传输。请查看实体屏幕。'); document.querySelector('#state').textContent"),'Device returned result=200. Image transferred; check the physical display.');
await ev("document.querySelector('#calibrate').click()");assert.ok((await ev("document.querySelector('#fileinfo').textContent")).startsWith('16-code test'));
await ev("document.querySelector('#sample').click()");await wait(200);const pic=await cdp('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(__dirname,'preview-en.png'),Buffer.from(pic.data,'base64'));
await cdp('Page.reload',{ignoreCache:true});for(let i=0;i<40;i++){if(await ev("document.documentElement.lang==='en' && typeof applyLanguage==='function'"))break;await wait(200)}
assert.equal(await ev("document.querySelector('h1').textContent"),'Bring your ideas to e-paper');
assert.equal(await ev("document.querySelector('#lang').value='zh';document.querySelector('#lang').dispatchEvent(new Event('change'));document.querySelector('#send').textContent"),'发送到墨水屏');assert.equal(await ev("localStorage.getItem('papercast-language')"),'zh');
console.log('PASS: actual Chrome language selector, translated dynamic status and calibration, localStorage reload, input and canvas preservation, switch back to Chinese.');
}finally{if(ws)ws.close();proc.kill()}})().catch(e=>{console.error(e.message);process.exitCode=1;});

