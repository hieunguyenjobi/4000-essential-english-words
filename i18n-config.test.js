// Nhất quán: khóa dịch Việt/Anh, id HTML, bảng cấu hình theo dạng câu hỏi, phiên bản, cú pháp.
const vm = require('vm');
const { read } = require('./helpers');
const app = read('app.js'), html = read('index.html'), sw = read('sw.js'), readme = read('README.md');
let ok = true;
const check = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); if (!c) ok = false; };

// --- cú pháp ---
let syntaxOk = true; try { new vm.Script(app); new vm.Script(sw); } catch (e) { syntaxOk = false; console.log(e.message); }
check('app.js and sw.js parse', syntaxOk);

// --- từ điển dịch ---
const d = app.indexOf('const I18N = {'), e = app.indexOf('function currentLang');
const blk = app.slice(d, e), m = blk.indexOf('    en: {');
const key = /^\s{6}([a-z0-9_]+):\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/gm;
const parse = (b) => { const o = {}, order = []; let x; key.lastIndex = 0; while ((x = key.exec(b))) { o[x[1]] = x[2] !== undefined ? x[2] : x[3]; order.push(x[1]); } return { o, order }; };
const vi = parse(blk.slice(0, m)), en = parse(blk.slice(m));
const dup = (a) => [...new Set(a.filter((k, i) => a.indexOf(k) !== i))];
check('no duplicate keys in vi dictionary', dup(vi.order).length === 0, dup(vi.order).join(','));
check('no duplicate keys in en dictionary', dup(en.order).length === 0, dup(en.order).join(','));
const onlyVi = Object.keys(vi.o).filter((k) => !(k in en.o)), onlyEn = Object.keys(en.o).filter((k) => !(k in vi.o));
check('vi and en dictionaries have identical key sets', !onlyVi.length && !onlyEn.length, 'only vi: ' + onlyVi.join(',') + ' | only en: ' + onlyEn.join(','));
const ph = (s) => (s.match(/\{(\w+)\}/g) || []).sort().join();
check('placeholders match between vi and en', Object.keys(vi.o).every((k) => !(k in en.o) || ph(vi.o[k]) === ph(en.o[k])), Object.keys(vi.o).filter((k) => k in en.o && ph(vi.o[k]) !== ph(en.o[k])).join(','));
const VN = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
check('no Vietnamese letters inside English strings', Object.entries(en.o).every(([k, v]) => !VN.test(v)), Object.entries(en.o).filter(([k, v]) => VN.test(v)).map(([k]) => k).join(','));
const used = new Set([...app.matchAll(/\bt\('([a-z0-9_]+)'/g)].map((x) => x[1]).concat([...html.matchAll(/data-i18n(?:-aria|-placeholder|-title)?="([a-z0-9_]+)"/g)].map((x) => x[1])));
const missing = [...used].filter((k) => !(k in vi.o) && !k.endsWith('_'));
check('every key used in code/HTML exists in the dictionary', missing.length === 0, missing.join(','));

// --- dạng câu hỏi ---
const lvl = app.match(/const QUIZ_LEVEL = \{([\s\S]*?)\};/)[1];
const types = [...lvl.matchAll(/(\w+):\s*'(?:Nhớ|Hiểu|Vận dụng)'/g)].map((x) => x[1]);
const xp = new Set([...app.match(/const QUIZ_XP = \{([\s\S]*?)\};/)[1].matchAll(/(\w+):\s*\d+/g)].map((x) => x[1]));
const fb = Object.fromEntries([...app.match(/const TYPE_FALLBACK = \{([\s\S]*?)\};/)[1].matchAll(/(\w+):\s*'(\w+)'/g)].map((x) => [x[1], x[2]]));
check('every question type has an XP value (missing => NaN XP)', types.every((t) => xp.has(t)), types.filter((t) => !xp.has(t)).join(','));
check('every question type has a translated label (ql_*)', types.every((t) => ('ql_' + t) in vi.o && ('ql_' + t) in en.o));
const chainEnd = (t) => { const seen = []; while (fb[t] && !seen.includes(t)) { seen.push(t); t = fb[t]; } return t; };
check('every fallback chain ends at a basic type (w2d/d2w)', types.every((t) => ['w2d', 'd2w'].includes(chainEnd(t)) || ['w2d', 'd2w'].includes(t)));
const caseTypes = [...app.matchAll(/^\s{6}case '(\w+)':/gm)].map((x) => x[1]).filter((t) => types.includes(t));
check('buildByType implements every declared type', types.every((t) => caseTypes.includes(t)), types.filter((t) => !caseTypes.includes(t)).join(','));

// --- HTML ---
const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((x) => x[1]);
check('HTML ids are unique', dup(ids).length === 0, dup(ids).join(','));
const dynamicIds = new Set(['quiz-blank']);          // phần tử tạo bằng JS
const refs = [...new Set([...app.matchAll(/byId\('([a-z0-9-]+)'\)/g)].map((x) => x[1]))];
check('every byId(...) target exists in index.html', refs.every((r) => ids.includes(r) || dynamicIds.has(r)), refs.filter((r) => !ids.includes(r) && !dynamicIds.has(r)).join(','));
const actions = [...html.matchAll(/data-action="([a-z0-9-]+)"/g)].map((x) => x[1]);
const actionMap = app.slice(app.indexOf('const actions = {'));
check('every data-action in HTML has a handler', [...new Set(actions)].every((a) => actionMap.includes("'" + a + "'")), [...new Set(actions)].filter((a) => !actionMap.includes("'" + a + "'")).join(','));

// --- phiên bản ---
const ver = app.match(/const APP_VERSION = '([\d.]+)'/)[1];
check('README version matches APP_VERSION', new RegExp('\\*\\*Version:\\*\\* ' + ver.replace(/\./g, '\\.')).test(readme), ver);
check('service worker has a cache name', /eew-v\d+/.test(sw));
console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exitCode = ok ? 0 : 1;
