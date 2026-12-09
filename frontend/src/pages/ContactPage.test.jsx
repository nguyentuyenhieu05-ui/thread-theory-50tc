import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
const mocks = vi.hoisted(() => ({ post: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("../lib/axios", () => ({ default: { post: mocks.post } }));
vi.mock("react-hot-toast", () => ({ default: { success: mocks.success, error: mocks.error } }));
import ContactPage from "./ContactPage";

describe("Các nhánh form liên hệ", () => {
  beforeEach(() => vi.clearAllMocks());
  it("Gửi form liên hệ hợp lệ và xóa form sau khi thành công", async () => {
    const user = userEvent.setup();
    mocks.post.mockResolvedValue({ data: { message: "Message received" } });
    render(<ContactPage />);
    await user.type(screen.getByPlaceholderText("Tên"), "Buyer");
    await user.type(screen.getByPlaceholderText("Email"), "buyer@example.com");
    await user.type(screen.getByPlaceholderText("Chủ đề"), "Order help");
    await user.type(screen.getByPlaceholderText("Chúng tôi có thể giúp gì cho bạn?"), "Where is my order?");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn" }));
    expect(mocks.post).toHaveBeenCalledWith("/support/contact", { name: "Buyer", email: "buyer@example.com", subject: "Order help", message: "Where is my order?" });
    expect(mocks.success).toHaveBeenCalledWith("Message received");
    expect(screen.getByPlaceholderText("Tên")).toHaveValue("");
  });
  it("Hiện lỗi server và tắt trạng thái đang gửi", async () => {
    const user = userEvent.setup();
    mocks.post.mockRejectedValue({ response: { data: { message: "Try again" } } });
    render(<ContactPage />);
    await user.type(screen.getByPlaceholderText("Tên"), "Buyer");
    await user.type(screen.getByPlaceholderText("Email"), "buyer@example.com");
    await user.type(screen.getByPlaceholderText("Chủ đề"), "Help");
    await user.type(screen.getByPlaceholderText("Chúng tôi có thể giúp gì cho bạn?"), "Question");
    await user.click(screen.getByRole("button", { name: "Gửi tin nhắn" }));
    expect(mocks.error).toHaveBeenCalledWith("Try again");
    expect(screen.getByRole("button", { name: "Gửi tin nhắn" })).toBeEnabled();
  });
});
