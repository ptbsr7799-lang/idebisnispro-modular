"use client";

import StrategyLibrary from "../strategi-library";
import { salesStrategies } from "../strategi-data";

export default function StrategiPenjualanPage() {
  return <StrategyLibrary
    title="100 Contoh Strategi Penjualan"
    description="Jelajahi 100 strategi penjualan yang dikelompokkan berdasarkan potensi margin keuntungan, dari 10% hingga 1.000%+. Persentase adalah ilustrasi, bukan jaminan hasil; hitung ulang berdasarkan harga, biaya langsung, biaya operasional, pajak, dan kondisi pasar usaha Anda."
    featureKey="tools-bisnis-strategi-penjualan"
    strategies={salesStrategies}
  />;
}
