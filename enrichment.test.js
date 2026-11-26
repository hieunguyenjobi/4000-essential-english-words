// Dữ liệu làm giàu (V4.1): làm sạch, gộp, hiển thị, và hai dạng bài mới (family_pos, colloc_choice).
const fs = require('fs');
const path = require('path');
const { ROOT, read, cut, fnText, loadBooks } = require('./helpers');
const src = read('app.js');
let ok = true;
const check = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); if (!c) ok = false; };

(async () => {
// ---- nạp dữ liệu thật: Book 1 + file làm giàu ----
const books = loadBooks();
global.window.VOCAB_ENRICH = {};
(0, eval)(fs.readFileSync(path.join(ROOT, 'data-enrich-book1.js'), 'utf8'));
const rawEnrich = window.VOCAB_ENRICH.book1;
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---- hàm lấy từ app.js ----
const fns = [fnText(src, 'function cleanEnrichment'), fnText(src, 'function applyEnrichment'), fnText(src, 'function enrichmentSections'), fnText(src, 'function renderEnrichment')].join('\n');
const make = new Function('currentLang', 't', 'document', fns + '; return { cleanEnrichment, applyEnrichment, enrichmentSections, renderEnrichment };');
class El { constructor(tag) { this.tag = tag; this.children = []; this.className = ''; this.textContent = ''; this.hidden = false; }
  appendChild(c) { this.children.push(c); } replaceChildren(...c) { this.children = c; } }
const doc = { createElement: (t) => new El(t) };
let LANG = 'vi';
const E = make(() => LANG, (k) => '[' + k + ']', doc);
const allText = (el) => [el.textContent].concat(el.children.map(allText)).join(' ');

// 1) cleanEnrichment
{
  const c = E.cleanEnrichment({
    collocations: ['make a decision', { p: ' agree with me ', ex: 'I agree.', vi: 'đồng ý', junk: 1 }, { p: 5 }, { p: 'x'.repeat(61) }],
    syn: ['a', '', 7, 'concur'], ant: 'not-an-array', family: [{ w: 'agreement', pos: 'n.' }, { w: 'x', pos: 'noun' }, null],
    patterns: ['agree with + person', ''], senses: [{ pos: 'n.', def: 'A thing.', ex: 'See the thing.' }, { pos: 'n.', def: '', ex: 'x' }],
    contrast: [{ with: 'accept', note: 'Different meaning.' }, { with: 'x' }], unknownField: ['x']
  });
  check('clean: keeps valid items, trims, drops wrong types / over-long / unknown fields', c.collocations.length === 2 && c.collocations[1].p === 'agree with me' && c.collocations[1].vi === 'đồng ý' && !('junk' in c.collocations[1]) && c.syn.length === 2 && !c.ant && c.family.length === 1 && c.patterns.length === 1 && c.senses.length === 1 && c.contrast.length === 1 && !('unknownField' in c), JSON.stringify(c).slice(0, 120));
  check('clean: rejects non-objects and entries with nothing valid', E.cleanEnrichment(null) === null && E.cleanEnrichment('x') === null && E.cleanEnrichment({ syn: [], ant: [7] }) === null);
  check('clean: lists are capped (collocations 8, syn 8, family 8)', E.cleanEnrichment({ collocations: Array.from({ length: 12 }, (_, i) => 'phrase ' + i) }).collocations.length === 8);
}
// 2) applyEnrichment
{
  const b = clone(books[0]); const before = b.units[0].words[1].definition;
  const n = E.applyEnrichment(b, clone(rawEnrich));
  const w = b.units[0].words[1];
  check('apply: all 20 enriched words are merged; base fields untouched', n === 20 && w.collocations.length >= 2 && w.definition === before && w.word === 'agree');
  check('apply: unknown ids and missing map are ignored safely', E.applyEnrichment(clone(books[0]), { '999-1': { syn: ['x1'] } }) === 0 && E.applyEnrichment(clone(books[0]), null) === 0);
  const again = E.applyEnrichment(b, clone(rawEnrich));
  check('apply: idempotent (applying twice gives the same result)', again === 20 && JSON.stringify(b.units[0].words[1].collocations) === JSON.stringify(E.cleanEnrichment(rawEnrich['1-2']).collocations));
  const lost = Object.keys(rawEnrich).filter((id) => Object.keys(rawEnrich[id]).some((k) => !(k in E.cleanEnrichment(rawEnrich[id]))));
  check('apply: the shipped file loses nothing in cleaning (every field is well-formed)', lost.length === 0, lost.join(','));
}
// 3) sections + rendering
{
  const w = Object.assign({}, clone(books[0].units[0].words[0]), E.cleanEnrichment({ collocations: [{ p: 'afraid of the dark', ex: 'Kids are afraid of the dark.', vi: 'sợ bóng tối' }], syn: ['scared'], family: [{ w: 'fear', pos: 'n.' }], senses: [{ pos: 'adj.', def: 'Feeling fear.', ex: 'I am afraid.', vi: 'sợ' }] }));
  const vi = E.enrichmentSections(w, 'vi'), en = E.enrichmentSections(w, 'en');
  check('sections: order and keys', vi.map((s) => s.key).join() === 'en_colloc,en_syn,en_family,en_senses');
  check('sections: Vietnamese glosses shown in the Vietnamese UI, hidden in the English UI', vi[0].items[0].gloss === 'sợ bóng tối' && en[0].items[0].gloss === '' && en[3].items[0].gloss === '');
  check('sections: word without enrichment gives no sections', E.enrichmentSections(clone(books[0].units[0].words[0]), 'vi').length === 0);
  const box = new El('div'); LANG = 'en'; E.renderEnrichment(box, w);
  const txt = allText(box);
  check('render: collapsible panel with all labels; no Vietnamese gloss in English UI', box.hidden === false && box.children[0].tag === 'details' && box.children[0].children[0].tag === 'summary' && /\[en_colloc\]/.test(txt) && /afraid of the dark/.test(txt) && /fear \(n\.\)/.test(txt) && !/sợ/.test(txt));
  LANG = 'vi'; const box2 = new El('div'); E.renderEnrichment(box2, w);
  check('render: Vietnamese gloss appears in the Vietnamese UI', /sợ bóng tối/.test(allText(box2)));
  // Dấu phân cách phải nằm trong chính nội dung (không dựa vào CSS) — lỗi từng gặp: chữ dính liền trên flashcard
  const w4 = Object.assign({}, clone(books[0].units[0].words[1]), E.cleanEnrichment({ collocations: [{ p: 'agree with someone', ex: 'I agree with you.' }, { p: 'agree on a plan' }], syn: ['concur', 'consent'], ant: ['disagree'], family: [{ w: 'agreement', pos: 'n.' }, { w: 'agreeable', pos: 'adj.' }] }));
  const box4 = new El('div'); E.renderEnrichment(box4, w4);
  const nodes = []; (function walk(e) { nodes.push(e); e.children.forEach(walk); })(box4);
  const lines = nodes.filter((n) => n.className === 'fc-line').map((n) => n.textContent);
  check('render: synonyms / word family are one line with commas between items (no CSS needed)', lines.includes('concur, consent') && lines.includes('agreement (n.), agreeable (adj.)') && lines.includes('disagree'), JSON.stringify(lines));
  const li = nodes.filter((n) => n.tag === 'li');
  check('render: a collocation and its example sentence are separate block elements (never glued on one line)', li.length === 2 && li[0].children[0].textContent === 'agree with someone' && li[0].children[1].tag === 'div' && li[0].children[1].textContent === 'I agree with you.', li[0].children.map((c) => c.tag + ':' + c.textContent).join(' | '));
  check('render: no inline <small>/<span> siblings carrying text without a separator', nodes.filter((n) => n.tag === 'small').length === 0);
  const box3 = new El('div'); box3.hidden = false; E.renderEnrichment(box3, clone(books[0].units[0].words[0]));
  check('render: nothing to show → the panel is hidden and empty', box3.hidden === true && box3.children.length === 0);
}

// ---- dữ liệu cho hai dạng bài ----
const merged = clone(books[0]); E.applyEnrichment(merged, clone(rawEnrich));
const allWords = merged.units.flatMap((u) => u.words.map((w) => Object.assign({}, w, { unitId: u.id })));
const enriched = allWords.filter((w) => w.collocations);
const helperSrc = [cut(src, '  const escapeRegExp', '  // Che từ mục tiêu'), cut(src, '  const FAMILY_POS_KEYS', '  // Một từ khác cùng Unit')].join('\n');
const parts = new Function('allWords', `
  const getProgress = () => null, confusionWeight = () => 0;
  const shuffle = (a) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  ${fnText(src, 'function editDistance')}
  ${fnText(src, 'function splitAtWord')}
  ${src.match(/  const lastSentenceShown = new Map\(\);/)[0]}
  ${fnText(src, 'function hashStr')}
  ${fnText(src, 'function rotateSentence')}
  ${fnText(src, 'function rankDistractors')}
  ${helperSrc}
  return { buildFamilyPos, buildCollocData, rankDistractors, splitAtWord, formsRegex };`)(allWords);
const nrm = (x) => String(x).trim().toLowerCase();

// 4) word formation (family_pos)
{
  let can = 0, bad = [];
  for (const w of enriched) {
    let produced = false;
    for (let k = 0; k < 25; k++) {
      const q = parts.buildFamilyPos(w, enriched);
      if (!q) continue; produced = true;
      const texts = q.options.map((o) => nrm(o.text));
      const fam = w.family.filter((m) => nrm(m.w) !== nrm(w.word));
      const same = fam.filter((m) => m.pos === q.target.pos).length;
      if (q.options.filter((o) => o.correct).length !== 1 || new Set(texts).size !== texts.length || q.options.length < 3 || q.options.length > 4
        || q.target.pos === w.pos || same !== 1 || texts.includes(nrm(w.word)) || q.options.find((o) => o.correct).text !== q.target.w) bad.push(w.word);
    }
    if (produced) can++;
  }
  check('word formation: every generated question is well-formed (1 correct, unique, 3–4 options, other POS, never the headword)', bad.length === 0, [...new Set(bad)].join(','));
  check('word formation: available for most enriched words', can >= 12, can + ' of ' + enriched.length);
  const base = { id: 'x', word: 'agree', pos: 'v.', family: [{ w: 'agreement', pos: 'n.' }, { w: 'disagree', pos: 'v.' }] };
  check('word formation: needs >= 2 distractors (else no question); same-POS family member is never the target', parts.buildFamilyPos(base, [base]) === null && [...Array(20)].every(() => { const q = parts.buildFamilyPos(base, [base, enriched[0]]); return !q || q.target.w === 'agreement'; }));
  check('word formation: ambiguous family (two nouns) → that POS is never asked', [...Array(30)].every(() => { const q = parts.buildFamilyPos({ id: 'y', word: 'act', pos: 'v.', family: [{ w: 'action', pos: 'n.' }, { w: 'actor', pos: 'n.' }, { w: 'active', pos: 'adj.' }] }, enriched); return !q || q.target.pos === 'adj.'; }));
}
// 5) collocation completion (colloc_choice)
{
  let can = 0, bad = [];
  for (const w of enriched) {
    let produced = false;
    for (let k = 0; k < 20; k++) {
      const q = parts.buildCollocData(w, parts.rankDistractors(w, 14));
      if (!q) continue; produced = true;
      const phrases = w.collocations.map((c) => c.p);
      const rebuilt = (q.parts.before + q.parts.answer + q.parts.after).replace(/\s+/g, ' ').trim();
      const bannedWords = new Set([].concat(w.syn || [], w.ant || [], (w.family || []).map((m) => m.w)).map(nrm));
      const blank = (p, x) => p.replace(parts.formsRegex(x, 'i'), '___').toLowerCase();
      const key = blank(rebuilt, w);
      const ids = q.options.map((o) => o.id);
      const dist = q.options.filter((o) => o.id !== w.id);
      if (!phrases.some((p) => nrm(p) === nrm(rebuilt)) || q.options.length !== 4 || new Set(ids).size !== 4 || !ids.includes(w.id)
        || dist.some((d) => bannedWords.has(nrm(d.word)) || (d.collocations || []).some((c) => blank(c.p, d) === key))
        || (q.parts.before + ' ' + q.parts.after).trim().split(/\s+/).filter(Boolean).length < 3) bad.push(w.word);
    }
    if (produced) can++;
  }
  check('collocation: every generated question is well-formed (real collocation, 4 unique options, no synonym/antonym/family distractor)', bad.length === 0, [...new Set(bad)].join(','));
  check('collocation: available for a good share of enriched words (needs a phrase with ≥ 3 context words)', can >= 8, can + ' of ' + enriched.length);
  const target = { id: 't1', word: 'afraid', pos: 'adj.', forms: ['afraid'], collocations: [{ p: 'afraid of the dark' }], syn: ['frightened'] };
  const mk = (id, word, p) => ({ id, word, pos: 'adj.', forms: [word], collocations: p ? [{ p }] : [] });
  const ok4 = [mk('a', 'tired'), mk('b', 'happy'), mk('c', 'sleepy')];
  check('collocation: a distractor whose own collocation fits the same blank ("scared of the dark") is excluded', parts.buildCollocData(target, [mk('s', 'scared', 'scared of the dark')].concat(ok4)).options.every((o) => o.id !== 's') && parts.buildCollocData(target, ok4.concat([mk('s', 'scared', 'scared of the dark')])).options.every((o) => o.id !== 's'));
  check('collocation: a listed synonym is never a distractor', parts.buildCollocData(target, [mk('f', 'frightened')].concat(ok4)).options.every((o) => o.id !== 'f'));
  check('collocation: too little context ("get angry", "arrive in London") or fewer than 3 usable distractors → no question', parts.buildCollocData({ id: 'g', word: 'angry', pos: 'adj.', forms: ['angry'], collocations: [{ p: 'get angry' }] }, ok4) === null && parts.buildCollocData({ id: 'h', word: 'arrive', pos: 'v.', forms: ['arrive'], collocations: [{ p: 'arrive in London' }] }, ok4) === null && parts.buildCollocData(target, ok4.slice(0, 2)) === null);
  check('collocation: feedback lists the word’s collocations (honest note that other words may fit)', /q_colloc_note/.test(fnText(src, 'function resolveQuestion')));
}
// 6) adaptiveType chỉ thêm dạng mới cho từ có dữ liệu
{
  const adaptive = new Function('boxOf', 'synth', 'NEEDS_SPEECH', fnText(src, 'function adaptiveType') + '; return adaptiveType;');
  const withBox = (b) => adaptive(() => b, true, new Set());
  const plain = { id: 'p' }, rich = { id: 'r', collocations: [{ p: 'a b c' }], family: [{ w: 'x', pos: 'n.' }] };
  const seen = (box, w) => new Set([...Array(60)].map((_, i) => withBox(box)(w, i)));
  check('adaptive: plain words never get the data-driven types', [1, 2, 3, 4, 5].every((b) => !seen(b, plain).has('colloc_choice') && !seen(b, plain).has('family_pos')));
  check('adaptive: enriched words get colloc_choice from box 3 and family_pos from box 4, never earlier', !seen(2, rich).has('colloc_choice') && seen(3, rich).has('colloc_choice') && !seen(3, rich).has('family_pos') && seen(4, rich).has('colloc_choice') && seen(4, rich).has('family_pos'));
}
// 6b) nạp dữ liệu làm giàu: thành công / lỗi / treo mạng
{
  const mk = () => {
    const timers = []; const scripts = []; const reg = {};
    const win = { VOCAB_ENRICH: reg };
    const docu = { createElement: () => ({}), head: { appendChild: (el) => scripts.push(el) } };
    const load = new Function('window', 'document', 'bookInfo', 'setTimeout', 'clearTimeout', 'ENRICH_TIMEOUT_MS', 'enrichLoads', fnText(src, 'function loadEnrichment') + '; return loadEnrichment;');
    const enrichLoads = {};
    const fire = () => timers.splice(0).forEach((t) => t());
    const loadEnrichment = load(win, docu, () => ({ enrich: 'data-enrich-x.js' }), (fn) => { timers.push(fn); return timers.length; }, () => {}, 4000, enrichLoads);
    return { loadEnrichment, scripts, reg, fire, enrichLoads };
  };
  { const m = mk(); const p = m.loadEnrichment('bookX'); m.reg.bookX = { a: 1 }; m.scripts[0].onload(); check('enrichment load: success resolves with the map', JSON.stringify(await p) === '{"a":1}'); }
  { const m = mk(); const p = m.loadEnrichment('bookX'); m.scripts[0].onerror(); check('enrichment load: a download error resolves null (never rejects) and allows a retry later', (await p) === null && !m.enrichLoads.bookX); }
  { const m = mk(); const p = m.loadEnrichment('bookX'); m.fire(); check('enrichment load: a hung download resolves null after the timeout so the book still opens', (await p) === null); m.scripts[0].onload && m.scripts[0].onload(); }
  { const m = mk(); const p = m.loadEnrichment('bookX'); m.fire(); await p; m.reg.bookX = { late: 1 }; const again = await m.loadEnrichment('bookX'); check('enrichment load: if the late download finishes, the next book load uses it', again && again.late === 1); }
  check('enrichment load: timeout is a few seconds, not minutes', /ENRICH_TIMEOUT_MS = (\d+)/.test(src) && Number(src.match(/ENRICH_TIMEOUT_MS = (\d+)/)[1]) <= 6000);
}
// 7) chốt chặn tĩnh
{
  const html = read('index.html'), sw = read('sw.js');
  check('wiring: Book 1 declares its enrichment file and the service worker caches it', /id: 'book1'[^}]*enrich: 'data-enrich-book1\.js'/.test(src) && sw.includes('./data-enrich-book1.js') && !/REQUIRED = \[[^\]]*enrich/.test(sw));
  check('wiring: book loading waits for (optional) enrichment, and a failed enrichment download never blocks learning', /function loadBookData\(id\) \{\s*return loadBookScript\(id\)\.then\(\(d\) => loadEnrichment\(id\)/.test(src) && /el\.onerror = \(\) => finish\(null, true\);/.test(src) && /setTimeout\(\(\) => finish\(null, true\), ENRICH_TIMEOUT_MS\)/.test(src));
  check('wiring: card panel container exists and reading it does not flip the card (click and keyboard)', html.includes('id="fc-extra"') && /if \(t\.closest\('\.fc-extra'\)\) return;/.test(src) && /!e\.target\.closest\('\.fc-extra'\)/.test(src));
  check('wiring: renderCard calls renderEnrichment', /renderEnrichment\(byId\('fc-extra'\), w\);/.test(fnText(src, 'function renderCard')));
}
console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exitCode = ok ? 0 : 1;
})();
