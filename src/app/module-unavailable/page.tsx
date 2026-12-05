export const metadata = {
  title: "Fitur sementara tidak tersedia | IdeBisnisPro",
  robots: { index: false, follow: false },
};

export default function ModuleUnavailablePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-5 py-12">
      <section className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-10">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-2xl" aria-hidden="true">
          🚀
        </div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-700">IdeBisnisPro</p>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Fitur sementara tidak tersedia
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-slate-600">
          Fitur yang Anda buka sedang dinonaktifkan atau statusnya belum dapat diverifikasi.
          Data akun Anda tidak dihapus. Silakan coba kembali nanti atau hubungi administrator.
        </p>
        <p className="mt-6 rounded-xl bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-800">
          Pengalihan ini merupakan pengaman platform. Silakan jangan mengulang permintaan secara terus-menerus.
        </p>
      </section>
    </main>
  );
}
