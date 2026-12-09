import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
const mocks = vi.hoisted(() => ({ useCartStore: vi.fn() }));
vi.mock("../stores/useCartStore", () => ({ useCartStore: mocks.useCartStore }));
vi.mock("../components/CartItem", () => ({ default: ({ item }) => <div>Cart item {item._id}</div> }));
vi.mock("../components/PeopleAlsoBought", () => ({ default: () => <div>Recommended items</div> }));
vi.mock("../components/OrderSummary", () => ({ default: () => <div>Order summary</div> }));
vi.mock("../components/GiftCouponCard", () => ({ default: () => <div>Coupon panel</div> }));
import CartPage from "./CartPage";

describe("Các trạng thái giỏ hàng rỗng/có sản phẩm", () => {
  beforeEach(() => vi.clearAllMocks());
  it("Hiển thị giỏ rỗng và ẩn khu vực checkout", () => {
    mocks.useCartStore.mockReturnValue({ cart: [] });
    render(<MemoryRouter><CartPage /></MemoryRouter>);
    expect(screen.getByText("Giỏ hàng của bạn đang trống")).toBeInTheDocument();
    expect(screen.queryByText("Order summary")).not.toBeInTheDocument();
  });
  it("Hiển thị sản phẩm, gợi ý, tổng kết và coupon khi giỏ có hàng", () => {
    mocks.useCartStore.mockReturnValue({ cart: [{ _id: "p1" }] });
    render(<MemoryRouter><CartPage /></MemoryRouter>);
    expect(screen.getByText("Cart item p1")).toBeInTheDocument();
    expect(screen.getByText("Recommended items")).toBeInTheDocument();
    expect(screen.getByText("Order summary")).toBeInTheDocument();
    expect(screen.getByText("Coupon panel")).toBeInTheDocument();
  });
});
