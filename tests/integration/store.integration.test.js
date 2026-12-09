import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import newman from "newman";
import { readFile } from "node:fs/promises";
import path from "node:path";
import request from "supertest";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { runMigrations } from "../../backend/migrate.js";

const testDatabaseUrl = process.env.TEST_DATABASE_URL || "postgres://thread_test:thread_test@localhost:5436/thread_test";
const databaseName = new URL(testDatabaseUrl).pathname.slice(1);
if (!/(^|_)test$/i.test(databaseName)) {
    throw new Error(`Refusing to run integration tests against non-test database: ${databaseName}`);
}

const sampleProductId = "11111111-1111-4111-8111-111111111111";
let db;
let app;
let appPool;

const apiClient = (token) => {
    const withToken = (builder) => token ? builder.set("Authorization", `Bearer ${token}`) : builder;
    return {
        get: (path) => withToken(request(app).get(path)),
        post: (path) => withToken(request(app).post(path)),
        put: (path) => withToken(request(app).put(path)),
        patch: (path) => withToken(request(app).patch(path)),
        delete: (path) => withToken(request(app).delete(path)),
    };
};

const resetDatabase = async () => {
    await db.query(`truncate table
        schema_migrations, revoked_tokens, users, products, cart_items, wishlist, coupons, orders, checkout_sessions,
        notifications, contacts, subscribers, newsletters, questions, reviews
        cascade`);
    await runMigrations(db);
};

const signedInCustomer = async (email = `customer-${crypto.randomUUID()}@example.com`) => {
    const response = await request(app).post("/api/auth/signup").send({
        name: "Integration Customer",
        email,
        password: "test123456",
    });
    expect(response.status).toBe(200);
    return apiClient(response.body.accessToken);
};

beforeAll(async () => {
    process.env.NODE_ENV = "test";
    process.env.DATABASE_URL = testDatabaseUrl;
    process.env.JWT_SECRET = "integration-test-secret-only";

    const { default: pg } = await import("pg");
    db = new pg.Pool({ connectionString: testDatabaseUrl });
    await runMigrations(db);

    ({ app, pool: appPool } = await import("../../backend/local-server.js"));
});

beforeEach(resetDatabase);

afterAll(async () => {
    await appPool?.end();
    await db?.end();
});

describe("real PostgreSQL store flows", () => {
    it("Ghi nhận migration và bỏ qua an toàn khi chạy lần hai", async () => {
        await db.query("drop table schema_migrations");
        await runMigrations(db);
        const versions = (await db.query("select version from schema_migrations order by version")).rows;
        const productCount = (await db.query("select count(*) from products")).rows[0].count;

        expect(versions.map((row) => row.version)).toEqual([
            "001_init.sql",
            "002_more_products.sql",
            "003_integrity.sql",
            "004_revoked_tokens.sql",
        ]);
        expect(productCount).toBe("28");
        await expect(runMigrations(db)).resolves.toBeUndefined();
    });

    it("PostgreSQL chặn tồn kho âm và JSON biến thể sai cấu trúc", async () => {
        await expect(db.query("update products set stock=-1 where id=$1", [sampleProductId]))
            .rejects.toMatchObject({ code: "23514" });
        await expect(db.query("update products set variants=$2 where id=$1", [sampleProductId, JSON.stringify({ size: "M" })]))
            .rejects.toMatchObject({ code: "23514" });

        const product = (await db.query("select stock,variants from products where id=$1", [sampleProductId])).rows[0];
        expect(product.stock).toBe(25);
        expect(product.variants).toEqual([]);
    });

    it("Đăng ký user và đọc hồ sơ đã lưu", async () => {
        const client = await signedInCustomer();
        const profile = await client.get("/api/auth/profile");

        expect(profile.status).toBe(200);
        expect(profile.body.role).toBe("customer");
        expect(profile.body.email).toMatch(/^customer-.*@example\.com$/);
    });

    it("Lọc sản phẩm mẫu theo danh mục, giá và tồn kho", async () => {
        const response = await request(app).get("/api/products")
            .query({ category: "jeans", minPrice: 80, inStock: "true", pageSize: 100 });

        expect(response.status).toBe(200);
        expect(response.body.products.length).toBeGreaterThan(0);
        expect(response.body.products.every((item) => item.category === "jeans" && item.price >= 80 && item.stock > 0)).toBe(true);
        expect(response.body.pagination.total).toBe(response.body.products.length);
    });

    it("Admin tạo, sửa, đọc và xóa sản phẩm", async () => {
        const email = `admin-${crypto.randomUUID()}@example.com`;
        const password = "admin-test-password";
        const adminId = crypto.randomUUID();
        await db.query(
            "insert into users(id,name,email,password,role) values($1,$2,$3,$4,'admin')",
            [adminId, "Integration Admin", email, await bcrypt.hash(password, 4)],
        );
        const login = await request(app).post("/api/auth/login").send({ email, password });
        expect(login.status).toBe(200);
        const client = apiClient(login.body.accessToken);

        const created = await client.post("/api/products").send({
            name: "Product before edit",
            description: "Created in the isolated integration database",
            price: 25,
            stock: 4,
            lowStockThreshold: 1,
            image: "/test-product.jpg",
            category: "t-shirts",
        });
        expect(created.status).toBe(201);

        const updated = await client.put(`/api/products/${created.body._id}`).send({
            ...created.body,
            name: "Product after edit",
            description: "Updated through the real API",
            price: 35,
            stock: 9,
            lowStockThreshold: 2,
            image: "/updated-test-product.jpg",
            category: "jackets",
            variants: [{ _id: "size-m", name: "M", price: 39, stock: 3 }],
        });
        expect(updated.status).toBe(200);
        expect(updated.body.product).toMatchObject({
            _id: created.body._id,
            name: "Product after edit",
            price: 35,
            stock: 9,
            lowStockThreshold: 2,
            category: "jackets",
        });
        expect(updated.body.product.variants[0]).toMatchObject({ _id: "size-m", stock: 3 });

        const readBack = await client.get(`/api/products/${created.body._id}`);
        expect(readBack.body.name).toBe("Product after edit");

        const deleted = await client.delete(`/api/products/${created.body._id}`);
        expect(deleted.status).toBe(200);
        expect((await client.get(`/api/products/${created.body._id}`)).status).toBe(404);
    });

    it("Tạo đơn cho biến thể, trừ kho một lần và hoàn kho khi hủy", async () => {
        const variant = { _id: "size-m", name: "M", price: 89, stock: 2 };
        await db.query("update products set stock=$2,variants=$3 where id=$1", [sampleProductId, 10, JSON.stringify([variant])]);
        const client = await signedInCustomer();

        const add = await client.post("/api/cart").send({ productId: sampleProductId, variantId: variant._id });
        expect(add.status).toBe(200);
        expect(add.body).toHaveLength(1);
        expect(add.body[0].price).toBe(89);
        expect(add.body[0].selectedVariant._id).toBe(variant._id);

        const checkout = await client.post("/api/payments/create-checkout-session").send({
            shippingAddress: { name: "Test Customer", line1: "1 Test Street", city: "Test City", state: "TS", postalCode: "12345", country: "US" },
        });
        expect(checkout.status).toBe(201);
        expect(checkout.body.paymentMode).toBe("simulated");
        const sessionId = new URL(checkout.body.url, "http://localhost").searchParams.get("session_id");

        const confirmation = await client.post("/api/payments/checkout-success").send({ sessionId });
        expect(confirmation.status).toBe(200);
        const firstOrderId = confirmation.body.orderId;
        const productAfterPurchase = (await db.query("select stock,variants from products where id=$1", [sampleProductId])).rows[0];
        expect(productAfterPurchase.stock).toBe(9);
        expect(productAfterPurchase.variants[0].stock).toBe(1);

        const repeatConfirmation = await client.post("/api/payments/checkout-success").send({ sessionId });
        expect(repeatConfirmation.status).toBe(200);
        expect(repeatConfirmation.body.orderId).toBe(firstOrderId);
        expect((await db.query("select count(*) from orders")).rows[0].count).toBe("1");
        expect((await db.query("select count(*) from cart_items")).rows[0].count).toBe("0");

        const cancellation = await client.post(`/api/orders/${firstOrderId}/cancel`);
        expect(cancellation.status).toBe(200);
        expect(cancellation.body.order.status).toBe("cancelled");
        const productAfterCancellation = (await db.query("select stock,variants from products where id=$1", [sampleProductId])).rows[0];
        expect(productAfterCancellation.stock).toBe(10);
        expect(productAfterCancellation.variants[0].stock).toBe(2);
    });

    it("Rollback checkout nếu tồn kho biến thể đổi trước khi xác nhận", async () => {
        const variant = { _id: "size-s", name: "S", price: 79, stock: 1 };
        await db.query("update products set stock=$2,variants=$3 where id=$1", [sampleProductId, 5, JSON.stringify([variant])]);
        const client = await signedInCustomer();
        await client.post("/api/cart").send({ productId: sampleProductId, variantId: variant._id });
        const checkout = await client.post("/api/payments/create-checkout-session").send({
            shippingAddress: { name: "Test Customer", line1: "1 Test Street", city: "Test City", state: "TS", postalCode: "12345", country: "US" },
        });
        expect(checkout.status).toBe(201);
        const sessionId = new URL(checkout.body.url, "http://localhost").searchParams.get("session_id");

        await db.query("update products set variants=$2 where id=$1", [sampleProductId, JSON.stringify([{ ...variant, stock: 0 }])]);
        const expectedErrorLog = vi.spyOn(console, "error").mockImplementation(() => {});
        let confirmation;
        try {
            confirmation = await client.post("/api/payments/checkout-success").send({ sessionId });
        } finally {
            expectedErrorLog.mockRestore();
        }

        expect(confirmation.status).toBe(409);
        expect(confirmation.body.message).toBe("An item is out of stock");
        expect((await db.query("select stock from products where id=$1", [sampleProductId])).rows[0].stock).toBe(5);
        expect((await db.query("select count(*) from orders")).rows[0].count).toBe("0");
        expect((await db.query("select count(*) from cart_items")).rows[0].count).toBe("1");
    });

    it("Chạy đủ 50 test Postman trên API và PostgreSQL kiểm thử cô lập", async () => {
        await db.query(
            "insert into users(id,name,email,password,role) values($1,$2,$3,$4,'admin')",
            [crypto.randomUUID(), "Postman Admin", "admin@thread.local", await bcrypt.hash("admin123", 10)],
        );
        const fixtureId = crypto.randomUUID();
        await db.query(
            "insert into users(id,name,email,password,role,addresses) values($1,$2,$3,$4,'customer','[]')",
            [fixtureId, "Postman Coupon Fixture", "postman-coupon@example.test", await bcrypt.hash("PostmanTest123!", 10)],
        );
        await db.query(
            "insert into coupons(id,code,discount_percentage,expiration_date,is_active,user_id) values($1,'POSTMAN10',10,now()+interval '30 days',true,$2)",
            [crypto.randomUUID(), fixtureId],
        );
        await db.query(
            `insert into notifications(id,user_id,type,title,message,read,metadata)
             values('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',$1,'system','Postman notice one','First fixture notification',false,'{}'),
                   ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',$1,'system','Postman notice two','Second fixture notification',false,'{}')`,
            [fixtureId],
        );

        const server = app.listen(0, "127.0.0.1");
        await new Promise((resolve) => server.once("listening", resolve));
        try {
            const port = server.address().port;
            const collectionPath = path.resolve("tests/postman/Thread-Theory-API.postman_collection.json");
            const environmentPath = path.resolve("tests/postman/Thread-Theory-Test.postman_environment.json");
            const [collection, environment] = await Promise.all([
                readFile(collectionPath, "utf8").then(JSON.parse),
                readFile(environmentPath, "utf8").then(JSON.parse),
            ]);
            environment.values = environment.values.map((variable) =>
                variable.key === "baseUrl"
                    ? { ...variable, value: `http://127.0.0.1:${port}/api` }
                    : variable,
            );
            const summary = await new Promise((resolve, reject) => {
                newman.run({ collection, environment, reporters: [] }, (error, result) => {
                    if (error) reject(error);
                    else resolve(result);
                });
            });
            const failures = summary.run.failures.map(({ source, error }) =>
                `${source?.name || "request"}: ${error?.message || "assertion failed"}`,
            );
            expect(summary.run.stats.requests.total).toBe(50);
            expect(summary.run.stats.assertions.failed, failures.join("\n")).toBe(0);
        } finally {
            await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
        }
    });

    it("Chặn customer truy cập API chỉ dành cho admin", async () => {
        const client = await signedInCustomer();
        const response = await client.get("/api/analytics");

        expect(response.status).toBe(403);
        expect(response.body.message).toBe("Admin only");
    });
});
