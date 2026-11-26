# Lược đồ dữ liệu từ vựng

Tài liệu này mô tả dữ liệu hiện có (v1) và các trường làm giàu **v2** (tất cả đều tùy chọn) để chuẩn bị bổ sung collocations, đồng/trái nghĩa, gia đình từ… Công cụ kiểm tra: `node tools/validate-data.js [--strict]` (và `npm run validate-data`); bộ test `tests/data-schema.test.js`.

## v1 (đang dùng trong `data-book1.js … data-book6.js`)

```js
window.VOCAB_BOOKS.book1 = { units: [ { id, storyTitle, story, words: [ WORD, … ] }, … ] };
WORD = {
  id: '1-2',                 // duy nhất trong sách (unit-vị trí)
  word: 'agree', pos: 'v.',  // pos ∈ n. v. adj. adv. prep. pron. conj. interj.
  ipa: '/əˈɡriː/',           // luôn nằm giữa hai dấu /
  definition: 'To agree is …', vi: 'đồng ý',
  example: '…', examples: ['…', '…'],   // câu ví dụ chính + câu bổ sung (nên ≥ 2 câu khác nhau, đều chứa từ/dạng biến đổi)
  forms: ['agreed', 'agrees', 'agree'] // các dạng biến đổi dùng để tìm từ trong câu
}
```

## v2: trường làm giàu (tùy chọn, mỗi trường nếu có thì phải hợp lệ)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `collocations` | `[{ p, ex?, vi? }]` ≤ 8 | `p` = cụm 2–60 ký tự **phải chứa từ mục tiêu hoặc một dạng trong `forms`**; `ex` (nếu có) cũng phải chứa từ; không trùng cụm |
| `syn` / `ant` | `[string]` ≤ 8 / ≤ 6 | không trùng chính từ hay dạng biến đổi; không trùng nhau; một từ không được vừa là `syn` vừa là `ant` |
| `family` | `[{ w, pos }]` ≤ 8 | `pos` thuộc danh sách trên; không trùng thành viên; không lặp chính từ trong cùng `pos` |
| `patterns` | `[string]` ≤ 5 | mẫu ngữ pháp, ví dụ `agree with + person` |
| `senses` | `[{ pos, def, ex, vi? }]` ≤ 4 | nghĩa khác của từ; `ex` phải chứa từ |
| `contrast` | `[{ with, note }]` ≤ 4 | ghi chú phân biệt từ gần nghĩa (`note` 10–200 ký tự); không so sánh với chính nó |

Quy tắc chung: mảng rỗng không hợp lệ (bỏ hẳn trường); trường tiếng Anh không chứa chữ Việt (trừ `vi`); trường lạ là cảnh báo, và là **lỗi** khi chạy `--strict` (bắt lỗi gõ nhầm tên trường).

## Quyết định về nơi đặt dữ liệu làm giàu

Dữ liệu làm giàu nên nằm **tách khỏi** `data-book*.js`, để dữ liệu gốc ổn định và có thể phát hành từng đợt nhỏ:

```js
// data-enrich-book1.js  (tùy chọn, nạp cùng sách)
window.VOCAB_ENRICH = window.VOCAB_ENRICH || {};
window.VOCAB_ENRICH.book1 = { '1-2': { collocations: [ … ], syn: [ … ] }, … };
```

`tools/validate-data.js` kiểm tra các file này nếu chúng tồn tại (id không có trong sách là lỗi).

**App đã nạp dữ liệu làm giàu:** thêm `enrich: 'data-enrich-bookN.js'` vào mục sách trong mảng `BOOKS` của `app.js` (và thêm file vào danh sách `CORE` trong `sw.js` để dùng offline). File là **tùy chọn**: nếu tải lỗi, việc học vẫn bình thường. Mỗi mục được làm sạch khi nạp (sai kiểu/quá dài thì bỏ) nên dữ liệu hỏng không làm vỡ giao diện.

Hiện có `data-enrich-book1.js` cho **Book 1, Unit 1 (20 từ)** — bản nháp do trợ lý AI soạn, đã qua công cụ kiểm tra hình thức nhưng **chưa được người biên tập duyệt về nghĩa và độ tự nhiên**; cụm từ chưa có nghĩa tiếng Việt (`vi`).

Dữ liệu làm giàu được dùng ở:
- mặt sau flashcard: mục thu gọn "Xem thêm về từ này" (cụm đi kèm, đồng/trái nghĩa, gia đình từ, mẫu câu, phân biệt từ gần nghĩa, nghĩa khác);
- dạng bài **Word formation** (`family_pos`): cần `family` có thành viên khác loại từ và duy nhất trong loại từ đó, cộng đủ từ gây nhiễu;
- dạng bài **Complete the collocation** (`colloc_choice`): cần một cụm có ≥ 3 từ ngữ cảnh. Đáp án nhiễu tự chọn (cùng loại từ), loại các từ đồng/trái nghĩa/gia đình và các từ có chính cụm đó trong dữ liệu. **Hạn chế:** với từ chưa có dữ liệu, app không biết chúng có ghép được hay không, nên đôi khi một đáp án nhiễu cũng đúng (ví dụ "arrive with someone"); vì vậy phản hồi luôn liệt kê các cụm quen thuộc. Hướng cải thiện: thêm danh sách đáp án sai do người soạn kiểm chứng cho từng cụm.

Từ có dữ liệu làm giàu mới được thêm các dạng bài này vào vòng ôn (từ box 3 trở lên), các từ còn lại không đổi.

## Quy trình biên soạn đề xuất

1. Viết hoặc sinh nội dung cho **một đợt nhỏ** (ví dụ một sách hay vài unit).
2. Chạy `node tools/validate-data.js --strict` và sửa mọi lỗi.
3. **Duyệt mẫu bằng mắt người** (nên duyệt một phần đáng kể mỗi đợt; nội dung do AI sinh ra có thể sai nghĩa hoặc không tự nhiên và công cụ chỉ kiểm hình thức, không kiểm đúng sai ngữ nghĩa).
4. Phát hành, dùng thử, rồi mới mở rộng.

Công cụ **không** kiểm tra được: cụm từ có tự nhiên không, từ đồng nghĩa có đúng nghĩa trong ngữ cảnh không, bản quyền nội dung.

## Chất lượng văn bản và việc sửa lỗi dữ liệu

Dữ liệu gốc có khoảng **300 chuỗi bị hỏng kiểu OCR** (chữ bị tách `te le phone`, chữ bị dính `ofsnow`, `ora job`, `Mysister`, ký tự rác ở đầu câu `JL If…`, `I iffm& To…`, dấu cách thừa trong `n’t`/`’ll`…). Đã sửa bằng một danh sách **có thể kiểm tra từng dòng**:

- `tools/data-fixes.json`: từng cặp chuỗi gốc → chuỗi đã sửa (và `formsAdd` cho dạng từ phải bổ sung).
- `tools/apply-data-fixes.js` (`npm run apply-data-fixes`; thêm `--check` để chỉ kiểm tra): áp dụng vào `data-book*.js`, chạy lại nhiều lần vẫn an toàn.
- `docs/data-fixes-report.md`: thống kê theo loại và ví dụ.

`tools/validate-data.js` có thêm các quy tắc để lỗi kiểu này không quay lại: mảnh từ nghi bị tách (1–2 chữ cái không phải từ thật), chữ hoa giữa từ, thừa dấu cách trước dấu nháy rút gọn hay dấu câu, dấu câu dính chữ, ký tự lạ, câu không kết thúc bằng dấu câu, định nghĩa bắt đầu bằng ký tự rác, và chữ dính nghi vấn (`ofa`, `ora`, `ofsnow`, `Mysister`… dựa trên tần suất trong chính kho dữ liệu).

**Giới hạn:** các quy tắc không dùng từ điển, nên chỉ bắt được khoảng **78%** các chuỗi hỏng của dữ liệu gốc (đo trên bản gốc trước khi sửa). Những lỗi chữ dính vào từ hiếm (ví dụ `felta`, `vesselis`) hoặc chữ tách chỉ gồm các từ có thật vẫn cần người đọc. Dữ liệu hiện tại đã được rà bằng nhiều cách nhưng **chưa được người biên tập đọc lại toàn bộ** nên có thể còn sót lỗi.
