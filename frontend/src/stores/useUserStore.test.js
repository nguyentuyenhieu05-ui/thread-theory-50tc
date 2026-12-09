import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(), post: vi.fn(), setToken: vi.fn(), getToken: vi.fn(),
  toastError: vi.fn(), useInterceptor: vi.fn(),
}));

vi.mock("../lib/axios", () => ({
  default: { get: mocks.get, post: mocks.post, interceptors: { response: { use: mocks.useInterceptor } } },
}));
vi.mock("../lib/authToken", () => ({ getAuthToken: mocks.getToken, setAuthToken: mocks.setToken }));
vi.mock("react-hot-toast", () => ({ toast: { error: mocks.toastError } }));

import { useUserStore } from "./useUserStore";

describe("Các nhánh xử lý store người dùng", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getToken.mockReturnValue(null);
    useUserStore.setState({ user: null, loading: false, checkingAuth: true });
  });

  it("Không gọi API đăng ký nếu mật khẩu xác nhận khác", async () => {
    await useUserStore.getState().signup({ name: "A", email: "a@test.dev", password: "one", confirmPassword: "two" });
    expect(mocks.post).not.toHaveBeenCalled();
    expect(useUserStore.getState().loading).toBe(false);
    expect(mocks.toastError).toHaveBeenCalledWith("Mật khẩu xác nhận không khớp");
  });

  it("Lưu user và token của tab khi đăng ký/đăng nhập thành công", async () => {
    const user = { id: "u1", email: "a@test.dev" };
    mocks.post.mockResolvedValue({ data: { user, accessToken: "token-1" } });
    await useUserStore.getState().signup({ name: "A", email: user.email, password: "secret1", confirmPassword: "secret1" });
    expect(useUserStore.getState()).toMatchObject({ user, loading: false });
    expect(mocks.setToken).toHaveBeenCalledWith("token-1");

    mocks.post.mockResolvedValue({ data: { user, accessToken: "token-2" } });
    await useUserStore.getState().login(user.email, "secret1");
    expect(useUserStore.getState().user).toEqual(user);
    expect(mocks.setToken).toHaveBeenLastCalledWith("token-2");
  });

  it("Hiện lỗi API và tắt trạng thái loading khi đăng ký/đăng nhập lỗi", async () => {
    mocks.post.mockRejectedValue({ response: { data: { message: "Rejected" } } });
    await useUserStore.getState().signup({ name: "A", email: "a@test.dev", password: "secret1", confirmPassword: "secret1" });
    expect(useUserStore.getState().loading).toBe(false);
    expect(mocks.toastError).toHaveBeenCalledWith("Rejected");
    await useUserStore.getState().signIn("a@test.dev", "wrong");
    expect(useUserStore.getState().loading).toBe(false);
    expect(mocks.toastError).toHaveBeenLastCalledWith("Rejected");
  });

  it("Xóa thông tin đăng nhập cục bộ dù API logout lỗi", async () => {
    mocks.post.mockRejectedValue(new Error("offline"));
    useUserStore.setState({ user: { id: "u1" } });
    await useUserStore.getState().logout();
    expect(mocks.setToken).toHaveBeenCalledWith(null);
    expect(useUserStore.getState().user).toBeNull();
  });

  it("checkAuth xử lý thiếu token, tải hồ sơ thành công và thất bại", async () => {
    useUserStore.setState({ user: { id: "stale" } });
    await useUserStore.getState().checkAuth();
    expect(useUserStore.getState()).toMatchObject({ user: null, checkingAuth: false });
    expect(mocks.get).not.toHaveBeenCalled();

    mocks.getToken.mockReturnValue("valid-token");
    mocks.get.mockResolvedValueOnce({ data: { id: "u1" } });
    await useUserStore.getState().checkAuth();
    expect(useUserStore.getState()).toMatchObject({ user: { id: "u1" }, checkingAuth: false });

    mocks.get.mockRejectedValueOnce(new Error("expired"));
    await useUserStore.getState().checkAuth();
    expect(useUserStore.getState()).toMatchObject({ user: null, checkingAuth: false });
  });

  it("Làm mới token hoặc xóa phiên khi refresh thất bại", async () => {
    const user = { id: "u1" };
    mocks.post.mockResolvedValueOnce({ data: { user, accessToken: "fresh" } });
    await expect(useUserStore.getState().refreshToken()).resolves.toEqual(user);
    expect(mocks.post).toHaveBeenCalledWith("/auth/refresh-token", null, { _skipAuthRefresh: true });
    expect(mocks.setToken).toHaveBeenCalledWith("fresh");

    const failure = new Error("expired");
    mocks.post.mockRejectedValueOnce(failure);
    useUserStore.setState({ user });
    await expect(useUserStore.getState().refreshToken()).rejects.toBe(failure);
    expect(mocks.setToken).toHaveBeenLastCalledWith(null);
    expect(useUserStore.getState().user).toBeNull();
  });
});
