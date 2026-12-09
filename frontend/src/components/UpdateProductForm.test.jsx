import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../stores/useProductStore", () => ({
  useProductStore: () => ({ loading: false }),
}));

import UpdateProductForm from "./UpdateProductForm";

describe("UpdateProductForm", () => {
  it("Gửi các trường sản phẩm sau khi sửa", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <UpdateProductForm
        initialData={{
          _id: "product-1",
          name: "Old shirt",
          description: "Old description",
          price: 20,
          stock: 5,
          lowStockThreshold: 1,
          image: "/shirt.jpg",
          category: "t-shirts",
          variants: [],
        }}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    );

    await user.clear(screen.getByPlaceholderText("Tên"));
    await user.type(screen.getByPlaceholderText("Tên"), "Updated shirt");
    await user.clear(screen.getByPlaceholderText("Mô tả"));
    await user.type(
      screen.getByPlaceholderText("Mô tả"),
      "Updated description",
    );
    await user.clear(screen.getByLabelText("Giá"));
    await user.type(screen.getByLabelText("Giá"), "35");
    await user.selectOptions(screen.getByRole("combobox"), "jackets");
    await user.click(screen.getByRole("button", { name: "Áp dụng" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Updated shirt",
        description: "Updated description",
        price: 35,
        category: "jackets",
      }),
    );
  });
});
