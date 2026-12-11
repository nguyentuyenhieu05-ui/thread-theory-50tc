import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { authenticateUser } from '../backend/auth-service.js';

vi.mock('pg', () => {
  const users = new Map();
  const revokedTokens = new Set();
  return {
    default: {
      Pool: class {
        async query(sql, params = []) {
          if (sql.startsWith('select p.*,c.quantity,c.variant_id from cart_items')) return { rows: [] };
          if (sql.startsWith('select 1 from revoked_tokens')) return { rows: revokedTokens.has(params[0]) ? [{}] : [], rowCount: revokedTokens.has(params[0]) ? 1 : 0 };
          if (sql.startsWith('insert into revoked_tokens')) { revokedTokens.add(params[0]); return { rows: [], rowCount: 1 }; }
          if (sql.startsWith('insert into users')) {
            const [id, name, email, password] = params;
            if ([...users.values()].some((user) => user.email === email)) throw Object.assign(new Error('duplicate email'), { code: '23505' });
            const user = { id, name, email, password, role: 'customer', addresses: [] };
            users.set(id, user);
            return { rows: [user] };
          }
          if (sql.includes('where email=$1')) return { rows: [...users.values()].filter((user) => user.email === params[0]) };
          if (sql.includes('where id=$1')) return { rows: users.has(params[0]) ? [users.get(params[0])] : [] };
          throw new Error(`Unexpected query: ${sql}`);
        }
      },
    },
  };
});

let app;
const clientFor = (token) => {
  const withToken = (builder) => token ? builder.set('Authorization', `Bearer ${token}`) : builder;
  return {
    get: (path) => withToken(request(app).get(path)),
    post: (path) => withToken(request(app).post(path)),
  };
};

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'auth-flow-test-secret';
  ({ app } = await import('../backend/local-server.js'));
});

afterEach(() => vi.restoreAllMocks());

describe('Hàm xử lý đăng nhập trực tiếp', () => {
  it.each([
    { moTa: 'email không tồn tại', user: null, password: 'pw', expectedOk: false, expectedStatus: 401 },
    { moTa: 'sai mật khẩu', user: { email: 'a@example.com', password: 'hash' }, password: 'wrong', expectedOk: false, expectedStatus: 401 },
    { moTa: 'đúng thông tin', user: { email: 'a@example.com', password: 'hash' }, password: 'right', expectedOk: true, expectedStatus: 200 },
  ])('xử lý $moTa', async ({ user, password, expectedOk, expectedStatus }) => {
    const findUserByEmail = vi.fn().mockResolvedValue(user);
    const verifyPassword = vi.fn().mockResolvedValue(Boolean(user && password === 'right'));
    const createSession = vi.fn().mockResolvedValue({ user: { email: user?.email }, accessToken: 'test-token' });

    const result = await authenticateUser(
      { email: 'A@Example.com', password },
      { findUserByEmail, verifyPassword, createSession },
    );

    expect(result.ok).toBe(expectedOk);
    expect(result.status).toBe(expectedStatus);
    expect(findUserByEmail).toHaveBeenCalledWith('a@example.com');
    if (expectedOk) {
      expect(result.body.accessToken).toBe('test-token');
      expect(createSession).toHaveBeenCalledWith(user);
    } else {
      expect(result.body).toEqual({ message: 'Invalid credentials' });
      expect(createSession).not.toHaveBeenCalled();
    }
    if (user) expect(verifyPassword).toHaveBeenCalledWith(password, user.password);
    else expect(verifyPassword).not.toHaveBeenCalled();
  });
});

describe('Đăng ký và đăng nhập', () => {
  it('Đăng ký xong vẫn đăng nhập và có thể đăng nhập lại', async () => {
    const email = 'new-user@example.com';
    const password = 'test123456';
    const signup = await request(app).post('/api/auth/signup').send({ name: 'New User', email, password });
    expect(signup.status).toBe(200);
    expect(signup.body.user.email).toBe(email);
    expect(signup.body.accessToken).toBeTruthy();

    let client = clientFor(signup.body.accessToken);
    expect((await client.get('/api/auth/profile')).body.email).toBe(email);
    expect((await client.post('/api/auth/logout')).status).toBe(200);
    expect((await client.get('/api/auth/profile')).status).toBe(401);
    expect((await clientFor().get('/api/auth/profile')).status).toBe(401);

    const login = await request(app).post('/api/auth/login').send({ email, password });
    expect(login.status).toBe(200);
    client = clientFor(login.body.accessToken);
    expect((await client.get('/api/auth/profile')).body.email).toBe(email);
  });

  it('Từ chối đăng ký khi thiếu trường hoặc mật khẩu quá ngắn', async () => {
    const missingFields = await request(app).post('/api/auth/signup').send({ name: 'Test' });
    const shortPassword = await request(app).post('/api/auth/signup').send({ name: 'Test', email: 'short-password@example.com', password: '12345' });
    expect(missingFields.status).toBe(400);
    expect(shortPassword.status).toBe(400);
  });

  it('Từ chối email đã được đăng ký', async () => {
    const credentials = { name: 'Duplicate Test', email: 'duplicate@example.com', password: 'test123456' };
    expect((await request(app).post('/api/auth/signup').send(credentials)).status).toBe(200);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const duplicate = await request(app).post('/api/auth/signup').send(credentials);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toBe('Already exists');
  });

  it.each([
    {
      moTa: 'Email chưa tồn tại',
      emailDangNhap: 'unknown@example.com',
      matKhauDangNhap: 'wrong-password',
      taoTaiKhoanTruoc: false,
      emailTaiKhoan: null,
      matKhauTaiKhoan: null,
      emailMongDoi: null,
      statusMongDoi: 401,
      thongBaoMongDoi: 'Invalid credentials',
    },
    {
      moTa: 'Mật khẩu không đúng',
      emailDangNhap: 'wrong-password@example.com',
      matKhauDangNhap: 'incorrect123',
      taoTaiKhoanTruoc: true,
      emailTaiKhoan: 'wrong-password@example.com',
      matKhauTaiKhoan: 'correct123',
      emailMongDoi: null,
      statusMongDoi: 401,
      thongBaoMongDoi: 'Invalid credentials',
    },
    {
      moTa: 'Email viết hoa khác chữ thường',
      emailDangNhap: 'CASE-LOGIN@EXAMPLE.COM',
      matKhauDangNhap: 'correct123',
      taoTaiKhoanTruoc: true,
      emailTaiKhoan: 'case-login@example.com',
      matKhauTaiKhoan: 'correct123',
      emailMongDoi: 'case-login@example.com',
      statusMongDoi: 200,
      thongBaoMongDoi: null,
    },
  ])('Xử lý đăng nhập: $moTa', async (boDuLieu) => {
    if (boDuLieu.taoTaiKhoanTruoc) {
      const signup = await request(app).post('/api/auth/signup').send({
        name: 'Parameterized Login',
        email: boDuLieu.emailTaiKhoan,
        password: boDuLieu.matKhauTaiKhoan,
      });
      expect(signup.status).toBe(200);
    }

    const response = await request(app).post('/api/auth/login').send({
      email: boDuLieu.emailDangNhap,
      password: boDuLieu.matKhauDangNhap,
    });

    expect(response.status).toBe(boDuLieu.statusMongDoi);
    if (boDuLieu.statusMongDoi === 200) {
      expect(response.body.user.email).toBe(boDuLieu.emailMongDoi);
      expect(response.body.accessToken).toBeTruthy();
    } else {
      expect(response.body).toEqual({ message: boDuLieu.thongBaoMongDoi });
      expect(response.body.accessToken).toBeUndefined();
      expect((await clientFor().get('/api/auth/profile')).status).toBe(401);
    }
  });

  it('Yêu cầu bearer token khi xem hồ sơ', async () => {
    expect((await request(app).get('/api/auth/profile')).status).toBe(401);
  });

  it('Chặn customer dùng chức năng quản lý sản phẩm của admin', async () => {
    const signup = await request(app).post('/api/auth/signup').send({ name: 'Customer', email: 'customer-admin-check@example.com', password: 'test123456' });
    const response = await clientFor(signup.body.accessToken).post('/api/products').send({ name: 'Unauthorized product' });
    expect(response.status).toBe(403);
    expect(response.body.message).toBe('Admin only');
  });

  it('Từ chối checkout khi giỏ hàng trống', async () => {
    const signup = await request(app).post('/api/auth/signup').send({ name: 'Checkout Test', email: 'empty-cart-check@example.com', password: 'test123456' });
    const response = await clientFor(signup.body.accessToken).post('/api/payments/create-checkout-session').send({ shippingAddress: { line1: '1 Test Street' } });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Cart empty');
  });

  it('Giữ hai phiên độc lập khi đăng xuất một phiên', async () => {
    const first = await request(app).post('/api/auth/signup').send({ name: 'First User', email: 'first-tab@example.com', password: 'test123456' });
    const second = await request(app).post('/api/auth/signup').send({ name: 'Second User', email: 'second-tab@example.com', password: 'test123456' });
    const firstTab = clientFor(first.body.accessToken);
    const secondTab = clientFor(second.body.accessToken);
    expect((await firstTab.get('/api/auth/profile')).body.email).toBe('first-tab@example.com');
    expect((await secondTab.get('/api/auth/profile')).body.email).toBe('second-tab@example.com');
    await firstTab.post('/api/auth/logout');
    expect((await firstTab.get('/api/auth/profile')).status).toBe(401);
    expect((await secondTab.get('/api/auth/profile')).body.email).toBe('second-tab@example.com');
  });
});
