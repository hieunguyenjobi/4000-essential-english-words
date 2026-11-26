const path=require('path');const ROOT=path.resolve(__dirname,'..');
const fs=require('fs');
const src=fs.readFileSync(path.join(ROOT,'app.js'),'utf8');
const body=src.slice(src.indexOf('  function getProgress(id)'),src.indexOf('  /** Sắp xếp ưu tiên: learning'));
const consts=src.slice(src.indexOf('const DAY_MS'),src.indexOf('const XP = {'));
const names=['SLOW_MS','INTERRUPT_MS','HISTORY_DAYS','RETENTION_MIN_N'];
const more=names.map(n=>{const m=src.match(new RegExp('  const '+n+' = [^;]+;'));if(!m)throw new Error(n);return m[0];}).join('\n');
const slowFn=src.slice(src.indexOf('  function isSlowAnswer'),src.indexOf('  function resolveQuestion'));
const mh=src.slice(src.indexOf('  function mergeHistory'),src.indexOf('  function mergeUnitTests'));
const su=src.slice(src.indexOf('  function sanitizeUser'),src.indexOf('  function sanitizeSettings'));
global.state={progress:{},settings:{retention:0.9},user:{history:{}}};
global.wordsById=new Map();
const prelude=`
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const endOfToday=()=>{const d=new Date();d.setHours(23,59,59,999);return d.getTime();};
const startOfToday=()=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime();};
const pad2=(n)=>String(n).padStart(2,'0');
const dateKey=(d=new Date())=>d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
const countMastered=()=>0, store={activeProfileId:'p1'}, loadedBookId='book1', logReview=(e)=>{(globalThis.__log=globalThis.__log||[]).push(e);}, save=()=>{}, checkUnitComplete=()=>{}, currentLang=()=>'vi', byId=()=>null;
const levelFromXp=()=>1;
`;
(0,eval)(prelude+consts+more+body+slowFn+mh+su+';globalThis.T={updateProgress,recordReviewOutcome,retentionStats,isSlowAnswer,mergeHistory,sanitizeUser};');
const {updateProgress,retentionStats,isSlowAnswer,mergeHistory,sanitizeUser}=T;
let ok=true;const check=(n,c,i='')=>{console.log((c?'PASS ':'FAIL ')+n+(i?' — '+i:''));if(!c)ok=false;};
const DM=86400000;
const mkDue=()=>({difficulty:5,stability:10,lastReview:Date.now()-10*DM,nextReview:Date.now()-DM,state:'review',reps:5,lapses:0});
// slow downgrade
state.progress.a=mkDue();state.progress.b=mkDue();
updateProgress('a',true,false,null,{});updateProgress('b',true,false,null,{slow:true});
check('slow correct answer gets a smaller stability gain than a normal Good',state.progress.b.stability<state.progress.a.stability,state.progress.b.stability.toFixed(1)+' < '+state.progress.a.stability.toFixed(1));
check('slow correct answer is NOT a lapse',state.progress.b.lapses===0&&state.progress.b.state==='review');
// slow does not affect wrong answers or explicit flashcard ratings
state.progress.c=mkDue();updateProgress('c',true,false,4,{slow:true});
check('explicit flashcard rating (Easy) is not overridden by slow',state.progress.c.stability>state.progress.a.stability);
// isSlowAnswer rules
const now=1e12;const q=(o)=>Object.assign({kind:'choice',shownAt:now-20000,interrupted:false,hintsUsed:0},o);
check('slow: choice 20s -> slow',isSlowAnswer(q({}),now)===true);
check('slow: choice 10s -> not slow',isSlowAnswer(q({shownAt:now-10000}),now)===false);
check('slow: typed needs >30s',isSlowAnswer(q({kind:'type',shownAt:now-25000}),now)===false&&isSlowAnswer(q({kind:'type',shownAt:now-35000}),now)===true);
check('slow: >150s treated as interruption (no penalty)',isSlowAnswer(q({shownAt:now-200000}),now)===false);
check('slow: tab-hidden (interrupted) or hints used -> no penalty',isSlowAnswer(q({interrupted:true}),now)===false&&isSlowAnswer(q({hintsUsed:1}),now)===false);
check('slow: write questions are never timed',isSlowAnswer(q({kind:'write',shownAt:now-60000}),now)===false);
// history recording
state.user.history={};state.progress={};
state.progress.n1=mkDue();state.progress.n2=mkDue();state.progress.n3=mkDue();
updateProgress('n1',true);updateProgress('n2',false);                         // review-state: 1 success, 1 fail
updateProgress('fresh',true);updateProgress('fresh',true);                     // new/learning words: not counted
state.progress.n3.nextReview=Date.now()+30*DM;updateProgress('n3',true);       // practice-only: not counted
const today=Object.values(state.user.history)[0];
check('history: only real reviews of learned words counted ([2 reviews, 1 correct])',JSON.stringify(today)==='[2,1]',JSON.stringify(state.user.history));
// retention stats
const dk=(d)=>{const x=new Date(Date.now()-d*DM);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
state.user.history={[dk(0)]:[10,9],[dk(3)]:[10,8],[dk(8)]:[20,18],[dk(40)]:[50,10],[dk(55)]:[10,10]};
const st=retentionStats();
check('retention: 30-day window excludes older days',st.n30===40&&Math.abs(st.rate30-35/40)<1e-9,'n30='+st.n30+' rate='+st.rate30);
check('retention: weekly buckets oldest->newest, this week last',st.weeks.length===8&&st.weeks[7].n===20&&st.weeks[6].n===20,JSON.stringify(st.weeks.map(w=>w.n)));
check('retention: day 40 lands in week index 5, day 55 in week index 7 (counted in 8-week chart)',st.weeks[2].n===50&&st.weeks[0].n===10,JSON.stringify(st.weeks.map(w=>w.n)));
// merge & sanitize
const m=mergeHistory({a:[5,4],b:[3,3]},{a:[9,7],c:[2,1]});
check('merge: per-day keeps the larger record, unions days',JSON.stringify(m)==='{"a":[9,7],"b":[3,3],"c":[2,1]}');
const u=sanitizeUser({history:{'2026-11-01':[10,12],'bad':[1,1],'2026-11-02':'x','2026-11-03':[0,0],'2026-11-04':[6,4]}});
check('sanitize: clamps ok<=n, drops junk/empty days',JSON.stringify(u.history)==='{"2026-11-01":[10,10],"2026-11-04":[6,4]}',JSON.stringify(u.history));
// pruning to HISTORY_DAYS
state.user.history={};for(let i=130;i>=1;i--)state.user.history[dk(i)]=[1,1];
state.progress.z=mkDue();updateProgress('z',true);
check('prune: history capped near 120 days',Object.keys(state.user.history).length<=121,Object.keys(state.user.history).length+' keys');
console.log(ok?'ALL PASS':'SOME FAILED');process.exitCode=ok?0:1;
