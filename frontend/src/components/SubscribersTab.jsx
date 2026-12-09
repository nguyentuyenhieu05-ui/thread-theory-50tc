import { useCallback, useEffect, useState } from "react";
import { Mail, Search } from "lucide-react";
import axios from "../lib/axios";
import toast from "react-hot-toast";
export default function SubscribersTab() {
  const [subscribers, setSubscribers] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (search) q.set("search", search);
      if (status) q.set("status", status);
      const { data } = await axios.get(`/support/subscribers?${q}`);
      setSubscribers(data.subscribers || []);
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Không thể tải người đăng ký",
      );
    } finally {
      setLoading(false);
    }
  }, [search, status]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  const toggle = async (s) => {
    try {
      const next = s.status === "subscribed" ? "unsubscribed" : "subscribed";
      const { data } = await axios.patch(`/support/subscribers/${s._id}`, {
        status: next,
      });
      setSubscribers((items) =>
        items.map((item) => (item._id === s._id ? data.subscriber : item)),
      );
      toast.success("Đã cập nhật người đăng ký");
    } catch (error) {
      toast.error(
        error.response?.data?.message || "Không thể cập nhật người đăng ký",
      );
    }
  };
  return (
    <section className="space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Mail />
          Người đăng ký bản tin
        </h2>
        <p className="text-sm text-stone-400">
          Quản lý danh sách đăng ký và yêu cầu hủy đăng ký.
        </p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="flex flex-1 items-center gap-2 rounded bg-stone-700 px-3">
          <Search size={17} />
          <span className="sr-only">Tìm người đăng ký</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm email"
            className="w-full bg-transparent py-2 outline-none"
          />
        </label>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Trạng thái đăng ký"
          className="rounded bg-stone-700 px-3 py-2"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="subscribed">Đã đăng ký</option>
          <option value="unsubscribed">Đã hủy đăng ký</option>
        </select>
      </div>
      {loading ? (
        <p className="text-stone-400">Đang tải người đăng ký…</p>
      ) : !subscribers.length ? (
        <p className="text-stone-400">Không tìm thấy người đăng ký.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-stone-700">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-700">
              <tr>
                <th className="p-3">Email</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3">Ngày tham gia</th>
                <th className="p-3">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {subscribers.map((s) => (
                <tr key={s._id} className="border-t border-stone-700">
                  <td className="p-3">{s.email}</td>
                  <td className="p-3 capitalize">{s.status}</td>
                  <td className="p-3">
                    {new Date(
                      s.subscribedAt || s.createdAt,
                    ).toLocaleDateString()}
                  </td>
                  <td className="p-3">
                    <button
                      onClick={() => toggle(s)}
                      className="text-yellow-400 hover:text-yellow-300"
                    >
                      {s.status === "subscribed"
                        ? "Hủy đăng ký"
                        : "Kích hoạt lại"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
