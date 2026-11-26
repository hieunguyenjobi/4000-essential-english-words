// Lược đồ dữ liệu v2 và công cụ kiểm tra tools/validate-data.js
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { ROOT, loadBooks } = require('./helpers');
const { validateWord, validateBook } = require(path.join(ROOT, 'tools', 'validate-data.js'));
let ok = true;
const check = (n, c, i = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); if (!c) ok = false; };

const books = loadBooks();
const fixture = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'enrich-sample.json'), 'utf8'));
delete fixture._comment;
const base = { id: '1-2', word: 'agree', ipa: '/əˈɡriː/', pos: 'v.', definition: 'To agree is to have the same opinion.', example: 'I agree with you.', vi: 'đồng ý', forms: ['agreed', 'agree', 'agrees'] };
const errs = (extra, opts) => validateWord(Object.assign({}, base, extra), opts).filter((i) => i.level === 'error');
const has = (list, field) => list.some((i) => i.field.startsWith(field));

check('real data (v1, no enrichment) passes strict validation with zero errors', books.every((b) => validateBook(b, null, { strict: true }).filter((i) => i.level === 'error').length === 0));
const merged = validateBook(books[0], fixture, { strict: true }).filter((i) => i.level === 'error');
check('sample enrichment merges into real words and validates cleanly', merged.length === 0, merged.map((i) => i.id + ' ' + i.field + ': ' + i.msg).join(' | '));
check('enrichment for an id that does not exist is an error', validateBook(books[0], { '999-9': { syn: ['x1'] } }).some((i) => i.field === 'id' && /không tồn tại/.test(i.msg)));
check('a plain v1 word is valid', errs({}).length === 0);

// --- collocations ---
check('collocation must contain the headword or a form', has(errs({ collocations: [{ p: 'make a decision' }] }), 'collocations'));
check('collocation with an inflected form is accepted', errs({ collocations: [{ p: 'agreed on the price' }] }).length === 0);
check('duplicate collocations rejected (case-insensitive)', has(errs({ collocations: [{ p: 'agree with me' }, { p: 'Agree with ME' }] }), 'collocations'));
check('collocation example must contain the target word', has(errs({ collocations: [{ p: 'agree with me', ex: 'We talked a lot.' }] }), 'collocations[0].ex'));
check('Vietnamese letters rejected in English fields but allowed in vi glosses', has(errs({ collocations: [{ p: 'agree với tôi' }] }), 'collocations') && errs({ collocations: [{ p: 'agree with me', vi: 'đồng ý với tôi' }] }).length === 0);
check('empty array must be omitted instead', has(errs({ syn: [] }), 'syn'));
check('too many items rejected', has(errs({ syn: Array.from({ length: 9 }, (_, i) => 'synonym' + i) }), 'syn'));
// --- syn / ant ---
check('synonym equal to the headword or a form rejected', has(errs({ syn: ['Agreed'] }), 'syn[0]'));
check('same word cannot be both synonym and antonym', has(errs({ syn: ['concur'], ant: ['Concur'] }), 'ant'));
// --- family ---
check('word family needs a valid pos', has(errs({ family: [{ w: 'agreement', pos: 'noun' }] }), 'family'));
check('word family cannot repeat the headword in the same pos', has(errs({ family: [{ w: 'agree', pos: 'v.' }] }), 'family') && errs({ family: [{ w: 'agree', pos: 'n.' }] }).length === 0);
check('duplicate family member rejected', has(errs({ family: [{ w: 'agreement', pos: 'n.' }, { w: 'Agreement', pos: 'n.' }] }), 'family'));
// --- senses / contrast / patterns ---
check('sense example must contain the target', has(errs({ senses: [{ pos: 'v.', def: 'To say yes.', ex: 'We talked.' }] }), 'senses[0].ex'));
check('contrast needs a real note and cannot compare a word with itself', has(errs({ contrast: [{ with: 'accept', note: 'short' }] }), 'contrast') && has(errs({ contrast: [{ with: 'agree', note: 'Agree is similar to agree in every way.' }] }), 'contrast'));
check('patterns must be reasonable strings', has(errs({ patterns: ['ab'] }), 'patterns[0]'));
// --- strictness / v1 ---
check('unknown field: warning normally, error in strict mode (typo guard)', validateWord({ ...base, colocations: [] }).every((i) => i.level === 'warn') && validateWord({ ...base, colocations: [] }, { strict: true }).some((i) => i.level === 'error'));
check('v1 guards: bad IPA, bad pos, missing vi are errors', has(errs({ ipa: 'əˈɡriː' }), 'ipa') && has(errs({ pos: 'verb' }), 'pos') && has(errs({ vi: '' }), 'vi'));

// --- chất lượng văn bản (lỗi OCR đã từng có trong dữ liệu gốc) ---
{
  const T = (field, text) => validateWord(Object.assign({}, base, field === 'definition' ? { definition: text } : field === 'example' ? { example: text } : { examples: [text] }), { strict: false }).filter((i) => i.level === 'error');
  const flagged = (text, f = 'example') => T(f, text).length > 0;
  check('text rule: split word fragments are caught ("a rt", "te le phone")', flagged('Her idea of a rt is strange.') && flagged('I answered the te le phone.') && !flagged('I like art and music.'));
  check('text rule: space before a contraction apostrophe ("you ’ll") is caught', flagged('If you look, you ’ll find it.') && !flagged('If you look, you’ll find it.'));
  check('text rule: punctuation glued to the next word ("things.r things") is caught', flagged('We saw things.r things.') && !flagged('We saw things. Then we left.'));
  check('text rule: garbage prefix in a definition ("JL If…", "I iffm& To…") is caught', flagged('JL If something happens, it is sudden.', 'definition') && flagged('I iffm& To arrive is to get there.', 'definition') && !flagged('To arrive is to get there.', 'definition'));
  check('text rule: mixed-case token ("upSet") and stray symbols are caught', flagged('She was angry or upSet.') && flagged('She said & left.') && !flagged('She was angry or upset.'));
  check('text rule: legitimate abbreviations, semicolons and “and/or” are NOT flagged', !flagged('Mr. Smith lives in the U.S. and he, she and/or I agree; it is fine.') && !flagged('It was 5 p.m. on the 2nd of May; we agreed.'));
  check('text rule: sentence must end with punctuation; double spaces rejected', flagged('We agreed') && flagged('We  agreed.') && !flagged('We agreed.'));
  const bookWith = (text) => ({ units: [{ words: [Object.assign({}, base, { example: text })] }] });
  const glue = (text) => validateBook(bookWith(text), null).filter((i) => /chữ dính/.test(i.msg)).length > 0;
  check('glue rule: "ofsnow", "ofa", "ora" glued function words are caught; real words (office, often, around) are not', glue('She built blocks ofsnow.') && glue('A cluster ofa tree.') && glue('School ora job.') && !glue('The office is often busy around noon.'));
}
// --- CLI ---
const cli = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'validate-data.js'), '--strict'], { encoding: 'utf8' });
check('CLI passes on the real data', cli.status === 0 && /0 lỗi/.test(cli.stdout), cli.stdout.trim().split('\n').pop());
console.log(ok ? 'ALL PASS' : 'SOME FAILED'); process.exitCode = ok ? 0 : 1;
