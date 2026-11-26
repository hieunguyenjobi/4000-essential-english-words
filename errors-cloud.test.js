// Thông tin lỗi trong nhật ký, cặp từ hay nhầm → đáp án nhiễu, và chặn kích thước đồng bộ cloud.
const { read, cut, fnText, loadBooks } = require('./helpers');
const src = read('app.js');
let ok = true;
const check = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); if (!c) ok = false; };
const engineSrc = cut(src, '  const REVLOG_CHUNK', '  // Lưu có hoãn');
const FAKE_IDB = `
  const idbGetKey = async (k) => (db.map.has(k) ? JSON.parse(JSON.stringify(db.map.get(k))) : null);
  const idbSetKey = async (k, v) => { db.map.set(k, JSON.parse(JSON.stringify(v))); };
  const idbDelKey = async (k) => { db.map.delete(k); };
  const setTimeout = () => 0;`;
function engine(db, storeObj, book) {
  return new Function('db', 'store', 'loadedBookId', FAKE_IDB + engineSrc + `
    return { logReview, flushRevlog, revlogInit, revlogReadAll, revlogRemoveProfile, revlogClear, confusionWeight, confusionBuild, choiceDetail, revlogErrorSummary };`)(db, storeObj, book);
}
const books = loadBooks();

(async () => {
  const db = { map: new Map() }, S = { activeProfileId: 'p1' };
  const E = engine(db, S, 'book1');
  // 1) log detail merge
  E.logReview({ t: 1, p: 'p1', b: 'book1', w: '1-1', r: 1, s: 2, e: 2, d: 3000, q: 'w2d' }, { x: 'wrong', c: '1-2' }, 2);
  E.logReview({ t: 2, p: 'p1', b: 'book1', w: '1-1', r: 3, s: 2, e: 2, d: 3000, q: 'w2d' });
  const all = await E.revlogReadAll();
  check('log: error detail and hint count merged only into the entry that has them', all[0].x === 'wrong' && all[0].c === '1-2' && all[0].h === 2 && all[1].x === undefined && all[1].h === undefined);
  // 2) confusion weights
  E.logReview({ t: 3, p: 'p1', b: 'book1', w: '1-1', r: 1, s: 2, e: 2, d: 0, q: 'd2w' }, { x: 'wrong', c: '1-2' });
  check('confusion: direct confusions count fully, reverse direction counts half, capped at 2', E.confusionWeight('1-1', '1-2') === 2 && E.confusionWeight('1-2', '1-1') === 1);
  check('confusion: unrelated pair has weight 0', E.confusionWeight('1-1', '1-9') === 0);
  S.activeProfileId = 'p2'; check('confusion: scoped per profile', E.confusionWeight('1-1', '1-2') === 0); S.activeProfileId = 'p1';
  const E2 = engine(db, S, 'book2'); check('confusion: scoped per book', E2.confusionWeight('1-1', '1-2') === 0);
  // 3) persisted -> rebuilt after restart
  await E.flushRevlog();
  const R = engine(db, S, 'book1'); await R.revlogInit();
  check('confusion: index is rebuilt from the persisted log after a restart', R.confusionWeight('1-1', '1-2') === 2);
  await R.revlogRemoveProfile('p1'); check('confusion: removing a profile’s log clears its confusions', R.confusionWeight('1-1', '1-2') === 0);
  R.logReview({ t: 9, p: 'p1', b: 'book1', w: '1-1', r: 1, s: 2, e: 1, d: 0, q: 'w2d' }, { x: 'wrong', c: '1-3' }); await R.flushRevlog();
  await R.revlogClear(); check('confusion: clearing the log clears the index', R.confusionWeight('1-1', '1-3') === 0);
  // 4) choiceDetail
  const q = { word: { id: 'A' } };
  const d1 = E.choiceDetail(q, { text: 'bird', word: { id: 'B' } }), d2 = E.choiceDetail(q, { text: 'x'.repeat(50), word: { id: 'A' } });
  check('choiceDetail: picking another word records which one; picking a wrong form records the text (≤30 chars)', d1.x === 'wrong' && d1.c === 'B' && d2.x === 'form' && d2.a.length === 30 && d2.c === undefined);
  // 5) summary
  const sum = E.revlogErrorSummary([
    { p: 'p1', q: 'w2d', x: 'wrong', c: 'B', w: 'A' }, { p: 'p1', q: 'w2d', x: 'wrong', c: 'B', w: 'A' }, { p: 'p1', q: 't_vi', x: 'spell', a: 'cat', w: 'C' },
    { p: 'p1', q: 'w2d', w: 'D' }, { p: 'p2', q: 'w2d', x: 'wrong', c: 'Z', w: 'Y' }], 'p1');
  check('summary: totals, by type, by question type, top confusions (profile filtered)', sum.total === 4 && sum.wrong === 3 && sum.byType.wrong === 2 && sum.byType.spell === 1 && sum.byQtype.w2d.n === 3 && sum.byQtype.w2d.wrong === 2 && sum.topConfusions[0].w === 'A' && sum.topConfusions[0].c === 'B' && sum.topConfusions[0].n === 2, JSON.stringify(sum.topConfusions));

  // 6) confusion-aware distractors on real data
  const allWords = books[0].units.flatMap((u) => u.words.map((w) => ({ ...w, unitId: u.id })));
  const edSrc = fnText(src, 'function editDistance'), pdSrc = fnText(src, 'function rankDistractors') + '\n' + fnText(src, 'function pickDistractors');
  const mkPick = (ddb, st, bk) => new Function('db', 'store', 'loadedBookId', 'allWords', FAKE_IDB + engineSrc + `
    const getProgress = () => null; ${edSrc}\n${pdSrc}
    return { pickDistractors, logReview, confusionWeight };`)(ddb, st, bk, allWords);
  const P = mkPick({ map: new Map() }, { activeProfileId: 'p1' }, 'book1');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pairs = []; while (pairs.length < 300) { const w = allWords[Math.floor(rnd() * allWords.length)]; const cands = allWords.filter((x) => x.id !== w.id && x.pos === w.pos); if (cands.length < 5) continue; pairs.push([w, cands[Math.floor(rnd() * cands.length)]]); }
  const base = pairs.filter(([w, o]) => P.pickDistractors(w).some((d) => d.id === o.id)).length;
  pairs.forEach(([w, o]) => P.logReview({ t: 1, p: 'p1', b: 'book1', w: w.id, r: 1, s: 2, e: 1, d: 0, q: 'w2d' }, { x: 'wrong', c: o.id }));
  const after = pairs.filter(([w, o]) => P.pickDistractors(w).some((d) => d.id === o.id)).length;
  check('distractors: a word the learner confused with the target is shown far more often afterwards', after / pairs.length >= 0.95 && base / pairs.length < 0.15, 'before ' + (100 * base / pairs.length).toFixed(0) + '% → after ' + (100 * after / pairs.length).toFixed(0) + '%');
  const w0 = allWords[3], sameP = allWords.filter((x) => x.pos === w0.pos && x.id !== w0.id), o1 = sameP[7], o2 = sameP[90], P2 = mkPick({ map: new Map() }, { activeProfileId: 'p1' }, 'book1');
  [o1, o2].forEach((o) => P2.logReview({ t: 1, p: 'p1', b: 'book1', w: w0.id, r: 1, s: 2, e: 1, d: 0, q: 'w2d' }, { x: 'wrong', c: o.id }));
  const picked = P2.pickDistractors(w0).map((d) => d.id);
  check('distractors: two different confusions can both appear; always 3 distinct options, never the target', picked.includes(o1.id) && picked.includes(o2.id) && new Set(picked).size === 3 && !picked.includes(w0.id));
  { const Pg = mkPick({ map: new Map() }, { activeProfileId: 'p1' }, 'book1'); const odd = allWords.filter((x) => x.pos !== w0.pos && x.unitId !== w0.unitId)[5];
    for (let k = 0; k < 2; k++) Pg.logReview({ t: 1, p: 'p1', b: 'book1', w: w0.id, r: 1, s: 2, e: 1, d: 0, q: 'w2d' }, { x: 'wrong', c: odd.id });
    let always = true; for (let k = 0; k < 200; k++) if (!Pg.pickDistractors(w0).some((d) => d.id === odd.id)) always = false;
    check('distractors: a word confused twice is ALWAYS offered, even if it looks unrelated (200 draws)', always); }
  const P3 = mkPick({ map: new Map() }, { activeProfileId: 'other' }, 'book1'); P3.logReview({ t: 1, p: 'p1', b: 'book1', w: w0.id, r: 1, s: 2, e: 1, d: 0, q: 'w2d' }, { x: 'wrong', c: o1.id });
  check('distractors: another profile’s confusions have no effect', P3.confusionWeight(w0.id, o1.id) === 0);

  // 7) gradeTyped error types
  const gSrc = fnText(src, 'function gradeTyped'), nU = src.match(/  const normUS = .*\n/)[0], nA = src.match(/  const normalizeAnswer = [\s\S]*?\n(?=  \S|\n)/)[0];
  const grade = new Function('t', nU + nA + fnText(src, 'function editDistance') + gSrc + '; return gradeTyped;')((k, v) => k);
  const tq = { answer: 'agreed', word: { word: 'agree', forms: ['agreed', 'agrees', 'agree'] } };
  const g = (v) => grade(tq, v);
  check('gradeTyped: exact is correct; UK/US spelling variant is correct', g('agreed').correct === true && grade({ answer: 'color', word: { word: 'color', forms: [] } }, 'colour').correct === true);
  check('gradeTyped: a different valid form → err "form" (Hard, no lapse)', g('agrees').correct === false && g('agrees').typo === true && g('agrees').err === 'form');
  check('gradeTyped: one-letter slip → err "spell"', g('agreec').err === 'spell' && g('agreec').typo === true);
  check('gradeTyped: unrelated answer → no typo flag (a real miss)', g('banana').correct === false && !g('banana').typo && g('banana').err === undefined);

  // 8) cloud size guard
  const cloudSrc = new Function('cloudCtx', `
    const { cloud, calls } = cloudCtx;
    ${cut(src, '  const CLOUD_WARN_BYTES', '  function buildCloudPayload')}
    const cloudDocRef = () => ({}), flushSave = () => {}, updateCloudUI = () => {}, adoptMergedStore = () => {}, mergeCloudStore = (a) => a;
    const store = {}, toast = (m, k) => calls.toasts.push(k), t = (k) => k, cloudErrorMessage = (e) => e.code || 'x';
    const buildCloudPayload = () => cloudCtx.payload; const localStorage = { setItem() {} };
    ${fnText(src, 'async function cloudSync')}
    return { cloudSync, cloudPayloadBytes, cloudSizeLevel, CLOUD_MAX_BYTES, CLOUD_WARN_BYTES };`);
  const ctx = { cloud: { ready: true, user: { uid: 'u' }, _getDoc: async () => ({ exists: () => false }), _setDoc: async () => { ctx.calls.sets++; } }, calls: { sets: 0, toasts: [] }, payload: { profiles: { a: 'x' } } };
  const C = cloudSrc(ctx);
  check('cloud: size levels use 700 KB / 900 KB thresholds', C.cloudSizeLevel(600 * 1024) === 'ok' && C.cloudSizeLevel(750 * 1024) === 'warn' && C.cloudSizeLevel(901 * 1024) === 'toobig');
  check('cloud: bytes are UTF-8 bytes, not characters', C.cloudPayloadBytes({ n: 'đ' }) === JSON.stringify({ n: 'đ' }).length + 1);
  await C.cloudSync({ silent: false });
  check('cloud: small payload is pushed and clears any previous error', ctx.calls.sets === 1 && ctx.cloud.lastErr === null && ctx.cloud.lastBytes > 0);
  ctx.payload = { blob: 'x'.repeat(950 * 1024) };
  const toastsBefore = ctx.calls.toasts.length;
  await C.cloudSync({ silent: true });
  check('cloud: oversized payload is NOT sent (silent mode) but the error is remembered for the settings screen', ctx.calls.sets === 1 && ctx.cloud.lastErr && ctx.cloud.lastErr.code === 'toobig' && ctx.calls.toasts.length === toastsBefore);
  await C.cloudSync({ silent: false });
  check('cloud: oversized payload in manual sync shows an error toast and still does not send', ctx.calls.sets === 1 && ctx.calls.toasts.length === toastsBefore + 1 && ctx.calls.toasts[ctx.calls.toasts.length - 1] === 'error');
  ctx.payload = { blob: 'x'.repeat(750 * 1024) };
  await C.cloudSync({ silent: true });
  check('cloud: warn-level payload is still pushed (only a warning)', ctx.calls.sets === 2 && ctx.cloud.lastErr === null && C.cloudSizeLevel(ctx.cloud.lastBytes) === 'warn');
  // thực tế: một hồ sơ học đủ 3.600 từ có vượt không?
  const now = Date.now(); const prog = {};
  for (let i = 0; i < 3600; i++) prog['1-' + i] = { difficulty: 5.2, stability: 12.3, lastReview: now, nextReview: now + 864e5 * 5, state: 'review', learningStep: 0, reps: 6, lapses: 1, correctStreak: 3, leech: false };
  const one = { profiles: { p: { books: { all: { progress: prog } } } } }, two = { profiles: { p: { books: { all: { progress: prog } } }, q: { books: { all: { progress: prog } } } } };
  check('capacity: one fully-learned profile fits; two fully-learned profiles exceed the limit (guard is needed)', C.cloudSizeLevel(C.cloudPayloadBytes(one)) !== 'toobig' && C.cloudSizeLevel(C.cloudPayloadBytes(two)) === 'toobig', Math.round(C.cloudPayloadBytes(one) / 1024) + ' KB vs ' + Math.round(C.cloudPayloadBytes(two) / 1024) + ' KB');

  // 9) updateProgress -> nhật ký: thông tin lỗi, gợi ý, thời gian, dạng câu đi hết đường
  {
    const body = src.slice(src.indexOf('  function getProgress(id)'), src.indexOf('  /** Sắp xếp ưu tiên: learning'));
    const consts = src.slice(src.indexOf('const DAY_MS'), src.indexOf('const XP = {'));
    global.state = { progress: {}, settings: { retention: 0.9, fsrsWeights: null }, user: { history: {} } };
    global.wordsById = new Map(); global.__elog = [];
    const prelude = `
      const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
      const endOfToday=()=>{const d=new Date();d.setHours(23,59,59,999);return d.getTime();};
      const startOfToday=()=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime();};
      const pad2=(n)=>String(n).padStart(2,'0'); const dateKey=(d=new Date())=>d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
      const countMastered=()=>0, save=()=>{}, checkUnitComplete=()=>{}, currentLang=()=>'vi', byId=()=>null;
      const store={activeProfileId:'pX'}; const loadedBookId='bookZ'; const HISTORY_DAYS=120;
      const logReview=(e,d,h)=>{ if(d)Object.assign(e,d); if(h>0)e.h=h; globalThis.__elog.push(e); };`;
    (0, eval)(prelude + consts + body + ';globalThis.U={updateProgress};');
    const DM = 86400000, mk = () => ({ difficulty: 5, stability: 10, lastReview: Date.now() - 4 * DM, nextReview: Date.now() - DM, state: 'review', reps: 5, lapses: 0 });
    state.progress.a = mk(); U.updateProgress('a', false, false, null, { qtype: 'w2d', duration: 6100, detail: { x: 'wrong', c: 'B' }, hints: 1 });
    state.progress.b = mk(); U.updateProgress('b', true, false, null, { qtype: 'cloze', duration: 4000 });
    const [la, lb] = global.__elog;
    check('updateProgress → log: wrong answer carries error type, confused word, hint count, duration and question type', la.x === 'wrong' && la.c === 'B' && la.h === 1 && la.d === 6100 && la.q === 'w2d' && la.r === 1);
    check('updateProgress → log: a correct answer carries no error fields', lb.x === undefined && lb.c === undefined && lb.a === undefined && lb.h === undefined && lb.r >= 3);
  }
  // 10) các hàm xử lý đáp án phải truyền thông tin lỗi cho resolveQuestion (chốt chặn hồi quy giao diện)
  {
    const calls = { answerQuiz: /resolveQuestion\([^;]*detail/, submitTyped: /resolveQuestion\([^;]*detail/, submitOrder: /resolveQuestion\([^;]*detail/, selfGradeWrite: /detail: \{ x: 'use' \}/ };
    const names = { answerQuiz: 'function answerQuiz', submitTyped: src.includes('function submitTyped') ? 'function submitTyped' : 'function submitType', submitOrder: 'function submitOrder', selfGradeWrite: 'function selfGradeWrite' };
    const bad = Object.keys(calls).filter((k) => !calls[k].test(fnText(src, names[k])));
    check('answer handlers (choice, typed, order, write) pass error detail to resolveQuestion', bad.length === 0, bad.join(','));
    const rq = fnText(src, 'function resolveQuestion');
    check('resolveQuestion forwards detail (only for wrong answers) and hint count to updateProgress', /uopts\.detail = detail/.test(rq) && /!correct/.test(rq.slice(rq.indexOf('detail &&'), rq.indexOf('detail &&') + 30)) && /uopts\.hints = q\.hintsUsed/.test(rq));
  }
  console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exitCode = ok ? 0 : 1;
})();
