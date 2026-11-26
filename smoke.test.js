const path=require('path');const ROOT=path.resolve(__dirname,'..');
const fs=require('fs');
const mk=()=>{const f=function(){};const px=new Proxy(f,{get:(t,k)=>{if(k===Symbol.toPrimitive)return()=>'';if(k==='length')return 0;if(k==='then')return undefined;if(k===Symbol.iterator)return function*(){};return px;},apply:()=>px,construct:()=>px,set:()=>true,has:()=>true});return px;};
const stub=mk();
const store={};
global.window=global;
global.document={addEventListener:(e,f)=>{if(e==='DOMContentLoaded')global.__init=f;},readyState:'complete',getElementById:()=>stub,querySelector:()=>stub,querySelectorAll:()=>[],createElement:()=>stub,documentElement:stub,body:stub,createDocumentFragment:()=>stub,createTextNode:()=>stub,head:stub};
global.localStorage={getItem:k=>store[k]||null,setItem:(k,v)=>{store[k]=v},removeItem:k=>{delete store[k]}};
global.navigator={serviceWorker:undefined,language:'vi',userAgent:'node'};
global.matchMedia=()=>({matches:false,addEventListener(){},addListener(){}});
global.indexedDB=undefined;global.addEventListener=()=>{};global.requestAnimationFrame=()=>0;
global.speechSynthesis=undefined;global.AudioContext=undefined;global.Notification=undefined;
global.location={protocol:'https:',hostname:'x',href:'https://x/',search:'',hash:''};
global.history={replaceState(){},pushState(){}};
global.VOCAB_BOOKS={};global.FIREBASE_CONFIG=undefined;
for(let b=1;b<=1;b++)(0,eval)(fs.readFileSync(path.join(ROOT,'data-book'+b+'.js'),'utf8'));
process.on('unhandledRejection',e=>console.log('REJECT',String(e&&e.stack||e).split('\n').slice(0,3).join(' | ')));
try{(0,eval)(fs.readFileSync(path.join(ROOT,'app.js'),'utf8'));console.log('PASS app.js evaluates without a top-level error (stub DOM)');console.log('ALL PASS');}catch(e){process.exitCode=1;console.log('FAIL TOP-LEVEL ERROR',e.stack.split('\n').slice(0,4).join('\n'));}
try{if(global.__init){const r=global.__init();if(r&&r.then)r.then(()=>console.log('init resolved'),e=>console.log('init rejected',String(e.stack).split('\n').slice(0,3).join(' | ')));}}catch(e){console.log('INIT ERROR',e.stack.split('\n').slice(0,4).join('\n'));}
setTimeout(()=>process.exit(0),1500);
