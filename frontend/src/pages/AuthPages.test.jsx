import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({ login: vi.fn(), signup: vi.fn(), useUserStore: vi.fn() }));
vi.mock("../stores/useUserStore", () => ({ useUserStore: mocks.useUserStore }));
import LoginPage from "./LoginPage";
import SignUpPage from "./SignUpPage";

const renderPage = (element) => render(<MemoryRouter>{element}</MemoryRouter>);

describe("Các nhánh giao diện đăng nhập/đăng ký", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.useUserStore.mockReturnValue({ login: mocks.login, signup: mocks.signup, loading: false }); });
  it("Gửi email/mật khẩu và khóa nút khi đang tải", async () => {
    const user = userEvent.setup();
    const { rerender } = renderPage(<LoginPage />);
    await user.type(screen.getByLabelText("Địa chỉ email"), "buyer@example.com");
    await user.type(screen.getByLabelText("Password"), "secret123");
    await user.click(screen.getByRole("button", { name: "Login" }));
    expect(mocks.login).toHaveBeenCalledWith("buyer@example.com", "secret123");
    mocks.useUserStore.mockReturnValue({ login: mocks.login, signup: mocks.signup, loading: true });
    rerender(<MemoryRouter><LoginPage /></MemoryRouter>);
    expect(screen.getByRole("button", { name: /Loading/ })).toBeDisabled();
  });
  it("Gửi đủ trường đăng ký và hiển thị trạng thái đang tải", async () => {
    const user = userEvent.setup();
    const { rerender } = renderPage(<SignUpPage />);
    await user.type(screen.getByLabelText("Họ và tên"), "Buyer Name");
    await user.type(screen.getByLabelText("Địa chỉ email"), "buyer@example.com");
    await user.type(screen.getByLabelText("Password"), "secret123");
    await user.type(screen.getByLabelText("Xác nhận mật khẩu"), "secret123");
    await user.click(screen.getByRole("button", { name: "Sign up" }));
    expect(mocks.signup).toHaveBeenCalledWith({ name: "Buyer Name", email: "buyer@example.com", password: "secret123", confirmPassword: "secret123" });
    mocks.useUserStore.mockReturnValue({ login: mocks.login, signup: mocks.signup, loading: true });
    rerender(<MemoryRouter><SignUpPage /></MemoryRouter>);
    expect(screen.getByRole("button", { name: /Loading/ })).toBeDisabled();
  });
});
