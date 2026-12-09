# Kế hoạch kiểm thử — Course MVP

## Mục tiêu

Kiểm tra các luồng người dùng chính, xử lý dữ liệu sai, phân quyền, tồn kho và tính nhất quán đơn hàng qua API Express kết nối PostgreSQL thật.

## Môi trường

- PostgreSQL ứng dụng: cổng host 5435, volume riêng.
- PostgreSQL kiểm thử: database thread_test, cổng host 5436, tmpfs riêng.
- API Postman: http://localhost:5012/api.
- Postman/Newman collection chạy tuần tự; seed test trước mỗi lượt.

## Bộ kiểm thử

tests/postman/Thread-Theory-API.postman_collection.json có 50 case phân theo 10 nhóm: xác thực/phiên (9), danh mục (3), sản phẩm admin (5), giỏ/tồn kho (6), hồ sơ/yêu thích (5), coupon/checkout/đơn hàng (9), đánh giá (3), hỏi đáp (3), liên hệ/newsletter (5), thông báo (2).

## Kết quả mong đợi

- Case dương xác nhận mã HTTP, cấu trúc response và dữ liệu đã lưu khi endpoint cung cấp dữ liệu đó.
- Case âm xác nhận API từ chối token thiếu/sai, vai trò không đủ quyền, dữ liệu không hợp lệ, tồn kho thiếu và tài nguyên không thuộc người dùng.
- Không để dữ liệu test thay đổi database ứng dụng.

## Ngoài phạm vi bộ 50 case

Không bao phủ toàn bộ trường hợp biên hoặc tất cả yêu cầu trong đặc tả. Quản lý khách hàng admin, báo cáo analytics, mọi bộ lọc/sắp xếp danh mục và các trạng thái newsletter khác cần thêm test nếu cần kiểm thử đầy đủ.
