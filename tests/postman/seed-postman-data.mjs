import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import pg from "pg";
import { runMigrations } from "../../backend/migrate.js";

const connectionString = process.env.TEST_DATABASE_URL || "postgres://thread_test:thread_test@localhost:5436/thread_test";
const databaseName = new URL(connectionString).pathname.slice(1);
if (!/(^|_)test$/i.test(databaseName)) {
    throw new Error(`Refusing to seed a non-test database: ${databaseName}`);
}

const pool = new pg.Pool({ connectionString });
const adminEmail = (process.env.POSTMAN_ADMIN_EMAIL || "admin@thread.local").toLowerCase();
const adminPassword = process.env.POSTMAN_ADMIN_PASSWORD || "admin123";
const fixtureEmail = (process.env.POSTMAN_FIXTURE_EMAIL || "postman-coupon@example.test").toLowerCase();
const fixturePassword = process.env.POSTMAN_FIXTURE_PASSWORD || "PostmanTest123!";

try {
    await runMigrations(pool);
    await pool.query(`truncate table
        schema_migrations, revoked_tokens, users, products, cart_items, wishlist, coupons,
        orders, checkout_sessions, notifications, contacts, subscribers, newsletters, questions, reviews
        cascade`);
    await runMigrations(pool);
    await pool.query(
        `insert into users(id,name,email,password,role)
         values($1,'Postman Test Admin',$2,$3,'admin')
         on conflict(email) do update set password=excluded.password,role='admin'`,
        [crypto.randomUUID(), adminEmail, await bcrypt.hash(adminPassword, 10)],
    );
    const adminResult = await pool.query("select id from users where email=$1 and role='admin'", [adminEmail]);
    if (!adminResult.rowCount) throw new Error(`Admin account ${adminEmail} was not found; start the API with matching ADMIN_EMAIL/ADMIN_PASSWORD first.`);

    const fixtureId = crypto.randomUUID();
    await pool.query(
        `insert into users(id,name,email,password,role,addresses)
         values($1,'Postman Fixture Customer',$2,$3,'customer','[]')
         on conflict(email) do update set name=excluded.name,password=excluded.password,role='customer',addresses='[]'`,
        [fixtureId, fixtureEmail, await bcrypt.hash(fixturePassword, 10)],
    );
    const fixture = (await pool.query("select id from users where email=$1", [fixtureEmail])).rows[0];

    await pool.query(
        `insert into coupons(id,code,discount_percentage,expiration_date,is_active,user_id)
         values($1,'POSTMAN10',10,now()+interval '30 days',true,$2)`,
        [crypto.randomUUID(), fixture.id],
    );
    await pool.query(
        `insert into notifications(id,user_id,type,title,message,read,metadata)
         values
         ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',$1,'system','Postman notice one','First fixture notification',false,'{}'),
         ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',$1,'system','Postman notice two','Second fixture notification',false,'{}')`,
        [fixture.id],
    );
    console.log(`Postman fixtures ready in ${databaseName}. Admin: ${adminEmail}; coupon customer: ${fixtureEmail}.`);
} finally {
    await pool.end();
}
