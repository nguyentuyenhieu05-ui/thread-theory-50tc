# Thread Theory Store — Course MVP

Ứng dụng web bán quần áo phục vụ môn Kiểm thử phần mềm. Dự án độc lập, có giao diện React/Vite, API Express và PostgreSQL. Bộ Postman tập trung vào 50 tình huống kiểm thử chức năng. Thanh toán và gửi bản tin là mô phỏng.

## Chức năng

- Duyệt, tìm kiếm và xem chi tiết sản phẩm.
- Đăng ký, đăng nhập, hồ sơ và phiên đăng nhập độc lập theo tab.
- Quản trị sản phẩm và phân quyền admin/customer.
- Giỏ hàng, kiểm tra tồn kho, danh sách yêu thích và địa chỉ giao hàng.
- Coupon, checkout mô phỏng, đơn hàng và kiểm soát quyền sở hữu.
- Đánh giá, hỏi đáp sản phẩm, liên hệ, đăng ký newsletter và thông báo.

## Chạy website

1. Cài Docker Desktop và khởi động Docker Engine.
2. Mở thư mục này trong VS Code, mở Terminal và chạy:

   docker compose up --build

3. Mở http://localhost:5002. Dừng bằng Ctrl+C, sau đó chạy docker compose down. Dữ liệu ứng dụng nằm trong Docker volume riêng của dự án. Không dùng docker compose down -v nếu muốn giữ dữ liệu.

Database ứng dụng dùng cổng host 5435. Các cổng của dự án này được tách khỏi repo cũ để có thể chạy song song.

## Chạy Postman với PostgreSQL thật, cô lập

Xem hướng dẫn tại tests/postman/README.md. Tóm tắt: cài dependencies bằng npm ci, khởi động database test ở cổng 5436, chạy API test ở cổng 5012, seed dữ liệu rồi import collection và environment Postman. Database kiểm thử không dùng chung volume với website.

## Kiểm thử tự động

    npm ci
    npm ci --prefix frontend
    npm test
    npm run lint --prefix frontend
    npm run build --prefix frontend

Để chạy 50 Postman case bằng Newman, API test phải đang chạy ở cổng 5012:

    npm run test:postman

Collection chạy tuần tự vì một số case dùng dữ liệu và token được tạo ở case trước. postman:seed chỉ được phép dọn database có tên kết thúc bằng _test hoặc test.

## Lưu ý phạm vi

File docs/Software_Specification.docx là đặc tả nguồn dùng để tham khảo. Bộ 50 test case là tập chọn lọc cho các luồng chính, không bao phủ mọi yêu cầu trong tài liệu. Thanh toán không thu tiền thật và newsletter không gửi email.

## Kiểm thử hộp trắng và coverage

Chạy `npm test` để chạy unit/UI test hiện có. Chạy `npm run test:coverage` để xuất báo cáo line/branch coverage cho backend mock và frontend. Test với PostgreSQL thật cần database kiểm thử riêng đang chạy; xem `tests/WHITE_BOX_TEST_PLAN.md` và `tests/integration/store.integration.test.js`.

Danh sách test case hộp trắng và trạng thái coverage: `tests/WHITE_BOX_TEST_CASES.md` và `tests/WHITE_BOX_TEST_PLAN.md`.
