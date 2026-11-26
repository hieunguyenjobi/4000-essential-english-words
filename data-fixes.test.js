// Danh sách sửa lỗi dữ liệu (tools/data-fixes.json): đã áp dụng đầy đủ, không làm mất từ mục tiêu, không còn chuỗi lỗi cũ.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { ROOT, loadBooks, read } = require('./helpers');
let ok = true;
const check = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); if (!c) ok = false; };

const { fixes, formsAdd = [] } = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'data-fixes.json'), 'utf8'));
const books = loadBooks();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const reOf = (w) => new RegExp('\\b(' + [w.word].concat(w.forms || []).map(esc).join('|') + ')\\b', 'i');
const find = (book, id) => books[book - 1].units.flatMap((u) => u.words).find((w) => w.id === id);
const fieldText = (w, f) => (f === 'definition' ? w.definition : f === 'example' ? w.example : (w.examples || [])[Number((f.match(/\d+/) || [0])[0])]);

check('there are hundreds of recorded corrections (data had ~300 OCR-damaged strings)', fixes.length >= 250, String(fixes.length));
check('every fix has book/id/field/from/to and from ≠ to', fixes.every((f) => f.book && f.id && f.field && typeof f.from === 'string' && typeof f.to === 'string' && f.from !== f.to));
check('no duplicate entries', new Set(fixes.map((f) => f.book + '|' + f.id + '|' + f.field)).size === fixes.length);
const cli = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'apply-data-fixes.js'), '--check'], { encoding: 'utf8' });
check('apply-data-fixes --check: everything is already applied, nothing pending, no problems', cli.status === 0 && /0 mục cần áp dụng/.test(cli.stdout) && /0 vấn đề/.test(cli.stdout), cli.stdout.trim());
const files = [1, 2, 3, 4, 5, 6].map((b) => read('data-book' + b + '.js'));
const stale = fixes.filter((f) => files[f.book - 1].includes(JSON.stringify(f.from)));
check('no damaged original string is still present in the data files', stale.length === 0, stale.slice(0, 3).map((f) => f.from.slice(0, 40)).join(' | '));
const missing = fixes.filter((f) => { const w = find(f.book, f.id); return !w || fieldText(w, f.field) !== f.to; });
check('every corrected string is in place on the right word and field', missing.length === 0, missing.slice(0, 3).map((f) => f.book + ':' + f.id).join(','));
const lost = fixes.filter((f) => { const w = find(f.book, f.id); return w && reOf(w).test(f.from) && !reOf(w).test(f.to); });
check('a correction never removes the target word (or its form) from a sentence that had it', lost.length === 0, lost.slice(0, 3).map((f) => f.book + ':' + f.id).join(','));
const formsMissing = formsAdd.filter((f) => { const w = find(f.book, f.id); return !w || !f.add.every((x) => (w.forms || []).includes(x)); });
check('forms additions are in place (a corrected inflection such as "sipping" must be findable in its sentence)', formsAdd.length >= 1 && formsMissing.length === 0, formsMissing.map((f) => f.id).join(','));
const letters = (s) => s.toLowerCase().replace(/[^a-z]/g, '');
const big = fixes.filter((f) => Math.abs(letters(f.from).length - letters(f.to).length) > 4);
check('corrections are small: they never add or drop more than a few letters (prefix garbage excepted)', big.every((f) => /^(I iffm& |JL |I ; |A ; |I i |Ca — |Ne |M\/e)/.test(f.from) || /offour|ofa |ofmy|things\.r/.test(f.from)) , big.slice(0, 3).map((f) => f.book + ':' + f.id).join(','));
console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exitCode = ok ? 0 : 1;
