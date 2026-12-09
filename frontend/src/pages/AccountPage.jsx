import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Heart,
  MapPin,
  Trash2,
  UserRound,
  Package,
  ShoppingBag,
} from "lucide-react";
import axios from "../lib/axios";
import { toast } from "react-hot-toast";
import { useUserStore } from "../stores/useUserStore";

const emptyAddress = {
  label: "Trang chủ",
  name: "",
  line1: "",
  line2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "US",
  phone: "",
  isDefault: false,
};
const AccountPage = () => {
  const { user, checkAuth } = useUserStore();
  const [name, setName] = useState(user?.name || "");
  const [addresses, setAddresses] = useState(user?.addresses || []);
  const [wishlist, setWishlist] = useState([]);
  const [address, setAddress] = useState(emptyAddress);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    setName(user?.name || "");
    setAddresses(user?.addresses || []);
  }, [user]);
  useEffect(() => {
    let active = true;
    setWishlist([]);
    if (!user?._id)
      return () => {
        active = false;
      };
    axios
      .get("/account/wishlist")
      .then((res) => {
        if (active) setWishlist(res.data.products || []);
      })
      .catch(() => {
        if (active) setWishlist([]);
      });
    return () => {
      active = false;
    };
  }, [user?._id]);
  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.patch("/account/profile", { name });
      await checkAuth();
      toast.success("Đã cập nhật hồ sơ");
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể cập nhật hồ sơ");
    } finally {
      setSaving(false);
    }
  };
  const saveAddress = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post("/account/addresses", address);
      setAddresses(res.data.addresses);
      setAddress(emptyAddress);
      toast.success("Đã lưu địa chỉ");
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể lưu địa chỉ");
    }
  };
  const removeAddress = async (id) => {
    try {
      const res = await axios.delete(`/account/addresses/${id}`);
      setAddresses(res.data.addresses);
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể xóa địa chỉ");
    }
  };
  const removeWishlist = async (id) => {
    try {
      await axios.patch(`/account/wishlist/${id}`);
      setWishlist((items) => items.filter((p) => p._id !== id));
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Không thể cập nhật danh sách yêu thích",
      );
    }
  };
  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-yellow-400">
            Tài khoản của tôi
          </h1>
          <p className="text-stone-400">
            Quản lý hồ sơ, địa chỉ, sản phẩm yêu thích và đơn hàng.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            to="/orders"
            className="flex items-center gap-2 rounded-md border border-stone-700 px-3 py-2 text-sm hover:border-yellow-500"
          >
            <Package size={17} /> Orders
          </Link>
          <Link
            to="/shop"
            className="flex items-center gap-2 rounded-md bg-yellow-600 px-3 py-2 text-sm font-semibold text-black"
          >
            <ShoppingBag size={17} /> Shop
          </Link>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-stone-700 bg-stone-800 p-6">
          <h2 className="mb-5 flex items-center gap-2 text-xl font-semibold">
            <UserRound size={20} /> Hồ sơ
          </h2>
          <form onSubmit={saveProfile} className="space-y-4">
            <label className="block text-sm text-stone-300">
              Tên
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-md border border-stone-600 bg-stone-700 px-3 py-2 text-white"
                required
              />
            </label>
            <label className="block text-sm text-stone-300">
              Email
              <input
                value={user?.email || ""}
                readOnly
                className="mt-1 w-full rounded-md border border-stone-600 bg-stone-700 px-3 py-2 text-stone-400"
              />
            </label>
            <button
              disabled={saving}
              className="rounded-md bg-yellow-600 px-4 py-2 font-medium hover:bg-yellow-700 disabled:opacity-50"
            >
              {saving ? "Đang lưu..." : "Lưu hồ sơ"}
            </button>
          </form>
        </section>
        <section className="rounded-lg border border-stone-700 bg-stone-800 p-6">
          <h2 className="mb-5 flex items-center gap-2 text-xl font-semibold">
            <MapPin size={20} /> Địa chỉ đã lưu
          </h2>
          <div className="space-y-3">
            {addresses.map((a) => (
              <div key={a._id} className="rounded border border-stone-700 p-3">
                <div className="flex justify-between">
                  <strong>
                    {a.label}
                    {a.isDefault ? " · Mặc định" : ""}
                  </strong>
                  <button
                    onClick={() => removeAddress(a._id)}
                    aria-label="Xóa địa chỉ"
                    className="text-red-400"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
                <p className="text-sm text-stone-300">
                  {a.name}
                  <br />
                  {a.line1}
                  {a.line2 ? `, ${a.line2}` : ""}
                  <br />
                  {a.city}, {a.state} {a.postalCode}, {a.country}
                </p>
              </div>
            ))}
          </div>
          <form
            onSubmit={saveAddress}
            className="mt-5 grid gap-3 sm:grid-cols-2"
          >
            {[
              ["name", "Họ và tên"],
              ["line1", "Địa chỉ"],
              ["line2", "Căn hộ / số phòng"],
              ["city", "Thành phố"],
              ["state", "Tỉnh / thành"],
              ["postalCode", "Mã bưu chính"],
              ["phone", "Số điện thoại"],
            ].map(([key, label]) => (
              <input
                key={key}
                placeholder={label}
                value={address[key]}
                onChange={(e) =>
                  setAddress({ ...address, [key]: e.target.value })
                }
                required={!["line2", "phone"].includes(key)}
                className="rounded-md border border-stone-600 bg-stone-700 px-3 py-2 text-white"
              />
            ))}
            <label className="flex items-center gap-2 text-sm text-stone-300">
              <input
                type="checkbox"
                checked={address.isDefault}
                onChange={(e) =>
                  setAddress({ ...address, isDefault: e.target.checked })
                }
              />{" "}
              Đặt làm mặc định
            </label>
            <button className="rounded-md bg-yellow-600 px-4 py-2 font-medium hover:bg-yellow-700">
              Thêm địa chỉ
            </button>
          </form>
        </section>
      </div>
      <section className="mt-6 rounded-lg border border-stone-700 bg-stone-800 p-6">
        <h2 className="mb-5 flex items-center gap-2 text-xl font-semibold">
          <Heart size={20} /> Wishlist
        </h2>
        {wishlist.length === 0 ? (
          <div className="rounded-md border border-dashed border-stone-700 p-8 text-center">
            <p className="text-stone-400">Danh sách yêu thích đang trống.</p>
            <Link to="/shop" className="mt-3 inline-block text-yellow-400">
              Tìm sản phẩm yêu thích →
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {wishlist.map((product) => (
              <div
                key={product._id}
                className="overflow-hidden rounded-lg border border-stone-700"
              >
                <Link to={`/product/${product._id}`}>
                  <img
                    src={product.image}
                    alt={product.name}
                    className="h-40 w-full object-cover"
                  />
                </Link>
                <div className="p-3">
                  <Link
                    to={`/product/${product._id}`}
                    className="font-semibold hover:text-yellow-400"
                  >
                    {product.name}
                  </Link>
                  <p className="text-yellow-400">
                    ${Number(product.price).toFixed(2)}
                  </p>
                  <button
                    onClick={() => removeWishlist(product._id)}
                    className="mt-2 text-sm text-red-400"
                  >
                    Xóa
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <Link
          to="/orders"
          className="mt-5 inline-block text-yellow-400 underline"
        >
          Xem đơn hàng
        </Link>
      </section>
    </main>
  );
};
export default AccountPage;
