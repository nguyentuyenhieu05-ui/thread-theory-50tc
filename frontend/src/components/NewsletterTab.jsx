import { useState } from "react";
import { Send } from "lucide-react";
import axios from "../lib/axios";
import toast from "react-hot-toast";
export default function NewsletterTab() {
  const [subject, setSubject] = useState("");
  const [html, setHtml] = useState(
    "<h1>Sản phẩm mới</h1>\n<p>Khám phá sản phẩm mới tại Thread Theory.</p>",
  );
  const [sending, setSending] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    if (!window.confirm("Lưu bản tin mô phỏng cho những người đã đăng ký?"))
      return;
    setSending(true);
    try {
      const { data } = await axios.post("/support/newsletter/send", {
        subject,
        html,
      });
      toast.success(data.message);
      setSubject("");
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể lưu bản tin");
    } finally {
      setSending(false);
    }
  };
  return (
    <section className="mx-auto max-w-3xl space-y-5">
      <div>
        <h2 className="flex items-center gap-2 text-2xl font-semibold">
          <Send />
          Chiến dịch bản tin
        </h2>
        <p className="text-sm text-stone-400">
          Lưu bản tin mô phỏng cho người đăng ký. Bản local không gửi email
          thật.
        </p>
      </div>
      <form onSubmit={send} className="space-y-4">
        <label className="block text-sm">
          Chủ đề
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            maxLength={150}
            required
            className="mt-1 w-full rounded border border-stone-700 bg-stone-800 px-3 py-2"
          />
        </label>
        <label className="block text-sm">
          Nội dung HTML
          <textarea
            value={html}
            onChange={(e) => setHtml(e.target.value)}
            maxLength={100000}
            required
            rows={14}
            className="mt-1 w-full rounded border border-stone-700 bg-stone-800 px-3 py-2 font-mono text-sm"
          />
        </label>
        <button
          disabled={sending}
          className="flex items-center gap-2 rounded-md bg-yellow-600 px-5 py-2 font-semibold text-black disabled:opacity-50"
        >
          <Send size={17} />
          {sending ? "Đang gửi…" : "Lưu bản tin mô phỏng"}
        </button>
      </form>
    </section>
  );
}
