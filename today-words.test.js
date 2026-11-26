const path=require('path');const ROOT=path.resolve(__dirname,'..');
const fs=require('fs');
const src=fs.readFileSync(path.join(ROOT,'app.js'),'utf8');
const cut=(a,b)=>{const i=src.indexOf(a);if(i<0)throw new Error('missing '+a);const j=src.indexOf(b,i+a.length);if(j<0)throw new Error('missing end '+b);return src.slice(i,j);};
const constNames=['DAY_MS','MASTERED_STABILITY','MASTERED_MIN_REPS','NEW_BOOK_SEEN_THRESHOLD','NEW_BOOK_SESSION_NEW_CAP','TODAY_MAX_DUE','TODAY_MAX_CARDS','WORDS_PAGE','KNOWN_STABILITY','LEECH_LAPSES','LEECH_MIN_REPS'];
const consts=constNames.map(n=>{const m=src.match(new RegExp('  const '+n+' = [^;]+;'));if(!m)throw new Error('const '+n);return m[0];}).join('\n');
const today=cut('  function nextNewWordsForToday','  function startToday()');
const todayStart=cut('  function startToday()','  /* ---- Màn hình Từ vựng');
const words=cut('  const foldText','  function startQuickStudy()');
const inter=cut('  function interleaveDueAndNew','  /** Rủi ro quên');
const isNew=cut('  function isNewBookMode()','  function learningStepsFor');
const newToday=cut('  function newCardsLearnedToday()','  function isInLearning');
const sanit=cut('  function sanitizeProgressMap','  function sanitizeStore') ;
global.window={};const all=[];const DATAunits=[];
for(let b=1;b<=1;b++){(0,eval)(fs.readFileSync(path.join(ROOT,'data-book'+b+'.js'),'utf8'));const d=window.VOCAB_BOOKS.book1;d.units.forEach(u=>{DATAunits.push(u);u.words.forEach(w=>all.push(w));});}
const env={state:{progress:{},user:{},settings:{}},lang:'vi',lim:15,newBook:null,dueList:[],startedFlash:null,toasts:[],saves:0,renders:0};
global.__env=env;global.__all=all;global.__units=DATAunits;
const code=`
const E=__env, allWords=__all, DATA={units:__units};
const state=E.state; const wordsById=new Map(allWords.map(w=>[w.id,w]));
${consts}
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const $$=()=>[]; const currentLang=()=>E.lang; const viOf=(w)=>E.lang==='en'?'':(w.vi||'');
const getProgress=(id)=>state.progress[id]||null;
const isMastered=(p)=>!!p&&p.stability>=MASTERED_STABILITY&&p.reps>=MASTERED_MIN_REPS;
const isLeech=(p)=>!!p&&(p.lapses||0)>=LEECH_LAPSES&&(p.reps||0)>=LEECH_MIN_REPS;
const isWeakWord=(p)=>!!p&&isLeech(p);
const isDue=(id)=>{const p=getProgress(id);return !!p&&p.nextReview<=Date.now();};
const startOfToday=()=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime();};
const dueWords=()=>E.dueList;
const effectiveNewCardLimit=()=>E.lim;
const save=()=>{E.saves++;}; const toast=(m)=>{E.toasts.push(m);}; const t=(k,v)=>k+(v?JSON.stringify(v):'');
const fmtNextInterval=(ms)=>Math.round(ms/DAY_MS)+'d'; const renderWords=()=>{E.renders++;};
const startFlashcard=(w,o)=>{E.startedFlash={words:w,opts:o};};
const byId=()=>({});
const app={wordsQuery:'',wordsFilter:'all',wordsShown:40};
const wordsSeenHack=null;
const isNewBookModeOverride=()=>E.newBook;
${newToday}
${isNew.replace('function isNewBookMode() {','function isNewBookModeReal() {')}
function isNewBookMode(){ return E.newBook===null?isNewBookModeReal():E.newBook; }
${inter}
${today}
${todayStart}
${words.replace('function renderWords(reset) {','function renderWordsReal(reset) {')}
${sanit}
globalThis.T={planToday,interleaveDueAndNew,filteredWords,wordStatusKey,markWordKnown,unmarkWordKnown,sanitizeProgressMap,isNewBookModeReal,newCardsLearnedToday,startToday,app,foldText};
`;
(0,eval)(code);
const {planToday,interleaveDueAndNew,filteredWords,wordStatusKey,markWordKnown,unmarkWordKnown,sanitizeProgressMap,isNewBookModeReal,newCardsLearnedToday,startToday,app,foldText}=T;
let ok=true;const check=(n,c,i='')=>{console.log((c?'PASS ':'FAIL ')+n+(i?' — '+i:''));if(!c)ok=false;};
const DM=86400000;
// A) fresh profile, new-book mode
env.newBook=true;env.lim=15;env.dueList=[];env.state.progress={};
let p=planToday();
check('A fresh: 0 due, 8 new (new-book cap), all from unit 1 in order',p.due.length===0&&p.neu.length===8&&p.neu.every((w,i)=>w.id===DATAunits[0].words[i].id),'neu='+p.neu.length+' min='+p.minutes);
check('A fresh: minutes estimate',p.minutes===4);
// B) many due, normal mode
env.newBook=false;env.lim=20;
const progAll={};all.slice(0,200).forEach((w,i)=>{progAll[w.id]={stability:5,reps:4,lapses:0,lastReview:Date.now()-5*DM,nextReview:Date.now()-DM,state:'review'};});
env.state.progress=progAll;env.dueList=all.slice(0,50);
p=planToday();
check('B 50 due: session capped at 30 due',p.due.length===30&&p.dueTotal===50);
check('B 50 due: new fills only the remaining room (40 total)',p.due.length+p.neu.length===40&&p.neu.length===10,'neu='+p.neu.length);
check('B: new words skip words that already have progress',p.neu.every(w=>!progAll[w.id]));
check('B: minutes estimate',p.minutes===10,'min='+p.minutes);
// C) quota exhausted + nothing due => done state
env.dueList=[];env.state.progress={};
// emulate 20 words learned today
for(let i=0;i<20;i++)env.state.progress[all[300+i].id]={stability:1,reps:1,lastReview:Date.now(),nextReview:Date.now()+60000,state:'learning'};
check('C: newCardsLearnedToday counts them',newCardsLearnedToday()===20);
p=planToday();check('C: quota used up -> nothing planned',p.due.length+p.neu.length===0);
env.startedFlash=null;env.toasts=[];startToday();check('C: startToday with nothing -> toast, no session',env.startedFlash===null&&env.toasts.length===1);
// D) interleave
env.newBook=false;const due=all.slice(0,6),neu=all.slice(100,103);
const mix=interleaveDueAndNew(due,neu);
check('D interleave: keeps every card exactly once',mix.length===9&&new Set(mix.map(w=>w.id)).size===9);
check('D interleave: pattern 2 due : 1 new',[mix[0],mix[1]].every(w=>due.includes(w))&&neu.includes(mix[2]));
// startToday wires session flags
env.state.progress={};env.newBook=true;env.dueList=[];env.lim=15;startToday();
check('startToday starts flashcards with today flag, no unit',env.startedFlash&&env.startedFlash.opts.today===true&&env.startedFlash.opts.unitId===null&&env.startedFlash.words.length===8);
// E) roll over into next unit
env.startedFlash=null;env.newBook=false;env.lim=50;env.state.progress={};
DATAunits[0].words.slice(0,18).forEach(w=>{env.state.progress[w.id]={stability:9,reps:2,lastReview:Date.now()-9*DM,nextReview:Date.now()+9*DM,state:'review'};});
p=planToday();
check('E: pulls remaining 2 words of unit 1 then continues into unit 2',p.neu[0].id===DATAunits[0].words[18].id&&p.neu[1].id===DATAunits[0].words[19].id&&p.neu[2].id===DATAunits[1].words[0].id,'neu='+p.neu.length);
// F) words screen
env.state.progress={};env.lang='vi';
const wv=all.find(w=>w.vi&&/[ăâđêôơưáàảãạéèẻẽẹíìỉĩịóòỏõọúùủũụýỳỷỹỵ]/i.test(w.vi));
app.wordsQuery=foldText(wv.vi).slice(0,5);app.wordsFilter='all';
check('F search: Vietnamese meaning matches without diacritics (vi UI)',filteredWords().some(w=>w.id===wv.id),'q='+app.wordsQuery+' word='+wv.word);
env.lang='en';check('F search: Vietnamese text not searched in EN UI (consistent with hidden text)',!filteredWords().some(w=>w.id===wv.id&&!(w.word+w.definition).toLowerCase().includes(app.wordsQuery)));
app.wordsQuery=wv.word.toUpperCase();check('F search: case-insensitive English word',filteredWords().some(w=>w.id===wv.id));
app.wordsQuery='';
env.state.progress={};env.state.progress[all[0].id]={stability:30,reps:5,lapses:0,lastReview:Date.now(),nextReview:Date.now()+DM,state:'review'};
env.state.progress[all[1].id]={stability:1,reps:1,lapses:0,lastReview:Date.now(),nextReview:Date.now(),state:'learning'};
env.state.progress[all[2].id]={stability:6,reps:3,lapses:0,lastReview:Date.now(),nextReview:Date.now(),state:'review'};
const cnt=(f)=>{app.wordsFilter=f;return filteredWords().length;};
check('F filters: mastered=1, learning=1, review=1, new=rest, all=total',cnt('mastered')===1&&cnt('learning')===1&&cnt('review')===1&&cnt('new')===all.length-3&&cnt('all')===all.length);
// G) known
env.state.progress={};env.saves=0;env.toasts=[];
const id=all[5].id;markWordKnown(id);const k=env.state.progress[id];
check('G known: entry created, not yet counted as mastered',!!k&&k.known>0&&k.reps===2&&k.stability===21&&!(k.stability>=21&&k.reps>=3));
check('G known: re-check scheduled 7–28 days out',k.nextReview-Date.now()>=6.9*DM&&k.nextReview-Date.now()<=28.1*DM);
check('G known: saved once + toast',env.saves===1&&env.toasts.length===1);
markWordKnown(id);check('G known: marking twice is a no-op',env.saves===1);
unmarkWordKnown(id);check('G undo: removes entry when not reviewed since',!env.state.progress[id]);
markWordKnown(id);env.state.progress[id].lastReview+=1000; unmarkWordKnown(id);check('G undo: refused once reviewed after marking',!!env.state.progress[id]);
// spread of re-check dates for 300 known words (avoid a due spike)
env.state.progress={};all.slice(0,300).forEach(w=>markWordKnown(w.id));
const buckets={};Object.values(env.state.progress).forEach(q=>{const d=Math.floor((q.nextReview-Date.now())/DM/7);buckets[d]=(buckets[d]||0)+1;});
check('G spread: 300 known words spread over several weeks, no single week > 45%',Math.max(...Object.values(buckets))/300<0.45,JSON.stringify(buckets));
check('G known words do not leave new-book mode',isNewBookModeReal()===true);
check('G known words are not counted as "new cards learned today"',newCardsLearnedToday()===0);
// H) sanitize
const raw={'1-1':{stability:21,difficulty:4,lastReview:5,nextReview:6,state:'review',reps:2,lapses:0,correctStreak:2,learningStep:0,known:123456},'1-2':{stability:21,difficulty:4,lastReview:5,nextReview:6,state:'review',reps:2,known:'yes'}};
const s2=sanitizeProgressMap(raw);
check('H sanitize: valid known timestamp preserved, junk dropped',s2['1-1'].known===123456&&s2['1-2'].known===undefined);
console.log(ok?'ALL PASS':'SOME FAILED');process.exitCode=ok?0:1;
