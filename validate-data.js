#!/usr/bin/env node
/**
 * Kiểm tra dữ liệu từ vựng (v1 hiện tại + các trường làm giàu v2, tất cả đều tùy chọn).
 *
 *   node tools/validate-data.js            # kiểm tra data-book*.js và data-enrich-book*.js (nếu có)
 *   node tools/validate-data.js --strict   # trường lạ/gõ nhầm tên cũng là lỗi
 *
 * Xem docs/DATA_SCHEMA.md để biết định dạng. Thoát với mã 1 nếu có lỗi.
 */
const fs = require('fs');
const path = require('path');

// Từ có thật dễ bị nhầm với "từ chức năng + từ khác" (đã rà trên dữ liệu hiện tại; thêm từ mới khi cần)
const GLUE_OK_LIST = ['about', 'above', 'across', 'again', 'ago', 'agreed', 'ahead', 'alive', 'almost', 'alone', 'along', 'aloud', 'already', 'also', 'always', 'amazed', 'among', 'amount', 'amuse', 'ancient', 'anger', 'angry', 'animal', 'annoy', 'another', 'answer', 'anxious', 'anybody', 'anything', 'anyway', 'apart', 'apple', 'argue', 'around', 'arrive', 'arrow', 'artist', 'aside', 'asleep', 'ate', 'athlete', 'atlas', 'atmosphere', 'atom', 'attach', 'attack', 'attend', 'attic', 'aunt', 'autumn', 'avoid', 'awake', 'away', 'awful', 'forget', 'forgive', 'forgot', 'forgotten', 'gotten', 'offer', 'offered', 'offering', 'offers', 'office', 'officer', 'officers', 'offices', 'official', 'officially', 'officials', 'often', 'today', 'tonight'];
const ALLOWED_POS = new Set(['n.', 'v.', 'adj.', 'adv.', 'prep.', 'pron.', 'conj.', 'interj.']);
const V1_KEYS = ['id', 'word', 'ipa', 'pos', 'definition', 'example', 'examples', 'vi', 'forms'];
const V2_KEYS = ['collocations', 'syn', 'ant', 'family', 'patterns', 'senses', 'contrast'];
const LIMITS = { collocations: 8, syn: 8, ant: 6, family: 8, patterns: 5, senses: 4, contrast: 4 };
const VN = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const norm = (s) => String(s).trim().toLowerCase().replace(/\s+/g, ' ');

function formsRegex(w) {
  const all = [w.word].concat(Array.isArray(w.forms) ? w.forms : []).filter((x) => typeof x === 'string' && x.trim());
  return new RegExp('\\b(' + all.map(esc).join('|') + ')\\b', 'i');
}

/** Trả về danh sách vấn đề { level: 'error'|'warn', field, msg } của một từ. */
function validateWord(w, { strict = false } = {}) {
  const issues = [];
  const err = (field, msg) => issues.push({ level: 'error', field, msg });
  const warn = (field, msg) => issues.push({ level: strict ? 'error' : 'warn', field, msg });
  const isStr = (x, min = 1, max = 400) => typeof x === 'string' && x.trim().length >= min && x.trim().length <= max;

  // ---- v1 ----
  ['word', 'ipa', 'pos', 'definition', 'example', 'vi'].forEach((k) => { if (!isStr(w[k])) err(k, 'bắt buộc, phải là chuỗi không rỗng'); });
  if (isStr(w.ipa) && !/^\/.+\/$/.test(w.ipa)) err('ipa', 'IPA phải nằm giữa hai dấu /');
  if (isStr(w.pos) && !ALLOWED_POS.has(w.pos)) err('pos', 'loại từ không hợp lệ: ' + w.pos);
  if (w.forms !== undefined && !(Array.isArray(w.forms) && w.forms.every((f) => isStr(f, 1, 40)))) err('forms', 'phải là mảng chuỗi');
  if (w.examples !== undefined && !(Array.isArray(w.examples) && w.examples.every((f) => isStr(f)))) err('examples', 'phải là mảng chuỗi');
  Object.keys(w).forEach((k) => { if (!V1_KEYS.includes(k) && !V2_KEYS.includes(k)) warn(k, 'trường không có trong lược đồ (gõ nhầm tên?)'); });
  if (!isStr(w.word)) return issues;
  const re = formsRegex(w);
  const head = norm(w.word);
  const own = new Set([head].concat((Array.isArray(w.forms) ? w.forms : []).map(norm)));
  const noVn = (field, text) => { if (VN.test(text)) err(field, 'trường tiếng Anh không được chứa chữ Việt: "' + text + '"'); };
  const list = (field) => {
    const v = w[field];
    if (v === undefined) return null;
    if (!Array.isArray(v)) { err(field, 'phải là mảng'); return null; }
    if (v.length === 0) { err(field, 'mảng rỗng: hãy bỏ trường này thay vì để trống'); return null; }
    if (v.length > LIMITS[field]) err(field, 'tối đa ' + LIMITS[field] + ' mục, hiện có ' + v.length);
    return v;
  };

  // ---- chất lượng văn bản (lỗi OCR: chữ bị tách/dính, ký tự rác, khoảng trắng/dấu câu sai) ----
  const SMALL_OK = new Set(['a', 'i', 'an', 'as', 'at', 'be', 'by', 'do', 'go', 'he', 'if', 'in', 'is', 'it', 'me', 'my', 'no', 'of', 'on', 'or', 'so', 'to', 'up', 'us', 'we', 'ok', 'tv', 'ad', 'ax', 'ex', 'pi', 'id', 'pm', 'am', 'oh', 'ah', 'eh', 'uh', 'ha', 'hi', 'yo', 'pc', 'co', 'de', 'da', 'th', 'st', 'nd', 'rd', 'mr', 'ms', 'dr', 'jr', 'sr', 'ca', 'x', 'v', 't', 's', 'd', 'm']);
  const textFields = [['definition', w.definition], ['example', w.example]].concat(Array.isArray(w.examples) ? w.examples.map((x, i) => ['examples[' + i + ']', x]) : []);
  textFields.forEach(([field, text]) => {
    if (typeof text !== 'string' || !text.trim()) return;
    const bad = (msg) => err(field, msg + ': "' + text.slice(0, 70) + '"');
    if (/\b[a-z]+[A-Z]/.test(text)) bad('chữ hoa nằm giữa từ (dính chữ?)');
    if (/\b[A-Z]\.[A-Z],/.test(text)) bad('viết tắt sai dấu (vd. U.S, thay vì U.S.)');
    if (/ [’'](ll|ve|re|d|m|s)\b/.test(text)) bad('thừa dấu cách trước dấu nháy rút gọn');
    if (/[a-z]{2}[.,;:!?][a-z]{2}/.test(text) || /[a-z]{2}[.!?][a-z]\b/.test(text)) bad('dấu câu dính liền chữ');
    if (/[|~^*_=<>{}\[\]\\&]/.test(text)) bad('ký tự lạ');
    if (/[A-Za-z]\/[A-Za-z]/.test(text) && !/\b(and|or|he|she|his|her)\/(or|she|he|her|his)\b/i.test(text)) bad('dấu / giữa chữ');
    if (/ [,.;:?!]/.test(text) && !/\.\.\./.test(text)) bad('thừa dấu cách trước dấu câu');
    if (/\s{2,}|^\s|\s$/.test(text)) bad('khoảng trắng thừa');
    if (!/[.!?”"’')]$/.test(text.trim())) bad('câu không kết thúc bằng dấu câu');
    const re = /[A-Za-z]+/g; let m;
    while ((m = re.exec(text))) {
      const tk = m[0], before = m.index ? text[m.index - 1] : '', after = text[m.index + tk.length] || '';
      if (tk.length <= 2 && tk === tk.toLowerCase() && !SMALL_OK.has(tk) && !/[’'.\-\/\d]/.test(before + after)) err(field, 'mảnh từ nghi bị tách: "' + tk + '" trong "' + text.slice(0, 70) + '"');
    }
  });
  if (isStr(w.definition) && !/^(A|An|[A-Z][a-z]+)\b/.test(w.definition.trim()) && !/^[“"]/.test(w.definition.trim())) err('definition', 'định nghĩa phải bắt đầu bằng một từ viết hoa đầu (ký tự rác ở đầu?): "' + w.definition.slice(0, 40) + '"');

  // ---- v2 ----
  const col = list('collocations');
  if (col) {
    const seen = new Set();
    col.forEach((c, i) => {
      const item = typeof c === 'string' ? { p: c } : c;
      const f = 'collocations[' + i + ']';
      if (!item || !isStr(item.p, 2, 60)) { err(f, 'cần cụm từ "p" dài 2–60 ký tự'); return; }
      noVn(f, item.p);
      if (!re.test(item.p)) err(f, 'cụm "' + item.p + '" không chứa từ mục tiêu hoặc dạng biến đổi của nó');
      if (item.ex !== undefined) { if (!isStr(item.ex)) err(f + '.ex', 'câu ví dụ phải là chuỗi'); else { noVn(f + '.ex', item.ex); if (!re.test(item.ex)) err(f + '.ex', 'câu ví dụ không chứa từ mục tiêu'); } }
      if (item.vi !== undefined && !isStr(item.vi, 1, 80)) err(f + '.vi', 'nghĩa tiếng Việt phải là chuỗi ≤ 80 ký tự');
      Object.keys(item).forEach((k) => { if (!['p', 'ex', 'vi'].includes(k)) warn(f + '.' + k, 'trường lạ'); });
      const key = norm(item.p);
      if (seen.has(key)) err(f, 'trùng cụm: ' + item.p); seen.add(key);
    });
  }
  const syn = list('syn'), ant = list('ant');
  [['syn', syn], ['ant', ant]].forEach(([field, arr]) => {
    if (!arr) return;
    const seen = new Set();
    arr.forEach((x, i) => {
      const f = field + '[' + i + ']';
      if (!isStr(x, 2, 40)) { err(f, 'phải là chuỗi 2–40 ký tự'); return; }
      noVn(f, x);
      if (own.has(norm(x))) err(f, 'trùng với chính từ mục tiêu hoặc dạng biến đổi: ' + x);
      if (seen.has(norm(x))) err(f, 'trùng: ' + x); seen.add(norm(x));
    });
  });
  if (syn && ant) { const s = new Set(syn.map(norm)); ant.forEach((a) => { if (s.has(norm(a))) err('ant', '"' + a + '" vừa là đồng nghĩa vừa là trái nghĩa'); }); }
  const fam = list('family');
  if (fam) {
    const seen = new Set();
    fam.forEach((m, i) => {
      const f = 'family[' + i + ']';
      if (!m || !isStr(m.w, 2, 40) || !ALLOWED_POS.has(m.pos)) { err(f, 'cần { w: từ, pos: ' + [...ALLOWED_POS].join('|') + ' }'); return; }
      noVn(f, m.w);
      if (norm(m.w) === head && m.pos === w.pos) err(f, 'trùng với chính từ mục tiêu');
      const key = norm(m.w) + '|' + m.pos;
      if (seen.has(key)) err(f, 'trùng thành viên: ' + m.w + ' (' + m.pos + ')'); seen.add(key);
    });
  }
  const pat = list('patterns');
  if (pat) pat.forEach((x, i) => { if (!isStr(x, 3, 80)) err('patterns[' + i + ']', 'phải là chuỗi 3–80 ký tự'); else noVn('patterns[' + i + ']', x); });
  const sen = list('senses');
  if (sen) sen.forEach((x, i) => {
    const f = 'senses[' + i + ']';
    if (!x || !isStr(x.def) || !ALLOWED_POS.has(x.pos) || !isStr(x.ex)) { err(f, 'cần { pos, def, ex, vi? }'); return; }
    noVn(f + '.def', x.def); noVn(f + '.ex', x.ex);
    if (!re.test(x.ex)) err(f + '.ex', 'câu ví dụ của nghĩa này không chứa từ mục tiêu');
    if (x.vi !== undefined && !isStr(x.vi, 1, 80)) err(f + '.vi', 'phải là chuỗi ≤ 80 ký tự');
  });
  const con = list('contrast');
  if (con) con.forEach((x, i) => {
    const f = 'contrast[' + i + ']';
    if (!x || !isStr(x.with, 2, 40) || !isStr(x.note, 10, 200)) { err(f, 'cần { with: từ gần nghĩa, note: 10–200 ký tự }'); return; }
    noVn(f, x.with + ' ' + x.note);
    if (own.has(norm(x.with))) err(f, 'so sánh từ với chính nó');
  });
  return issues;
}

/** Gộp dữ liệu làm giàu (map id -> trường v2) vào bản sao của sách rồi kiểm tra. */
function validateBook(book, enrich = null, opts = {}) {
  const out = [];
  const ids = new Set();
  const words = [];
  book.units.forEach((u) => u.words.forEach((w) => { words.push(w); }));
  words.forEach((w) => {
    if (ids.has(w.id)) out.push({ id: w.id, word: w.word, level: 'error', field: 'id', msg: 'id trùng trong sách' });
    ids.add(w.id);
    const merged = enrich && enrich[w.id] ? Object.assign({}, w, enrich[w.id]) : w;
    validateWord(merged, opts).forEach((i) => out.push(Object.assign({ id: w.id, word: w.word }, i)));
  });
  // Chữ dính (ofpeople, ifyou, thejob, mysister…): tiền tố là từ chức năng + phần còn lại là từ có thật trong chính kho dữ liệu
  const freq = {}, heads = new Set();
  const tokens = (t) => (String(t).toLowerCase().match(/[a-z]+/g) || []);
  words.forEach((w) => {
    [w.definition, w.example].concat(Array.isArray(w.examples) ? w.examples : []).forEach((t) => tokens(t).forEach((x) => { freq[x] = (freq[x] || 0) + 1; }));
    heads.add(String(w.word).toLowerCase()); (Array.isArray(w.forms) ? w.forms : []).forEach((f) => heads.add(String(f).toLowerCase()));
  });
  // Từ có thật bắt đầu giống "từ chức năng + từ khác" (tránh báo nhầm); danh sách được rà trên dữ liệu đã sửa
  const GLUE_OK = new Set(GLUE_OK_LIST);
  const SHORT_GLUE = new Set(['ofa', 'ofan', 'ofmy', 'ona', 'ina', 'toa', 'isa', 'asa', 'ora', 'ata', 'ita']);   // "of a", "or a", "at a"… dính liền
  words.forEach((w) => {
    [['definition', w.definition], ['example', w.example]].concat(Array.isArray(w.examples) ? w.examples.map((x, i) => ['examples[' + i + ']', x]) : []).forEach(([field, text]) => {
      tokens(text).forEach((tk) => { if (SHORT_GLUE.has(tk)) out.push({ id: w.id, word: w.word, level: 'error', field, msg: 'chữ dính nghi vấn: "' + tk + '"' }); });
    });
  });
  const PREFIXES = ['of', 'if', 'my', 'the', 'many', 'got', 'felt', 'had', 'at', 'to', 'or', 'off', 'they', 'it', 'for', 'her', 'his', 'a'];
  words.forEach((w) => {
    [['definition', w.definition], ['example', w.example]].concat(Array.isArray(w.examples) ? w.examples.map((x, i) => ['examples[' + i + ']', x]) : []).forEach(([field, text]) => {
      tokens(text).forEach((tk) => {
        if (tk.length < 4 || heads.has(tk) || GLUE_OK.has(tk) || (freq[tk] || 0) > 8) return;
        for (const p of PREFIXES) {
          if (!tk.startsWith(p) || tk.length - p.length < 3) continue;
          const rest = tk.slice(p.length);
          const strong = p === 'of' || p === 'if';                     // "of…"/"if…" hầu như luôn là chữ dính (trừ vài từ trong GLUE_OK)
          if (strong || (freq[rest] || 0) >= 3) { out.push({ id: w.id, word: w.word, level: 'error', field, msg: 'chữ dính nghi vấn: "' + tk + '" (' + p + ' + ' + rest + ')' }); break; }
        }
      });
    });
  });
  if (enrich) Object.keys(enrich).forEach((id) => { if (!ids.has(id)) out.push({ id, word: '?', level: 'error', field: 'id', msg: 'dữ liệu làm giàu cho id không tồn tại trong sách' }); });
  return out;
}

module.exports = { validateWord, validateBook, ALLOWED_POS, V1_KEYS, V2_KEYS, LIMITS };

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  const strict = process.argv.includes('--strict');
  global.window = { VOCAB_ENRICH: {} };
  let errors = 0, warns = 0, enriched = 0;
  for (let b = 1; b <= 6; b++) {
    (0, eval)(fs.readFileSync(path.join(root, 'data-book' + b + '.js'), 'utf8'));
    const ef = path.join(root, 'data-enrich-book' + b + '.js');
    if (fs.existsSync(ef)) (0, eval)(fs.readFileSync(ef, 'utf8'));
    const enrich = window.VOCAB_ENRICH['book' + b] || null;
    if (enrich) enriched += Object.keys(enrich).length;
    const issues = validateBook(window.VOCAB_BOOKS['book' + b], enrich, { strict });
    issues.forEach((i) => { if (i.level === 'error') errors++; else warns++; console.log((i.level === 'error' ? 'ERROR ' : 'warn  ') + 'book' + b + ' ' + i.id + ' ' + i.word + ' · ' + i.field + ': ' + i.msg); });
  }
  console.log('\n' + errors + ' lỗi, ' + warns + ' cảnh báo; ' + enriched + ' từ có dữ liệu làm giàu.');
  process.exitCode = errors ? 1 : 0;
}
