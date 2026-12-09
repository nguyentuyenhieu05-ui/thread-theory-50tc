export default function ShippingReturnsPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 py-12">
      <h1 className="text-4xl font-bold text-center">Vận chuyển và đổi trả</h1>
      <p className="text-stone-400 text-center mt-3 mb-10">
        Thông tin cần biết sau khi đặt hàng.
      </p>
      <div className="grid md:grid-cols-2 gap-6">
        <section className="bg-stone-800/80 border border-stone-700 rounded-xl p-6">
          <h2 className="text-2xl font-semibold mb-3">Vận chuyển</h2>
          <p className="text-stone-300 leading-relaxed">
            Đơn hàng được xử lý sau khi xác nhận thanh toán mô phỏng. Thông tin
            vận chuyển và thời gian giao hàng phụ thuộc vào chính sách của cửa
            hàng. Hãy giữ mã đơn để được hỗ trợ.
          </p>
        </section>
        <section className="bg-stone-800/80 border border-stone-700 rounded-xl p-6">
          <h2 className="text-2xl font-semibold mb-3">Đổi trả</h2>
          <p className="text-stone-300 leading-relaxed">
            Nếu sản phẩm bị hỏng hoặc giao sai, hãy liên hệ hỗ trợ và cung cấp
            mã đơn cùng mô tả vấn đề trước khi gửi trả.
          </p>
        </section>
        <section className="bg-stone-800/80 border border-stone-700 rounded-xl p-6 md:col-span-2">
          <h2 className="text-2xl font-semibold mb-3">Lưu ý</h2>
          <p className="text-stone-300 leading-relaxed">
            Thời gian giao hàng và điều kiện đổi trả sẽ được xác nhận theo từng
            đơn. Hãy liên hệ hỗ trợ để biết thông tin áp dụng cho bạn.
          </p>
        </section>
      </div>
    </main>
  );
}
