// src/services/printer.ts
// Konfigurasi, deteksi, verifikasi, penyusunan struk, dan cetak printer ESC/POS (Epson TM-U220 via WiFi/LAN).
import * as SecureStore from 'expo-secure-store';
import NetInfo from '@react-native-community/netinfo';
import TcpSocket from 'react-native-tcp-socket';
import Zeroconf from 'react-native-zeroconf';
import { tembakAPI } from './api';

// ============ LOG (ditampilkan di layar Pengaturan Printer) ============

let penerimaLog: ((baris: string) => void) | null = null;

export function pasangLogger(fn: ((baris: string) => void) | null) {
  penerimaLog = fn;
}

function catat(pesan: string) {
  const baris = `${new Date().toLocaleTimeString('id-ID')}  ${pesan}`;
  console.log('[PRINTER]', baris);
  penerimaLog?.(baris);
}

// ============ KONFIGURASI ============

export interface KonfigPrinter {
  ip: string;
  port: number;
  lebar: number;   // 32 = kertas 58 mm, 48 = kertas 80 mm
  nama: string;    // nama printer dari hasil deteksi, kosong jika tidak terbaca
}

export interface PrinterDitemukan {
  ip: string;
  nama: string;    // kosong jika nama tidak terbaca
}

const KUNCI_CONFIG = 'printer_config';
const CONFIG_DEFAULT: KonfigPrinter = { ip: '', port: 9100, lebar: 48, nama: '' };

async function bacaConfig(): Promise<KonfigPrinter | null> {
  try {
    const raw = await SecureStore.getItemAsync(KUNCI_CONFIG);
    return raw ? { ...CONFIG_DEFAULT, ...JSON.parse(raw) } : { ...CONFIG_DEFAULT };
  } catch (e: any) {
    catat(`Gagal membaca pengaturan printer: ${e?.message ?? e}`);
    return null;
  }
}

export async function muatConfig(): Promise<KonfigPrinter> {
  return (await bacaConfig()) ?? { ...CONFIG_DEFAULT };
}

export async function ubahConfig(sebagian: Partial<KonfigPrinter>): Promise<KonfigPrinter> {
  const c = await bacaConfig();
  if (!c) throw new Error('Pengaturan printer tidak bisa dibaca');
  const baru = { ...c, ...sebagian };
  await SecureStore.setItemAsync(KUNCI_CONFIG, JSON.stringify(baru));
  return baru;
}

// ============ PENGATURAN TOKO (dari database) ============

export interface PengaturanToko {
  store_name: string;
  store_address: string;
  store_phone: string;
  header_description: string;
  footer_message: string;
  footer_note: string;
}

export async function muatPengaturanToko(): Promise<PengaturanToko> {
  const dasar: PengaturanToko = {
    store_name: 'TOKO POS',
    store_address: '',
    store_phone: '',
    header_description: '',
    footer_message: '',
    footer_note: '',
  };

  try {
    const res = await tembakAPI('/api/pengaturan/store-settings.php', { action: 'get' });
    if (res?.status === true && res.data) {
      const s = res.data;
      return {
        store_name: s.store_name || dasar.store_name,
        store_address: s.store_address ?? '',
        store_phone: s.store_phone ?? '',
        header_description: s.header_description ?? '',
        footer_message: s.footer_message ?? '',
        footer_note: s.footer_note ?? '',
      };
    }
  } catch {}

  return dasar;
}

// ============ KOMUNIKASI TCP KE PRINTER ============

type Hasil = { ok: boolean; sebab?: string };

const PERINTAH_STATUS = String.fromCharCode(0x10, 0x04, 0x01);

function hubungi(
  ip: string,
  port: number,
  timeoutMs: number,
  mode: 'konek' | 'probe' | 'kirim',
  bytes = ''
): Promise<Hasil> {
  return new Promise((resolve) => {
    let selesai = false;
    let socket: any = null;
    let timer: any = null;

    const finish = (h: Hasil) => {
      if (selesai) return;
      selesai = true;
      clearTimeout(timer);
      try { socket?.destroy(); } catch {}
      resolve(h);
    };

    timer = setTimeout(() => finish({ ok: false, sebab: 'timeout (tidak ada respons)' }), timeoutMs);

    try {
      socket = TcpSocket.createConnection({ host: ip, port }, () => {
        if (mode === 'konek') return finish({ ok: true });

        socket.write(mode === 'probe' ? PERINTAH_STATUS : bytes, 'binary', (err?: any) => {
          if (err) return finish({ ok: false, sebab: 'gagal mengirim data' });
          if (mode === 'kirim') {
            socket.end();
            setTimeout(() => finish({ ok: true }), 300);
          }
        });
      });

      socket.on('data', () => {
        if (mode === 'probe') finish({ ok: true });
      });

      socket.on('error', (e: any) =>
        finish({ ok: false, sebab: `${e?.code ?? ''} ${e?.message ?? 'koneksi gagal'}`.trim() })
      );
    } catch (e: any) {
      finish({ ok: false, sebab: `exception: ${e?.message ?? e}` });
    }
  });
}

// Cek apakah port printer terbuka
export async function probePrinter(ip: string, port: number, timeoutMs = 1500): Promise<boolean> {
  const h = await hubungi(ip, port, timeoutMs, 'konek');
  return h.ok;
}

// Dipanggil dari layar Pengaturan saat user memilih/menyimpan printer
export async function cekPrinter(ip: string, port: number, timeoutMs = 2000): Promise<boolean> {
  catat(`Cek ${ip}:${port}...`);
  const h = await hubungi(ip, port, timeoutMs, 'konek');
  if (h.ok) {
    catat(`TERHUBUNG: printer ${ip}:${port} merespons`);
    return true;
  }
  catat(`Gagal ke ${ip}:${port}: ${h.sebab}`);
  return false;
}

// ============ NAMA PRINTER ============

async function ambilNamaWeb(ip: string): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 1500);
  try {
    const res = await fetch(`http://${ip}/`, { signal: ctrl.signal });
    const html = await res.text();
    const m = html.match(/<title>([^<]{2,80})<\/title>/i);
    return m ? m[1].trim() : '';
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

// ============ SCAN PRINTER DI WIFI (mDNS + HTTP WebConfig + TCP) ============

export async function ambilSubnetWifi(): Promise<string | null> {
  try {
    const st = await NetInfo.fetch();
    const ip = (st.details as any)?.ipAddress;
    catat(`Info jaringan: type=${st.type}, ip=${ip || 'kosong'}`);
    if (ip && /^\d+\.\d+\.\d+\.\d+$/.test(ip) && ip !== '0.0.0.0') {
      return ip.split('.').slice(0, 3).join('.');
    }
  } catch (e: any) {
    catat(`NetInfo error: ${e?.message ?? e}`);
  }
  return null;
}

// 1. Deteksi mDNS (cukup 1 service utama agar tidak saling menimpa di Zeroconf)
function scanViaMDNS(durasiMs = 2500): Promise<Record<string, string>> {
  return new Promise((resolve) => {
    const ketemu: Record<string, string> = {};
    let zc: Zeroconf | null = null;

    try {
      zc = new Zeroconf();
      zc.on('resolved', (service: any) => {
        const ip = service?.addresses?.find((a: string) => /^\d+\.\d+\.\d+\.\d+$/.test(a));
        const nama = service?.name || '';
        if (ip && /epson|ub-e0|tm-|printer|ep[0-9a-f]{6}/i.test(nama + JSON.stringify(service?.txt || ''))) {
          ketemu[ip] = nama;
          catat(`mDNS menemukan: ${nama} (${ip})`);
        }
      });

      // Cukup panggil satu kali untuk service printer RAW (port 9100)
      zc.scan('pdl-datastream', 'tcp', 'local.');
    } catch (e: any) {
      catat(`mDNS info: ${e?.message ?? e}`);
    }

    setTimeout(() => {
      try {
        zc?.stop();
        zc?.removeDeviceListeners();
      } catch {}
      resolve(ketemu);
    }, durasiMs);
  });
}

// 2. Cek halaman WebConfig Epson (port 80) memakai fetch native Android (OkHttp)
async function cekHttpEpson(ip: string, timeoutMs = 1200): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`http://${ip}/`, { signal: ctrl.signal });
    const html = await res.text();
    const server = res.headers.get('server') || '';
    if (/epson|ub-e0|tm-u220|epson-http/i.test(html + server)) {
      const m = html.match(/<title>([^<]{2,80})<\/title>/i);
      return m ? m[1].trim() : 'Epson Printer';
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function scanPrinter(
  subnet: string,
  port: number,
  onProgress?: (lastOctet: number) => void
): Promise<PrinterDitemukan[]> {
  const hasilMap: Record<string, string> = {};
  catat(`Memindai printer di ${subnet}.1-254...`);

  // Tahap A: Dengarkan siaran mDNS selama 2.5 detik
  const hasilMdns = await scanViaMDNS(2500);
  for (const [ip, nama] of Object.entries(hasilMdns)) {
    hasilMap[ip] = nama;
  }

  // Tahap B: Pindai HTTP WebConfig Epson + TCP Port 9100 secara bertahap (BATCH 20)
  const BATCH = 20;
  for (let mulai = 1; mulai <= 254; mulai += BATCH) {
    const cek: Promise<void>[] = [];
    for (let i = mulai; i < mulai + BATCH && i <= 254; i++) {
      const ip = `${subnet}.${i}`;
      cek.push(
        (async () => {
          // Cek HTTP WebConfig Epson (sangat stabil di Android OkHttp)
          const namaEpson = await cekHttpEpson(ip, 1000);
          if (namaEpson) {
            hasilMap[ip] = hasilMap[ip] || namaEpson;
            catat(`Printer Epson ditemukan (WebConfig): ${namaEpson} (${ip})`);
            return;
          }

          // Jika bukan WebConfig Epson, cek TCP port 9100 (untuk printer non-Epson)
          const tcpOk = await probePrinter(ip, port, 1000);
          if (tcpOk && !(ip in hasilMap)) {
            hasilMap[ip] = '';
            catat(`Printer ditemukan di port ${port}: ${ip}`);
          }
        })()
      );
    }
    await Promise.all(cek);
    onProgress?.(Math.min(254, mulai + BATCH - 1));
  }

  const hasil: PrinterDitemukan[] = Object.entries(hasilMap).map(([ip, nama]) => ({
    ip,
    nama,
  }));

  catat(`Scan selesai: ${hasil.length} printer ditemukan`);
  return hasil;
}

// Memastikan printer tersimpan masih bisa dihubungi. Jika IP berubah, cari ulang dan perbarui config.
export async function pastikanPrinter(): Promise<KonfigPrinter | null> {
  const cfg = await bacaConfig();
  if (!cfg || !cfg.ip) return null;

  if (await probePrinter(cfg.ip, cfg.port, 1500)) return cfg;

  catat(`IP ${cfg.ip} tidak merespons. Mencari ulang printer di WiFi...`);
  const subnet = await ambilSubnetWifi();
  if (!subnet) {
    catat('IP WiFi HP tidak terbaca, tidak bisa mencari ulang');
    return null;
  }

  const daftar = await scanPrinter(subnet, cfg.port);
  if (daftar.length === 0) return null;

  const cocok =
    (cfg.nama ? daftar.find((p) => p.nama === cfg.nama) : undefined) ??
    (daftar.length === 1 ? daftar[0] : undefined);

  if (!cocok) {
    catat(`Ada ${daftar.length} printer di jaringan, tidak bisa memastikan mana yang sama. Pilih ulang di Pengaturan Printer.`);
    return null;
  }

  const baru = await ubahConfig({ ip: cocok.ip, nama: cocok.nama || cfg.nama });
  catat(`Printer pindah ke ${cocok.ip}. Pengaturan diperbarui otomatis.`);
  return baru;
}

// ============ PENYUSUNAN STRUK ============

export interface ItemStruk {
  keterangan: string;
  catatan?: string;
  jml: number;
  harga: number;
  total: number;
}

export interface DataStruk {
  invoice: string;
  kasir: string;
  tanggal: string;
  customer?: string;
  items: ItemStruk[];
  total: number;
  tunai?: number;
  kembalian?: number;
}

interface Baris {
  t: string;
  tebal?: boolean;
}

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

const pad = (x: number) => String(x).padStart(2, '0');
const rupiah = (n: number) => Math.round(n || 0).toLocaleString('id-ID');
const ascii = (t: string) => String(t ?? '').replace(/[^\x20-\x7E]/g, '?');

function formatTanggal(t: string): string {
  if (!t) return '';
  if (t.includes(':')) return t;
  const n = new Date();
  return `${t} ${pad(n.getHours())}:${pad(n.getMinutes())}`;
}

function bungkus(teks: string, lebar: number): string[] {
  const kata = ascii(teks).split(' ');
  const hasil: string[] = [];
  let cur = '';
  for (const k of kata) {
    if (k.length > lebar) {
      if (cur) { hasil.push(cur); cur = ''; }
      for (let i = 0; i < k.length; i += lebar) hasil.push(k.slice(i, i + lebar));
      continue;
    }
    if ((cur ? cur.length + 1 : 0) + k.length > lebar) {
      hasil.push(cur);
      cur = k;
    } else {
      cur = cur ? cur + ' ' + k : k;
    }
  }
  if (cur) hasil.push(cur);
  return hasil.length ? hasil : [''];
}

function tengah(teks: string, lebar: number): string {
  const s = ascii(teks).slice(0, lebar);
  return ' '.repeat(Math.max(0, Math.floor((lebar - s.length) / 2))) + s;
}

function kolom(kiri: string, kanan: string, lebar: number): string {
  const k = ascii(kanan);
  let l = ascii(kiri);
  const maksKiri = lebar - k.length - 1;
  if (l.length > maksKiri) l = l.slice(0, Math.max(0, maksKiri));
  return l + ' '.repeat(Math.max(1, lebar - l.length - k.length)) + k;
}

function susunBaris(data: DataStruk, toko: PengaturanToko, lebar: number): Baris[] {
  const b: Baris[] = [];
  const garis = '-'.repeat(lebar);
  const tambah = (t: string, tebal = false) => b.push({ t, tebal });
  const tambahTengah = (teks: string, tebal = false) =>
    bungkus(teks, lebar).forEach((l) => tambah(tengah(l, lebar), tebal));

  tambahTengah(toko.store_name.toUpperCase(), true);
  if (toko.header_description) tambahTengah(toko.header_description);
  if (toko.store_address) tambahTengah(toko.store_address);
  if (toko.store_phone) tambahTengah('Telp/WA: ' + toko.store_phone);
  tambah(garis);

  tambah(kolom('No. Invoice', data.invoice, lebar));
  tambah(kolom('Tanggal', formatTanggal(data.tanggal), lebar));
  tambah(kolom('Kasir', data.kasir, lebar));
  if (data.customer && data.customer !== '-') tambah(kolom('Pelanggan', data.customer, lebar));
  tambah(garis);

  data.items.forEach((it, i) => {
    bungkus(`${i + 1}. ${it.keterangan}${it.catatan ? ' (' + it.catatan + ')' : ''}`, lebar)
      .forEach((l) => tambah(l));
    tambah(kolom(`   ${it.jml} x ${rupiah(it.harga)}`, rupiah(it.total), lebar));
  });
  tambah(garis);

  tambah(kolom('TOTAL', rupiah(data.total), lebar), true);
  if (data.tunai !== undefined && data.tunai > 0) {
    tambah(kolom('Bayar', rupiah(data.tunai), lebar));
    tambah(kolom('Kembalian', rupiah(data.kembalian ?? 0), lebar));
  }
  tambah(garis);

  if (toko.footer_message) tambahTengah(toko.footer_message);
  if (toko.footer_note) tambahTengah('* ' + toko.footer_note);

  return b;
}

function keBytes(baris: Baris[]): number[] {
  const out: number[] = [ESC, 0x40];
  for (const b of baris) {
    if (b.tebal) out.push(ESC, 0x45, 1);
    for (let i = 0; i < b.t.length; i++) out.push(b.t.charCodeAt(i));
    out.push(LF);
    if (b.tebal) out.push(ESC, 0x45, 0);
  }
  out.push(LF, LF, LF, LF, GS, 0x56, 0x42, 0x00);
  return out;
}

// ============ FUNGSI UTAMA ============

export function dataContoh(): DataStruk {
  const n = new Date();
  return {
    invoice: 'TEST-0001',
    kasir: 'Kasir Test',
    tanggal: `${n.getFullYear()}/${pad(n.getMonth() + 1)}/${pad(n.getDate())}`,
    items: [
      { keterangan: 'Contoh Barang A', jml: 2, harga: 10000, total: 20000 },
      { keterangan: 'Contoh Barang B', catatan: 'tes catatan', jml: 1, harga: 5000, total: 5000 },
    ],
    total: 25000,
    tunai: 30000,
    kembalian: 5000,
  };
}

export async function cetakStruk(data: DataStruk): Promise<{ berhasil: boolean; pesan: string }> {
  const cfg = await pastikanPrinter();
  if (!cfg) {
    catat('Cetak dibatalkan: printer tidak ditemukan');
    return {
      berhasil: false,
      pesan: 'Printer tidak ditemukan. Pastikan printer menyala dan tersambung ke WiFi toko.',
    };
  }

  catat(`Cetak struk ke ${cfg.ip}:${cfg.port}...`);
  const toko = await muatPengaturanToko();
  const bytes = keBytes(susunBaris(data, toko, cfg.lebar));

  let pesanError = '';
  for (let percobaan = 1; percobaan <= 2; percobaan++) {
    const h = await hubungi(cfg.ip, cfg.port, 8000, 'kirim', String.fromCharCode(...bytes));
    if (h.ok) {
      catat(`Percobaan ${percobaan}: data terkirim, struk tercetak`);
      return { berhasil: true, pesan: 'Struk berhasil dicetak.' };
    }
    pesanError = h.sebab || 'Gagal';
    catat(`Percobaan ${percobaan} gagal: ${pesanError}`);
    if (percobaan < 2) await new Promise((r) => setTimeout(r, 800));
  }
  return { berhasil: false, pesan: `${pesanError}. Transaksi tetap tersimpan.` };
}

// ============ CEK KONEKSI JARINGAN ============

async function terjangkau(ip: string, ports: number[]): Promise<{ ok: boolean; detail: string }> {
  for (const port of ports) {
    const h = await hubungi(ip, port, 2000, 'konek');
    if (h.ok) return { ok: true, detail: `terhubung di port ${port}` };
    if (!h.sebab?.startsWith('timeout')) return { ok: true, detail: `merespons di port ${port} (${h.sebab})` };
  }
  return { ok: false, detail: 'tidak merespons' };
}

export async function cekJaringan(ipPrinter?: string, portPrinter = 9100): Promise<void> {
  catat('--- Cek koneksi jaringan ---');

  let st: any;
  try {
    st = await NetInfo.fetch();
  } catch (e: any) {
    catat(`NetInfo gagal: ${e?.message ?? e}`);
    return;
  }

  catat(`Jenis jaringan: ${st.type}`);
  catat(`Terhubung: ${st.isConnected ? 'ya' : 'tidak'}`);
  catat(`IP HP: ${st.details?.ipAddress ?? '-'}`);

  if (!st.isConnected || st.type !== 'wifi') {
    catat('Hasil: HP tidak tersambung ke WiFi. Hubungkan ke WiFi toko dulu.');
    return;
  }

  const subnet = await ambilSubnetWifi();
  if (!subnet) {
    catat('Hasil: IP WiFi tidak terbaca.');
    return;
  }

  const router = `${subnet}.1`;
  const hasilRouter = await terjangkau(router, [80, 53, 443]);
  catat(`Router ${router}: ${hasilRouter.ok ? 'terjangkau' : 'tidak terjangkau'} (${hasilRouter.detail})`);

  if (ipPrinter) {
    const hasilPrinter = await terjangkau(ipPrinter, [portPrinter]);
    catat(`Printer ${ipPrinter}:${portPrinter}: ${hasilPrinter.ok ? 'terjangkau' : 'tidak terjangkau'} (${hasilPrinter.detail})`);
  }

  catat(
    hasilRouter.ok
      ? 'Kesimpulan: HP bisa menjangkau jaringan lokal.'
      : 'Kesimpulan: HP tidak bisa menjangkau jaringan lokal. Periksa WiFi HP, atau izin jaringan lokal di pengaturan HP.'
  );
}