import { afterEach, describe, expect, it } from "vitest";
import { getAuthToken, setAuthToken } from "./authToken";

describe("Token đăng nhập riêng theo tab", () => {
  afterEach(() => window.sessionStorage.clear());

  it("Lưu token trong sessionStorage để còn sau khi tải lại tab", () => {
    setAuthToken("tab-one-token");
    expect(getAuthToken()).toBe("tab-one-token");
    expect(window.sessionStorage.getItem("thread-theory-access-token")).toBe(
      "tab-one-token",
    );
  });

  it("Chỉ xóa token của tab hiện tại khi đăng xuất", () => {
    setAuthToken("tab-one-token");
    setAuthToken(null);
    expect(getAuthToken()).toBeNull();
  });
});
