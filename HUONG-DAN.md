# Trang Ôn tập học kì I – Lớp 4: hướng dẫn đưa lên Netlify

## Trong thư mục có gì
- `index.html`: trang học.
- `netlify/functions/api.mjs`: máy chủ nhỏ lưu dữ liệu học sinh bằng Netlify Blobs.
- `netlify.toml`: cấu hình Netlify và các tiêu đề bảo mật.
- `package.json`, `package-lock.json`: thư viện cần cho máy chủ.

Lưu ý: kéo thả vào Netlify Drop sẽ KHÔNG chạy phần máy chủ. Hãy dùng một trong hai cách dưới.

## Cách 1: dùng Netlify CLI (khoảng 10 phút)
1. Cài Node.js bản LTS từ nodejs.org.
2. Mở Terminal hoặc PowerShell trong thư mục này, chạy lần lượt:
   ```
   npm install
   npx netlify-cli login
   npx netlify-cli init
   ```
   Lệnh `init` hỏi "Create & configure a new project", chọn đội của anh và đặt tên trang.
3. Đặt tài khoản quản trị (mật khẩu ít nhất 10 kí tự):
   ```
   npx netlify-cli env:set ADMIN_USER tenquantri
   npx netlify-cli env:set ADMIN_PASS "MatKhauDai@2026"
   npx netlify-cli env:set APP_SECRET "mot-chuoi-ngau-nhien-dai-bat-ki"
   ```
4. Đưa lên mạng:
   ```
   npx netlify-cli deploy --prod
   ```
5. Mỗi lần sửa trang hoặc đổi biến môi trường, chạy lại `npx netlify-cli deploy --prod`.

## Cách 2: qua GitHub
1. Đưa thư mục này lên một kho GitHub (riêng tư cũng được).
2. Trên app.netlify.com: Add new project → Import an existing project → chọn kho đó. Netlify tự cài thư viện và chạy.
3. Vào Project configuration → Environment variables, thêm ADMIN_USER, ADMIN_PASS, APP_SECRET, rồi Deploy lại.

## Sau khi đưa lên
- Học sinh vào link, nhập tên và mã bí mật 4 số. Dữ liệu được lưu trên Netlify, học ở máy nào cũng giữ nguyên.
- Quản trị: mở `link-cua-trang/#quan-tri`, hoặc bấm 5 lần vào dòng tiêu đề. Đăng nhập bằng ADMIN_USER và ADMIN_PASS.
- Đổi mật khẩu quản trị: đổi biến ADMIN_PASS trên Netlify rồi deploy lại.
- Xem dữ liệu gốc: Netlify → Project → Blobs → kho `ontap4`.

## Khi thêm hoặc bớt câu hỏi
Bảng `SIZES` đầu file `netlify/functions/api.mjs` ghi số câu của từng phần. Nếu thay đổi số câu, cần cập nhật bảng này, nếu không máy chủ sẽ không ghi nhận điểm phần đó.
