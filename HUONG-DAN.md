# Hướng dẫn đưa trang lên Vercel

## Cấu trúc
- `index.html`: trang học (học sinh, phụ huynh, quản trị).
- `api/index.js`: hàm máy chủ trên Vercel, lưu dữ liệu bằng Upstash Redis.
- `lib/core.mjs`: phần xử lý chính của máy chủ (đăng nhập, lưu điểm, bảng vinh danh, phụ huynh, quản trị).
- `vercel.json`: chuyển mọi đường dẫn /api/... vào hàm máy chủ và đặt các tiêu đề bảo mật.

## Lần đầu cài đặt
1. vercel.com → Add New → Project → Import kho GitHub `minhhieu4a5` → Framework Preset: Other → Deploy.
2. Trong project: Storage → Create Database → Upstash for Redis (gói miễn phí) → Connect vào project này.
   Vercel tự thêm biến KV_REST_API_URL và KV_REST_API_TOKEN.
3. Settings → Environment Variables, thêm:
   - ADMIN_USER: tên đăng nhập quản trị
   - ADMIN_PASS: mật khẩu, ít nhất 10 kí tự
   - APP_SECRET: một chuỗi ngẫu nhiên dài
4. Deployments → bản mới nhất → Redeploy (để nhận biến môi trường).
5. Kiểm tra: mở `link/api/ping` thấy {"online":true,"admin":true} là đúng.

## Sử dụng
- Học sinh: mở link, nhập tên và mã bí mật 4 số, chọn bạn đồng hành.
- Phụ huynh: ở màn hình vào học bấm “Bố mẹ xem kết quả học tập” (hoặc mở `link/#phu-huynh`), nhập tên của con và mã phụ huynh 6 số. Con lấy mã trong mục “Thành tích của em”, hoặc quản trị cấp mã.
- Quản trị: mở `link/#quan-tri` hoặc bấm 5 lần vào tiêu đề trang.

## Cập nhật về sau
Sửa file trên GitHub (nhánh main), Vercel tự triển khai lại.
Nếu thay đổi số câu của các phần, cập nhật bảng SIZES trong `lib/core.mjs`.
