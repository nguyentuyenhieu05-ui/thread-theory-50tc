import { Link } from "react-router-dom";
import { HelpCircle, MessageSquare, Package } from "lucide-react";

export default function SupportPage() {
  return (
    <main className="max-w-5xl mx-auto px-4 py-12">
      <div className="text-center mb-10">
        <HelpCircle className="mx-auto h-10 w-10 text-yellow-400 mb-3" />
        <h1 className="text-4xl font-bold">Hỗ trợ</h1>
        <p className="text-stone-400 mt-2">
          Bạn cần hỗ trợ? Hãy chọn mục phù hợp với câu hỏi của mình.
        </p>
      </div>
      <div className="grid md:grid-cols-3 gap-6">
        <Link
          to="/faq"
          className="bg-stone-800/80 border border-stone-700 rounded-xl p-6 hover:border-yellow-400 transition"
        >
          <HelpCircle className="text-yellow-400 mb-4" />
          <h2 className="text-xl font-semibold">Câu hỏi thường gặp</h2>
          <p className="text-stone-400 mt-2">
            Tìm câu trả lời về thanh toán, đơn hàng và đổi trả.
          </p>
        </Link>
        <Link
          to="/orders"
          className="bg-stone-800/80 border border-stone-700 rounded-xl p-6 hover:border-yellow-400 transition"
        >
          <Package className="text-yellow-400 mb-4" />
          <h2 className="text-xl font-semibold">Hỗ trợ đơn hàng</h2>
          <p className="text-stone-400 mt-2">
            Đăng nhập để xem lịch sử và trạng thái đơn hàng.
          </p>
        </Link>
        <Link
          to="/contact"
          className="bg-stone-800/80 border border-stone-700 rounded-xl p-6 hover:border-yellow-400 transition"
        >
          <MessageSquare className="text-yellow-400 mb-4" />
          <h2 className="text-xl font-semibold">Liên hệ hỗ trợ</h2>
          <p className="text-stone-400 mt-2">
            Bạn vẫn cần hỗ trợ? Hãy gửi tin nhắn cho chúng tôi.
          </p>
        </Link>
      </div>
    </main>
  );
}
