import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  fetchProductById: vi.fn(),
  addToCart: vi.fn(),
  get: vi.fn(),
  patch: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("../stores/useProductStore", () => ({
  useProductStore: () => ({ fetchProductById: mocks.fetchProductById }),
}));

vi.mock("../stores/useCartStore", () => ({
  useCartStore: () => ({ addToCart: mocks.addToCart }),
}));

vi.mock("../stores/useUserStore", () => ({
  useUserStore: () => ({ user: { _id: "user-1", role: "customer" } }),
}));

vi.mock("../lib/axios", () => ({
  default: { get: mocks.get, patch: mocks.patch },
}));

vi.mock("react-hot-toast", () => ({
  default: Object.assign(vi.fn(), {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  }),
}));

import ProductDetailPage from "./ProductDetailPage";

describe("ProductDetailPage variants", () => {
  const product = {
    _id: "product-1",
    name: "Test shirt",
    description: "A test product",
    price: 30,
    stock: 10,
    image: "/shirt.jpg",
    category: "t-shirts",
    variants: [
      { _id: "size-s", name: "S", price: 20, stock: 3 },
      { _id: "size-m", name: "M", price: 25, stock: 2 },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchProductById.mockResolvedValue(product);
    mocks.get.mockResolvedValue({
      data: { reviews: [], average: 0, products: [] },
    });
  });

  it("Thêm biến thể đã chọn vào giỏ hàng", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/product/product-1"]}>
        <Routes>
          <Route path="/product/:id" element={<ProductDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByRole("heading", { name: "Test shirt" });
    await user.click(screen.getByRole("button", { name: /M · \$25\.00/ }));
    await user.click(screen.getByRole("button", { name: /Thêm vào giỏ/ }));

    expect(mocks.addToCart).toHaveBeenCalledWith(product, "size-m");
  });
});
