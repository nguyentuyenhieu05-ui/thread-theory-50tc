import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mocks = vi.hoisted(() => ({
  deleteProduct: vi.fn(),
  toggleFeaturedProduct: vi.fn(),
  updateProduct: vi.fn().mockResolvedValue(true),
}));

vi.mock("../stores/useProductStore", () => ({
  useProductStore: () => ({
    products: [
      {
        _id: "product-1",
        name: "Test shirt",
        description: "A test product",
        price: 20,
        stock: 5,
        lowStockThreshold: 1,
        image: "/shirt.jpg",
        category: "t-shirts",
        isFeatured: false,
        variants: [],
      },
    ],
    loading: false,
    ...mocks,
  }),
}));

import ProductsList from "./ProductsList";

describe("ProductsList edit dialog", () => {
  it("Mở form sửa ở giữa hộp thoại và đóng bằng nút Hủy", async () => {
    const user = userEvent.setup();
    render(<ProductsList />);

    await user.click(screen.getByRole("button", { name: "Sửa Test shirt" }));

    const dialog = screen.getByRole("dialog", { name: "Sửa sản phẩm" });
    expect(dialog.parentElement).toHaveClass(
      "fixed",
      "inset-0",
      "items-center",
      "justify-center",
    );
    expect(
      screen.getByRole("heading", { name: "Chỉnh sửa sản phẩm" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Hủy" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
