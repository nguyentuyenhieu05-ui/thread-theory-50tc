# Test case hộp trắng — Thread Theory Course MVP

Danh sách dưới đây khớp với các test tự động hiện có. `npm test` chạy WB-001–WB-048. Các test WB-001–WB-010 dùng mock PostgreSQL để kiểm tra nhánh API; các test migration dùng fake pool; test frontend mock API. Vì vậy chúng không thay thế integration test trên PostgreSQL thật.

## Unit test và UI test

| ID | File test | Tình huống | Kết quả mong đợi |
|---|---|---|---|
| WB-001 | tests/auth.flow.test.js | Đăng ký hợp lệ → xem hồ sơ → đăng xuất → đăng nhập lại | Tạo tài khoản và token; token cũ bị thu hồi; đăng nhập lại truy cập được hồ sơ. |
| WB-002 | tests/auth.flow.test.js | Đăng ký thiếu trường hoặc mật khẩu ngắn | API trả 400 và không tạo phiên đăng nhập. |
| WB-003 | tests/auth.flow.test.js | Đăng ký trùng email | API trả 409 với thông báo đã tồn tại. |
| WB-004 | tests/auth.flow.test.js | Đăng nhập email không tồn tại | API trả 401 và không cấp token. |
| WB-005 | tests/auth.flow.test.js | Đăng nhập tài khoản có thật với mật khẩu sai | API trả 401, không cấp access token. |
| WB-006 | tests/auth.flow.test.js | Đăng nhập email viết hoa/thường khác nhau | Đăng nhập thành công và token được cấp. |
| WB-007 | tests/auth.flow.test.js | Xem hồ sơ không có bearer token | API trả 401. |
| WB-008 | tests/auth.flow.test.js | Customer gọi chức năng chỉ dành cho admin | API trả 403. |
| WB-009 | tests/auth.flow.test.js | Checkout khi giỏ hàng rỗng | API trả 400, không tạo đơn. |
| WB-010 | tests/auth.flow.test.js | Hai phiên đăng nhập độc lập; đăng xuất một phiên | Phiên đã logout nhận 401; token phiên còn lại vẫn hợp lệ. |
| WB-011 | tests/migrate.test.js | Migration được sắp xếp, file sai tên bỏ qua, migration đã chạy không chạy lại | Chỉ file SQL hợp lệ chưa có trong schema_migrations được thực thi và commit. |
| WB-012 | tests/migrate.test.js | Migration lỗi giữa transaction | Rollback được gọi; advisory lock được mở và client được release. |
| WB-013 | tests/migrate.test.js | Không lấy được advisory lock | Lỗi được trả về; client release; không gọi unlock khi chưa có lock. |
| WB-014 | frontend/src/lib/authToken.test.js | Token tồn tại qua reload trong cùng tab | Token được lưu và đọc từ sessionStorage của tab. |
| WB-015 | frontend/src/lib/authToken.test.js | Logout xóa token của tab hiện tại | Token bị xóa khỏi sessionStorage. |
| WB-016 | frontend/src/stores/useUserStore.test.js | Mật khẩu xác nhận không khớp | Không gọi API đăng ký; loading tắt; hiện thông báo phù hợp. |
| WB-017 | frontend/src/stores/useUserStore.test.js | Đăng ký và đăng nhập thành công | State user, loading và token cập nhật đúng. |
| WB-018 | frontend/src/stores/useUserStore.test.js | API đăng ký/đăng nhập trả lỗi | Loading được tắt và hiện thông báo lỗi từ server. |
| WB-019 | frontend/src/stores/useUserStore.test.js | API logout lỗi mạng | Vẫn xóa token cục bộ và user trong tab. |
| WB-020 | frontend/src/stores/useUserStore.test.js | checkAuth không có token, thành công hoặc lỗi | Không gọi profile khi thiếu token; các nhánh còn lại cập nhật user/checkingAuth đúng. |
| WB-021 | frontend/src/stores/useUserStore.test.js | Refresh token thành công hoặc thất bại | Thành công lưu token mới; thất bại xóa token/user và ném lỗi. |
| WB-022 | frontend/src/stores/useCartStore.test.js | Thêm hai biến thể cùng sản phẩm | Mỗi biến thể thành item riêng, giá theo biến thể, tổng tiền đúng. |
| WB-023 | frontend/src/stores/useCartStore.test.js | Cập nhật số lượng rồi xóa một biến thể | Chỉ biến thể chọn bị xóa; subtotal được tính lại. |
| WB-024 | frontend/src/stores/useCartStore.test.js | Áp dụng coupon phần trăm | Coupon được lưu và total giảm đúng theo tỷ lệ. |
| WB-025 | frontend/src/stores/useProductStore.test.js | Tạo sản phẩm thành công/lỗi | Thành công thêm vào state; lỗi trả false và kết thúc loading. |
| WB-026 | frontend/src/stores/useProductStore.test.js | Lọc danh sách và phân trang | Query bỏ giá trị rỗng/null; danh sách và pagination được cập nhật. |
| WB-027 | frontend/src/stores/useProductStore.test.js | Lỗi tải danh sách và tải chi tiết | Đặt error phù hợp; chi tiết lỗi trả null. |
| WB-028 | frontend/src/stores/useProductStore.test.js | Xóa, bật nổi bật, cập nhật sản phẩm và lỗi tương ứng | State danh sách đổi đúng; lỗi không để loading treo. |
| WB-029 | frontend/src/stores/useOrderAndNotificationStores.test.js | Tải đơn customer/admin, cập nhật trạng thái, hủy đơn | API path đúng; state đơn hàng cập nhật và kết quả hủy trả true. |
| WB-030 | frontend/src/stores/useOrderAndNotificationStores.test.js | Các API đơn hàng gặp lỗi | Loading kết thúc; toast lỗi; hủy đơn trả false. |
| WB-031 | frontend/src/stores/useOrderAndNotificationStores.test.js | Đánh dấu một/all thông báo đã đọc | Cờ read đổi đúng; số unread không âm. |
| WB-032 | frontend/src/stores/useOrderAndNotificationStores.test.js | Response thông báo rỗng hoặc API lỗi | Dùng giá trị mặc định; loading kết thúc; hiện toast khi lỗi. |
| WB-033 | frontend/src/pages/AuthPages.test.jsx | Gửi form login và trạng thái loading | Gọi login với email/mật khẩu đã nhập; nút bị khóa khi loading. |
| WB-034 | frontend/src/pages/AuthPages.test.jsx | Gửi form signup và trạng thái loading | Gọi signup với đủ bốn trường; hiển thị loading. |
| WB-035 | frontend/src/pages/CartPage.test.jsx | Giỏ hàng rỗng | Hiện trạng thái rỗng; ẩn khu vực checkout/coupon. |
| WB-036 | frontend/src/pages/CartPage.test.jsx | Giỏ hàng có sản phẩm | Hiện item, gợi ý mua thêm, tóm tắt đơn và coupon. |
| WB-037 | frontend/src/pages/OrdersPage.test.jsx | Đang tải và danh sách đơn trống | Hiện đúng trạng thái đang tải/trống và gọi fetch đơn hàng. |
| WB-038 | frontend/src/pages/OrdersPage.test.jsx | Đơn processing có tracking/địa chỉ; hủy theo xác nhận | Render thông tin; từ chối không hủy khi confirm=false, gọi hủy khi confirm=true. |
| WB-039 | frontend/src/pages/OrdersPage.test.jsx | Đơn đã đóng | Ẩn tiến trình giao hàng và nút hủy. |
| WB-040 | frontend/src/pages/AccountPage.test.jsx | Cập nhật tên hồ sơ | Gửi PATCH đúng tên, tải lại user và hiện thành công. |
| WB-041 | frontend/src/pages/AccountPage.test.jsx | Thêm địa chỉ rồi xóa địa chỉ đã lưu | Gửi dữ liệu form, reset form; gọi DELETE đúng ID. |
| WB-042 | frontend/src/pages/AccountPage.test.jsx | Xóa wishlist và xử lý lỗi profile/address/wishlist | Item yêu thích biến mất sau thành công; API lỗi hiện thông báo phù hợp. |
| WB-043 | frontend/src/pages/ContactPage.test.jsx | Gửi form liên hệ hợp lệ | Gửi đúng dữ liệu, báo thành công và reset form. |
| WB-044 | frontend/src/pages/ContactPage.test.jsx | API liên hệ lỗi | Hiện thông báo lỗi và bật lại nút gửi. |
| WB-045 | frontend/src/pages/HomePage.test.jsx | Render danh mục và sản phẩm nổi bật | Các phần danh mục/sản phẩm hiển thị. |
| WB-046 | frontend/src/pages/ProductDetailPage.test.jsx | Chọn variant và thêm vào giỏ | Sản phẩm được thêm với biến thể được chọn. |
| WB-047 | frontend/src/components/ProductsList.test.jsx | Mở form sửa sản phẩm | Dialog hiện giữa màn hình; nút Cancel đóng dialog. |
| WB-048 | frontend/src/components/UpdateProductForm.test.jsx | Gửi dữ liệu sản phẩm sau chỉnh sửa | Callback nhận các trường đã cập nhật. |

## Integration test với PostgreSQL thật

Chạy `docker compose -f compose.test.yaml up -d --wait`, rồi `npm run test:coverage:integration`. Suite từ chối database không có tên kết thúc bằng `test` hoặc `_test`. Có 9 test integration trong `tests/integration/store.integration.test.js`; một test khởi chạy đủ 50 request Postman với Express và PostgreSQL trong cùng tiến trình để đo coverage route API.

| ID | Tình huống | Kết quả mong đợi |
|---|---|---|
| DBI-001 | Chạy migration và khởi động migration lần hai | Có đủ phiên bản migration, dữ liệu seed đúng; lần hai không chạy lại. |
| DBI-002 | Cập nhật tồn kho âm / variants sai cấu trúc | PostgreSQL từ chối bằng constraint; dữ liệu cũ không đổi. |
| DBI-003 | Đăng ký và đọc hồ sơ | User được lưu thật và profile trả đúng role/email. |
| DBI-004 | Lọc danh sách sản phẩm | Kết quả thỏa category, giá và tồn kho. |
| DBI-005 | Admin tạo/sửa/đọc/xóa sản phẩm | CRUD cập nhật đúng và sản phẩm đã xóa trả 404. |
| DBI-006 | Checkout variant, xác nhận lặp, hủy đơn | Tồn kho trừ đúng một lần, checkout idempotent, hủy hoàn tồn kho. |
| DBI-007 | Hết tồn kho sau khi checkout bắt đầu | Trả 409 và rollback; không tạo order, giữ cart/tồn kho. |
| DBI-008 | Chạy collection Postman 50 case trong cùng tiến trình | 50 request chạy tuần tự, assertions không thất bại; route được tính coverage. |
| DBI-009 | Customer truy cập API admin | Trả 403. |

## Coverage gần nhất

- Backend unit/mock: 38.44% line, 78.43% branch; `local-server.js` 35.47% line.
- Frontend unit/UI: 34.68% line, 65.19% branch.
- Integration coverage chưa chạy trong phiên tạo file vì test DB `localhost:5436` chưa hoạt động; không dùng database ứng dụng để thay thế.
- Nhiều page/component admin, tìm kiếm, category, checkout, FAQ và nhiều nhánh backend chưa được unit test. Xem `WHITE_BOX_TEST_PLAN.md` để theo dõi phần còn thiếu.
