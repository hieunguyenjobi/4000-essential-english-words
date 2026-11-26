const path=require('path');const ROOT=path.resolve(__dirname,'..');
const fs=require('fs');
const src=fs.readFileSync(path.join(ROOT,'app.js'),'utf8');
const body=src.slice(src.indexOf('  const SAVE_DEBOUNCE_MS'), src.indexOf('  async function loadStateAsync()'));
function make(){
  const C={clock:1000,timers:[],writes:0,fail:false,ls:0,cloud:0,toasts:0,nid:0};
  const api=new Function('C',`
    var state={settings:{darkMode:false}}, store={profiles:{}};
    const STORAGE_KEY='k', t=(k)=>k, toast=()=>{C.toasts++};
    const flushRevlog=()=>{}, persistTheme=()=>{}, writeStateIntoStore=()=>{}, scheduleCloudPush=()=>{C.cloud++};
    const idbSet=()=>{C.writes++; return C.fail?Promise.reject(new Error('x')):Promise.resolve();};
    const localStorage={setItem(){C.ls++}};
    let saveWarned=false;
    const Date={now:()=>C.clock};
    const setTimeout=(fn,ms)=>{const id=++C.nid;C.timers.push({fn,at:C.clock+ms,id});return id;};
    const clearTimeout=(id)=>{C.timers=C.timers.filter(x=>x.id!==id);};
    ${body}
    return {save,flushSave,kill:()=>{state=null;}};
  `)(C);
  C.advance=(ms)=>{const end=C.clock+ms;for(;;){const n=C.timers.filter(x=>x.at<=end).sort((a,b)=>a.at-b.at)[0];if(!n)break;C.clock=n.at;C.timers=C.timers.filter(x=>x!==n);n.fn();}C.clock=end;};
  return {C,api};
}
let ok=true; const check=(name,cond,info='')=>{console.log((cond?'PASS ':'FAIL ')+name+(info?' — '+info:''));if(!cond)ok=false;};
// 1) burst of saves -> 1 write after debounce, none before
{const {C,api}=make();for(let i=0;i<10;i++)api.save();check('burst: no write before debounce',C.writes===0);C.advance(399);check('burst: still none at 399ms',C.writes===0);C.advance(2);check('burst: exactly 1 write after 400ms',C.writes===1,'writes='+C.writes);check('burst: cloud push still scheduled per save',C.cloud===10);}
// 2) per-answer pattern: save (progress) + save (xp) -> 1 write
{const {C,api}=make();api.save();api.save();C.advance(500);check('answer pattern 2 saves -> 1 write',C.writes===1);}
// 3) continuous activity every 300ms for 6s: bounded staleness (max-wait 2s)
{const {C,api}=make();let maxGap=0,last=C.clock,prev=0;for(let i=0;i<20;i++){api.save();C.advance(300);if(C.writes>prev){maxGap=Math.max(maxGap,C.clock-last);last=C.clock;prev=C.writes;}}
 check('continuous: writes happen despite never going idle',C.writes>=2,'writes='+C.writes+' in 6s (vs 20 before)');check('continuous: staleness <= ~2.3s',maxGap<=2400,'maxGap='+maxGap+'ms');}
// 4) flush forces immediate write once; timer does not double-write
{const {C,api}=make();api.save();api.flushSave();check('flush: writes immediately',C.writes===1);C.advance(1000);check('flush: no duplicate write from old timer',C.writes===1);api.flushSave();check('flush with nothing pending: no write',C.writes===1);}
// 5) failure falls back to localStorage, warns once
{const {C,api}=make();C.fail=true;api.save();api.flushSave();api.save();api.flushSave();setImmediate(()=>{check('IDB failure: localStorage fallback used',C.ls===2,'ls='+C.ls);console.log(ok?'ALL PASS':'SOME FAILED');process.exitCode=ok?0:1;});}
// 6) no state -> nothing pending
{const {C,api}=make();api.kill();api.save();C.advance(1000);check('no state: no write',C.writes===0);}
