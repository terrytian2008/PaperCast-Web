'use strict';
// Local-only provisioning link; no network calls, storage or auto-submit.
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.PaperCastSetup=factory()})(typeof window==='object'?window:this,()=>{
 function privateIPv4(value){
  if(typeof value!=='string'||!/^\d{1,3}(\.\d{1,3}){3}$/.test(value))return false;
  const a=value.split('.').map(Number);
  return a.every(n=>n>=0&&n<=255)&&a[3]!==0&&a[3]!==255&&(a[0]===10||a[0]===192&&a[1]===168||a[0]===172&&a[1]>=16&&a[1]<=31);
 }
 function bytes(s){return new TextEncoder().encode(s).length;}
 function makeLink({ssid,password,broker,port,key}){
  if(typeof ssid!=='string'||!ssid.trim()||bytes(ssid)>32||/[\x00-\x1f\x7f]/.test(ssid))throw Error('ssid');
  if(typeof password!=='string'||bytes(password)<8||bytes(password)>63||/[\x00-\x1f\x7f]/.test(password))throw Error('password');
  if(!privateIPv4(broker))throw Error('broker');
  if(!/^\d{1,5}$/.test(String(port))||Number(port)<1||Number(port)>65535)throw Error('port');
  if(typeof key!=='string'||!(/^[a-zA-Z0-9]{24}$/).test(key))throw Error('key');
  const params={ssid,password,auth:'3',hidden:'0',broker,port:String(Number(port)),apiKey:key};
  return 'http://10.0.0.1/index.html?'+Object.entries(params).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&');
 }
 return {makeLink,privateIPv4};
});
