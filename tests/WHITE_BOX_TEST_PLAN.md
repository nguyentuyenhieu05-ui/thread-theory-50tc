# Kế hoạch kiểm thử hộp trắng — Thread Theory Course MVP

## Phạm vi và cách chạy

- Test backend đơn vị: `npm run test:coverage:backend` — route Express với mock PostgreSQL.
- Test frontend: `npm run test:coverage:frontend` — store và component với mock API.
- Test tích hợp PostgreSQL thật: khởi động `docker compose -f compose.test.yaml up -d --wait`, sau đó chạy `npm run test:coverage:integration`. Mặc định suite dùng `thread_test` ở `localhost:5436`; có thể đặt `TEST_DATABASE_URL` để đổi endpoint, nhưng tên database phải kết thúc bằng `test` hoặc `_test`.
- Chạy cả ba lớp (cần PostgreSQL test đang chạy): `npm run test:coverage:all`.
- HTML report: `coverage/index.html` và `frontend/coverage/index.html`.
- Danh sách test case chi tiết bằng tiếng Việt: `tests/WHITE_BOX_TEST_CASES.md`.

## Tiêu chí thiết kế test

Mỗi chức năng cần có test cho dữ liệu hợp lệ, dữ liệu thiếu/sai, biên số lượng/giá trị, phân quyền, trạng thái trước/sau và lỗi phụ thuộc. Test xác nhận cả response lẫn thay đổi state/database. Không được dùng mock làm bằng chứng cho ràng buộc SQL; các ràng buộc phải có test tích hợp PostgreSQL.

## Đã bổ sung trong đợt này

| Khu vực | Test hiện có | Trạng thái gần nhất |
|---|---|---|
| Đăng ký, đăng nhập, token, hai phiên tab, phân quyền | `tests/auth.flow.test.js` | 10 test; dùng mock PostgreSQL |
| Migration: sắp xếp, bỏ qua migration đã chạy, rollback, unlock/release | `tests/migrate.test.js` | 3 test; fake pool, không thay test DB thật |
| Store người dùng | `frontend/src/stores/useUserStore.test.js` | 6 test cho success/error/logout/checkAuth/refresh |
| Store sản phẩm | `frontend/src/stores/useProductStore.test.js` | 4 test cho CRUD, lọc và lỗi |
| Store đơn hàng/thông báo | `frontend/src/stores/useOrderAndNotificationStores.test.js` | 4 test cho cập nhật trạng thái, hủy, đánh dấu đọc và lỗi |
| Trang đăng nhập/đăng ký, giỏ hàng | `frontend/src/pages/AuthPages.test.jsx`, `CartPage.test.jsx` | 4 test UI |
| Trang tài khoản (profile, địa chỉ, wishlist) | `frontend/src/pages/AccountPage.test.jsx` | 3 test UI |
| Trang liên hệ | `frontend/src/pages/ContactPage.test.jsx` | 2 test UI success/error |
| Trang đơn hàng | `frontend/src/pages/OrdersPage.test.jsx` | 3 test UI loading/empty/active/closed/cancel |
| Giỏ hàng, token, trang sản phẩm, sửa sản phẩm | Các test hiện hữu tương ứng | Có một số nhánh chính |
| PostgreSQL integration | `tests/integration/store.integration.test.js` | 9 test, trong đó 1 test chạy đủ 50 request Postman trong cùng process; cần DB test trên cổng 5436 |

## Coverage đo được sau các test mock (không gồm integration)

- Backend unit/mock: 38.44% statements/lines, 78.43% branches, 62.5% functions; `local-server.js` 35.47% lines.
- Frontend unit/UI: 34.68% statements/lines, 65.19% branches, 60.16% functions.
- Integration coverage chưa đo được trong phiên này vì test database 5436 chưa chạy và Docker Engine không khả dụng. Chạy `npm run test:coverage:integration` khi test DB đã sẵn sàng để đo các API route trên PostgreSQL thật.

Coverage thấp cho thấy chưa thể kết luận đã kiểm thử hộp trắng toàn bộ chức năng. Các khu vực backend chưa được gọi trong suite mock gồm nhiều nhánh catalog/cart/profile/wishlist/addresses/coupons/orders/support/reviews/questions/notifications/admin. Frontend còn các page và component như admin/search/category/checkout/FAQ chưa có test riêng. 50 test Postman được gắn vào test integration để đo route coverage, nhưng cần PostgreSQL test trên cổng 5436 hoạt động mới chạy và nhận được số liệu. Tiếp tục dùng integration report để chọn nhánh còn thiếu.
