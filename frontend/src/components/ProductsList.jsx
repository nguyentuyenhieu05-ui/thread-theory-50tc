import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Edit3, Star, Trash, X } from "lucide-react";
import { useProductStore } from "../stores/useProductStore";
import { categoryLabel } from "../lib/labels";
import UpdateProductForm from "./UpdateProductForm";

const ProductsList = () => {
  const { deleteProduct, toggleFeaturedProduct, products, updateProduct } =
    useProductStore();
  const [editingProduct, setEditingProduct] = useState(null);

  useEffect(() => {
    if (!editingProduct) return undefined;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setEditingProduct(null);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [editingProduct]);

  const saveProduct = async (updatedProduct) => {
    if (await updateProduct(editingProduct._id, updatedProduct)) {
      setEditingProduct(null);
    }
  };

  return (
    <>
      <motion.div
        className="mx-auto max-w-5xl overflow-x-auto rounded-lg bg-stone-800 shadow-lg"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <table className="min-w-full divide-y divide-stone-700">
          <thead className="bg-stone-700">
            <tr>
              {[
                "Sản phẩm",
                "Giá",
                "Tồn kho",
                "Danh mục",
                "Nổi bật",
                "Thao tác",
              ].map((heading) => (
                <th
                  key={heading}
                  className="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-stone-300"
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-700 bg-stone-800">
            {products?.map((product) => (
              <tr key={product._id} className="hover:bg-stone-700">
                <td className="px-6 py-4">
                  <div className="flex items-center">
                    <img
                      className="h-10 w-10 rounded-full object-cover"
                      src={product.image}
                      alt={product.name}
                    />
                    <div className="ml-4 text-sm font-medium text-white">
                      {product.name}
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-stone-300">
                  ${Number(product.price).toFixed(2)}
                </td>
                <td
                  className={`px-6 py-4 text-sm font-semibold ${product.stock <= 0 ? "text-red-400" : product.stock <= (product.lowStockThreshold ?? 5) ? "text-orange-400" : "text-green-400"}`}
                >
                  {product.stock <= 0
                    ? "Hết hàng"
                    : `${product.stock}${product.stock <= (product.lowStockThreshold ?? 5) ? " · Sắp hết" : ""}`}
                </td>
                <td className="px-6 py-4 text-sm text-stone-300">
                  {categoryLabel(product.category)}
                </td>
                <td className="px-6 py-4">
                  <button
                    type="button"
                    aria-label={`Đổi trạng thái nổi bật cho ${product.name}`}
                    onClick={() => toggleFeaturedProduct(product._id)}
                    className={`rounded-full p-1 ${product.isFeatured ? "bg-yellow-400 text-stone-900" : "bg-stone-600 text-stone-300"}`}
                  >
                    <Star size={20} />
                  </button>
                </td>
                <td className="px-6 py-4">
                  <button
                    type="button"
                    aria-label={`Sửa ${product.name}`}
                    onClick={() => setEditingProduct(product)}
                    className="mr-3 text-blue-400"
                  >
                    <Edit3 size={20} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Xóa ${product.name}`}
                    onClick={() => deleteProduct(product._id)}
                    className="text-red-400"
                  >
                    <Trash size={20} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </motion.div>

      {editingProduct && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/75 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditingProduct(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-product-title"
            className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg"
          >
            <div className="absolute right-11 top-10 z-10">
              <button
                type="button"
                aria-label="Đóng biểu mẫu sửa sản phẩm"
                onClick={() => setEditingProduct(null)}
                className="rounded-full bg-stone-700 p-2 text-stone-200 hover:bg-stone-600"
              >
                <X size={18} />
              </button>
            </div>
            <h2 id="edit-product-title" className="sr-only">
              Sửa sản phẩm
            </h2>
            <UpdateProductForm
              key={editingProduct._id}
              initialData={editingProduct}
              onSubmit={saveProduct}
              onCancel={() => setEditingProduct(null)}
            />
          </section>
        </div>
      )}
    </>
  );
};

export default ProductsList;
