import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), error: vi.fn(), success: vi.fn() }));
vi.mock("../lib/axios", () => ({ default: { get: mocks.get, post: mocks.post, patch: mocks.patch } }));
vi.mock("react-hot-toast", () => ({ default: { error: mocks.error, success: mocks.success } }));
import { useOrderStore } from "./useOrderStore";
import { useNotificationStore } from "./useNotificationStore";

describe("Store đơn hàng", () => {
  beforeEach(() => { vi.clearAllMocks(); useOrderStore.setState({ orders: [], loading: false }); });
  it("Tải đơn customer/admin, cập nhật trạng thái và hủy đơn", async () => {
    mocks.get.mockResolvedValue({ data: { orders: [{ _id: "o1", status: "pending" }] } });
    await useOrderStore.getState().fetchMyOrders();
    await useOrderStore.getState().fetchAllOrders();
    const order = { _id: "o1", status: "shipped" };
    mocks.patch.mockResolvedValue({ data: { order } });
    await useOrderStore.getState().updateOrderStatus("o1", "shipped", "track", "carrier");
    expect(useOrderStore.getState().orders[0]).toEqual(order);
    mocks.post.mockResolvedValue({ data: { order: { ...order, status: "cancelled" }, message: "Cancelled" } });
    await expect(useOrderStore.getState().cancelOrder("o1")).resolves.toBe(true);
    expect(useOrderStore.getState().orders[0].status).toBe("cancelled");
  });
  it("Xử lý lỗi khi gọi API đơn hàng", async () => {
    mocks.get.mockRejectedValue(new Error("offline"));
    await useOrderStore.getState().fetchMyOrders();
    await useOrderStore.getState().fetchAllOrders();
    mocks.patch.mockRejectedValue(new Error("offline"));
    await useOrderStore.getState().updateOrderStatus("o1", "bad");
    mocks.post.mockRejectedValue(new Error("offline"));
    await expect(useOrderStore.getState().cancelOrder("o1")).resolves.toBe(false);
    expect(mocks.error).toHaveBeenCalled();
  });
});

describe("Store thông báo", () => {
  beforeEach(() => { vi.clearAllMocks(); useNotificationStore.setState({ notifications: [], unread: 0, loading: false }); });
  it("Tải thông báo, cập nhật số chưa đọc và không để số âm", async () => {
    const notifications = [{ _id: "n1", read: false }, { _id: "n2", read: true }];
    mocks.get.mockResolvedValueOnce({ data: { notifications, unread: 1 } });
    await useNotificationStore.getState().fetchNotifications();
    mocks.patch.mockResolvedValue({});
    await useNotificationStore.getState().markRead("n1");
    expect(useNotificationStore.getState().unread).toBe(0);
    expect(useNotificationStore.getState().notifications[0]).toEqual({ _id: "n1", read: true });
    await useNotificationStore.getState().markRead("n1");
    expect(useNotificationStore.getState().unread).toBe(0);
    await useNotificationStore.getState().markAllRead();
    expect(useNotificationStore.getState().notifications.every((n) => n.read)).toBe(true);
  });
  it("Dùng giá trị mặc định khi response rỗng và xử lý lỗi API", async () => {
    mocks.get.mockResolvedValueOnce({ data: {} });
    await useNotificationStore.getState().fetchNotifications();
    expect(useNotificationStore.getState()).toMatchObject({ notifications: [], unread: 0, loading: false });
    mocks.get.mockRejectedValueOnce(new Error("offline"));
    await useNotificationStore.getState().fetchNotifications();
    mocks.patch.mockRejectedValue(new Error("offline"));
    await useNotificationStore.getState().markRead("n1");
    await useNotificationStore.getState().markAllRead();
    expect(mocks.error).toHaveBeenLastCalledWith("Không thể cập nhật thông báo");
  });
});
