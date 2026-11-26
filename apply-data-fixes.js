#!/usr/bin/env node
/**
 * Áp dụng tools/data-fixes.json vào data-book*.js (thay đúng chuỗi gốc bằng chuỗi đã sửa).
 *   node tools/apply-data-fixes.js           # áp dụng
 *   node tools/apply-data-fixes.js --check   # chỉ kiểm tra, không ghi (thoát mã 1 nếu còn việc phải làm hoặc có lỗi)
 * Chạy lại nhiều lần vẫn an toàn: mục đã áp dụng được bỏ qua.
 */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const check = process.argv.includes('--check');
const { fixes, formsAdd = [] } = JSON.parse(fs.readFileSync(path.join(__dirname, 'data-fixes.json'), 'utf8'));
const files = {};
let applied = 0, already = 0, problems = 0;
fixes.forEach((f) => {
  const file = path.join(root, 'data-book' + f.book + '.js');
  files[file] = files[file] || fs.readFileSync(file, 'utf8');
  const from = JSON.stringify(f.from), to = JSON.stringify(f.to);
  const nFrom = files[file].split(from).length - 1, nTo = files[file].split(to).length - 1;
  if (nFrom === 1) { files[file] = files[file].replace(from, () => to); applied++; }
  else if (nFrom === 0 && nTo >= 1) already++;
  else { problems++; console.log('PROBLEM book' + f.book + ' ' + f.id + ' ' + f.field + ': chuỗi gốc xuất hiện ' + nFrom + ' lần'); }
});
// Bổ sung dạng biến đổi (forms) cho những từ mà câu đã sửa dùng dạng chưa có trong danh sách
formsAdd.forEach((f) => {
  const file = path.join(root, 'data-book' + f.book + '.js');
  files[file] = files[file] || fs.readFileSync(file, 'utf8');
  const re = new RegExp('(\\{ id: "' + f.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '",[^\\n]*?forms: )(\\[[^\\]]*\\])');
  const m = files[file].match(re);
  if (!m) { problems++; console.log('PROBLEM book' + f.book + ' ' + f.id + ': không tìm thấy dòng forms'); return; }
  const cur = JSON.parse(m[2]);
  const missing = f.add.filter((x) => !cur.includes(x));
  if (!missing.length) { already++; return; }
  const next = cur.slice(0, -1).concat(missing, cur.slice(-1));        // đặt dạng mới trước dạng gốc (giữ thứ tự cũ)
  files[file] = files[file].replace(re, (_, pre) => pre + '[' + next.map((x) => JSON.stringify(x)).join(', ') + ']');
  applied++;
});
if (!check) Object.entries(files).forEach(([file, text]) => fs.writeFileSync(file, text));
console.log((check ? '[kiểm tra] ' : '') + applied + ' mục ' + (check ? 'cần áp dụng' : 'đã áp dụng') + ', ' + already + ' mục đã áp dụng từ trước, ' + problems + ' vấn đề.');
process.exitCode = problems || (check && applied) ? 1 : 0;
