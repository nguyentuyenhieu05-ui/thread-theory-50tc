import {
  BarChart,
  ClipboardList,
  MessageSquare,
  PlusCircle,
  ShoppingBasket,
  Users,
  Star,
  Mail,
  Send,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import AnalyticsTab from "../components/AnalyticsTab";
import CreateProductForm from "../components/CreateProductForm";
import ProductsList from "../components/ProductsList";
import OrdersTab from "../components/OrdersTab";
import ContactMessagesTab from "../components/ContactMessagesTab";
import ReviewModerationTab from "../components/ReviewModerationTab";
import SubscribersTab from "../components/SubscribersTab";
import NewsletterTab from "../components/NewsletterTab";
import { useProductStore } from "../stores/useProductStore";
import axios from "../lib/axios";
import toast from "react-hot-toast";
const tabs = [
  { id: "create", label: "Thêm sản phẩm", icon: PlusCircle },
  { id: "products", label: "Sản phẩm", icon: ShoppingBasket },
  { id: "orders", label: "Đơn hàng", icon: ClipboardList },
  { id: "customers", label: "Khách hàng", icon: Users },
  { id: "reviews", label: "Đánh giá", icon: Star },
  { id: "messages", label: "Tin nhắn", icon: MessageSquare },
  { id: "subscribers", label: "Người đăng ký", icon: Mail },
  { id: "newsletter", label: "Bản tin", icon: Send },
  { id: "analytics", label: "Thống kê", icon: BarChart },
];
const CustomersTab = () => {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(
        `/account/admin/customers${search ? `?search=${encodeURIComponent(search)}` : ""}`,
      );
      setCustomers(data.customers);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Không thể tải danh sách khách hàng",
      );
    } finally {
      setLoading(false);
    }
  }, [search]);
  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);
  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row">
        <h2 className="text-2xl font-semibold">Khách hàng</h2>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên hoặc email"
          className="rounded bg-stone-700 px-3 py-2"
        />
      </div>
      {loading ? (
        <p className="text-stone-400">Đang tải khách hàng…</p>
      ) : !customers.length ? (
        <p className="text-stone-400">Không tìm thấy khách hàng.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-stone-700">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-700">
              <tr>
                <th className="p-3">Khách hàng</th>
                <th className="p-3">Đơn hàng</th>
                <th className="p-3">Đã chi</th>
                <th className="p-3">Ngày tham gia</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((customer) => (
                <tr key={customer._id} className="border-t border-stone-700">
                  <td className="p-3">
                    <div className="font-medium">{customer.name}</div>
                    <div className="text-stone-400">{customer.email}</div>
                  </td>
                  <td className="p-3">{customer.orderCount}</td>
                  <td className="p-3">
                    ${Number(customer.totalSpent).toFixed(2)}
                  </td>
                  <td className="p-3">
                    {new Date(customer.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
export default function AdminPage() {
  const [activeTab, setActiveTab] = useState("create");
  const { fetchAllProducts } = useProductStore();
  useEffect(() => {
    fetchAllProducts();
  }, [fetchAllProducts]);
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="relative z-10 container mx-auto px-4 py-16">
        <motion.h1
          className="mb-8 text-center text-4xl font-bold text-yellow-400"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          Trang quản trị
        </motion.h1>
        <div className="mb-8 flex flex-wrap justify-center">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`mx-1 mb-2 flex items-center rounded-md px-4 py-2 ${activeTab === tab.id ? "bg-yellow-600 text-white" : "bg-stone-700 text-stone-300 hover:bg-stone-600"}`}
            >
              <tab.icon className="mr-2 h-5 w-5" />
              {tab.label}
            </button>
          ))}
        </div>
        {activeTab === "create" && <CreateProductForm />}
        {activeTab === "products" && <ProductsList />}
        {activeTab === "orders" && <OrdersTab />}
        {activeTab === "customers" && <CustomersTab />}
        {activeTab === "reviews" && <ReviewModerationTab />}
        {activeTab === "messages" && <ContactMessagesTab />}
        {activeTab === "subscribers" && <SubscribersTab />}
        {activeTab === "newsletter" && <NewsletterTab />}
        {activeTab === "analytics" && <AnalyticsTab />}
      </div>
    </div>
  );
}
