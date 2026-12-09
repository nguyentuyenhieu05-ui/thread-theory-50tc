import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
const mocks = vi.hoisted(() => ({ orders: [], loading: false, fetchMyOrders: vi.fn(), cancelOrder: vi.fn(), user: { _id: "u1" } }));
vi.mock("../stores/useOrderStore", () => ({ useOrderStore: () => ({ orders: mocks.orders, loading: mocks.loading, fetchMyOrders: mocks.fetchMyOrders, cancelOrder: mocks.cancelOrder }) }));
vi.mock("../stores/useUserStore", () => ({ useUserStore: (selector) => selector({ user: mocks.user }) }));
import OrdersPage from "./OrdersPage";

const renderPage = () => render(<MemoryRouter><OrdersPage /></MemoryRouter>);
describe("Trạng thái đơn hàng và các nhánh hủy đơn", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.orders = []; mocks.loading = false; mocks.user = { _id: "u1" }; });
  it("Hiển thị trạng thái đang tải và danh sách trống", () => {
    mocks.loading = true;
    const { rerender } = renderPage();
    expect(screen.getByText("Đang tải đơn hàng...")).toBeInTheDocument();
    mocks.loading = false;
    rerender(<MemoryRouter><OrdersPage /></MemoryRouter>);
    expect(screen.getByText("Bạn chưa có đơn hàng nào.")).toBeInTheDocument();
    expect(mocks.fetchMyOrders).toHaveBeenCalled();
  });
  it("Hiển thị đơn đang xử lý và chỉ hủy sau khi xác nhận", async () => {
    mocks.orders = [{
      _id: "order-12345678", status: "processing", createdAt: "2026-01-01T00:00:00Z",
      trackingNumber: "TRACK123", carrier: "Carrier", totalAmount: "25",
      products: [{ price: 12.5, quantity: 2, product: { name: "Tee", image: "/tee.png" } }],
      shippingAddress: { name: "Buyer", line1: "One Street", line2: "Unit 2", city: "City", state: "ST", postalCode: "00000" },
    }];
    const confirm = vi.spyOn(window, "confirm");
    confirm.mockReturnValueOnce(false).mockReturnValueOnce(true);
    mocks.cancelOrder.mockResolvedValue(true);
    renderPage();
    expect(screen.getByText("Order #12345678")).toBeInTheDocument();
    expect(screen.getByText("Carrier · TRACK123")).toBeInTheDocument();
    expect(screen.getByText("2 × Tee")).toBeInTheDocument();
    expect(screen.getByText("Ship to: Buyer")).toBeInTheDocument();
    const cancel = screen.getByRole("button", { name: "Cancel Order" });
    fireEvent.click(cancel);
    expect(mocks.cancelOrder).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(cancel); });
    expect(mocks.cancelOrder).toHaveBeenCalledWith("order-12345678");
  });
  it("Ẩn nút hủy và tiến trình giao hàng với đơn đã đóng", () => {
    mocks.orders = [{ _id: "order-closed", status: "cancelled", createdAt: "2026-01-01", totalAmount: 0, products: [] }];
    renderPage();
    expect(screen.queryByRole("button", { name: /Cancel Order/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Tracking:")).not.toBeInTheDocument();
  });
});
