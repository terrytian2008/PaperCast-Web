'use strict';
const http=require('node:http'),net=require('node:net'),os=require('node:os'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFile}=require('node:child_process');
const UI_PORT=8766, MQTT=8883, IMAGE=3000, SIZE=192000, root=__dirname;
const token=crypto.randomBytes(32).toString('hex');
const privateIP=s=>net.isIPv4(s)&&(/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(s));
const ipnum=s=>s.split('.').reduce((n,x)=>((n<<8)|Number(x))>>>0,0);
const norm=s=>typeof s==='string'?s.replace(/[:-]/g,'').toUpperCase():'';
function interfaces(){return Object.entries(os.networkInterfaces()).flatMap(([name,arr])=>arr.filter(x=>x.family==='IPv4'&&privateIP(x.address)&&!x.internal).map(x=>({name,ip:x.address,mask:x.netmask})));}
function validNetwork(ip,panel){const f=interfaces().find(x=>x.ip===ip);return f&&privateIP(panel)&&panel!==ip&&((ipnum(panel)&ipnum(f.mask))===(ipnum(ip)&ipnum(f.mask)))&&((ipnum(panel)&~ipnum(f.mask))!==0)&&((ipnum(panel)|ipnum(f.mask))>>>0)!==0xffffffff;}
function macCheck(ip,mac,local){return new Promise(resolve=>{execFile('arp',['-a',ip,'-N',local],{timeout:2500,windowsHide:true},(err,out)=>{if(err)return resolve(false);resolve(out.split(/\r?\n/).some(line=>{const parts=line.trim().split(/\s+/);return parts[0]===ip&&norm(parts[1])===norm(mac)}));});});}
function crc32(buf){let c=0xffffffff;for(const x of buf){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function field(buf){if(buf.length<2)throw Error('field');const len=buf.readUInt16BE();if(buf.length<2+len)throw Error('field');return [buf.subarray(2,2+len),buf.subarray(2+len)];}
function f(s){const b=Buffer.from(s),p=Buffer.alloc(2);p.writeUInt16BE(b.length);return Buffer.concat([p,b]);}
function packet(type,body=Buffer.alloc(0)){let n=body.length,a=[type];do{let d=n%128;n=Math.floor(n/128);a.push(d|(n?128:0));}while(n);return Buffer.concat([Buffer.from(a),body]);}
function parsePacket(buf){if(buf.length<2)return;let n=0,m=1,i=1;for(;i<=4;i++){if(i>=buf.length)return;let d=buf[i];n+=(d&127)*m;m*=128;if(!(d&128)){if(n>131072)throw Error('size');if(buf.length<i+1+n)return;return [buf[0],buf.subarray(i+1,i+1+n),buf.subarray(i+1+n)];}}throw Error('length');}
function decode(b){try{return [JSON.parse(b.toString().trim().replace(/\0+$/,'')),false]}catch{}try{return [JSON.parse(Buffer.from(b.toString().trim(),'base64').toString().replace(/\0+$/,'')),true]}catch{}return [null,false];}
let view={state:'idle',message:'等待操作',progress:0},job=null;
const update=(state,message,progress)=>view={state,message,progress};
function stop(message='已取消',state='idle'){const j=job;if(j){job=null;clearTimeout(j.timeout);for(const s of j.sockets)s.destroy();j.mqtt.close(()=>{});if(j.web){j.web.close(()=>{});j.web.closeAllConnections();}j.key='';j.frame=null;}update(state,message,state==='done'?100:0);}
function listen(server,port,host){return new Promise((ok,fail)=>{server.once('error',fail);server.listen(port,host,()=>{server.removeListener('error',fail);ok();});});}
async function start(cfg,verify=macCheck,ports={mqtt:MQTT,image:IMAGE},test=false){
 if(job)throw Error('已有发送任务，请先停止');
 const {local,panel,mac,key,frame}=cfg;
 const checkOnly=cfg.checkOnly===true;
 if(!test&&!validNetwork(local,panel))throw Error('请选择同一私有局域网的本机 IPv4 和墨水屏 IP');
 if(!/^(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(mac)||!(/^[a-zA-Z0-9]{24}$/).test(key)||(!checkOnly&&(!Buffer.isBuffer(frame)||frame.length!==SIZE)))throw Error(checkOnly?'请核对 MAC 和 24 字符 API Key':'请核对 MAC、24 字符 API Key 和图像数据');
 const topic='/device/'+norm(mac)+'/10/property';
 const j={checkOnly,local,panel,mac:mac.toUpperCase().replace(/-/g,':'),key,frame,topic,route:'/admin/api/mqtt/download/'+crypto.randomBytes(16).toString('hex')+'.bin',sockets:new Set(),sent:false,served:false,reply:false,connected:false,base64:true,probes:new Map()};
 job=j;
 function finish(){if(job===j&&j.served&&j.reply)stop('设备返回 result=200，图像已传输。请查看实体屏幕。','done')}
 if(!checkOnly)j.web=http.createServer({requestTimeout:8000,headersTimeout:8000},async(req,res)=>{
  if(job!==j||req.method!=='GET'||req.url!==j.route||!j.sent||req.socket.remoteAddress!==j.panel||!await verify(j.panel,j.mac,j.local)||job!==j){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':SIZE,'Connection':'close','Cache-Control':'no-store'});res.end(j.frame,()=>{if(job===j){j.served=true;update('sending','图像已下载，等待屏幕确认',85);finish();}});
 });
 j.mqtt=net.createServer(async s=>{
  s.setTimeout(8000);s.on('error',()=>{});j.sockets.add(s);s.on('close',()=>{j.sockets.delete(s);if(job===j&&j.peer===s&&!j.sent){j.connected=false;j.peer=null;}});s.pause();
  if(job!==j||s.remoteAddress!==j.panel||j.connected||!await verify(j.panel,j.mac,j.local)||job!==j||j.connected){s.destroy();return}
  j.connected=true;j.peer=s;s.setTimeout(200000,()=>s.destroy());let buf=Buffer.alloc(0),accepted=false,subscribed=false,online=false;
  let timer;function schedule(){clearTimeout(timer);if(!online||!subscribed||j.sent||job!==j)return;timer=setTimeout(probe,800);}
  function publish(obj,base){if(job!==j||s.destroyed)return;let b=Buffer.from(JSON.stringify(obj));if(base)b=Buffer.from(b.toString('base64'));s.write(packet(0x30,Buffer.concat([f(topic),b])));}
  function probe(){if(job!==j||s.destroyed||j.sent)return;if(j.probes.size>=2){stop('未收到匹配的电量探测回复，未发送图像。','error');return}
   const id=String(Date.now()),base=j.probes.size===0?j.base64:!j.base64;j.probes.set(id,base);publish({method:'battery',msgId:id,apiKey:j.key,message:{mac:j.mac},version:1},base);update('sending','正在校验设备身份及通信格式',45);timer=setTimeout(probe,5000)}
  function cast(base){clearTimeout(timer);if(j.sent||job!==j)return;j.msgId=String(Date.now());j.sent=true;publish({method:'display',msgId:j.msgId,apiKey:j.key,message:{mac:j.mac,url:'http://'+local+':'+j.web.address().port+j.route,crc:crc32(j.frame)},version:1},base);update('sending','已发送刷新指令，等待图像下载',65);clearTimeout(j.timeout);j.timeout=setTimeout(()=>stop('等待屏幕确认超时，请核对网络及设备显示。','error'),90000)}
  s.on('close',()=>clearTimeout(timer));s.on('data',data=>{try{if(job!==j)return;buf=Buffer.concat([buf,data]);if(buf.length>262144)throw Error('size');let x;while(x=parsePacket(buf)){let [kind,b,rest]=x;buf=rest;if(!accepted){if(kind!==0x10||b.length<14||!b.subarray(0,9).equals(Buffer.from([0,6,77,81,73,115,100,112,3])))throw Error('connect');let flags=b[9],r=b.subarray(12),client;[client,r]=field(r);if(!client.length||flags&1)throw Error('connect');for(let i=0;i<((flags&4?2:0)+(flags&128?1:0)+(flags&64?1:0));i++){[,r]=field(r)}if(r.length)throw Error('connect');accepted=true;s.write(Buffer.from([0x20,2,0,0]));update('sending','已连接指定设备，等待在线报告',25);continue}
   if(kind===0xc0&&b.length===0){s.write(Buffer.from([0xd0,0]));continue}
   if(kind===0xe0){s.end();return}
   if(kind===0x82&&b.length>2){let r=b.subarray(2),grants=[];while(r.length){let t;[t,r]=field(r);if(!r.length||r[0]>2)throw Error('sub');let yes=t.toString().toLowerCase()===topic.toLowerCase();if(yes)subscribed=true;grants.push(yes?Math.min(r[0],1):0x80);r=r.subarray(1)}s.write(packet(0x90,Buffer.concat([b.subarray(0,2),Buffer.from(grants)])));schedule();continue}
   if(kind>>>4===3){let [t,payload]=field(b),q=(kind>>1)&3;if(q===3||(q&&payload.length<2))throw Error('qos');if(q){s.write(packet(q===1?0x40:0x50,payload.subarray(0,2)));payload=payload.subarray(2)}let [obj,base]=decode(payload),target=t.toString().toLowerCase();if(!obj||typeof obj!=='object')continue;let msg=obj.message||{};if(target===(topic.replace(/property$/,'online')).toLowerCase()&&obj.method==='online'){if(obj.apiKey!==j.key||norm(msg.mac)!==norm(j.mac))throw Error('identity');j.mac=msg.mac;j.base64=base;online=true;schedule()}else if(target===topic.toLowerCase()+'_reply'&&norm(msg.mac)===norm(j.mac)){if(!j.sent&&obj.method==='battery_reply'&&j.probes.has(String(obj.msgId))){if(j.checkOnly){if(msg.result!=null&&Number(msg.result)!==200){stop('设备返回电量探测错误，连接未确认。','error');return;}stop('已验证指定设备在线及电量回复，未发送图像。','done');return;}cast(j.probes.get(String(obj.msgId)));}if(j.sent&&obj.method==='display_reply'&&String(obj.msgId)===j.msgId){if(Number(msg.result)!==200){stop('屏幕回复失败，未确认刷新。','error');return}j.reply=true;finish()}}continue}
   if(kind===0x62&&b.length===2){s.write(packet(0x70,b));continue}if(kind===0x40)continue;throw Error('packet');
  }}catch{s.destroy();if(job===j)stop('设备身份或协议校验失败。','error')}});s.resume();
 });
 try{
   if(j.web)await listen(j.web,ports.image,local);await listen(j.mqtt,ports.mqtt,local);if(job!==j){if(j.web)j.web.close();j.mqtt.close();return;}
   if(j.web)j.web.on('error',()=>{if(job===j)stop('图像服务中断','error')});j.mqtt.on('error',()=>{if(job===j)stop('设备连接服务中断','error')});
   j.timeout=setTimeout(()=>{if(job===j)stop('等待超时。请检查设备 Broker、Wi-Fi 和 Windows 防火墙。','error')},240000);
   update('waiting','等待指定墨水屏连接；短按 R（如需）',12);return j
 }catch(e){if(job===j)stop(checkOnly?'端口无法启动，请检查 8883 是否被占用。':'端口无法启动，请检查 8883/3000 是否被占用。','error');throw Error('本地设备连接端口启动失败');}
}
function json(res,code,obj){const b=JSON.stringify(obj);res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Content-Length':Buffer.byteLength(b),'X-Content-Type-Options':'nosniff'});res.end(b)}
function app(){return http.createServer({requestTimeout:10000,headersTimeout:5000},(req,res)=>{
 if(req.headers.host!=='127.0.0.1:'+UI_PORT){res.writeHead(403);res.end();return}
 if(req.method==='GET'&&req.url==='/'){const data=fs.readFileSync(path.join(root,'index.html'),'utf8').replace('__TOKEN__',token);res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"});return res.end(data)}
 if(req.method==='GET'&&['/app.js','/setup.js','/vendor/qrcode.js'].includes(req.url)){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});return res.end(fs.readFileSync(path.join(root,req.url.slice(1))))}
 if(req.headers['x-papercast-token']!==token)return json(res,403,{error:'访问被拒绝'});
 if(req.method==='GET'&&req.url==='/api/status')return json(res,200,{...view,interfaces:interfaces()});
 if(req.method==='POST'&&req.headers.origin==='http://127.0.0.1:'+UI_PORT&&req.headers['content-type']==='application/json'){
  if(req.url==='/api/stop'){stop();return json(res,200,view)}
  if(req.url==='/api/send'||req.url==='/api/check'){const checkOnly=req.url==='/api/check';let len=0,chunks=[];req.on('data',c=>{len+=c.length;if(len>(checkOnly?2048:265000)){req.destroy();return}chunks.push(c)});req.on('end',async()=>{try{let c=JSON.parse(Buffer.concat(chunks));if(!checkOnly&&(typeof c.frame!=='string'||c.frame.length!==256000))throw Error('图像格式错误');await start({local:c.local,panel:c.panel,mac:c.mac,key:c.key,checkOnly,frame:checkOnly?null:Buffer.from(c.frame,'base64')});json(res,200,view)}catch(e){json(res,400,{error:e.message==='已有发送任务，请先停止'?e.message: (e.message.startsWith('请选择')||e.message.startsWith('请核对')||e.message.startsWith('本地设备')||e.message==='图像格式错误'?e.message:'输入无效')})}});return}
 }
 return json(res,404,{error:'未找到'});
 });}
if(require.main===module){const server=app();server.listen(UI_PORT,'127.0.0.1',()=>{const url='http://127.0.0.1:'+UI_PORT;console.log('PaperCast Web: '+url);if(process.argv.includes('--open')&&process.platform==='win32')execFile('explorer.exe',[url],{windowsHide:true},()=>{});});server.on('error',()=>{console.error('8766 port unavailable');process.exitCode=1;});process.on('SIGINT',()=>{stop();server.close();});}
module.exports={start,stop,crc32,packet,parsePacket,f,field,decode,app,getView:()=>view};

