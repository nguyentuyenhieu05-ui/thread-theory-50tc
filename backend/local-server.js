import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pg from "pg";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import path from "node:path";
import dotenv from "dotenv";
import { runMigrations } from "./migrate.js";
import { authenticateUser } from "./auth-service.js";
dotenv.config();
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const app = express();
app.use(express.json({ limit: "15mb" }));
app.use("/uploads", express.static(process.env.UPLOAD_DIR || "uploads"));
const q = (s, p = []) => pool.query(s, p),
  uid = () => crypto.randomUUID(),
  safe = (f) => (req, res, next) =>
    Promise.resolve(f(req, res, next)).catch(next),
  isEmail = (v) =>
    typeof v === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
  isText = (v) => typeof v === "string" && v.trim().length > 0;
const product = (p) => ({
  _id: p.id,
  name: p.name,
  description: p.description,
  price: Number(p.price),
  stock: p.stock,
  lowStockThreshold: p.low_stock_threshold,
  image: p.image,
  category: p.category,
  isFeatured: p.is_featured,
  variants: p.variants || [],
  createdAt: p.created_at,
});
const validProduct = (p) =>
  isText(p?.name) &&
  isText(p?.description) &&
  isText(p?.image) &&
  isText(p?.category) &&
  Number.isFinite(Number(p?.price)) &&
  Number(p.price) >= 0 &&
  Number.isInteger(Number(p?.stock)) &&
  Number(p.stock) >= 0 &&
  (p.variants === undefined || Array.isArray(p.variants));
const user = (u) => ({
  _id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  addresses: u.addresses || [],
});
const order = (o) => ({
  _id: o.id,
  user: o.user_name
    ? { _id: o.user_id, name: o.user_name, email: o.user_email }
    : o.user_id,
  products: o.products,
  totalAmount: Number(o.total_amount),
  status: o.status,
  paymentStatus: o.payment_status,
  shippingAddress: o.shipping_address,
  trackingNumber: o.tracking_number,
  carrier: o.carrier,
  createdAt: o.created_at,
});
const auth = safe(async (req, res, next) => {
  try {
    const match = (req.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
    if (!match) throw Error("Missing token");
    const t = jwt.verify(match[1], process.env.JWT_SECRET);
    if (
      !t.jti ||
      (
        await q(
          "select 1 from revoked_tokens where jti=$1 and expires_at>now()",
          [t.jti],
        )
      ).rowCount
    )
      throw Error("Session revoked");
    req.authTokenId = t.jti;
    req.authExpiresAt = t.exp;
    req.user = (await q("select * from users where id=$1", [t.id])).rows[0];
    if (!req.user) throw Error("User not found");
    next();
  } catch {
    res.status(401).json({ message: "Please log in" });
  }
});
const admin = (req, res, next) =>
  req.user.role === "admin"
    ? next()
    : res.status(403).json({ message: "Admin only" });
const login = (res, u) => {
  const accessToken = jwt.sign(
    { id: u.id, jti: uid() },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
  res.json({ user: user(u), accessToken });
};
const saveImage = async (data) => {
  if (!data?.startsWith("data:image/")) return data;
  const m = data.match(/^data:image\/(png|jpeg|webp);base64,(.+)$/);
  if (!m) throw Error("Invalid image");
  const dir = process.env.UPLOAD_DIR || "uploads";
  await fs.mkdir(dir, { recursive: true });
  const name = `${uid()}.${m[1] === "jpeg" ? "jpg" : m[1]}`;
  await fs.writeFile(path.join(dir, name), Buffer.from(m[2], "base64"));
  return "/uploads/" + name;
};
app.get(
  "/api/health",
  safe(async (req, res) => {
    await q("select 1");
    res.json({ status: "ok" });
  }),
);
app.post(
  "/api/auth/signup",
  safe(async (req, res) => {
    const { name, email, password } = req.body;
    if (
      !isText(name) ||
      !isEmail(email) ||
      typeof password !== "string" ||
      password.length < 6
    )
      return res.status(400).json({ message: "Invalid registration" });
    const r = await q(
      "insert into users(id,name,email,password) values($1,$2,$3,$4) returning *",
      [
        uid(),
        name.trim(),
        email.trim().toLowerCase(),
        await bcrypt.hash(password, 10),
      ],
    );
    login(res, r.rows[0]);
  }),
);
app.post(
  "/api/auth/login",
  safe(async (req, res) => {
    const result = await authenticateUser(req.body, {
      findUserByEmail: async (email) =>
        (await q("select * from users where email=$1", [email])).rows[0],
      verifyPassword: bcrypt.compare,
      createSession: (account) =>
        new Promise((resolve) => {
          const response = { json: resolve };
          login(response, account);
        }),
    });
    res.status(result.status).json(result.body);
  }),
);
app.post(
  "/api/auth/logout",
  auth,
  safe(async (req, res) => {
    await q(
      "insert into revoked_tokens(jti,expires_at) values($1,to_timestamp($2)) on conflict(jti) do nothing",
      [req.authTokenId, req.authExpiresAt],
    );
    res.json({ message: "Logged out" });
  }),
);
app.post("/api/auth/refresh-token", auth, (req, res) => login(res, req.user));
app.get("/api/auth/profile", auth, (req, res) => res.json(user(req.user)));
app.get(
  "/api/products",
  safe(async (req, res) => {
    let s = "select * from products where true",
      p = [];
    for (const [key, col, op] of [
      ["category", "category", "="],
      ["minPrice", "price", ">="],
      ["maxPrice", "price", "<="],
    ])
      if (req.query[key]) {
        p.push(req.query[key]);
        s += ` and ${col}${op}$${p.length}`;
      }
    if (req.query.search) {
      p.push("%" + req.query.search + "%");
      s += ` and (name ilike $${p.length} or description ilike $${p.length})`;
    }
    if (req.query.inStock === "true") s += " and stock>0";
    const total = Number(
        (await q(`select count(*) from (${s}) x`, p)).rows[0].count,
      ),
      sort =
        {
          featured: "is_featured desc,created_at desc",
          newest: "created_at desc",
          oldest: "created_at asc",
          price_asc: "price asc",
          price_desc: "price desc",
          name_asc: "lower(name) asc",
          name_desc: "lower(name) desc",
        }[req.query.sort] || "is_featured desc,created_at desc";
    const size = Math.min(100, Number(req.query.pageSize) || 24),
      page = Math.max(1, Number(req.query.page) || 1);
    p.push(size, (page - 1) * size);
    const r = await q(
      `${s} order by ${sort} limit $${p.length - 1} offset $${p.length}`,
      p,
    );
    res.json({
      products: r.rows.map(product),
      pagination: { total, page, totalPages: Math.ceil(total / size) },
    });
  }),
);
app.get(
  "/api/products/featured",
  safe(async (req, res) =>
    res.json(
      (
        await q(
          "select * from products where is_featured=true order by created_at desc limit 12",
        )
      ).rows.map(product),
    ),
  ),
);
app.get(
  "/api/products/recommendations",
  safe(async (req, res) =>
    res.json(
      (await q("select * from products order by random() limit 4")).rows.map(
        product,
      ),
    ),
  ),
);
app.get(
  "/api/products/category/:category",
  safe(async (req, res) =>
    res.json(
      (
        await q("select * from products where category=$1", [
          req.params.category,
        ])
      ).rows.map(product),
    ),
  ),
);
app.get(
  "/api/products/:id",
  safe(async (req, res) => {
    const p = (await q("select * from products where id=$1", [req.params.id]))
      .rows[0];
    p ? res.json(product(p)) : res.status(404).json({ message: "Not found" });
  }),
);
app.post(
  "/api/products",
  auth,
  admin,
  safe(async (req, res) => {
    const p = req.body;
    if (!validProduct({ ...p, stock: p.stock ?? 100 }))
      return res.status(400).json({ message: "Invalid product" });
    const r = await q(
      "insert into products(id,name,description,price,stock,low_stock_threshold,image,category,variants) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *",
      [
        uid(),
        p.name.trim(),
        p.description.trim(),
        p.price,
        p.stock ?? 100,
        p.lowStockThreshold ?? 5,
        await saveImage(p.image),
        p.category,
        JSON.stringify(p.variants || []),
      ],
    );
    res.status(201).json(product(r.rows[0]));
  }),
);
app.put(
  "/api/products/:id",
  auth,
  admin,
  safe(async (req, res) => {
    const p = req.body;
    if (!validProduct(p))
      return res.status(400).json({ message: "Invalid product" });
    const r = await q(
      "update products set name=$2,description=$3,price=$4,stock=$5,low_stock_threshold=$6,image=$7,category=$8,variants=$9 where id=$1 returning *",
      [
        req.params.id,
        p.name.trim(),
        p.description.trim(),
        p.price,
        p.stock,
        p.lowStockThreshold ?? 5,
        await saveImage(p.image),
        p.category,
        JSON.stringify(p.variants || []),
      ],
    );
    if (!r.rowCount)
      return res.status(404).json({ message: "Product not found" });
    res.json({ product: product(r.rows[0]) });
  }),
);
app.patch(
  "/api/products/:id/feature",
  auth,
  admin,
  safe(async (req, res) => {
    const r = await q(
      "update products set is_featured=not is_featured where id=$1 returning *",
      [req.params.id],
    );
    if (!r.rowCount)
      return res.status(404).json({ message: "Product not found" });
    res.json(product(r.rows[0]));
  }),
);
app.delete(
  "/api/products/:id",
  auth,
  admin,
  safe(async (req, res) => {
    const r = await q("delete from products where id=$1 returning id", [
      req.params.id,
    ]);
    if (!r.rowCount)
      return res.status(404).json({ message: "Product not found" });
    res.json({ message: "Deleted" });
  }),
);
const cart = async (id) =>
  (
    await q(
      "select p.*,c.quantity,c.variant_id from cart_items c join products p on p.id=c.product_id where c.user_id=$1",
      [id],
    )
  ).rows.map((p) => {
    const variant =
      (p.variants || []).find((v) => v._id === p.variant_id) || null;
    return {
      ...product(p),
      price: Number(variant?.price ?? p.price),
      quantity: p.quantity,
      variantId: p.variant_id || null,
      selectedVariant: variant,
    };
  });
const changeStock = async (client, item, direction) => {
  const r = await client.query(
    `update products set stock=stock+($2*$3),variants=case when $4::text is null then variants else coalesce((select jsonb_agg(case when v->>'_id'=$4 and v ? 'stock' then jsonb_set(v,'{stock}',to_jsonb((v->>'stock')::int+($2*$3))) else v end) from jsonb_array_elements(variants) v),'[]'::jsonb) end where id=$1 and ($3=1 or stock >= $2) and ($4::text is null or $3=1 or exists(select 1 from jsonb_array_elements(variants) v where v->>'_id'=$4)) and ($4::text is null or $3=1 or not exists(select 1 from jsonb_array_elements(variants) v where v->>'_id'=$4 and v ? 'stock') or exists(select 1 from jsonb_array_elements(variants) v where v->>'_id'=$4 and (v->>'stock')::int >= $2))`,
    [item.product, item.quantity, direction, item.variantId || null],
  );
  return r.rowCount > 0;
};
app.get(
  "/api/cart",
  auth,
  safe(async (req, res) => res.json(await cart(req.user.id))),
);
app.post(
  "/api/cart",
  auth,
  safe(async (req, res) => {
    const p = (
      await q("select stock,variants from products where id=$1", [
        req.body.productId,
      ])
    ).rows[0];
    if (!p) return res.status(404).json({ message: "Product not found" });
    const variantId = req.body.variantId || "",
      v = variantId
        ? (p.variants || []).find((x) => x._id === variantId)
        : null;
    if (variantId && !v)
      return res.status(400).json({ message: "Variant not found" });
    const stock = Number(v?.stock ?? p.stock),
      current =
        (
          await q(
            "select quantity from cart_items where user_id=$1 and product_id=$2 and variant_id=$3",
            [req.user.id, req.body.productId, variantId],
          )
        ).rows[0]?.quantity || 0;
    if (current + 1 > stock)
      return res
        .status(400)
        .json({ message: "An item exceeds available stock" });
    await q(
      "insert into cart_items(user_id,product_id,variant_id,quantity) values($1,$2,$3,1) on conflict(user_id,product_id,variant_id) do update set quantity=cart_items.quantity+1",
      [req.user.id, req.body.productId, variantId],
    );
    res.json(await cart(req.user.id));
  }),
);
app.put(
  "/api/cart/:id",
  auth,
  safe(async (req, res) => {
    const { quantity, variantId = "" } = req.body;
    if (!Number.isInteger(quantity) || quantity < 1)
      return res.status(400).json({ message: "Invalid quantity" });
    const p = (
      await q("select stock,variants from products where id=$1", [
        req.params.id,
      ])
    ).rows[0];
    if (!p) return res.status(404).json({ message: "Product not found" });
    const v = variantId
      ? (p.variants || []).find((x) => x._id === variantId)
      : null;
    if (variantId && !v)
      return res.status(400).json({ message: "Variant not found" });
    if (quantity > Number(v?.stock ?? p.stock))
      return res
        .status(400)
        .json({ message: "An item exceeds available stock" });
    const updated = await q(
      "update cart_items set quantity=$4 where user_id=$1 and product_id=$2 and variant_id=$3",
      [req.user.id, req.params.id, variantId, quantity],
    );
    if (!updated.rowCount)
      return res.status(404).json({ message: "Cart item not found" });
    res.json(await cart(req.user.id));
  }),
);
app.delete(
  "/api/cart",
  auth,
  safe(async (req, res) => {
    const removed = await q(
      "delete from cart_items where user_id=$1 and product_id=$2 and variant_id=$3 returning product_id",
      [req.user.id, req.body.productId, req.body.variantId || ""],
    );
    if (!removed.rowCount)
      return res.status(404).json({ message: "Cart item not found" });
    res.json({ message: "Removed" });
  }),
);
app.patch(
  "/api/account/profile",
  auth,
  safe(async (req, res) => {
    if (!isText(req.body.name))
      return res.status(400).json({ message: "Invalid name" });
    await q("update users set name=$2 where id=$1", [
      req.user.id,
      req.body.name.trim(),
    ]);
    res.json({ message: "Updated" });
  }),
);
app.get(
  "/api/account/wishlist",
  auth,
  safe(async (req, res) =>
    res.json({
      products: (
        await q(
          "select p.* from products p join wishlist w on w.product_id=p.id where w.user_id=$1",
          [req.user.id],
        )
      ).rows.map(product),
    }),
  ),
);
app.patch(
  "/api/account/wishlist/:productId",
  auth,
  safe(async (req, res) => {
    if (
      !(await q("select 1 from products where id=$1", [req.params.productId]))
        .rowCount
    )
      return res.status(404).json({ message: "Product not found" });
    const a = [req.user.id, req.params.productId];
    const removed = (
      await q(
        "delete from wishlist where user_id=$1 and product_id=$2 returning *",
        a,
      )
    ).rowCount;
    if (!removed) await q("insert into wishlist values($1,$2)", a);
    res.json({ wishlisted: !removed });
  }),
);
app.post(
  "/api/account/addresses",
  auth,
  safe(async (req, res) => {
    const required = [
      "name",
      "line1",
      "city",
      "state",
      "postalCode",
      "country",
    ];
    if (required.some((k) => !isText(req.body[k])))
      return res.status(400).json({ message: "Invalid address" });
    let a = req.user.addresses || [];
    if (req.body.isDefault || !a.length)
      a = a.map((x) => ({ ...x, isDefault: false }));
    a.push({
      ...req.body,
      _id: uid(),
      isDefault: Boolean(req.body.isDefault) || !a.length,
    });
    await q("update users set addresses=$2 where id=$1", [
      req.user.id,
      JSON.stringify(a),
    ]);
    res.json({ addresses: a });
  }),
);
app.delete(
  "/api/account/addresses/:id",
  auth,
  safe(async (req, res) => {
    const current = req.user.addresses || [];
    const a = current.filter((x) => x._id !== req.params.id);
    if (a.length === current.length)
      return res.status(404).json({ message: "Address not found" });
    await q("update users set addresses=$2 where id=$1", [
      req.user.id,
      JSON.stringify(a),
    ]);
    res.json({ addresses: a });
  }),
);
app.get(
  "/api/coupons",
  auth,
  safe(async (req, res) => {
    const c = (
      await q(
        "select * from coupons where user_id=$1 and is_active=true and expiration_date>now() limit 1",
        [req.user.id],
      )
    ).rows[0];
    res.json(
      c ? { code: c.code, discountPercentage: c.discount_percentage } : null,
    );
  }),
);
app.post(
  "/api/coupons/validate",
  auth,
  safe(async (req, res) => {
    const c = (
      await q(
        "select * from coupons where code=$1 and user_id=$2 and is_active=true and expiration_date>now()",
        [req.body.code, req.user.id],
      )
    ).rows[0];
    c
      ? res.json({ code: c.code, discountPercentage: c.discount_percentage })
      : res.status(404).json({ message: "Invalid coupon" });
  }),
);
app.post(
  "/api/payments/create-checkout-session",
  auth,
  safe(async (req, res) => {
    const items = await cart(req.user.id),
      address = req.body.shippingAddress;
    if (!items.length) return res.status(400).json({ message: "Cart empty" });
    if (
      !["name", "line1", "city", "state", "postalCode", "country"].every((k) =>
        isText(address?.[k]),
      )
    )
      return res.status(400).json({ message: "Address required" });
    if (
      items.some(
        (p) => p.quantity > Number(p.selectedVariant?.stock ?? p.stock),
      )
    )
      return res
        .status(400)
        .json({ message: "An item exceeds available stock" });
    let total = items.reduce((n, p) => n + p.price * p.quantity, 0);
    if (req.body.couponCode) {
      const c = (
        await q(
          "select * from coupons where code=$1 and user_id=$2 and is_active=true and expiration_date>now()",
          [req.body.couponCode, req.user.id],
        )
      ).rows[0];
      if (!c) return res.status(400).json({ message: "Invalid coupon" });
      total = Math.round(total * (100 - c.discount_percentage)) / 100;
    }
    const session = uid();
    await q(
      "insert into checkout_sessions(id,user_id,products,total_amount,shipping_address) values($1,$2,$3,$4,$5)",
      [
        session,
        req.user.id,
        JSON.stringify(
          items.map((p) => ({
            product: p._id,
            quantity: p.quantity,
            price: p.price,
            variantId: p.variantId,
          })),
        ),
        total,
        JSON.stringify(address),
      ],
    );
    res.status(201).json({
      url: `/purchase-success?session_id=${session}`,
      paymentMode: "simulated",
      sessionId: session,
    });
  }),
);
app.post(
  "/api/payments/checkout-success",
  auth,
  safe(async (req, res) => {
    const c = await pool.connect();
    try {
      await c.query("begin");
      const s = (
        await c.query(
          "select * from checkout_sessions where id=$1 and user_id=$2 for update",
          [req.body.sessionId, req.user.id],
        )
      ).rows[0];
      if (!s) {
        await c.query("rollback");
        return res.status(404).json({ message: "Session not found" });
      }
      let oid = s.order_id;
      if (!oid) {
        for (const p of s.products) {
          if (!(await changeStock(c, p, -1)))
            throw Error("An item is out of stock");
        }
        oid = uid();
        await c.query(
          "insert into orders(id,user_id,products,total_amount,shipping_address) values($1,$2,$3,$4,$5)",
          [
            oid,
            req.user.id,
            JSON.stringify(s.products),
            s.total_amount,
            JSON.stringify(s.shipping_address),
          ],
        );
        await c.query("update checkout_sessions set order_id=$2 where id=$1", [
          s.id,
          oid,
        ]);
        await c.query("delete from cart_items where user_id=$1", [req.user.id]);
      }
      await c.query("commit");
      res.json({ success: true, paymentMode: "simulated", orderId: oid });
    } catch (e) {
      await c.query("rollback");
      if (e.message === "An item is out of stock")
        return res.status(409).json({ message: e.message });
      throw e;
    } finally {
      c.release();
    }
  }),
);
const populateOrders = async (rows) => {
  const ids = [
    ...new Set(rows.flatMap((o) => o.products.map((p) => p.product))),
  ];
  const products = ids.length
    ? (
        await q("select id,name,image from products where id=any($1::uuid[])", [
          ids,
        ])
      ).rows
    : [];
  return rows.map((o) =>
    order({
      ...o,
      products: o.products.map((p) => ({
        ...p,
        product: products.find((x) => x.id === p.product)
          ? {
              _id: p.product,
              name: products.find((x) => x.id === p.product).name,
              image: products.find((x) => x.id === p.product).image,
            }
          : null,
      })),
    }),
  );
};
app.get(
  "/api/orders",
  auth,
  safe(async (req, res) =>
    res.json({
      orders: await populateOrders(
        (
          await q(
            "select * from orders where user_id=$1 order by created_at desc",
            [req.user.id],
          )
        ).rows,
      ),
    }),
  ),
);
app.get(
  "/api/orders/admin",
  auth,
  admin,
  safe(async (req, res) =>
    res.json({
      orders: await populateOrders(
        (
          await q(
            "select o.*,u.name user_name,u.email user_email from orders o join users u on u.id=o.user_id order by o.created_at desc",
          )
        ).rows,
      ),
    }),
  ),
);
app.get(
  "/api/orders/:id",
  auth,
  safe(async (req, res) => {
    const o = (
      await q("select * from orders where id=$1 and (user_id=$2 or $3=true)", [
        req.params.id,
        req.user.id,
        req.user.role === "admin",
      ])
    ).rows[0];
    o
      ? res.json({ order: order(o) })
      : res.status(404).json({ message: "Not found" });
  }),
);
app.patch(
  "/api/orders/:id/status",
  auth,
  admin,
  safe(async (req, res) => {
    if (
      !["processing", "shipped", "delivered", "cancelled", "refunded"].includes(
        req.body.status,
      )
    )
      return res.status(400).json({ message: "Invalid status" });
    const current = (
      await q("select status from orders where id=$1", [req.params.id])
    ).rows[0];
    if (!current) return res.status(404).json({ message: "Order not found" });
    const allowed = {
      processing: ["shipped"],
      shipped: ["delivered"],
      delivered: ["refunded"],
      cancelled: [],
      refunded: [],
    };
    if (!allowed[current.status]?.includes(req.body.status))
      return res.status(409).json({ message: "Invalid status transition" });
    const r = await q(
      "update orders set status=$2,tracking_number=$3,carrier=$4 where id=$1 and status=$5 returning *",
      [
        req.params.id,
        req.body.status,
        req.body.trackingNumber || "",
        req.body.carrier || "",
        current.status,
      ],
    );
    if (!r.rowCount)
      return res
        .status(409)
        .json({ message: "Order status changed; reload and retry" });
    res.json({ order: order(r.rows[0]) });
  }),
);
app.post(
  "/api/orders/:id/cancel",
  auth,
  safe(async (req, res) => {
    const c = await pool.connect();
    try {
      await c.query("begin");
      const o = (
        await c.query(
          "select * from orders where id=$1 and user_id=$2 and status='processing' for update",
          [req.params.id, req.user.id],
        )
      ).rows[0];
      if (!o) {
        await c.query("rollback");
        return res.status(400).json({ message: "Cannot cancel" });
      }
      for (const item of o.products) await changeStock(c, item, 1);
      const cancelled = (
        await c.query(
          "update orders set status='cancelled' where id=$1 returning *",
          [o.id],
        )
      ).rows[0];
      await c.query("commit");
      res.json({ order: order(cancelled), message: "Order cancelled" });
    } catch (e) {
      await c.query("rollback");
      throw e;
    } finally {
      c.release();
    }
  }),
);
app.get(
  "/api/analytics",
  auth,
  admin,
  safe(async (req, res) => {
    const [u, p, o, s, d] = await Promise.all([
      q("select count(*) from users"),
      q("select count(*) from products"),
      q("select count(*) from orders where status <> 'cancelled'"),
      q(
        "select coalesce(sum(total_amount),0) total from orders where status <> 'cancelled'",
      ),
      q(
        "select to_char(created_at,'YYYY-MM-DD') date,count(*) sales,sum(total_amount) revenue from orders where status <> 'cancelled' and created_at >= now()-interval '7 days' group by 1 order by 1",
      ),
    ]);
    res.json({
      analyticsData: {
        users: Number(u.rows[0].count),
        products: Number(p.rows[0].count),
        totalSales: Number(o.rows[0].count),
        totalRevenue: Number(s.rows[0].total),
      },
      dailySalesData: d.rows.map((x) => ({
        ...x,
        sales: Number(x.sales),
        revenue: Number(x.revenue),
      })),
    });
  }),
);
app.get(
  "/api/notifications",
  auth,
  safe(async (req, res) => {
    const n = (
      await q(
        "select * from notifications where user_id=$1 order by created_at desc",
        [req.user.id],
      )
    ).rows;
    res.json({
      notifications: n.map((x) => ({ _id: x.id, ...x })),
      unread: n.filter((x) => !x.read).length,
    });
  }),
);
app.patch(
  "/api/notifications/read-all",
  auth,
  safe(async (req, res) => {
    await q("update notifications set read=true where user_id=$1", [
      req.user.id,
    ]);
    res.json({ success: true });
  }),
);
app.patch(
  "/api/notifications/:id/read",
  auth,
  safe(async (req, res) => {
    const r = await q(
      "update notifications set read=true where id=$1 and user_id=$2 returning id",
      [req.params.id, req.user.id],
    );
    if (!r.rowCount)
      return res.status(404).json({ message: "Notification not found" });
    res.json({ success: true });
  }),
);
app.post(
  "/api/support/contact",
  safe(async (req, res) => {
    const { name, email, subject, message } = req.body;
    if (
      !isText(name) ||
      !isEmail(email) ||
      !isText(subject) ||
      !isText(message)
    )
      return res.status(400).json({ message: "Invalid contact form" });
    const x = await q(
      "insert into contacts(id,name,email,subject,message) values($1,$2,$3,$4,$5) returning id",
      [
        uid(),
        name.trim(),
        email.trim().toLowerCase(),
        subject.trim(),
        message.trim(),
      ],
    );
    res.status(201).json({ message: "Received", contactId: x.rows[0].id });
  }),
);
app.get(
  "/api/support/contact",
  auth,
  admin,
  safe(async (req, res) =>
    res.json({
      messages: (
        await q("select * from contacts order by created_at desc")
      ).rows.map((x) => ({ _id: x.id, ...x })),
    }),
  ),
);
app.patch(
  "/api/support/contact/:id",
  auth,
  admin,
  safe(async (req, res) => {
    if (!["new", "in_progress", "resolved"].includes(req.body.status))
      return res.status(400).json({ message: "Invalid status" });
    const r = await q(
      "update contacts set status=$2 where id=$1 returning id",
      [req.params.id, req.body.status],
    );
    if (!r.rowCount)
      return res.status(404).json({ message: "Contact not found" });
    res.json({ success: true });
  }),
);
app.post(
  "/api/support/subscribe",
  safe(async (req, res) => {
    if (!isEmail(req.body.email))
      return res.status(400).json({ message: "Invalid email" });
    await q(
      "insert into subscribers(id,email) values($1,$2) on conflict(email) do update set status='subscribed'",
      [uid(), req.body.email.trim().toLowerCase()],
    );
    res.status(201).json({ message: "Subscribed" });
  }),
);
app.get(
  "/api/support/unsubscribe",
  safe(async (req, res) => {
    await q("update subscribers set status='unsubscribed' where email=$1", [
      req.query.email,
    ]);
    res.json({ message: "Unsubscribed" });
  }),
);
app.get(
  "/api/support/subscribers",
  auth,
  admin,
  safe(async (req, res) => {
    let sql = "select * from subscribers where true",
      args = [];
    if (req.query.search) {
      args.push("%" + req.query.search + "%");
      sql += ` and email ilike $${args.length}`;
    }
    if (req.query.status) {
      args.push(req.query.status);
      sql += ` and status=$${args.length}`;
    }
    res.json({
      subscribers: (await q(sql + " order by created_at desc", args)).rows.map(
        (x) => ({ _id: x.id, createdAt: x.created_at, ...x }),
      ),
    });
  }),
);
app.patch(
  "/api/support/subscribers/:id",
  auth,
  admin,
  safe(async (req, res) => {
    if (!["subscribed", "unsubscribed"].includes(req.body.status))
      return res.status(400).json({ message: "Invalid status" });
    const x = (
      await q("update subscribers set status=$2 where id=$1 returning *", [
        req.params.id,
        req.body.status,
      ])
    ).rows[0];
    if (!x) return res.status(404).json({ message: "Subscriber not found" });
    res.json({ subscriber: { _id: x.id, createdAt: x.created_at, ...x } });
  }),
);
app.post(
  "/api/support/newsletter/send",
  auth,
  admin,
  safe(async (req, res) => {
    const { subject, html } = req.body;
    if (!subject || !html)
      return res.status(400).json({ message: "Subject and content required" });
    const count = Number(
      (await q("select count(*) from subscribers where status='subscribed'"))
        .rows[0].count,
    );
    const x = (
      await q(
        "insert into newsletters(id,subject,html,recipient_count) values($1,$2,$3,$4) returning *",
        [uid(), subject, html, count],
      )
    ).rows[0];
    res.json({
      message: `Simulated newsletter saved for ${count} subscribers. No email was sent.`,
      campaign: { _id: x.id, subject, recipientCount: count },
    });
  }),
);
app.get(
  "/api/questions/:productId",
  safe(async (req, res) =>
    res.json({
      questions: (
        await q("select * from questions where product_id=$1", [
          req.params.productId,
        ])
      ).rows.map((x) => ({
        _id: x.id,
        product: x.product_id,
        user: x.user_id,
        ...x,
      })),
    }),
  ),
);
app.post(
  "/api/questions/:productId",
  auth,
  safe(async (req, res) => {
    if (!isText(req.body.question))
      return res.status(400).json({ message: "Question required" });
    if (
      !(await q("select 1 from products where id=$1", [req.params.productId]))
        .rowCount
    )
      return res.status(404).json({ message: "Product not found" });
    const x = (
      await q(
        "insert into questions(id,product_id,user_id,question) values($1,$2,$3,$4) returning *",
        [uid(), req.params.productId, req.user.id, req.body.question.trim()],
      )
    ).rows[0];
    res.status(201).json({ _id: x.id, ...x });
  }),
);
app.patch(
  "/api/questions/:id",
  auth,
  admin,
  safe(async (req, res) => {
    if (!isText(req.body.answer))
      return res.status(400).json({ message: "Answer required" });
    const r = await q(
      "update questions set answer=$2,answered_at=now() where id=$1 returning id",
      [req.params.id, req.body.answer.trim()],
    );
    if (!r.rowCount)
      return res.status(404).json({ message: "Question not found" });
    res.json({ success: true });
  }),
);
app.get(
  "/api/account/reviews/:productId",
  safe(async (req, res) => {
    const reviews = (
      await q(
        "select r.*,u.name user_name,exists(select 1 from orders o cross join lateral jsonb_array_elements(o.products) item where o.user_id=r.user_id and item->>'product'=r.product_id::text and o.status not in ('cancelled','refunded')) verified_purchase from reviews r join users u on u.id=r.user_id where r.product_id=$1 and r.status='approved'",
        [req.params.productId],
      )
    ).rows;
    res.json({
      reviews: reviews.map((x) => ({
        _id: x.id,
        user: { name: x.user_name },
        verifiedPurchase: x.verified_purchase,
        ...x,
      })),
      average: reviews.length
        ? Number(
            (
              reviews.reduce((n, x) => n + x.rating, 0) / reviews.length
            ).toFixed(1),
          )
        : 0,
    });
  }),
);
app.post(
  "/api/account/reviews/:productId",
  auth,
  safe(async (req, res) => {
    const rating = Number(req.body.rating);
    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5 ||
      !isText(req.body.comment)
    )
      return res.status(400).json({ message: "Invalid review" });
    if (
      !(await q("select 1 from products where id=$1", [req.params.productId]))
        .rowCount
    )
      return res.status(404).json({ message: "Product not found" });
    const purchased = await q(
      "select 1 from orders o cross join lateral jsonb_array_elements(o.products) item where o.user_id=$1 and item->>'product'=$2 and o.status not in ('cancelled','refunded') limit 1",
      [req.user.id, req.params.productId],
    );
    if (!purchased.rowCount)
      return res.status(403).json({ message: "Purchase required to review" });
    const x = (
      await q(
        "insert into reviews(id,product_id,user_id,rating,title,comment) values($1,$2,$3,$4,$5,$6) returning *",
        [
          uid(),
          req.params.productId,
          req.user.id,
          rating,
          req.body.title || null,
          req.body.comment.trim(),
        ],
      )
    ).rows[0];
    res.status(201).json({ _id: x.id, ...x, verifiedPurchase: true });
  }),
);
app.get(
  "/api/reviews",
  auth,
  admin,
  safe(async (req, res) => {
    const args = [],
      where = req.query.status
        ? (args.push(req.query.status), "where r.status=$1")
        : "";
    const rows = (
      await q(
        `select r.*,p.name product_name,u.name user_name,u.email user_email from reviews r join products p on p.id=r.product_id join users u on u.id=r.user_id ${where} order by r.created_at desc`,
        args,
      )
    ).rows;
    res.json({
      reviews: rows.map((x) => ({
        _id: x.id,
        product: { name: x.product_name },
        user: { name: x.user_name, email: x.user_email },
        ...x,
      })),
    });
  }),
);
app.patch(
  "/api/reviews/:id",
  auth,
  admin,
  safe(async (req, res) => {
    if (!["pending", "approved", "rejected"].includes(req.body.status))
      return res.status(400).json({ message: "Invalid status" });
    const r = await q("update reviews set status=$2 where id=$1 returning id", [
      req.params.id,
      req.body.status,
    ]);
    if (!r.rowCount)
      return res.status(404).json({ message: "Review not found" });
    res.json({ success: true });
  }),
);
app.delete(
  "/api/reviews/:id",
  auth,
  admin,
  safe(async (req, res) => {
    const r = await q("delete from reviews where id=$1 returning id", [
      req.params.id,
    ]);
    if (!r.rowCount)
      return res.status(404).json({ message: "Review not found" });
    res.json({ success: true });
  }),
);
app.get(
  "/api/account/admin/customers",
  auth,
  admin,
  safe(async (req, res) => {
    const args = [],
      where = req.query.search
        ? (args.push("%" + req.query.search + "%"),
          "where u.name ilike $1 or u.email ilike $1")
        : "";
    const rows = (
      await q(
        `select u.*,count(o.id) order_count,coalesce(sum(o.total_amount),0) total_spent from users u left join orders o on o.user_id=u.id ${where} group by u.id order by u.created_at desc`,
        args,
      )
    ).rows;
    res.json({
      customers: rows.map((x) => ({
        ...user(x),
        orderCount: Number(x.order_count),
        totalSpent: Number(x.total_spent),
        createdAt: x.created_at,
      })),
    });
  }),
);
app.get(
  "/api/account/admin/customers/:id",
  auth,
  admin,
  safe(async (req, res) => {
    const x = (await q("select * from users where id=$1", [req.params.id]))
      .rows[0];
    if (!x) return res.status(404).json({ message: "Customer not found" });
    res.json({ customer: user(x) });
  }),
);
app.post(
  "/api/account/admin/customers/:id/reset-password",
  auth,
  admin,
  safe(async (req, res) => {
    if (typeof req.body.password !== "string" || req.body.password.length < 6)
      return res.status(400).json({ message: "Invalid password" });
    const r = await q("update users set password=$2 where id=$1", [
      req.params.id,
      await bcrypt.hash(req.body.password, 10),
    ]);
    if (!r.rowCount)
      return res.status(404).json({ message: "Customer not found" });
    res.json({ message: "Reset" });
  }),
);
app.use("/api", (req, res) => res.status(404).json({ message: "Not found" }));
if (process.env.NODE_ENV === "production") {
  app.use(express.static("frontend/dist"));
  app.get("*", (req, res) =>
    res.sendFile(path.resolve("frontend/dist/index.html")),
  );
}
app.use((err, req, res, _next) => {
  console.error(err);
  res.status(err.code === "23505" ? 409 : 500).json({
    message:
      err.code === "23505" ? "Already exists" : err.message || "Server error",
  });
});
if (process.env.NODE_ENV !== "test")
  (async () => {
    await runMigrations(pool);
    if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD)
      await q(
        "insert into users(id,name,email,password,role) values($1,'Local Admin',$2,$3,'admin') on conflict(email) do nothing",
        [
          uid(),
          process.env.ADMIN_EMAIL,
          await bcrypt.hash(process.env.ADMIN_PASSWORD, 10),
        ],
      );
    app.listen(process.env.PORT || 5000, () =>
      console.log("Thread Theory running"),
    );
  })().catch(console.error);
export { app, pool };
