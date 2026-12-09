import { useEffect, useState } from "react";
import { useOrderStore } from "../stores/useOrderStore";
const statuses = [
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
];
const OrdersTab = () => {
  const { orders, loading, fetchAllOrders, updateOrderStatus } =
    useOrderStore();
  const [tracking, setTracking] = useState({});
  useEffect(() => {
    fetchAllOrders();
  }, [fetchAllOrders]);
  if (loading && !orders.length)
    return (
      <div className="py-12 text-center text-stone-300">
        Đang tải đơn hàng...
      </div>
    );
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">Đơn hàng</h2>
        <button
          onClick={fetchAllOrders}
          className="rounded bg-stone-700 px-3 py-2"
        >
          Làm mới
        </button>
      </div>
      {!orders.length && <p className="text-stone-400">Chưa có đơn hàng.</p>}
      {orders.map((order) => (
        <div
          key={order._id}
          className="rounded-lg border border-stone-700 bg-stone-800 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-medium">#{order._id.slice(-8)}</p>
              <p className="text-sm text-stone-400">
                {order.user?.name || "Khách hàng"} · {order.user?.email || ""}
              </p>
            </div>
            <p className="font-semibold">
              ${Number(order.totalAmount).toFixed(2)}
            </p>
            <select
              value={order.status || "processing"}
              onChange={(e) =>
                updateOrderStatus(
                  order._id,
                  e.target.value,
                  tracking[order._id]?.number || order.trackingNumber || "",
                  tracking[order._id]?.carrier || order.carrier || "",
                )
              }
              className="rounded bg-stone-700 px-3 py-2"
            >
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input
              placeholder="Đơn vị vận chuyển"
              value={tracking[order._id]?.carrier ?? order.carrier ?? ""}
              onChange={(e) =>
                setTracking({
                  ...tracking,
                  [order._id]: {
                    ...tracking[order._id],
                    carrier: e.target.value,
                  },
                })
              }
              className="rounded border border-stone-600 bg-stone-700 px-3 py-2 text-sm"
            />
            <input
              placeholder="Mã vận đơn"
              value={tracking[order._id]?.number ?? order.trackingNumber ?? ""}
              onChange={(e) =>
                setTracking({
                  ...tracking,
                  [order._id]: {
                    ...tracking[order._id],
                    number: e.target.value,
                  },
                })
              }
              className="rounded border border-stone-600 bg-stone-700 px-3 py-2 text-sm"
            />
          </div>
          <button
            onClick={() =>
              updateOrderStatus(
                order._id,
                order.status || "processing",
                tracking[order._id]?.number || order.trackingNumber || "",
                tracking[order._id]?.carrier || order.carrier || "",
              )
            }
            className="mt-2 rounded bg-yellow-700 px-3 py-1 text-sm"
          >
            Lưu thông tin vận chuyển
          </button>
          <div className="mt-3 text-sm text-stone-300">
            {order.products?.map((item, index) => (
              <span key={`${order._id}-${index}`} className="mr-4">
                {item.quantity} × {item.product?.name || "Sản phẩm"}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};
export default OrdersTab;
