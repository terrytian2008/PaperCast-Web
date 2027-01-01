'use strict';
const assert=require('node:assert/strict'),net=require('node:net');
const {start,stop,packet,parsePacket,f,field,decode,getView,app}=require('./server');
const mac='02:00:00:00:00:01',key='testkey12345678901234567',topic='/device/020000000001/10/property';
const publicMessage=(s,t,obj)=>s.write(packet(0x30,Buffer.concat([f(t),Buffer.from(JSON.stringify(obj))])));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function testCase(kind){
 const j=await start({local:'127.0.0.1',panel:'127.0.0.1',mac,key,checkOnly:true},async()=>true,{mqtt:0,image:0},true);
 assert.equal(j.web,undefined,'connection test must not open image HTTP port');
 const s=net.createConnection(j.mqtt.address().port,'127.0.0.1');
 let buf=Buffer.alloc(0),battery=0,display=0,err;
 s.on('error',e=>{err=e});
 s.on('data',data=>{try{buf=Buffer.concat([buf,data]);let p;while(p=parsePacket(buf)){const [type,b,rest]=p;buf=rest;
  if(type===0x20){
    s.write(packet(0x82,Buffer.concat([Buffer.from([0,1]),f(topic),Buffer.from([0])])));
    publicMessage(s,topic.replace('property','online'),{method:'online',apiKey:kind==='wrong-key'?'wrong-key':key,message:{mac}});
  }else if(type===0x30){
    const [,payload]=field(b),[obj]=decode(payload);
    if(obj.method==='display'){display++;continue;}
    assert.equal(obj.method,'battery');battery++;
    if(kind==='success')publicMessage(s,topic+'_reply',{method:'battery_reply',msgId:obj.msgId,message:{mac,result:200}});
    if(kind==='wrong-id')publicMessage(s,topic+'_reply',{method:'battery_reply',msgId:'unrelated',message:{mac,result:200}});
    if(kind==='failed-battery')publicMessage(s,topic+'_reply',{method:'battery_reply',msgId:obj.msgId,message:{mac,result:500}});
  }
 }}catch(e){err=e}});
 s.write(packet(0x10,Buffer.concat([Buffer.from([0,6,77,81,73,115,100,112,3,2,0,60]),f('test-panel')])));
 try{
  for(let i=0;i<60;i++){if(['done','error'].includes(getView().state)||(kind==='wrong-id'&&battery))break;await wait(50);}
  await wait(100);
  if(err)throw err;
  assert.equal(display,0,'must not send a display command');
  assert.equal(getView().state,kind==='success'?'done':kind==='wrong-id'?'sending':'error');
  if(kind==='success'){assert.match(getView().message,/未发送图像/);assert.equal(j.key,'');assert.equal(battery,1)}
  if(kind==='wrong-key')assert.equal(battery,0);
  console.log('PASS:',kind);
 }finally{s.destroy();stop();}
}
(async()=>{
 for(const kind of ['success','wrong-key','wrong-id','failed-battery'])await testCase(kind);
 const server=app();await new Promise(r=>server.listen(8766,'127.0.0.1',r));
 try{
  const base='http://127.0.0.1:8766',html=await (await fetch(base)).text(),token=html.match(/name="csrf" content="([a-f0-9]+)"/)[1];
  async function req(headers,body){return fetch(base+'/api/check',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});}
  assert.equal((await req({Origin:base},{})).status,403);
  assert.equal((await req({'X-PaperCast-Token':token,Origin:'http://evil.example'},{})).status,404);
  assert.equal((await req({'X-PaperCast-Token':token,Origin:base},{local:'127.0.0.1',panel:'8.8.8.8',mac,key})).status,400);
  console.log('PASS: HTTP API rejects missing token, wrong origin and disallowed address');
 }finally{server.close();}
})().catch(e=>{console.error(e);stop();process.exitCode=1;});
