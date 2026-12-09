import { useEffect } from "react";
import { Link } from "react-router-dom";
import CategoryItem from "../components/CategoryItem";
import { useProductStore } from "../stores/useProductStore";
import FeaturedProducts from "../components/FeaturedProducts";
import { categoryLabel } from "../lib/labels";

const categories = [
  {
    href: "/category/jeans",
    name: categoryLabel("jeans"),
    imageUrl: "/jeans.jpg",
  },
  {
    href: "/category/t-shirts",
    name: categoryLabel("t-shirts"),
    imageUrl: "/tshirts.jpg",
  },
  {
    href: "/category/shoes",
    name: categoryLabel("shoes"),
    imageUrl: "/shoes.jpg",
  },
  {
    href: "/category/glasses",
    name: categoryLabel("glasses"),
    imageUrl: "/glasses.png",
  },
  {
    href: "/category/jackets",
    name: categoryLabel("jackets"),
    imageUrl: "/jackets.jpg",
  },
  {
    href: "/category/suits",
    name: categoryLabel("suits"),
    imageUrl: "/suits.jpg",
  },
  {
    href: "/category/bags",
    name: categoryLabel("bags"),
    imageUrl: "/bags.jpg",
  },
];
export default function HomePage() {
  const { fetchFeaturedProducts, products, loading } = useProductStore();
  useEffect(() => {
    fetchFeaturedProducts();
  }, [fetchFeaturedProducts]);
  return (
    <div className="relative min-h-screen overflow-hidden text-white">
      <div className="relative z-10 mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <p className="text-sm uppercase tracking-[0.3em] text-yellow-400">
            Thread Theory
          </p>
          <h1 className="mt-2 text-5xl font-bold sm:text-6xl">
            Khám phá danh mục
          </h1>
          <p className="mt-4 text-xl text-stone-300">
            Khám phá xu hướng thời trang nam mới nhất.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/shop"
              className="rounded-md bg-yellow-600 px-5 py-3 font-semibold text-black hover:bg-yellow-500"
            >
              Xem tất cả sản phẩm
            </Link>
            <Link
              to="/search"
              className="rounded-md border border-stone-600 px-5 py-3 font-semibold hover:border-yellow-400 hover:text-yellow-400"
            >
              Tìm kiếm
            </Link>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <CategoryItem category={category} key={category.name} />
          ))}
        </div>
        {!loading && products.length > 0 && (
          <FeaturedProducts featuredProducts={products} />
        )}
        <section className="mt-12">
          <h2 className="mb-6 text-center text-4xl font-bold text-yellow-400 sm:text-5xl">
            Khách hàng nói gì về chúng tôi
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl bg-stone-800 p-6 text-center">
              <p>
                “Cuối cùng tôi đã tìm được cửa hàng hợp phong cách. Chất lượng
                tuyệt vời và mặc rất vừa.”
              </p>
              <img
                className="mx-auto mt-5 h-20 w-20 rounded-full object-cover"
                src="YN1.png"
                alt="Khách hàng testimonial"
              />
              <p className="mt-2 font-semibold text-yellow-300">– Mike D.</p>
            </div>
            <div className="rounded-xl bg-stone-800 p-6 text-center">
              <p>
                “Giao hàng nhanh, đóng gói đẹp. Cảm giác như đang mở một món đồ
                cao cấp.”
              </p>
              <img
                className="mx-auto mt-5 h-20 w-20 rounded-full object-cover"
                src="YN2.png"
                alt="Khách hàng testimonial"
              />
              <p className="mt-2 font-semibold text-yellow-300">– James H.</p>
            </div>
            <div className="rounded-xl bg-stone-800 p-6 text-center">
              <p>“Thời trang, bền vững và rất đáng tiền.”</p>
              <img
                className="mx-auto mt-5 h-20 w-20 rounded-full object-cover"
                src="YN3.png"
                alt="Khách hàng testimonial"
              />
              <p className="mt-2 font-semibold text-yellow-300">– Eric W.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
