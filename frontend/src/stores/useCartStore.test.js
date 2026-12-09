import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("../lib/axios", () => ({
  default: {
    get: mocks.get,
    post: mocks.post,
    put: mocks.put,
    delete: mocks.delete,
  },
}));

vi.mock("react-hot-toast", () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

import { useCartStore } from "./useCartStore";

describe("useCartStore", () => {
  const product = {
    _id: "product-1",
    name: "Test shirt",
    price: 30,
    variants: [
      { _id: "size-s", name: "S", price: 20 },
      { _id: "size-m", name: "M", price: 25 },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.post.mockResolvedValue({ data: [] });
    mocks.put.mockResolvedValue({ data: [] });
    mocks.delete.mockResolvedValue({ data: [] });
    useCartStore.setState({
      cart: [],
      coupon: null,
      total: 0,
      subtotal: 0,
      isCouponApplied: false,
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it("Tách các biến thể và tính tổng theo giá của từng biến thể", async () => {
    await useCartStore.getState().addToCart(product, "size-s");
    await useCartStore.getState().addToCart(product, "size-m");

    const { cart, subtotal, total } = useCartStore.getState();
    expect(mocks.post).toHaveBeenNthCalledWith(1, "/cart", {
      productId: "product-1",
      variantId: "size-s",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(2, "/cart", {
      productId: "product-1",
      variantId: "size-m",
    });
    expect(cart).toHaveLength(2);
    expect(cart.map((item) => item.price)).toEqual([20, 25]);
    expect(subtotal).toBe(45);
    expect(total).toBe(45);
  });

  it("Cập nhật số lượng, tính lại tổng và chỉ xóa biến thể đã chọn", async () => {
    await useCartStore.getState().addToCart(product, "size-s");
    await useCartStore.getState().addToCart(product, "size-m");

    await useCartStore.getState().updateQuantity("product-1", 3, "size-s");
    expect(useCartStore.getState().subtotal).toBe(85);

    await useCartStore.getState().removeFromCart("product-1", "size-m");
    const state = useCartStore.getState();
    expect(state.cart).toHaveLength(1);
    expect(state.cart[0].variantId).toBe("size-s");
    expect(state.subtotal).toBe(60);
    expect(mocks.delete).toHaveBeenCalledWith("/cart", {
      data: { productId: "product-1", variantId: "size-m" },
    });
  });

  it("Áp dụng phần trăm coupon vào tổng giỏ hàng", async () => {
    await useCartStore.getState().addToCart(product, "size-m");
    mocks.post.mockResolvedValueOnce({
      data: { code: "SAVE10", discountPercentage: 10 },
    });

    await useCartStore.getState().applyCoupon("SAVE10");

    expect(useCartStore.getState().subtotal).toBe(25);
    expect(useCartStore.getState().total).toBe(22.5);
    expect(useCartStore.getState().isCouponApplied).toBe(true);
  });
});
