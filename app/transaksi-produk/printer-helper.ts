// app/transaksi-produk/printer-helper.ts
// Mengubah data transaksi dari layar penjualan menjadi data struk, lalu mengirimnya ke printer.
import { cetakStruk, DataStruk, ItemStruk } from '../../src/services/printer';

export interface ItemCetak {
  keterangan: string;
  catatan?: string;
  jml: number;
  harga: number;
  total: number;
}

export interface PembayaranCetak {
  cashReceived?: number;
  changeReturned?: number;
  isKredit?: boolean;
}

export interface InputCetakStruk {
  meta: { invoice: string; kasir: string; tanggal: string; customer?: string };
  keranjang: ItemCetak[];
  totalBelanja: number;
  pembayaran?: PembayaranCetak;
}

// Menyusun data struk dari data layar penjualan
export function siapkanDataStruk(input: InputCetakStruk): DataStruk {
  const items: ItemStruk[] = input.keranjang.map((it) => ({
    keterangan: it.keterangan,
    catatan: it.catatan || undefined,
    jml: Number(it.jml) || 0,
    harga: Number(it.harga) || 0,
    total: Number(it.total) || 0,
  }));

  const data: DataStruk = {
    invoice: input.meta.invoice,
    kasir: input.meta.kasir,
    tanggal: input.meta.tanggal,
    customer: input.meta.customer || undefined,
    items,
    total: Number(input.totalBelanja) || 0,
  };

  // Pembayaran tunai ikut dicetak. Pembayaran kredit belum ditampilkan di struk.
  const tunai = input.pembayaran?.cashReceived ?? 0;
  if (!input.pembayaran?.isKredit && tunai > 0) {
    data.tunai = tunai;
    data.kembalian = input.pembayaran?.changeReturned ?? 0;
  }

  return data;
}

// Fungsi yang dipanggil dari layar penjualan
export async function cetakStrukPenjualan(input: InputCetakStruk) {
  return cetakStruk(siapkanDataStruk(input));
}