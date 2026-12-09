import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "../lib/axios";
export default function UnsubscribePage() {
  const [params] = useSearchParams();
  const [state, setState] = useState("loading");
  const [message, setMessage] = useState("");
  useEffect(() => {
    const token = params.get("token");
    if (!token) {
      setState("error");
      setMessage("Liên kết hủy đăng ký thiếu mã xác nhận.");
      return;
    }
    axios
      .get(`/support/unsubscribe?token=${encodeURIComponent(token)}`)
      .then(({ data }) => {
        setState("success");
        setMessage(data.message);
      })
      .catch((error) => {
        setState("error");
        setMessage(
          error.response?.data?.message ||
            "Không thể xử lý yêu cầu hủy đăng ký.",
        );
      });
  }, [params]);
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-xl items-center justify-center px-4 py-16 text-center">
      <div className="rounded-xl border border-stone-700 bg-stone-800 p-8">
        <h1 className="text-3xl font-bold text-yellow-400">
          {state === "success"
            ? "Đã hủy đăng ký"
            : state === "loading"
              ? "Đang cập nhật tùy chọn…"
              : "Hủy đăng ký"}
        </h1>
        <p className="mt-4 text-stone-300">{message}</p>
        {state !== "loading" && (
          <Link
            to="/shop"
            className="mt-6 inline-block rounded-md bg-yellow-600 px-5 py-2 font-semibold text-black"
          >
            Tiếp tục mua sắm
          </Link>
        )}
      </div>
    </main>
  );
}
