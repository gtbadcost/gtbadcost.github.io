# BADMINTON - COST - TTGT

Web ghi trận cầu lông và chia tiền sân: **https://gtbadcost.github.io/**

## Dùng thế nào

1. **Thông tin buổi** – tên sân, địa chỉ, ngày, khung giờ, sân số (VD `5, 6`), host, tên nhóm (tùy chọn).
   Dán danh sách người chơi, mỗi dòng 1 người (`1. Khang`, `2. Yến nữ`, `My (nữ)`).
2. **Bảng trận** – mỗi round có 1 cột cho mỗi sân. Bấm ô để tick người vào sân (tối đa 4).
   Đánh xong bấm **Done** ở đầu cột, chọn người thắng (hoặc bỏ trống nếu không ghi thắng/thua).
   Người chưa Done ở sân này thì chưa tick được sang sân khác. Round mới tự thêm.
3. **Tổng hợp & tiền** – nhập tiền thuê sân, số quả cầu, giá/quả, cách làm tròn, tải ảnh QR chuyển khoản của host.
   Bảng thống kê (tổng trận, thắng, thua, tỷ lệ thắng, % tham gia, thành tiền) có nút **PDF** hóa đơn cho từng người,
   **PDF tất cả** (1 trang tổng hợp + hóa đơn từng người) và **ảnh PNG** để gửi nhóm.

## Cách tính tiền

```
Tổng chi       = tiền thuê sân + số quả cầu × giá/quả
Tổng lượt      = tổng số trận đã Done của tất cả mọi người
Tiền người i   = Tổng chi × (số trận của người i ÷ Tổng lượt), rồi làm tròn theo lựa chọn
```

Chỉ các sân đã **Done** mới được tính.

## Dữ liệu

Mọi dữ liệu (kể cả ảnh QR) nằm trong trình duyệt của người dùng (localStorage), không gửi lên máy chủ nào.
**Lưu file** xuất buổi chơi ra `.json`, **Mở file** để mở lại hoặc chuyển sang máy khác.

## Mã nguồn

Trang tĩnh, không thư viện ngoài: `index.html`, `css/style.css`, `js/app.js`, `js/pdf.js`
(PDF tự viết: mỗi trang vẽ trên canvas nên tiếng Việt dùng font của máy, lưu thành ảnh JPEG trong PDF, có link bấm được ở chân trang).

Kiểm tra PDF: `node tests/pdf_check.js` rồi `python tests/pdf_check.py` (cần PyMuPDF).
