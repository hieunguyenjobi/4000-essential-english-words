// Các phần của unit: tích "đã xong" (ngưỡng 90%), gợi ý bước tiếp theo, lưu/gộp dữ liệu, giao diện.
const { read, cut, fnText } = require('./helpers');
const src = read('app.js'), html = read('index.html');
let ok = true;
const check = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); if (!c) ok = false; };

const consts = src.match(/  const PART_PASS_ACC = [^;]+;[\s\S]*?const PART_ORDER = [^;]+;/)[0];
const fns = ['function unitPartsStatus', 'function partBitForSession', 'function markUnitPart', 'function partLabel', 'function renderUnitParts', 'function announceAllParts', 'function mergeUnitParts'].map((h) => fnText(src, h)).join('\n');
const toasts = [];
const make = (state) => new Function('state', 't', 'toast', 'document', consts + '\n' + fns + '; return { PART_PASS_ACC, PART_BITS, PART_ORDER, PART_MIN_QUESTIONS, unitPartsStatus, partBitForSession, markUnitPart, partLabel, renderUnitParts, announceAllParts, mergeUnitParts };')(
  state, (k, v) => k + (v ? JSON.stringify(v) : ''), (m, k) => toasts.push([m, k]), { createElement: () => makeEl() });
function makeEl() { const cls = new Set(); const attrs = {}; const kids = []; return { classList: { toggle: (c, on) => (on ? cls.add(c) : cls.delete(c)), has: (c) => cls.has(c) }, setAttribute: (k, v) => { attrs[k] = v; }, getAttribute: (k) => attrs[k], appendChild: (c) => kids.push(c), querySelector: (sel) => (sel === '.part-badge' ? kids.find((k) => k.className === 'part-badge') || null : null), className: '', textContent: '', hidden: false, _kids: kids }; }

const unit = { id: 7, title: 'Unit 7', words: Array.from({ length: 20 }, (_, i) => ({ id: '7-' + (i + 1) })) };
const allSeen = () => Object.fromEntries(unit.words.map((w) => [w.id, { reps: 1 }]));
const S = { progress: {}, user: { unitParts: {}, unitTests: {} } };
const P = make(S);

// 1) tiêu chí và ngưỡng
check('threshold is 90% as requested', P.PART_PASS_ACC === 90 && P.PART_MIN_QUESTIONS >= 3);
const q = (o) => Object.assign({ mode: 'quiz', kind: 'quiz', review: false, unitId: 7 }, o);
check('unit quiz at 90% counts; at 89% does not', P.partBitForSession(q({}), 90) === P.PART_BITS.quiz && P.partBitForSession(q({}), 89) === 0 && P.partBitForSession(q({}), 100) === P.PART_BITS.quiz);
check('each of the 6 practice skills maps to its own bit', ['typing', 'dictation', 'story_cloze', 'cloze_t', 'unscramble', 'write'].every((pt) => P.partBitForSession(q({ kind: 'practice', ptype: pt }), 95) === P.PART_BITS[pt]) && new Set(Object.values(P.PART_BITS)).size === 8);
check('review-today quizzes, unit tests, flashcards and unknown skills never count', P.partBitForSession(q({ review: true }), 100) === 0 && P.partBitForSession(q({ kind: 'test' }), 100) === 0 && P.partBitForSession({ mode: 'flashcard', unitId: 7 }, 100) === 0 && P.partBitForSession({ mode: 'flashcard', kind: 'quiz', review: false, unitId: 7 }, 100) === 0 && P.partBitForSession({ mode: 'flashcard', kind: 'practice', ptype: 'typing', unitId: 7 }, 100) === 0 && P.partBitForSession(q({ kind: 'practice', ptype: 'nonsense' }), 100) === 0 && P.partBitForSession(q({ unitId: null }), 100) === 0);
check('bits are distinct powers of two that fit in a byte', Object.values(P.PART_BITS).every((b) => b > 0 && b <= 128 && (b & (b - 1)) === 0));

// 2) trạng thái và bước kế tiếp
{
  S.progress = {}; S.user = { unitParts: {}, unitTests: {} };
  let st = P.unitPartsStatus(unit, S.progress, S.user);
  check('fresh unit: nothing done, next step is the first one (learn)', st.done === 0 && st.total === 10 && st.next === 'learn' && st.items.map((i) => i.key).join() === P.PART_ORDER.join());
  S.progress = allSeen();
  st = P.unitPartsStatus(unit, S.progress, S.user);
  check('learn is derived from the data: all 20 words seen → done (legacy users get it automatically)', st.items[0].done && st.done === 1 && st.next === 'story');
  S.progress = Object.fromEntries(unit.words.slice(0, 19).map((w) => [w.id, {}]));
  check('learn needs ALL words: 19 of 20 is not enough', P.unitPartsStatus(unit, S.progress, S.user).items[0].done === false);
  S.progress = allSeen(); S.user.unitTests = { 7: { passed: true, best: 85, attempts: 1 } };
  st = P.unitPartsStatus(unit, S.progress, S.user);
  check('test is derived from the recorded unit-test pass (its own 80% rule is unchanged)', st.items[9].done && st.done === 2);
  S.user.unitTests = { 7: { passed: false, best: 60, attempts: 2 } };
  check('a failed unit test is not "done"', P.unitPartsStatus(unit, S.progress, S.user).items[9].done === false);
  S.user.unitTests = { 7: { passed: true, best: 90, attempts: 1 } }; S.user.unitParts = { 7: 255 };
  st = P.unitPartsStatus(unit, S.progress, S.user);
  check('everything done → 10/10 and no next step', st.done === 10 && st.next === null);
  S.user.unitParts = { 7: P.PART_BITS.story | P.PART_BITS.quiz }; S.user.unitTests = {};
  st = P.unitPartsStatus(unit, S.progress, S.user);
  check('the next step is the FIRST undone part in the suggested order, not the lowest bit', st.done === 3 && st.next === 'typing');
  check('other units are unaffected by this unit’s bits', P.unitPartsStatus({ id: 8, words: unit.words.map((w) => ({ id: '8-' + w.id })) }, {}, S.user).done === 0);
}
// 3) đánh dấu
{
  const u = { unitParts: {} };
  check('markUnitPart reports "newly set" once, then is idempotent', P.markUnitPart(u, 3, 2) === true && P.markUnitPart(u, 3, 2) === false && u.unitParts[3] === 2);
  P.markUnitPart(u, 3, 4); check('marking another part ORs the bits and never clears one', u.unitParts[3] === 6);
  const legacy = {}; P.markUnitPart(legacy, 5, 1); check('works on a user object that has no unitParts yet', legacy.unitParts[5] === 1);
}
// 4) hiển thị
{
  const root = { els: {}, texts: {} };
  P.PART_ORDER.forEach((k) => { root.els[k] = makeEl(); });
  root.querySelector = (sel) => { const m = sel.match(/data-part="([a-z_]+)"/); if (m) return root.els[m[1]]; return root.texts[sel] || (root.texts[sel] = makeEl()); };
  S.progress = allSeen(); S.user = { unitParts: { 7: P.PART_BITS.story }, unitTests: {} };
  const st = P.renderUnitParts(root, unit);
  const stateOf = (k) => root.els[k].getAttribute('data-part-state');
  check('render: done parts get ✓ + label and the "done" class (not colour alone)', stateOf('learn') === 'done' && root.els.learn.classList.has('is-done') && /^✓ /.test(root.els.learn.querySelector('.part-badge').textContent) && stateOf('story') === 'done');
  check('render: exactly one "next" part, shown with its own label', P.PART_ORDER.filter((k) => stateOf(k) === 'next').join() === 'quiz' && root.els.quiz.classList.has('is-next') && root.els.quiz.querySelector('.part-badge').textContent === 'part_next');
  check('render: the remaining parts are plain (no badge shown)', ['typing', 'dictation', 'write', 'test'].every((k) => stateOf(k) === 'todo' && root.els[k].querySelector('.part-badge').hidden === true));
  check('render: summary shows done/total and the 90% rule is spelled out', root.texts['#unit-parts-summary'].textContent === 'parts_summary{"done":2,"total":10}' && /"pct":90/.test(root.texts['#unit-parts-rule'].textContent) && st.done === 2);
  P.renderUnitParts(root, unit); check('render: calling it twice does not duplicate badges', root.els.learn._kids.filter((k) => k.className === 'part-badge').length === 1);
}
// 5) thông báo hoàn thành
{
  toasts.length = 0; S.progress = allSeen(); S.user = { unitParts: { 7: 127 }, unitTests: { 7: { passed: true } } };
  const before = P.unitPartsStatus(unit, S.progress, S.user); S.user.unitParts[7] = 255;
  P.announceAllParts(unit, before);
  check('all-parts celebration fires once when the last part is completed', toasts.length === 1 && /part_all_done/.test(toasts[0][0]) && toasts[0][1] === 'success');
  toasts.length = 0; P.announceAllParts(unit, P.unitPartsStatus(unit, S.progress, S.user)); P.announceAllParts(null, null);
  check('no celebration when it was already complete, or without a unit', toasts.length === 0);
}
// 6) lưu trữ: làm sạch + gộp
{
  const prelude = `const num=(x,d)=>Number.isFinite(Number(x))?Number(x):d, clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n)), levelFromXp=()=>1, dateKey=()=>'2026-01-01', pad2=(n)=>String(n).padStart(2,'0');`;
  const sanitizeUser = new Function(prelude + '\n' + fnText(src, 'function sanitizeUser') + '; return sanitizeUser;')();
  const u = sanitizeUser({ unitParts: { 3: 6, 4: 0, abc: 3, 5: 1.5, 6: -2, 7: '3', 8: 511, 9: 255 } });
  check('sanitize: keeps valid bit masks, drops junk keys/values, masks to a byte', JSON.stringify(u.unitParts) === JSON.stringify({ 3: 6, 8: 255, 9: 255 }), JSON.stringify(u.unitParts));
  check('sanitize: missing unitParts becomes an empty object', JSON.stringify(sanitizeUser({}).unitParts) === '{}');
  const R = make({ progress: {}, user: {} });
  check('merge: bit masks combine with OR (a part done on either device stays done)', JSON.stringify(R.mergeUnitParts({ 1: 3, 2: 8 }, { 1: 4, 3: 1 })) === JSON.stringify({ 1: 7, 2: 8, 3: 1 }) && JSON.stringify(R.mergeUnitParts(null, { 1: 1 })) === '{"1":1}');
  const mergeSlice = new Function('newerProgress', 'emptySlice', fnText(src, 'function mergeUnitParts') + fnText(src, 'function mergeUnitTests') + fnText(src, 'function mergeSlice') + '; return mergeSlice;')((a) => a, () => ({}));
  const m = mergeSlice({ progress: {}, completedUnits: [], unitTests: {}, unitParts: { 1: 2 } }, { progress: {}, completedUnits: [], unitTests: {}, unitParts: { 1: 4, 2: 1 } }, 0, true, true);
  check('merge: slices from two devices keep every part', JSON.stringify(m.unitParts) === JSON.stringify({ 1: 6, 2: 1 }));
  const stale = mergeSlice({ progress: {}, completedUnits: [], unitTests: {}, unitParts: { 1: 2 } }, { progress: {}, completedUnits: [], unitTests: {}, unitParts: { 1: 4 } }, 99, true, false);
  check('merge: a side that has not seen the latest reset does not bring old parts back', JSON.stringify(stale.unitParts) === JSON.stringify({ 1: 2 }));
}
// 7) nối dây (chốt chặn tĩnh)
{
  const fin = fnText(src, 'function finishSession'), story = fnText(src, 'function openStory');
  check('wiring: finishing a quiz/practice round marks the part (≥ min questions, never for tests) and may celebrate', /total >= PART_MIN_QUESTIONS/.test(fin) && /!isTest/.test(fin.slice(fin.indexOf('PART_MIN_QUESTIONS') - 40, fin.indexOf('PART_MIN_QUESTIONS') + 20)) && /partBitForSession\(/.test(fin) && /markUnitPart\(state\.user, session\.unitId, bit\)/.test(fin) && /announceAllParts\(partsUnit, partsBefore\)/.test(fin) && /partsBefore = partsUnit \? unitPartsStatus/.test(fin));
  check('wiring: opening the story marks the story part', /markUnitPart\(state\.user, unitId, PART_BITS\.story\)/.test(story));
  check('wiring: switching books and cloud merge carry unitParts', /unitParts: p\.user\.unitParts \|\| \{\} \};/.test(src) && /p\.user\.unitParts = sl\.unitParts \|\| \{\};/.test(src) && /unitParts: act\.unitParts \|\| \{\} \};/.test(src) && /mergeUnitParts\(state\.user\.unitParts, parsed\.state\.user\.unitParts\)/.test(src));
  check('wiring: empty user/slice and sanitized slice include unitParts', /completedUnits: \[\], unitTests: \{\}, unitParts: \{\},/.test(src) && /function emptySlice\(\) \{ return \{ progress: \{\}, completedUnits: \[\], unitTests: \{\}, unitParts: \{\} \};/.test(src) && /unitParts: u\.unitParts \};/.test(src));
  const hubParts = ['learn', 'story', 'quiz', 'typing', 'dictation', 'story_cloze', 'cloze_t', 'unscramble', 'write', 'test'];
  check('HTML: every part has a data-part button, plus summary/rule lines and the dashboard chip', hubParts.every((k) => html.includes('data-part="' + k + '"')) && html.includes('id="unit-parts-summary"') && html.includes('id="unit-parts-rule"') && html.includes('class="unit-card__parts"'));
  check('UI hooks: the hub and the unit cards use the same status function', /renderUnitParts\(byId\('screen-unit'\), unit\);/.test(fnText(src, 'function renderUnitHub')) && /unitPartsStatus\(unit, state\.progress, state\.user\)/.test(fnText(src, 'function renderUnitGrid')));
}
console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exitCode = ok ? 0 : 1;
