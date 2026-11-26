// Tiện ích dùng chung cho các bài test: nạp dữ liệu sách và tách một đoạn code app.js theo mốc.
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

function loadBooks() {
  const books = [];
  global.window = global.window || {};
  for (let b = 1; b <= 6; b++) {
    (0, eval)(read('data-book' + b + '.js'));
    books.push(window.VOCAB_BOOKS['book' + b]);
  }
  return books;
}

// Cắt đoạn app.js từ mốc đầu đến mốc cuối; báo lỗi rõ ràng nếu mốc không còn (code đã đổi cấu trúc).
function cut(src, a, b) {
  const i = src.indexOf(a);
  if (i < 0) throw new Error('Không tìm thấy mốc bắt đầu trong app.js: ' + a);
  const j = src.indexOf(b, i + a.length);
  if (j < 0) throw new Error('Không tìm thấy mốc kết thúc trong app.js: ' + b);
  return src.slice(i, j);
}

// Lấy nguyên một hàm (kể cả async) theo tiêu đề, bằng cách đếm ngoặc nhọn — không phụ thuộc hàm đứng sau nó.
function fnText(src, header) {
  const i = src.indexOf(header);
  if (i < 0) throw new Error('Không tìm thấy hàm trong app.js: ' + header);
  const open = src.indexOf('{', src.indexOf(')', i));
  let depth = 0, j = open;
  for (; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}') { depth--; if (depth === 0) break; }
  }
  return src.slice(i, j + 1);
}

module.exports = { ROOT, read, loadBooks, cut, fnText };
