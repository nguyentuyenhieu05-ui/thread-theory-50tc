import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn(), error: vi.fn(), success: vi.fn() }));
vi.mock("../lib/axios", () => ({ default: { get: mocks.get, post: mocks.post, put: mocks.put, patch: mocks.patch, delete: mocks.delete } }));
vi.mock("react-hot-toast", () => ({ default: { error: mocks.error, success: mocks.success } }));
import { useProductStore } from "./useProductStore";

describe("Store sản phẩm", () => {
  beforeEach(() => { vi.clearAllMocks(); useProductStore.setState({ products: [], loading: false, error: null, pagination: null }); });
  it("Tạo sản phẩm và thêm vào danh sách; xử lý khi tạo lỗi", async () => {
    const product = { _id: "p1", name: "Shirt" };
    mocks.post.mockResolvedValueOnce({ data: product });
    await expect(useProductStore.getState().createProduct(product)).resolves.toBe(true);
    expect(useProductStore.getState().products).toEqual([product]);
    mocks.post.mockRejectedValueOnce({ response: { data: { message: "Bad product" } } });
    await expect(useProductStore.getState().createProduct({})).resolves.toBe(false);
    expect(useProductStore.getState().loading).toBe(false);
    expect(mocks.error).toHaveBeenCalledWith("Bad product");
  });
  it("Tạo query lọc và lưu thông tin phân trang", async () => {
    const result = { products: [{ _id: "p1" }], pagination: { page: 2 } };
    mocks.get.mockResolvedValue({ data: result });
    await useProductStore.getState().fetchAllProducts({ search: "tee", page: 2, empty: "", absent: null });
    expect(mocks.get).toHaveBeenCalledWith("/products?search=tee&page=2");
    expect(useProductStore.getState()).toMatchObject({ products: result.products, pagination: result.pagination, loading: false });
    await useProductStore.getState().fetchProductsByCategory("jeans", { page: 1, empty: "" });
    expect(mocks.get).toHaveBeenLastCalledWith("/products?category=jeans&page=1");
  });
  it("Xử lý lỗi tải danh sách và tải chi tiết sản phẩm", async () => {
    mocks.get.mockRejectedValueOnce({ response: { data: { error: "offline" } } });
    await expect(useProductStore.getState().fetchAllProducts()).resolves.toBeNull();
    expect(useProductStore.getState()).toMatchObject({ error: "Không thể tải sản phẩm", loading: false });
    mocks.get.mockResolvedValueOnce({ data: { _id: "p2" } });
    await expect(useProductStore.getState().fetchProductById("p2")).resolves.toEqual({ _id: "p2" });
    mocks.get.mockRejectedValueOnce(new Error("missing"));
    await expect(useProductStore.getState().fetchProductById("missing")).resolves.toBeNull();
  });
  it("Xóa, bật nổi bật, cập nhật sản phẩm và xử lý lỗi", async () => {
    useProductStore.setState({ products: [{ _id: "p1", isFeatured: false }, { _id: "p2" }] });
    mocks.delete.mockResolvedValueOnce({});
    await useProductStore.getState().deleteProduct("p2");
    expect(useProductStore.getState().products).toHaveLength(1);
    mocks.patch.mockResolvedValueOnce({ data: { isFeatured: true } });
    await useProductStore.getState().toggleFeaturedProduct("p1");
    expect(useProductStore.getState().products[0].isFeatured).toBe(true);
    const updated = { _id: "p1", name: "Updated" };
    mocks.put.mockResolvedValueOnce({ data: { product: updated } });
    await expect(useProductStore.getState().updateProduct("p1", updated)).resolves.toBe(true);
    expect(useProductStore.getState().products[0]).toEqual(updated);
    mocks.put.mockRejectedValueOnce(new Error("fail"));
    await expect(useProductStore.getState().updateProduct("p1", {})).resolves.toBe(false);
    mocks.delete.mockRejectedValueOnce({ response: { data: { error: "denied" } } });
    await useProductStore.getState().deleteProduct("p1");
    mocks.patch.mockRejectedValueOnce(new Error("fail"));
    await useProductStore.getState().toggleFeaturedProduct("p1");
    mocks.get.mockRejectedValueOnce(new Error("fail"));
    await useProductStore.getState().fetchFeaturedProducts();
    expect(useProductStore.getState().loading).toBe(false);
  });
});
