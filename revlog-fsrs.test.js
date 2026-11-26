// Nhật ký ôn tập (chunk, xoay vòng, khởi động lại, ghi đồng thời, CSV, xóa theo hồ sơ) + tham số FSRS tùy chỉnh.
const { read, cut } = require('./helpers');
const src = read('app.js');
let ok = true;
const check = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); if (!c) ok = false; };
const tick = () => new Promise((r) => setImmediate(r));

// ---------- engine nhật ký với IndexedDB giả (có độ trễ để lộ lỗi chạy đồng thời) ----------
const engineSrc = cut(src, '  const REVLOG_CHUNK', '  // Lưu có hoãn');
function makeEngine(db, storeObj) {
  const pending = [];
  const api = new Function('db', 'pending', 'storeObj', `
    const store = storeObj;
    const idbGetKey = async (k) => { await new Promise((r) => setImmediate(r)); db.reads++; return db.map.has(k) ? JSON.parse(JSON.stringify(db.map.get(k))) : null; };
    const idbSetKey = async (k, v) => { if (db.onSet) db.onSet(k); if (db.failWrites > 0) { db.failWrites--; await new Promise((r) => setImmediate(r)); throw new Error('quota'); } await new Promise((r) => setImmediate(r)); db.writes.push(k); db.map.set(k, JSON.parse(JSON.stringify(v))); };
    const idbDelKey = async (k) => { await new Promise((r) => setImmediate(r)); db.map.delete(k); };
    const setTimeout = (fn) => { pending.push(fn); return pending.length; };
    ${engineSrc}
    return { revlog, revlogInit, logReview, flushRevlog, revlogReadAll, revlogStats, revlogRemoveProfile, revlogClear, revlogToCsv, parseWeightsText, validFsrsWeights, REVLOG_CHUNK, REVLOG_MAX_CHUNKS };
  `)(db, pending, storeObj || { activeProfileId: 'p1' });
  api.drain = async () => { for (let i = 0; i < 50; i++) { await api.flushRevlog(); while (pending.length) await pending.shift()(); await tick(); if (!api.revlog.dirty && !api.revlog.busy) return; } };
  return api;
}
const newDb = () => ({ map: new Map(), writes: [], reads: 0 });
const entry = (i, p = 'p1', b = 'book1') => ({ t: 1000 + i, p, b, w: 'w' + (i % 50), r: 3, s: 2, e: 1.5, d: 4000, q: 'cloze', i });

(async () => {
  // 1) chunk integrity
  { const db = newDb(), E = makeEngine(db); await E.revlogInit();
    for (let i = 0; i < 1230; i++) { E.logReview(entry(i)); if (i % 50 === 49) await E.flushRevlog(); }
    await E.drain();
    const all = await E.revlogReadAll();
    check('chunks: 1230 entries read back complete and in order', all.length === 1230 && all.every((e, i) => e.i === i), String(all.length));
    check('chunks: two full chunks of 500 + a partial tail of 230', db.map.get('revlog:0').length === 500 && db.map.get('revlog:1').length === 500 && db.map.get('revlog:2').length === 230);
  }
  // 2) only the tail chunk + meta are rewritten (old chunks untouched)
  { const db = newDb(), E = makeEngine(db); await E.revlogInit();
    for (let i = 0; i < 520; i++) E.logReview(entry(i)); await E.drain();            // tạo 1 chunk đầy
    db.writes.length = 0;
    for (let f = 0; f < 10; f++) { for (let j = 0; j < 5; j++) E.logReview(entry(1000 + f * 5 + j)); await E.flushRevlog(); }
    await E.drain();
    check('write cost: later flushes only rewrite the tail chunk and meta', db.writes.every((k) => k === 'revlog:1' || k === 'revlog:meta'), [...new Set(db.writes)].join(','));
  }
  // 3) eviction keeps ~20k newest
  { const db = newDb(), E = makeEngine(db); await E.revlogInit();
    for (let i = 0; i < 21000; i++) { E.logReview(entry(i)); if (i % 700 === 699) await E.flushRevlog(); }
    await E.drain();
    const all = await E.revlogReadAll(); const chunkKeys = [...db.map.keys()].filter((k) => k !== 'revlog:meta');
    check('eviction: at most 40 chunks kept', chunkKeys.length <= 40, chunkKeys.length + ' chunks');
    check('eviction: oldest dropped, newest kept, ~20k remain', all.length >= 19500 && all.length <= 20500 && all[all.length - 1].i === 20999 && all[0].i > 0, 'len=' + all.length + ' firstI=' + all[0].i);
    check('eviction: remaining entries are contiguous and ordered', all.every((e, k) => k === 0 || e.i === all[k - 1].i + 1));
  }
  // 4) restart: tail restored, no duplicates, nothing lost
  { const db = newDb(); const A = makeEngine(db); await A.revlogInit();
    for (let i = 0; i < 730; i++) A.logReview(entry(i)); await A.drain();
    const B = makeEngine(db); await B.revlogInit();
    check('restart: previous entries restored', (await B.revlogReadAll()).length === 730);
    for (let i = 730; i < 830; i++) B.logReview(entry(i)); await B.drain();
    const C = makeEngine(db); await C.revlogInit(); const all = await C.revlogReadAll();
    check('restart: continues appending with no loss or duplicates', all.length === 830 && all.every((e, i) => e.i === i), String(all.length));
  }
  // 5) entries logged while a flush is in flight are never lost
  { const db = newDb(), E = makeEngine(db); await E.revlogInit();
    for (let i = 0; i < 620; i++) E.logReview(entry(i));
    const inflight = E.flushRevlog();                       // đang ghi dở (có nhiều await)
    for (let i = 620; i < 700; i++) E.logReview(entry(i));  // log thêm trong lúc đó
    await tick(); for (let i = 700; i < 760; i++) E.logReview(entry(i));
    await inflight; await E.drain();
    const F = makeEngine(db); await F.revlogInit(); const all = await F.revlogReadAll();
    check('concurrency: all 760 entries persisted after overlapping flushes', all.length === 760 && all.every((e, i) => e.i === i), String(all.length));
  }
  // 5b) một lượt ôn xảy ra đúng lúc đang ghi meta (bước cuối của flush) vẫn phải được lưu ở lần flush kế tiếp
  { const db = newDb(), E = makeEngine(db); await E.revlogInit();
    for (let i = 0; i < 30; i++) E.logReview(entry(i));
    let fired = false;
    db.onSet = (k) => { if (k === 'revlog:meta' && !fired) { fired = true; for (let i = 30; i < 33; i++) E.logReview(entry(i)); } };
    await E.flushRevlog(); await E.drain(); db.onSet = null;
    const F = makeEngine(db); await F.revlogInit(); const all = await F.revlogReadAll();
    check('concurrency: reviews logged during the final meta write are not stranded', fired && all.length === 33 && all.every((e, i) => e.i === i), 'fired=' + fired + ' len=' + all.length);
  }
  // 5c) ghi IndexedDB thất bại (đầy bộ nhớ, tab bị đóng giữa chừng…): không mất dòng nào, tự thử lại
  { const db = newDb(), E = makeEngine(db); await E.revlogInit();
    for (let i = 0; i < 12; i++) E.logReview(entry(i));
    db.failWrites = 2; await E.flushRevlog();
    check('failure: entries stay in memory and the flush is marked for retry', E.revlog.tail.length === 12 && E.revlog.dirty === true);
    await E.drain();
    const F = makeEngine(db); await F.revlogInit(); const all = await F.revlogReadAll();
    check('failure: retry succeeds later and every entry is persisted', all.length === 12 && all.every((e, i) => e.i === i), String(all.length));
  }
  // 6) log before init completes is merged, not overwritten
  { const db = newDb(), seed = makeEngine(db); await seed.revlogInit(); for (let i = 0; i < 40; i++) seed.logReview(entry(i)); await seed.drain();
    const E = makeEngine(db); E.logReview(entry(100)); E.logReview(entry(101)); await E.revlogInit(); await E.drain();
    const all = await E.revlogReadAll();
    check('init race: reviews logged before init finishes are kept', all.length === 42 && all[40].i === 100 && all[41].i === 101, String(all.length));
  }
  // 7) CSV
  { const E = makeEngine(newDb());
    const rows = [entry(5, 'p1', 'book1'), entry(2, 'p1', 'book1'), entry(3, 'p2', 'book1'), { ...entry(4, 'p1', 'book2'), w: 'w2' }, { ...entry(6, 'p1', 'book1'), d: 0, q: '' }];
    rows[0].w = 'w2'; rows[1].w = 'w2'; rows[4].w = 'w9';
    const csv = E.revlogToCsv(rows, 'p1'); const lines = csv.trim().split('\n');
    check('csv: header + only the active profile rows', lines[0] === 'card_id,review_time,review_rating,review_state,review_duration,elapsed_days,question_type' && lines.length === 5);
    const cols = lines.slice(1).map((l) => l.split(','));
    check('csv: rows sorted by time ascending', cols.every((c, i) => i === 0 || +c[1] >= +cols[i - 1][1]));
    // sau khi sắp xếp theo thời gian: (book1,w2)@1002 → (book2,w2)@1004 → (book1,w2)@1005 → (book1,w9)@1006
    check('csv: same card keeps the same integer id; same word in another book or another word gets a new id', cols[0][0] === cols[2][0] && cols[1][0] !== cols[0][0] && cols[3][0] !== cols[0][0] && new Set(cols.map((c) => c[0])).size === 3 && cols.every((c) => /^\d+$/.test(c[0])), cols.map((c) => c[0]).join(','));
    check('csv: missing duration/question type exported as 0/empty', cols[cols.length - 1][4] === '0' && cols[cols.length - 1][6] === '');
  }
  // 8) remove profile / clear
  { const db = newDb(), E = makeEngine(db); await E.revlogInit();
    for (let i = 0; i < 1200; i++) E.logReview(entry(i, i % 2 ? 'p2' : 'p1')); await E.drain();
    await E.revlogRemoveProfile('p2'); const all = await E.revlogReadAll();
    check('remove profile: only that profile’s reviews are removed (across chunks)', all.length === 600 && all.every((e) => e.p === 'p1'), String(all.length));
    const st = await E.revlogStats('p1'); check('stats: counts per profile', st.mine === 600 && st.all === 600);
    await E.revlogClear(); E.logReview(entry(1)); await E.drain();
    const F = makeEngine(db); await F.revlogInit();
    check('clear: log is emptied and keeps working afterwards', (await F.revlogReadAll()).length === 1 && ![...db.map.keys()].includes('revlog:5'));
  }
  // 9) weights validation
  { const E = makeEngine(newDb()); const defaults = (src.match(/const FSRS_W = \[([^\]]+)\]/) || [])[1];
    const parse = (t) => E.validFsrsWeights(E.parseWeightsText(t));
    check('weights: the built-in default set is accepted', !!parse(defaults) && parse(defaults).length === 19);
    check('weights: JSON-style / spaced / scientific notation accepted', !!parse('[' + defaults.split(',').join(', ') + ']') && !!parse(defaults.split(',').join(' ')) && !!parse(Array(19).fill('1e-1').map((x, i) => (i < 4 ? '2.5' : x)).join(',')));
    const nums = defaults.split(',');
    check('weights: 17 (FSRS-4.5) or 21 (FSRS-6) numbers rejected', parse(nums.slice(0, 17).join(',')) === null && parse(nums.concat(['0.5', '0.5']).join(',')) === null);
    check('weights: garbage, absurd magnitude, non-positive initial stability rejected', parse('abc') === null && parse(nums.map((x, i) => (i === 7 ? '1e9' : x)).join(',')) === null && parse(nums.map((x, i) => (i === 0 ? '0' : x)).join(',')) === null && parse(nums.map((x, i) => (i === 2 ? '-3' : x)).join(',')) === null);
  }
  // 10) custom weights drive the scheduler; default unchanged; 11) logging from updateProgress
  {
    const body = src.slice(src.indexOf('  function getProgress(id)'), src.indexOf('  /** Sắp xếp ưu tiên: learning'));
    const consts = src.slice(src.indexOf('const DAY_MS'), src.indexOf('const XP = {'));
    global.state = { progress: {}, settings: { retention: 0.9, fsrsWeights: null }, user: { history: {} } };
    global.wordsById = new Map(); global.__log = [];
    const prelude = `
      const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
      const endOfToday=()=>{const d=new Date();d.setHours(23,59,59,999);return d.getTime();};
      const startOfToday=()=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime();};
      const pad2=(n)=>String(n).padStart(2,'0'); const dateKey=(d=new Date())=>d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
      const countMastered=()=>0, save=()=>{}, checkUnitComplete=()=>{}, currentLang=()=>'vi', byId=()=>null;
      const store={activeProfileId:'pX'}; const loadedBookId='bookZ'; const logReview=(e)=>{globalThis.__log.push(e);};
      const HISTORY_DAYS=120;`;
    (0, eval)(prelude + consts + body + ';globalThis.T={updateProgress,computeSchedule,fsrsW};');
    const { updateProgress, computeSchedule } = T;
    const defW = state.settings.fsrsWeights; const s0 = computeSchedule(null, 3, Date.now(), {}).p.stability;
    const defaults = src.match(/const FSRS_W = \[([^\]]+)\]/)[1].split(',').map(Number);
    check('fsrs: default weights give the documented initial stability for Good', Math.abs(s0 - defaults[2]) < 1e-9, String(s0));
    state.settings.fsrsWeights = defaults.map((x, i) => (i === 2 ? 7.7 : x));
    check('fsrs: custom weights change the schedule (initial Good stability = custom w[2])', Math.abs(computeSchedule(null, 3, Date.now(), {}).p.stability - 7.7) < 1e-9);
    state.settings.fsrsWeights = null;
    check('fsrs: clearing custom weights restores the defaults', Math.abs(computeSchedule(null, 3, Date.now(), {}).p.stability - defaults[2]) < 1e-9);

    const DM = 86400000;
    global.__log.length = 0; state.progress = {};
    updateProgress('n1', true, false, 3, { qtype: 'fc', duration: 5200 });                      // thẻ mới, flashcard tự chấm
    state.progress.r1 = { difficulty: 5, stability: 10, lastReview: Date.now() - 3 * DM, nextReview: Date.now() - DM, state: 'review', reps: 5, lapses: 0 };
    updateProgress('r1', true, false, null, { qtype: 'cloze', duration: 8100 });
    state.progress.l1 = { difficulty: 5, stability: 1, lastReview: Date.now() - 60000, nextReview: Date.now() - 1000, state: 'learning', learningStep: 0, reps: 1, lapses: 0 };
    updateProgress('l1', true, false, null, {});
    state.progress.x1 = { difficulty: 6, stability: 2, lastReview: Date.now() - 30000, nextReview: Date.now() - 1000, state: 'relearning', learningStep: 0, reps: 4, lapses: 1 };
    updateProgress('x1', true, false, null, {});
    state.progress.p1 = { difficulty: 5, stability: 10, lastReview: Date.now(), nextReview: Date.now() + 30 * DM, state: 'review', reps: 5, lapses: 0 };
    updateProgress('p1', true, false, null, { qtype: 'cloze' });                                  // chưa đến hạn: luyện thêm
    const L = global.__log;
    check('log: applied reviews are logged, practice-only is not (4 entries)', L.length === 4 && !L.some((e) => e.w === 'p1'), String(L.length));
    check('log: new card logged with state 0, elapsed 0, flashcard type and duration', L[0].s === 0 && L[0].e === 0 && L[0].q === 'fc' && L[0].d === 5200 && L[0].r === 3 && L[0].p === 'pX' && L[0].b === 'bookZ');
    check('log: review card state 2 with elapsed ≈ 3 days and quiz type', L[1].s === 2 && Math.abs(L[1].e - 3) < 0.01 && L[1].q === 'cloze' && L[1].d === 8100);
    check('log: learning → state 1, relearning → state 3, unknown duration → 0', L[2].s === 1 && L[3].s === 3 && L[2].d === 0);
  }
  // 12) privacy / separation: the review log never touches the synced store
  { // lấy thân hàm bằng cách đếm ngoặc nhọn (không dựa vào hàm kế tiếp)
    const fnText = (header) => { const i = src.indexOf(header); if (i < 0) throw new Error('Không tìm thấy hàm: ' + header); let k = src.indexOf('{', src.indexOf(')', i)); let depth = 0, j = k; for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (depth === 0) break; } } return src.slice(i, j + 1); };
    const wsis = fnText('function writeStateIntoStore'), sync = fnText('async function cloudSync'), push = fnText('function cloudPush'), merge = fnText('function mergeCloudStore');
    check('privacy: extracted function bodies are plausible (guards the check itself)', wsis.length > 80 && sync.length > 200 && merge.length > 200, [wsis.length, sync.length, push.length, merge.length].join('/'));
    check('privacy: store snapshot and cloud sync code never reference the review log', ![wsis, sync, push, merge].some((t) => /revlog/i.test(t)));
  }
  console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exitCode = ok ? 0 : 1;
})();
