'use strict';
const assert=require('node:assert/strict'),http=require('node:http'),net=require('node:net');
const {start,stop,crc32,packet,parsePacket,f,field,decode,app,getView}=require('./server.js');
const frame=Buffer.alloc(192000,0x12),mac='02:00:00:00:00:01',key='testkey12345678901234567';assert.equal(key.length,24);
const topic='/device/020000000001/10/property';
function pub(s,t,obj){s.write(packet(0x30,Buffer.concat([f(t),Buffer.from(JSON.stringify(obj))])))}
(async()=>{
  assert.equal(crc32(Buffer.from('123456789')),0xcbf43926);
  assert.equal(parsePacket(Buffer.from([0x30,0x80])),undefined);
  const x=packet(0x30,Buffer.alloc(192));assert.equal(parsePacket(x)[1].length,192);
  const j=await start({local:'127.0.0.1',panel:'127.0.0.1',mac,key,frame},async()=>true,{mqtt:0,image:0},true);
  const s=net.createConnection(j.mqtt.address().port,'127.0.0.1');await new Promise((ok,fail)=>{s.once('connect',ok);s.once('error',fail)});
  let done,fail;const result=new Promise((ok,no)=>{done=ok;fail=no});let buf=Buffer.alloc(0);
  s.on('error',fail);s.on('data',async b=>{try{buf=Buffer.concat([buf,b]);let p;while(p=parsePacket(buf)){let [kind,body,rest]=p;buf=rest;if(kind===0x20){
    s.write(packet(0x82,Buffer.concat([Buffer.from([0,1]),f(topic),Buffer.from([0])])));
    pub(s,topic.replace('property','online'),{method:'online',apiKey:key,message:{mac,sw:319}});
  }else if(kind===0x30){let [t,payload]=field(body),[obj]=decode(payload);assert.equal(t.toString(),topic);assert.equal(obj.apiKey,key);
    if(obj.method==='battery'){pub(s,topic+'_reply',{method:'battery_reply',msgId:obj.msgId,message:{mac,result:200}})}
    else if(obj.method==='display'){assert.equal(obj.message.crc,crc32(frame));http.get(obj.message.url,r=>{let chunks=[];r.on('data',c=>chunks.push(c));r.on('end',()=>{try{assert.equal(r.statusCode,200);assert.deepEqual(Buffer.concat(chunks),frame);pub(s,topic+'_reply',{method:'display_reply',msgId:obj.msgId,message:{mac,result:200}});setTimeout(()=>{try{assert.equal(getView().state,'done');done()}catch(e){fail(e)}},200)}catch(e){fail(e)}})}).on('error',fail);}
  }}}catch(e){fail(e)}});
  s.write(packet(0x10,Buffer.concat([Buffer.from([0,6,77,81,73,115,100,112,3,2,0,60]),f('test-panel')])));
  const timer=setTimeout(()=>fail(Error('simulation timeout')),12000);try{await result;console.log('PASS: CRC32, MQTT fragmentation, identity check, battery probe, exact 192000-byte HTTP frame and matching display receipt');}finally{clearTimeout(timer);s.destroy();stop();}
})().catch(err=>{console.error(err.message);stop();process.exitCode=1;});

