# Postman API suite — 50 test cases

Collection có đúng 50 request kiểm thử có assertion, chạy tuần tự với PostgreSQL thật nhưng cô lập trong database thread_test. Import hai file JSON trong thư mục này vào Postman; chọn environment Thread Theory Course MVP - Isolated Test DB.

## Chuẩn bị

- Docker Desktop đang chạy.
- Node.js 22 trở lên.
- Postman (hoặc Newman để chạy headless).

Từ terminal tại thư mục gốc dự án:

    npm ci
    docker compose -f compose.test.yaml up -d --wait

## Chạy API cho Postman

Mở terminal thứ hai:

    $env:DATABASE_URL = "postgres://thread_test:thread_test@localhost:5436/thread_test"
    $env:JWT_SECRET = "course-mvp-local-test-secret-change-me"
    $env:PORT = "5012"
    $env:ADMIN_EMAIL = "admin@thread.local"
    $env:ADMIN_PASSWORD = "admin123"
    npm start

Mở terminal thứ ba và chuẩn bị lại fixtures trước mỗi lần chạy Postman GUI:

    $env:TEST_DATABASE_URL = "postgres://thread_test:thread_test@localhost:5436/thread_test"
    npm run postman:seed

Trong Postman, chạy collection trên environment đã import. Giữ đúng thứ tự request và không chạy song song.

## Chạy tự động bằng Newman

Khi API ở cổng 5012 đang chạy:

    npm run test:postman

Lệnh trên seed lại database test rồi chạy collection. Dừng API bằng Ctrl+C, sau đó dừng database test:

    docker compose -f compose.test.yaml down

Database test dùng tmpfs và có thể xóa khi container dừng. Seeder từ chối database không có tên kết thúc bằng test hoặc _test; không đổi TEST_DATABASE_URL sang database ứng dụng.

## Phạm vi 50 case

| Nhóm | Số case | Nội dung |
|---|---:|---|
| Health, xác thực và phiên | 9 | Health, token bắt buộc, đăng ký/đăng nhập, quyền admin/customer, logout và cô lập phiên |
| Danh mục | 3 | Danh sách, tìm kiếm, chi tiết sản phẩm |
| Quản trị sản phẩm | 5 | Tạo, đọc, sửa, dữ liệu sai và chặn customer |
| Giỏ hàng và tồn kho | 6 | Quyền truy cập, giỏ rỗng, thêm/sửa/xóa, giới hạn tồn kho |
| Hồ sơ và yêu thích | 5 | Cập nhật hồ sơ, đọc lại, thêm/xem/bỏ yêu thích |
| Coupon, checkout và đơn hàng | 9 | Coupon, điều kiện checkout, xác nhận mô phỏng, tổng tiền, quyền sở hữu |
| Đánh giá | 3 | Tạo đánh giá sau mua, duyệt và hiển thị công khai |
| Hỏi đáp | 3 | Đặt câu hỏi, trả lời và đọc câu trả lời |
| Liên hệ và newsletter | 5 | Gửi liên hệ, cập nhật trạng thái, đăng/hủy nhận và gửi newsletter mô phỏng |
| Thông báo | 2 | Đọc thông báo và đánh dấu đã đọc |

Đây là bộ kiểm thử cốt lõi cho môn học, không phải kiểm thử toàn bộ đặc tả. Các chức năng quản lý khách hàng và phân tích admin chưa nằm trong 50 case này.
