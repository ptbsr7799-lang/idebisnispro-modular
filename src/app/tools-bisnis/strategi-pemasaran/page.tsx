"use client";

import StrategyLibrary from "../strategi-library";
import { marketingStrategies } from "../strategi-data";

export default function StrategiPemasaranPage() {
  return <StrategyLibrary
    title="100 Contoh Strategi Pemasaran"
    description="100 strategi pemasaran ini disusun berurutan untuk mendatangkan calon pembeli yang tepat bagi 100 strategi penjualan dengan nomor yang sama."
    featureKey="tools-bisnis-strategi-pemasaran"
    strategies={marketingStrategies}
  />;
}
