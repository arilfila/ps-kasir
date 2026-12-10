// app/pengaturan-printer/index.tsx
import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import Toast from 'react-native-toast-message';
import { Printer, Search, Save, Receipt, Trash2, CheckCircle2 } from 'lucide-react-native';
import { useTokoTheme } from '../../src/styles/theme';
import {
  muatConfig,
  ubahConfig,
  cekPrinter,
  ambilSubnetWifi,
  scanPrinter,
  cetakStruk,
  dataContoh,
  muatPengaturanToko,
  pasangLogger,
  cekJaringan,
  KonfigPrinter,
  PrinterDitemukan,
} from '../../src/services/printer';

const jam = () => new Date().toLocaleTimeString('id-ID');

export default function PengaturanPrinterScreen() {
  const { colors } = useTokoTheme();

  const [cfg, setCfg] = useState<KonfigPrinter | null>(null);
  const [ipInput, setIpInput] = useState('');
  const [portInput, setPortInput] = useState('9100');
  const [namaToko, setNamaToko] = useState('');

  const [scanning, setScanning] = useState(false);
  const [progres, setProgres] = useState(0);
  const [hasilScan, setHasilScan] = useState<PrinterDitemukan[]>([]);
  const [sibuk, setSibuk] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);

  const tambahLog = (baris: string) => setLogs((prev) => [`${jam()}  ${baris}`, ...prev].slice(0, 200));
  const ambilPort = () => parseInt(portInput, 10) || 9100;

  useEffect(() => {
    pasangLogger((baris) => setLogs((prev) => [baris, ...prev].slice(0, 200)));
    return () => pasangLogger(null);
  }, []);

  useEffect(() => {
    (async () => {
      const c = await muatConfig();
      setCfg(c);
      setIpInput(c.ip);
      setPortInput(String(c.port));
      const toko = await muatPengaturanToko();
      setNamaToko(toko.store_name);
    })();
  }, []);

  const mintaIzinJaringan = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return true;
    try {
      const daftarIzin: any[] = [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
      if (Number(Platform.Version) >= 33) {
        daftarIzin.push('android.permission.NEARBY_WIFI_DEVICES');
      }
      const hasil = await PermissionsAndroid.requestMultiple(daftarIzin);
      const lokasiOk =
        hasil[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] ===
        PermissionsAndroid.RESULTS.GRANTED;
      if (!lokasiOk) {
        tambahLog('Izin lokasi ditolak pengguna');
      }
      return lokasiOk;
    } catch (e: any) {
      tambahLog(`Gagal meminta izin: ${e?.message ?? e}`);
      return false;
    }
  };

  const simpanPrinter = async (ip: string, nama: string) => {
    const port = ambilPort();
    const baru = await ubahConfig({ ip, port, nama });
    setCfg(baru);
    setIpInput(ip);
    tambahLog(`Tersimpan: ${nama || 'Printer'} (${ip}:${port})`);
    Toast.show({ type: 'success', text1: 'PRINTER TERSAMBUNG', text2: `${nama || ip}` });
  };

  const pilihPrinter = async (p: PrinterDitemukan) => {
    setSibuk(true);
    try {
      const ok = await cekPrinter(p.ip, ambilPort());
      if (ok) {
        await simpanPrinter(p.ip, p.nama);
      } else {
        Toast.show({ type: 'error', text1: 'PRINTER TIDAK MERESPONS', text2: p.ip });
      }
    } catch (e: any) {
      tambahLog(`Gagal menyimpan: ${e?.message ?? e}`);
    } finally {
      setSibuk(false);
    }
  };

  const handleSimpanManual = async () => {
    const ip = ipInput.trim();
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
      Toast.show({ type: 'error', text1: 'IP TIDAK VALID', text2: 'Contoh: 192.168.1.50' });
      return;
    }

    setSibuk(true);
    try {
      const ok = await cekPrinter(ip, ambilPort());
      if (ok) {
        await simpanPrinter(ip, '');
      } else {
        Alert.alert(
          'Printer tidak merespons',
          `Pastikan printer menyala dan tersambung ke WiFi toko.\n\n${ip}:${ambilPort()}`,
          [
            { text: 'Batal', style: 'cancel' },
            { text: 'Simpan tetap', onPress: () => simpanPrinter(ip, '') },
          ]
        );
      }
    } catch (e: any) {
      tambahLog(`Error tak terduga: ${e?.message ?? e}`);
    } finally {
      setSibuk(false);
    }
  };

  const handleScan = async () => {
    const diizinkan = await mintaIzinJaringan();
    if (!diizinkan) {
      Toast.show({
        type: 'error',
        text1: 'IZIN LOKASI DIPERLUKAN',
        text2: 'Izinkan akses lokasi agar aplikasi dapat memindai jaringan WiFi.',
      });
      return;
    }

    setScanning(true);
    setHasilScan([]);
    setProgres(0);
    try {
      const subnet = await ambilSubnetWifi();
      if (!subnet) {
        tambahLog('Scan dibatalkan: WiFi/IP HP tidak terbaca');
        Toast.show({
          type: 'error',
          text1: 'WIFI TIDAK TERDETEKSI',
          text2: 'Pastikan HP tersambung ke WiFi toko & GPS/Lokasi HP aktif.',
        });
        return;
      }
      const ketemu = await scanPrinter(subnet, ambilPort(), setProgres);
      setHasilScan(ketemu);
      if (ketemu.length === 0) {
        Toast.show({
          type: 'info',
          text1: 'PRINTER TIDAK DITEMUKAN',
          text2: 'Pastikan printer menyala dan di WiFi yang sama.',
        });
      }
    } catch (e: any) {
      tambahLog(`Scan error: ${e?.message ?? e}`);
      Toast.show({ type: 'error', text1: 'SCAN GAGAL', text2: 'Terjadi kesalahan saat memindai jaringan.' });
    } finally {
      setScanning(false);
    }
  };

  const handleLupakan = () => {
    Alert.alert('Lupakan printer?', 'Pengaturan printer akan dihapus. Kamu perlu memilih printer lagi.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          const baru = await ubahConfig({ ip: '', nama: '' });
          setCfg(baru);
          setIpInput('');
          setHasilScan([]);
          tambahLog('Printer dilupakan');
        },
      },
    ]);
  };

  const handleTest = async () => {
    setSibuk(true);
    try {
      const hasil = await cetakStruk(dataContoh());
      Toast.show({
        type: hasil.berhasil ? 'success' : 'error',
        text1: hasil.berhasil ? 'TEST PRINT BERHASIL' : 'TEST PRINT GAGAL',
        text2: hasil.pesan,
      });
    } finally {
      setSibuk(false);
    }
  };

  const handleCekJaringan = async () => {
    await mintaIzinJaringan();
    setSibuk(true);
    try {
      await cekJaringan(cfg?.ip || undefined, ambilPort());
    } finally {
      setSibuk(false);
    }
  };

  const gantiLebar = async (n: number) => {
    const nilai = Math.round(n);
    if (!Number.isFinite(nilai) || nilai < 20 || nilai > 64) {
      Toast.show({ type: 'error', text1: 'LEBAR TIDAK VALID', text2: 'Isi antara 20 sampai 64 karakter.' });
      return;
    }
    try {
      const baru = await ubahConfig({ lebar: nilai });
      setCfg(baru);
      Toast.show({ type: 'success', text1: 'LEBAR TERSIMPAN', text2: `${nilai} karakter per baris` });
    } catch (e: any) {
      tambahLog(`Gagal menyimpan lebar: ${e?.message ?? e}`);
    }
  };

  const lebarAktif = cfg?.lebar ?? 48;
  const [lebarInput, setLebarInput] = useState('');

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.container}>
      {/* PRINTER TERSIMPAN */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.cardHeader}>
          <Printer size={16} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.textMain }]}>Printer Kasir</Text>
        </View>

        {cfg?.ip ? (
          <View style={[styles.printerAktif, { borderColor: '#16a34a', backgroundColor: colors.background }]}>
            <CheckCircle2 size={18} color="#16a34a" />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ color: colors.textMain, fontWeight: '800' }}>{cfg.nama || 'Printer WiFi'}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 2 }}>{cfg.ip}:{cfg.port}</Text>
            </View>
          </View>
        ) : (
          <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 6 }}>
            Belum ada printer. Scan printer di WiFi, lalu ketuk printer yang muncul.
          </Text>
        )}

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: '#0ea5e9', opacity: scanning || sibuk ? 0.7 : 1 }]}
          onPress={handleScan}
          disabled={scanning || sibuk}
        >
          {scanning ? <ActivityIndicator color="#fff" /> : <Search size={16} color="#fff" />}
          <Text style={styles.btnTxt}>
            {scanning ? `Mencari... ${progres}/254` : 'Scan Printer di WiFi'}
          </Text>
        </TouchableOpacity>

        {hasilScan.map((p) => (
          <TouchableOpacity
            key={p.ip}
            style={[styles.hasilItem, { borderColor: colors.border, backgroundColor: colors.background }]}
            onPress={() => pilihPrinter(p)}
            disabled={sibuk}
          >
            <Text style={{ color: colors.textMain, fontWeight: '700' }}>{p.nama || 'Printer'}</Text>
            <Text style={{ color: colors.textMuted, fontSize: 11 }}>{p.ip}:{ambilPort()} • Ketuk untuk menyimpan</Text>
          </TouchableOpacity>
        ))}

        <Text style={[styles.label, { color: colors.textMain }]}>Atau isi IP manual</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            style={[styles.input, { flex: 2, color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]}
            value={ipInput}
            onChangeText={setIpInput}
            placeholder="192.168.1.50"
            placeholderTextColor={colors.textMuted}
            keyboardType="numeric"
          />
          <TextInput
            style={[styles.input, { flex: 1, color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]}
            value={portInput}
            onChangeText={(t) => setPortInput(t.replace(/[^0-9]/g, ''))}
            keyboardType="numeric"
            placeholder="9100"
            placeholderTextColor={colors.textMuted}
          />
        </View>

        <TouchableOpacity
          style={[styles.btn, { backgroundColor: colors.primary, opacity: sibuk ? 0.7 : 1 }]}
          onPress={handleSimpanManual}
          disabled={sibuk || scanning}
        >
          {sibuk ? <ActivityIndicator color="#fff" /> : <Save size={16} color="#fff" />}
          <Text style={styles.btnTxt}>Cek & Simpan IP</Text>
        </TouchableOpacity>

        {cfg?.ip ? (
          <TouchableOpacity style={styles.lupakan} onPress={handleLupakan}>
            <Text style={{ color: '#ef4444', fontSize: 12, fontWeight: '700' }}>Lupakan printer ini</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* UKURAN KERTAS */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.cardHeader}>
          <Receipt size={16} color={colors.primary} />
          <Text style={[styles.cardTitle, { color: colors.textMain }]}>Lebar Struk (karakter per baris)</Text>
        </View>

        <View style={styles.row}>
          {([32, 48] as const).map((n) => (
            <TouchableOpacity
              key={n}
              style={[
                styles.chip,
                { borderColor: colors.border, backgroundColor: lebarAktif === n ? colors.primary : colors.background },
              ]}
              onPress={() => gantiLebar(n)}
            >
              <Text style={{ color: lebarAktif === n ? '#fff' : colors.textMain, fontWeight: '800' }}>
                {n === 32 ? '58 mm (32)' : '80 mm (48)'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={[styles.label, { color: colors.textMain }]}>Atau isi sendiri</Text>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput
            style={[styles.input, { flex: 1, color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]}
            value={lebarInput}
            onChangeText={(t) => setLebarInput(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            placeholder={String(lebarAktif)}
            placeholderTextColor={colors.textMuted}
          />
          <TouchableOpacity
            style={[styles.btn, { marginTop: 0, paddingHorizontal: 18, backgroundColor: colors.primary }]}
            onPress={() => gantiLebar(parseInt(lebarInput, 10))}
          >
            <Text style={styles.btnTxt}>Simpan</Text>
          </TouchableOpacity>
        </View>

        <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 8, lineHeight: 16 }}>
          Printer 80 mm standar muat sekitar 48 karakter, dan 58 mm sekitar 32 karakter. Angka di atas kemampuan printer akan membuat baris terpotong.
        </Text>
      </View>

      {/* ISI STRUK */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.textMain }]}>Isi Struk</Text>
        <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 6, lineHeight: 18 }}>
          Nama toko, alamat, header, dan footer mengikuti Pengaturan Toko.
          {'\n'}Toko saat ini: <Text style={{ fontWeight: '800', color: colors.textMain }}>{namaToko || '-'}</Text>
        </Text>
      </View>

      {/* LOG */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.cardHeader, { justifyContent: 'space-between' }]}>
          <Text style={[styles.cardTitle, { color: colors.textMain }]}>Log Printer</Text>
          <TouchableOpacity onPress={() => setLogs([])} style={styles.hapusLog}>
            <Trash2 size={14} color={colors.textMuted} />
            <Text style={{ color: colors.textMuted, fontSize: 11, marginLeft: 4 }}>Hapus</Text>
          </TouchableOpacity>
        </View>
        <View style={[styles.logBox, { borderColor: colors.border, backgroundColor: colors.background }]}>
          {logs.length === 0 ? (
            <Text style={{ color: colors.textMuted, fontSize: 11 }}>Belum ada aktivitas.</Text>
          ) : (
            logs.map((baris, i) => (
              <Text key={i} style={[styles.logBaris, { color: colors.textMain }]}>{baris}</Text>
            ))
          )}
        </View>
      </View>

      {/* TEST & JARINGAN */}
      <TouchableOpacity
        style={[styles.btn, { backgroundColor: '#16a34a', opacity: sibuk || !cfg?.ip ? 0.6 : 1 }]}
        onPress={handleTest}
        disabled={sibuk || !cfg?.ip}
      >
        <Text style={styles.btnTxt}>Test Print</Text>
      </TouchableOpacity>
      <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 6, textAlign: 'center' }}>
        Jika IP printer berubah, app akan mencari ulang otomatis saat cetak.
      </Text>

      <TouchableOpacity
        style={[styles.btnOutline, { borderColor: colors.border, opacity: sibuk ? 0.6 : 1 }]}
        onPress={handleCekJaringan}
        disabled={sibuk}
      >
        <Text style={{ color: colors.textMain, fontWeight: '700', fontSize: 12 }}>Cek Koneksi WiFi</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, paddingBottom: 40 },
  card: { borderWidth: 1, borderRadius: 10, padding: 14, marginBottom: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  cardTitle: { fontSize: 13, fontWeight: '800' },
  label: { fontSize: 11, fontWeight: '800', marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 8, marginTop: 12 },
  btnTxt: { color: '#fff', fontWeight: '800', fontSize: 13 },
  btnOutline: { alignItems: 'center', paddingVertical: 12, borderRadius: 8, borderWidth: 1, marginTop: 12 },
  printerAktif: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, padding: 12, marginTop: 10 },
  hasilItem: { borderWidth: 1, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 12, marginTop: 6 },
  lupakan: { alignItems: 'center', marginTop: 12 },
  row: { flexDirection: 'row', gap: 8, marginTop: 8 },
  chip: { flex: 1, paddingVertical: 12, borderRadius: 8, borderWidth: 1, alignItems: 'center' },
  hapusLog: { flexDirection: 'row', alignItems: 'center', padding: 4 },
  logBox: { borderWidth: 1, borderRadius: 8, padding: 10, marginTop: 8, minHeight: 80, maxHeight: 260 },
  logBaris: { fontSize: 11, fontFamily: 'monospace', marginBottom: 4 },
});