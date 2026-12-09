# PostgreSQL cho Thread Theory Store

## Database của ứng dụng

Backend kết nối PostgreSQL qua biến `DATABASE_URL`. Docker Compose thông thường tạo database `thread` và lưu dữ liệu trong volume `postgres_data`. Khi API khởi động, bộ migration áp dụng các file SQL theo thứ tự và ghi phiên bản đã chạy vào `schema_migrations`.

| Bảng | Mục đích |
|---|---|
| `users` | Tài khoản, vai trò, địa chỉ giao hàng dạng JSONB |
| `products` | Sản phẩm, giá, tồn kho, biến thể JSONB và trạng thái nổi bật |
| `cart_items` | Các dòng giỏ hàng; khóa chính gồm user, product và variant |
| `wishlist` | Sản phẩm yêu thích của từng tài khoản |
| `coupons` | Mã giảm giá và thời hạn áp dụng cho tài khoản |
| `checkout_sessions` | Dữ liệu checkout mô phỏng trước khi tạo đơn |
| `orders` | Đơn hàng và ảnh chụp sản phẩm/giá tại lúc mua dạng JSONB |
| `notifications` | Thông báo trong ứng dụng |
| `contacts` | Tin nhắn từ biểu mẫu liên hệ |
| `subscribers` | Danh sách đăng ký nhận bản tin |
| `newsletters` | Nội dung và số người nhận của bản tin mô phỏng |
| `questions` | Câu hỏi và câu trả lời về sản phẩm |
| `reviews` | Đánh giá, trạng thái chờ duyệt/đã duyệt/từ chối |

Quan hệ chính: `users` và `products` liên kết nhiều-nhiều qua `cart_items`/`wishlist`; `orders` và `checkout_sessions` thuộc về một user; `reviews` và `questions` gắn với sản phẩm và người dùng. Đơn hàng lưu bản chụp tên/giá/biến thể trong JSONB để lịch sử không phụ thuộc giá hiện tại của sản phẩm.

```mermaid
erDiagram
    USERS ||--o{ CART_ITEMS : owns
    PRODUCTS ||--o{ CART_ITEMS : contains
    USERS ||--o{ WISHLIST : saves
    PRODUCTS ||--o{ WISHLIST : saved_as
    USERS ||--o{ ORDERS : places
    USERS ||--o{ CHECKOUT_SESSIONS : starts
    ORDERS ||--o| CHECKOUT_SESSIONS : completes
    USERS ||--o{ REVIEWS : writes
    PRODUCTS ||--o{ REVIEWS : receives
    USERS ||--o{ QUESTIONS : asks
    PRODUCTS ||--o{ QUESTIONS : concerns
    USERS ||--o{ COUPONS : receives
```

## File migration

- `001_init.sql` tạo các bảng lõi và bảy sản phẩm mẫu đầu tiên.
- `002_more_products.sql` thêm sản phẩm mẫu cho danh mục; có thể chạy lặp.
- `003_integrity.sql` thêm giới hạn tồn kho/trạng thái, kiểm tra cấu trúc JSONB và index truy vấn; có thể chạy lặp.
- `schema_migrations` lưu tên migration đã áp dụng. Backend tự chạy migration khi khởi động và khóa quá trình migration để tránh hai API instance chạy cùng lúc.

## Khởi tạo nhanh bằng Docker Compose

Ở thư mục gốc dự án, mở Docker Desktop rồi chạy:

```powershell
docker compose up -d db
npm run db:migrate
```

Compose tạo PostgreSQL và database `thread`; dữ liệu được lưu trong volume `postgres_data`. Lệnh `npm run db:migrate` tạo bảng, ràng buộc, index, lịch sử migrations và sản phẩm mẫu. Cổng `5433` chỉ mở trên máy local để pgAdmin kết nối.

Thông tin kết nối pgAdmin:

- Host: `localhost`
- Port: `5433`
- Maintenance database: `thread`
- Username: `thread`
- Password: `thread`

Trong pgAdmin, tạo Server mới với các thông tin trên. Nếu database `thread` đã được tạo thủ công trong pgAdmin, chỉ cần chạy `npm run db:migrate` từ terminal dự án để tạo các bảng và dữ liệu mẫu.

## Tạo database PostgreSQL cài trực tiếp trên Windows

Mở **SQL Shell (psql)** hoặc terminal có `createdb`/`psql`, tạo database:

```powershell
createdb -U postgres thread
```

Sau đó trỏ backend đến database đó trong file `.env` ở thư mục gốc:

```env
DATABASE_URL=postgres://postgres:MAT_KHAU_POSTGRES@localhost:5432/thread
JWT_SECRET=thay-bang-chuoi-bi-mat-rieng
ADMIN_EMAIL=admin@thread.local
ADMIN_PASSWORD=thay-mat-khau-quan-tri
PORT=5000
```

Thay `MAT_KHAU_POSTGRES` bằng mật khẩu PostgreSQL bạn đã đặt. Chạy `npm run db:migrate` để tạo schema và sản phẩm mẫu, sau đó khởi động backend bằng `npm start`. Không dùng mật khẩu mẫu trên môi trường công khai.

## Database kiểm thử

`compose.test.yaml` tạo database riêng `thread_test` tại cổng `5434`, dùng vùng lưu trữ tạm và không chia sẻ volume với database ứng dụng. Chạy `npm run test:integration` khi database này đang sẵn sàng. Bộ test kiểm tra tên database trước khi thực hiện thao tác dọn dữ liệu.
