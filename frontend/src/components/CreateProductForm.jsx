import { useState } from "react";
import { motion } from "framer-motion";
import { PlusCircle, Upload, Loader } from "lucide-react";
import { useProductStore } from "../stores/useProductStore";
import { categoryLabel } from "../lib/labels";
const categories = [
  "jeans",
  "t-shirts",
  "shoes",
  "glasses",
  "jackets",
  "suits",
  "bags",
];
const CreateProductForm = () => {
  const [newProduct, setNewProduct] = useState({
    name: "",
    description: "",
    price: "",
    category: "",
    image: "",
    stock: 100,
    lowStockThreshold: 5,
  });
  const { createProduct, loading } = useProductStore();
  const update = (key, value) => setNewProduct({ ...newProduct, [key]: value });
  const handleSubmit = async (e) => {
    e.preventDefault();
    const created = await createProduct({
      ...newProduct,
      price: Number(newProduct.price),
      stock: Number(newProduct.stock),
      lowStockThreshold: Number(newProduct.lowStockThreshold),
    });
    if (created)
      setNewProduct({
        name: "",
        description: "",
        price: "",
        category: "",
        image: "",
        stock: 100,
        lowStockThreshold: 5,
      });
  };
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => update("image", reader.result);
      reader.readAsDataURL(file);
    }
  };
  return (
    <motion.div
      className="mb-8 max-w-xl mx-auto rounded-lg bg-stone-800 p-8 shadow-lg"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <h2 className="mb-6 text-2xl font-semibold text-yellow-300">
        Thêm sản phẩm mới
      </h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          value={newProduct.name}
          onChange={(e) => update("name", e.target.value)}
          placeholder="Tên sản phẩm"
          className="w-full rounded-md border border-stone-600 bg-stone-700 px-3 py-2 text-white"
          required
        />
        <textarea
          value={newProduct.description}
          onChange={(e) => update("description", e.target.value)}
          placeholder="Mô tả"
          rows="3"
          className="w-full rounded-md border border-stone-600 bg-stone-700 px-3 py-2 text-white"
          required
        />
        <div className="grid grid-cols-2 gap-3">
          <input
            type="number"
            min="0"
            step="0.01"
            value={newProduct.price}
            onChange={(e) => update("price", e.target.value)}
            placeholder="Giá"
            className="rounded-md border border-stone-600 bg-stone-700 px-3 py-2 text-white"
            required
          />
          <input
            type="number"
            min="0"
            step="1"
            value={newProduct.stock}
            onChange={(e) => update("stock", e.target.value)}
            placeholder="Số lượng ban đầu"
            className="rounded-md border border-stone-600 bg-stone-700 px-3 py-2 text-white"
            required
          />
        </div>
        <input
          type="number"
          min="0"
          step="1"
          value={newProduct.lowStockThreshold}
          onChange={(e) => update("lowStockThreshold", e.target.value)}
          placeholder="Ngưỡng sắp hết hàng"
          className="w-full rounded-md border border-stone-600 bg-stone-700 px-3 py-2 text-white"
        />
        <select
          value={newProduct.category}
          onChange={(e) => update("category", e.target.value)}
          className="w-full rounded-md border border-stone-600 bg-stone-700 px-3 py-2 text-white"
          required
        >
          <option value="">Chọn danh mục</option>
          {categories.map((category) => (
            <option key={category} value={category}>
              {categoryLabel(category)}
            </option>
          ))}
        </select>
        <div>
          <input
            type="file"
            id="create-image"
            className="sr-only"
            accept="image/*"
            onChange={handleImageChange}
          />
          <label
            htmlFor="create-image"
            className="cursor-pointer rounded-md bg-stone-700 px-3 py-2 text-sm text-stone-300"
          >
            <Upload className="mr-2 inline h-5 w-5" />
            Tải ảnh lên
          </label>
          {newProduct.image && (
            <span className="ml-3 text-sm text-stone-400">Đã tải ảnh</span>
          )}
        </div>
        <button
          type="submit"
          disabled={loading}
          className="flex w-full justify-center rounded-md bg-yellow-600 px-4 py-2 font-medium text-white hover:bg-yellow-700 disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader className="mr-2 animate-spin" />
              Đang tải...
            </>
          ) : (
            <>
              <PlusCircle className="mr-2" />
              Thêm sản phẩm
            </>
          )}
        </button>
      </form>
    </motion.div>
  );
};
export default CreateProductForm;
