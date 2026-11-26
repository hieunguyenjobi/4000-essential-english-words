# Báo cáo sửa lỗi dữ liệu (v3.5.2)

**296 chuỗi** (định nghĩa hoặc câu ví dụ) được sửa, cộng 1 dạng từ được bổ sung (`sipping`). Chi tiết từng dòng: `tools/data-fixes.json`.

| Loại lỗi | Số chuỗi | Ví dụ |
|---|---|---|
| Chữ bị dính | 139 | `blocks ofsnow` → `blocks of snow`; `school ora job` → `school or a job`; `Asa result` → `As a result`; `Mysister told me` → `My sister told me` |
| Chữ bị tách | 124 | `a rt` → `art`; `sip pi ng` → `sipping`; `dent i st` → `dentist`; `th under storm` → `thunderstorm` |
| Ký tự rác ở đầu | 6 | `JL If something happens…` → `If something happens…`; `I iffm& To arrive…` → `To arrive…` |
| Dấu nháy rút gọn | 18 | `hadn’ tea ten` → `hadn’t eaten`; `you ’ll` → `you’ll`; `is n’t` → `isn’t` |
| Khác | 9 | `U.S, President` → `U.S. President`; `Don ot` → `Do not`; `upSet` → `upset` |

Theo sách: Book 1: 14, Book 3: 17, Book 4: 93, Book 5: 117, Book 6: 55 (Book 2 không có chuỗi nào được phát hiện là hỏng).

## Cách rà lại
1. Mở `tools/data-fixes.json` và đọc từng cặp `from` → `to`. Đa số sửa lỗi hiển nhiên; hãy chú ý kỹ các tên riêng (`Tommy`, `Robert`, `Todd`, `Sandra`, `Julian`).
2. Chạy `node tools/validate-data.js --strict` (kỳ vọng 0 lỗi) và `node tests/run.js`.
3. Đọc lướt một số unit ngẫu nhiên trong app: bộ kiểm tra tự động không thay được mắt người.

## Giới hạn đã biết
Công cụ không có từ điển đầy đủ nên không bảo đảm đã bắt hết lỗi. Trên dữ liệu gốc, bộ quy tắc kiểm tra hiện tại chỉ bắt được khoảng 78% các chuỗi hỏng; phần còn lại được tìm bằng các cách rà khác (xem lịch sử trong tools/ và danh sách sửa), vẫn có thể còn sót.
