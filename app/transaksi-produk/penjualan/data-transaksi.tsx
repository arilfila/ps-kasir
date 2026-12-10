// app/transaksi-produk/penjualan/components/data-transaksi.tsx
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, NativeSyntheticEvent, NativeScrollEvent, Alert, TextStyle, ViewStyle } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';
import { Search, User, Users, Bug } from 'lucide-react-native';
import PilihCustomerModal from './pilih-customer'; 

interface DataTransaksiModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  onPilihTransaksi: (master: any, keranjang: any[]) => void;
  isCustomerOnly?: boolean; 
}

interface TransaksiItem {
  id: number;
  invoice_number: string;
  customer_id: number | null;
  customer_name: string;
  cashier_name: string;
  note: string | null;
  grand_total: number;
  payment_status: 'lunas' | 'kredit';
  payment_method: 'cash' | 'cashless';
  tanggal: string;
}

export default function DataTransaksiModal({
  visible,
  onClose,
  colors,
  onPilihTransaksi,
  isCustomerOnly = false
}: DataTransaksiModalProps) {
  const [listTransaksi, setListTransaksi] = useState<TransaksiItem[]>([]);
  const [cariQuery, setCariQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingDetailId, setLoadingDetailId] = useState<number | null>(null);

  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);

  const [selectedCustId, setSelectedCustId] = useState<number | null>(null);
  const [selectedCustName, setSelectedCustName] = useState<string>('');
  const [modalPilihCustOpen, setModalPilihCustOpen] = useState(false);

  // 🌟 REF BARU: Mengunci ID customer secara instan/synchronous untuk menghindari bug async state react
  const targetCustIdRef = useRef<number | null>(null);

  const delayTimerRef = useRef<any>(null);
  const inputRef = useRef<TextInput>(null);

  const tulisLogServer = (fitur: string, pesan: string, detailData?: any) => {
    console.log(`[LOG DIAGNOSTIK POS - ${fitur.toUpperCase()}] ➔ ${pesan}`);
    if (detailData) {
      console.log(`[DETAIL DATA] :`, JSON.stringify(detailData, null, 2));
    }
  };

  const ambilDaftarTransaksi = async (pageNumber: number, pencarian: string, custId: number | null, loadMore = false) => {
    if (pageNumber === 1) setLoading(true);
    else setLoadingMore(true);

    const payloadKirim = {
      action: 'get_list',
      page: pageNumber,
      search: pencarian,
      customer_id: custId || 0 
    };

    tulisLogServer("Ambil Daftar Transaksi", "Mengirim data payload request ke VPS...", payloadKirim);

    try {
      const respon = await tembakAPI('/api/penjualan/get-transaksi.php', payloadKirim);

      tulisLogServer("Respons Sukses VPS", "Server berhasil mengembalikan data status HTTP 200 OK.", respon);

      if (respon && respon.status === true && Array.isArray(respon.transactions)) {
        setListTransaksi(prev => loadMore ? [...prev, ...respon.transactions] : respon.transactions);
        setIsLast(respon.is_last);
        setPage(respon.page);
        tulisLogServer("Render List", `Berhasil memasukkan ${respon.transactions.length} item transaksi ke dalam state UI.`);
      } else {
        tulisLogServer("Respons Tidak Valid", "Struktur respons status JSON false atau key 'transactions' bukan array!", respon);
      }
    } catch (err: any) {
      tulisLogServer("Error Terjadi (Catch)", "Gagal melakukan hit API ke backend VPS!", {
        message: err?.message || 'Unknown Error',
        stack: err?.stack || ''
      });
      Alert.alert('Gagal Mengambil Data', 'Terjadi kesalahan koneksi atau internal server VPS.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    tulisLogServer("Siklus Modal", `Modal dipicu berubah! Status Properti -> visible: ${visible}, isCustomerOnly: ${isCustomerOnly}`);
    
    if (visible) {
      setCariQuery('');
      setPage(1);
      setIsLast(false);
      setListTransaksi([]);
      setSelectedCustId(null);
      setSelectedCustName('');
      targetCustIdRef.current = null; // Reset nilai referensi instan
      
      if (isCustomerOnly) {
        tulisLogServer("Mode Khusus Customer", "Membuka sub-modal customer secara internal...");
        setModalPilihCustOpen(true);
      } else {
        tulisLogServer("Mode Umum", "Memulai inisialisasi penarikan riwayat transaksi global...");
        ambilDaftarTransaksi(1, '', null);
        setTimeout(() => inputRef.current?.focus(), 350);
      }
    }
    return () => {
      if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    };
  }, [visible]);

  const handleScrollModal = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const isMendekatiBawah = layoutMeasurement.height + contentOffset.y >= contentSize.height - 100;

    if (isMendekatiBawah && !loading && !loadingMore && !isLast) {
      tulisLogServer("Lazy Loading Triggered", `Scroll mendekati bawah. Memuat halaman ke-${page + 1}`);
      ambilDaftarTransaksi(page + 1, cariQuery, selectedCustId, true);
    }
  };

  const handleCariTeks = (text: string) => {
    setCariQuery(text);
    tulisLogServer("Ketik Pencarian", `User mengetik query pencarian: "${text}"`);

    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);

    delayTimerRef.current = setTimeout(() => {
      tulisLogServer("Debounce Selesai", `Menjalankan reload daftar dengan teks: "${text}"`);
      setPage(1);
      setIsLast(false);
      if (!isCustomerOnly || (isCustomerOnly && selectedCustId)) {
        ambilDaftarTransaksi(1, text, selectedCustId);
      }
    }, 400); 
  };

  const handlePilihCustomerInternal = (id: number | null, name: string) => {
    tulisLogServer("Pilih Customer Sub-Modal", `Kasir berhasil klik target customer -> ID: ${id}, Nama: ${name}`);
    
    if (id) {
      targetCustIdRef.current = id; // 🌟 Kunci instan di properti Ref
      setSelectedCustId(id);
      setSelectedCustName(name);
      setPage(1);
      setIsLast(false);
      setModalPilihCustOpen(false); // Tutup sub-modal secara aman
      
      ambilDaftarTransaksi(1, cariQuery, id);
      setTimeout(() => inputRef.current?.focus(), 350);
    }
  };

  const handleBatalPilihCustomer = () => {
    tulisLogServer("Batal Pilih Customer", "Kasir menekan tombol tutup manual pada sub-modal customer.");
    setModalPilihCustOpen(false);
    
    // 🌟 PERBAIKAN UTAMA: Mengecek via Ref instan untuk menghindari tabrakan daur animasi tutup modal
    setTimeout(() => {
      if (isCustomerOnly && targetCustIdRef.current === null) {
        tulisLogServer("Keluar Modal Riwayat", "Keluar otomatis dari modal transaksi karena filter customer kosong.");
        onClose(); 
      }
    }, 100);
  };

  const handleClearFilterCustomer = () => {
    tulisLogServer("Hapus Filter Customer", "Membersihkan ID filter customer kembali ke riwayat global.");
    targetCustIdRef.current = null;
    setSelectedCustId(null);
    setSelectedCustName('');
    setPage(1);
    setIsLast(false);
    ambilDaftarTransaksi(1, cariQuery, null);
  };

  const handleLoadDetailTransaksi = async (idTrx: number) => {
    tulisLogServer("Load Detail Transaksi", `Kasir klik salah satu row transaksi. Memuat detail ID: ${idTrx}`);
    setLoadingDetailId(idTrx);
    
    try {
      const respon = await tembakAPI('/api/penjualan/get-transaksi.php', {
        action: 'load_detail',
        transaction_id: idTrx
      });

      tulisLogServer("Respons Detail VPS", "Berhasil mengambil data master dan keranjang dari server.", respon);

      if (respon && respon.status === true) {
        onPilihTransaksi(respon.data_master, respon.data_keranjang);
        onClose();
      } else {
        tulisLogServer("Gagal Load Detail", "Server mengembalikan status false atau message error.", respon);
        Alert.alert('Gagal Memuat', respon?.message || 'Detail transaksi gagal diakses.');
      }
    } catch (err: any) {
      tulisLogServer("Error Load Detail (Catch)", "Gagal melakukan hit API detail ke backend VPS!", err);
      Alert.alert('Error', 'Gagal memproses permintaan data detail dari server.');
    } finally {
      setLoadingDetailId(null);
    }
  };

  return (
    <>
      <ModalUniversal
        visible={visible} 
        onClose={onClose}
        position="top"
        onScroll={handleScrollModal}
        scrollEventThrottle={16}
        headerContent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.modalHeaderTitle}>
              {isCustomerOnly ? "👥 Riwayat Transaksi Per Customer" : "📄 Data Riwayat Transaksi"}
            </Text>
            <Bug size={12} color="#22c55e" style={{ marginLeft: 6 }} />
          </View>
        }
        subHeaderContent={
          <View style={styles.subHeaderContainer}>
            <View style={[styles.searchWrapper, { borderColor: colors.border, backgroundColor: colors.background, marginBottom: 6 }]}>
              <Search size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
              <TextInput
                ref={inputRef}
                style={[styles.searchField, { color: colors.textMain }]}
                placeholder="Cari nomor invoice..."
                placeholderTextColor={colors.textMuted}
                value={cariQuery}
                onChangeText={handleCariTeks}
                editable={!isCustomerOnly || !!selectedCustId}
              />
            </View>

            <View style={styles.filterRow}>
              <TouchableOpacity 
                style={[styles.btnSelectCust, { backgroundColor: colors.border, borderColor: colors.border }]}
                onPress={() => {
                  tulisLogServer("Tombol Pilih Customer", "Membuka modal daftar customer manual lewat klik badge widget.");
                  setModalPilihCustOpen(true);
                }}
              >
                <User size={12} color={colors.textMain} style={{ marginRight: 4 }} />
                <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMain }}>
                  {selectedCustId ? `CUSTOMER: ${selectedCustName.toUpperCase()}` : "📍 TAP DISINI UNTUK PILIH CUSTOMER"}
                </Text>
              </TouchableOpacity>

              {selectedCustId && !isCustomerOnly && (
                <TouchableOpacity style={styles.btnClearFilter} onPress={handleClearFilterCustomer}>
                  <Text style={{ fontSize: 10, color: '#ef4444', fontWeight: '700' }}>HAPUS FILTER</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        }
        footerContent={
          <TouchableOpacity style={[styles.btnTutupFooter, { backgroundColor: colors.border }]} onPress={onClose} activeOpacity={0.8}>
            <Text style={[styles.txtTutupFooter, { color: colors.textMain }]}>TUTUP</Text>
          </TouchableOpacity>
        }
      >
        <View style={styles.container}>
          {loading ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 30 }} />
          ) : (
            <View style={styles.listContainer}>
              {isCustomerOnly && !selectedCustId ? (
                <View style={{ padding: 40, alignItems: 'center', justifyContent: 'center' }}>
                  <Users size={32} color={colors.textMuted} style={{ marginBottom: 8, opacity: 0.5 }} />
                  <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', lineHeight: 18 }}>
                    Daftar riwayat terkunci.{"\n"}Silahkan tekan tombol di atas untuk menentukan customer terlebih dahulu.
                  </Text>
                </View>
              ) : (
                <>
                  {listTransaksi.map((item) => {
                    const isCurrentLoading = loadingDetailId === item.id;
                    const statusKredit = item.payment_status === 'kredit';

                    return (
                      <TouchableOpacity
                        key={item.id.toString()}
                        style={[styles.rowTransaksi, { borderBottomColor: colors.border + '40' }]}
                        disabled={isCurrentLoading}
                        onPress={() => handleLoadDetailTransaksi(item.id)}
                        activeOpacity={0.7}
                      >
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={[styles.txtInvoice, { color: colors.textMain }]} numberOfLines={1}>
                            {item.invoice_number}
                          </Text>
                          <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 2 }}>
                            {item.tanggal} • Cust: {item.customer_name}
                          </Text>
                        </View>

                        <View style={styles.rightSection}>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={[styles.txtTotal, { color: colors.textMain, fontWeight: '700' }]}>
                              Rp {item.grand_total.toLocaleString('id-ID')}
                            </Text>
                            <View style={{ flexDirection: 'row', marginTop: 3 }}>
                              <Text style={[styles.badge, { backgroundColor: statusKredit ? '#fef3c7' : '#d97706', color: statusKredit ? '#d97706' : '#15803d' }]}>
                                {item.payment_status.toUpperCase()}
                              </Text>
                              <Text style={[styles.badge, { backgroundColor: '#f3f4f6', color: '#4b5563', marginLeft: 4 }]}>
                                {item.payment_method.toUpperCase()}
                              </Text>
                            </View>
                          </View>

                          {isCurrentLoading && (
                            <ActivityIndicator size="small" color={colors.primary} style={{ marginLeft: 8 }} />
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}

                  {loadingMore && <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 10 }} />}

                  {listTransaksi.length === 0 && (
                    <View style={{ padding: 30, alignItems: 'center' }}>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        Tidak ada berkas riwayat transaksi terdaftar.
                      </Text>
                    </View>
                  )}
                </>
              )}
            </View>
          )}
        </View>
      </ModalUniversal>

      <PilihCustomerModal 
        visible={modalPilihCustOpen} 
        onClose={handleBatalPilihCustomer} 
        colors={colors} 
        currentCustomerId={selectedCustId} 
        onPilihCustomer={handlePilihCustomerInternal} 
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' } as ViewStyle,
  modalHeaderTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.1 } as TextStyle,
  subHeaderContainer: { width: '100%', marginTop: 2 } as ViewStyle,
  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10 } as ViewStyle,
  searchField: { flex: 1, paddingVertical: 5, fontSize: 12, fontWeight: '500', height: 32 } as TextStyle,
  filterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2, marginBottom: 4 } as ViewStyle,
  btnSelectCust: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 4, borderWidth: 1, flex: 1 } as ViewStyle,
  btnClearFilter: { paddingVertical: 4, paddingHorizontal: 8, marginLeft: 6 } as ViewStyle,
  listContainer: { marginTop: 4 } as ViewStyle,
  rowTransaksi: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 2, borderBottomWidth: StyleSheet.hairlineWidth } as ViewStyle,
  txtInvoice: { fontSize: 12, fontWeight: '600' } as TextStyle,
  rightSection: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' } as ViewStyle,
  txtTotal: { fontSize: 12 } as TextStyle,
  badge: { fontSize: 9, fontWeight: '700', paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 3, overflow: 'hidden' } as TextStyle,
  btnTutupFooter: { width: '100%', paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center' } as ViewStyle,
  txtTutupFooter: { fontSize: 12, fontWeight: '600', letterSpacing: 0.2 } as TextStyle
});