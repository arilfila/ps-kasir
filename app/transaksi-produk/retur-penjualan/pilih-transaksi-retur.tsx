// app/transaksi-produk/retur-penjualan/pilih-transaksi-retur.tsx
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, NativeSyntheticEvent, NativeScrollEvent, Alert } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';
import { Search, RotateCcw } from 'lucide-react-native';

interface PilihTransaksiReturModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  onPilihTransaksi: (master: any, keranjang: any[]) => void;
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

export default function PilihTransaksiReturModal({
  visible,
  onClose,
  colors,
  onPilihTransaksi
}: PilihTransaksiReturModalProps) {
  const [listTransaksi, setListTransaksi] = useState<TransaksiItem[]>([]);
  const [cariQuery, setCariQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingDetailId, setLoadingDetailId] = useState<number | null>(null);

  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);

  const delayTimerRef = useRef<any>(null);
  const inputRef = useRef<TextInput>(null);

  const ambilDaftarTransaksi = async (pageNumber: number, pencarian: string, loadMore = false) => {
    if (pageNumber === 1) setLoading(true);
    else setLoadingMore(true);

    try {
      const respon = await tembakAPI('/api/penjualan/get-transaksi.php', {
        action: 'get_list',
        page: pageNumber,
        search: pencarian
      });

      if (respon && respon.status === true && Array.isArray(respon.transactions)) {
        setListTransaksi(prev => loadMore ? [...prev, ...respon.transactions] : respon.transactions);
        setIsLast(respon.is_last);
        setPage(respon.page);
      }
    } catch (err) {
      Alert.alert('Gagal Mengambil Data', 'Terjadi kesalahan koneksi ke server.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (visible) {
      setCariQuery('');
      setPage(1);
      setIsLast(false);
      setListTransaksi([]);
      ambilDaftarTransaksi(1, '');
      setTimeout(() => inputRef.current?.focus(), 350);
    }
    return () => {
      if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    };
  }, [visible]);

  const handleScrollModal = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const isMendekatiBawah = layoutMeasurement.height + contentOffset.y >= contentSize.height - 100;

    if (isMendekatiBawah && !loading && !loadingMore && !isLast) {
      ambilDaftarTransaksi(page + 1, cariQuery, true);
    }
  };

  const handleCariTeks = (text: string) => {
    setCariQuery(text);
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);

    delayTimerRef.current = setTimeout(() => {
      setPage(1);
      setIsLast(false);
      ambilDaftarTransaksi(1, text);
    }, 400); 
  };

  const handleLoadDetailTransaksi = async (idTrx: number) => {
    setLoadingDetailId(idTrx);
    try {
      const respon = await tembakAPI('/api/penjualan/get-transaksi.php', {
        action: 'load_detail',
        transaction_id: idTrx
      });

      if (respon && respon.status === true) {
        onPilihTransaksi(respon.data_master, respon.data_keranjang);
        onClose();
      } else {
        Alert.alert('Gagal Memuat', respon?.message || 'Detail transaksi gagal diakses.');
      }
    } catch (err) {
      Alert.alert('Error', 'Gagal memproses permintaan data detail dari server.');
    } finally {
      setLoadingDetailId(null);
    }
  };

  return (
    <ModalUniversal
      visible={visible} 
      onClose={onClose}
      position="top"
      onScroll={handleScrollModal}
      scrollEventThrottle={16}
      headerContent={
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <RotateCcw size={15} color="#ef4444" style={{ marginRight: 6 }} />
          <Text style={[styles.modalHeaderTitle, { color: colors.textMain }]}>
            PILIH TRANSAKSI PENJUALAN ASAL
          </Text>
        </View>
      }
      subHeaderContent={
        <View style={styles.subHeaderContainer}>
          <View style={[styles.searchWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}>
            <Search size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
            <TextInput
              ref={inputRef}
              style={[styles.searchField, { color: colors.textMain }]}
              placeholder="Cari nomor invoice / nama customer..."
              placeholderTextColor={colors.textMuted}
              value={cariQuery}
              onChangeText={handleCariTeks}
            />
          </View>
        </View>
      }
      footerContent={
        <TouchableOpacity style={[styles.btnTutupFooter, { backgroundColor: colors.border }]} onPress={onClose} activeOpacity={0.8}>
          <Text style={[styles.txtTutupFooter, { color: colors.textMain }]}>BATAL / TUTUP</Text>
        </TouchableOpacity>
      }
    >
      <View style={styles.container}>
        {loading ? (
          <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 30 }} />
        ) : (
          <View style={styles.listContainer}>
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
                      {item.tanggal} • Cust: {item.customer_name || 'Umum'}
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
                  Tidak ada transaksi penjualan ditemukan.
                </Text>
              </View>
            )}
          </View>
        )}
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  modalHeaderTitle: { fontSize: 12, fontWeight: '900', letterSpacing: 0.3 },
  subHeaderContainer: { width: '100%', marginTop: 2 },
  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, marginBottom: 4 },
  searchField: { flex: 1, paddingVertical: 5, fontSize: 12, fontWeight: '500', height: 32 },
  listContainer: { marginTop: 4 },
  rowTransaksi: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 2, borderBottomWidth: StyleSheet.hairlineWidth },
  txtInvoice: { fontSize: 12, fontWeight: '600' },
  rightSection: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  txtTotal: { fontSize: 12 },
  badge: { fontSize: 9, fontWeight: '700', paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 3, overflow: 'hidden' },
  btnTutupFooter: { width: '100%', paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  txtTutupFooter: { fontSize: 12, fontWeight: '600', letterSpacing: 0.2 }
});