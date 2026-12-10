import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, NativeSyntheticEvent, NativeScrollEvent, Alert, TextStyle, ViewStyle } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';
import { Search, User, Users } from 'lucide-react-native';
import PilihSupplierModal from './pilih-supplier'; 

interface DataTransaksiModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  onPilihTransaksi: (master: any, keranjang: any[]) => void;
  isSupplierOnly?: boolean; 
}

interface TransaksiItem {
  id: number;
  invoice_number: string;
  supplier_id: number | null;
  supplier_name: string;
  cashier_name: string;
  note: string | null;
  grand_total: number;
  payment_status: 'lunas' | 'kredit';
  payment_method: 'cash' | 'cashless';
  tanggal: string;
}

export default function DataTransaksiPembelianModal({
  visible,
  onClose,
  colors,
  onPilihTransaksi,
  isSupplierOnly = false
}: DataTransaksiModalProps) {
  const [listTransaksi, setListTransaksi] = useState<TransaksiItem[]>([]);
  const [cariQuery, setCariQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingDetailId, setLoadingDetailId] = useState<number | null>(null);

  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);

  const [selectedSuppId, setSelectedSuppId] = useState<number | null>(null);
  const [selectedSuppName, setSelectedSuppName] = useState<string>('');
  const [modalPilihSuppOpen, setModalPilihSuppOpen] = useState(false);

  const targetSuppIdRef = useRef<number | null>(null);
  const delayTimerRef = useRef<any>(null);
  const inputRef = useRef<TextInput>(null);

  const ambilDaftarTransaksi = async (pageNumber: number, pencarian: string, suppId: number | null, loadMore = false) => {
    if (pageNumber === 1) setLoading(true);
    else setLoadingMore(true);

    const payloadKirim = {
      action: 'get_list',
      page: pageNumber,
      search: pencarian,
      supplier_id: suppId || 0 
    };

    try {
      const respon = await tembakAPI('/api/pembelian/get-transaksi.php', payloadKirim);

      if (respon && respon.status === true && Array.isArray(respon.transactions)) {
        setListTransaksi(prev => loadMore ? [...prev, ...respon.transactions] : respon.transactions);
        setIsLast(respon.is_last);
        setPage(respon.page);
      }
    } catch (err: any) {
      Alert.alert('Gagal Mengambil Data', 'Terjadi kesalahan koneksi ke server VPS.');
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
      setSelectedSuppId(null);
      setSelectedSuppName('');
      targetSuppIdRef.current = null;
      
      if (isSupplierOnly) {
        setModalPilihSuppOpen(true);
      } else {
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
      ambilDaftarTransaksi(page + 1, cariQuery, selectedSuppId, true);
    }
  };

  const handleCariTeks = (text: string) => {
    setCariQuery(text);
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);

    delayTimerRef.current = setTimeout(() => {
      setPage(1);
      setIsLast(false);
      if (!isSupplierOnly || (isSupplierOnly && selectedSuppId)) {
        ambilDaftarTransaksi(1, text, selectedSuppId);
      }
    }, 400); 
  };

  const handlePilihSupplierInternal = (id: number | null, name: string) => {
    if (id) {
      targetSuppIdRef.current = id;
      setSelectedSuppId(id);
      setSelectedSuppName(name);
      setPage(1);
      setIsLast(false);
      setModalPilihSuppOpen(false);
      
      ambilDaftarTransaksi(1, cariQuery, id);
      setTimeout(() => inputRef.current?.focus(), 350);
    }
  };

  const handleBatalPilihSupplier = () => {
    setModalPilihSuppOpen(false);
    setTimeout(() => {
      if (isSupplierOnly && targetSuppIdRef.current === null) {
        onClose(); 
      }
    }, 100);
  };

  const handleClearFilterSupplier = () => {
    targetSuppIdRef.current = null;
    setSelectedSuppId(null);
    setSelectedSuppName('');
    setPage(1);
    setIsLast(false);
    ambilDaftarTransaksi(1, cariQuery, null);
  };

  const handleLoadDetailTransaksi = async (idTrx: number) => {
    setLoadingDetailId(idTrx);
    
    try {
      const respon = await tembakAPI('/api/pembelian/get-transaksi.php', {
        action: 'load_detail',
        transaction_id: idTrx
      });

      if (respon && respon.status === true) {
        onPilihTransaksi(respon.data_master, respon.data_keranjang);
        onClose();
      } else {
        Alert.alert('Gagal Memuat', respon?.message || 'Detail transaksi PO gagal diakses.');
      }
    } catch (err: any) {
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
              {isSupplierOnly ? "🏢 Riwayat Pembelian Per Supplier" : "📄 Data Riwayat Pembelian (PO)"}
            </Text>
          </View>
        }
        subHeaderContent={
          <View style={styles.subHeaderContainer}>
            <View style={[styles.searchWrapper, { borderColor: colors.border, backgroundColor: colors.background, marginBottom: 6 }]}>
              <Search size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
              <TextInput
                ref={inputRef}
                style={[styles.searchField, { color: colors.textMain }]}
                placeholder="Cari nomor invoice PO..."
                placeholderTextColor={colors.textMuted}
                value={cariQuery}
                onChangeText={handleCariTeks}
                editable={!isSupplierOnly || !!selectedSuppId}
              />
            </View>

            <View style={styles.filterRow}>
              <TouchableOpacity 
                style={[styles.btnSelectSupp, { backgroundColor: colors.border, borderColor: colors.border }]}
                onPress={() => setModalPilihSuppOpen(true)}
              >
                <User size={12} color={colors.textMain} style={{ marginRight: 4 }} />
                <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMain }}>
                  {selectedSuppId ? `SUPPLIER: ${selectedSuppName.toUpperCase()}` : "📍 TAP DISINI UNTUK PILIH SUPPLIER"}
                </Text>
              </TouchableOpacity>

              {selectedSuppId && !isSupplierOnly && (
                <TouchableOpacity style={styles.btnClearFilter} onPress={handleClearFilterSupplier}>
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
              {isSupplierOnly && !selectedSuppId ? (
                <View style={{ padding: 40, alignItems: 'center', justifyContent: 'center' }}>
                  <Users size={32} color={colors.textMuted} style={{ marginBottom: 8, opacity: 0.5 }} />
                  <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', lineHeight: 18 }}>
                    Daftar riwayat terkunci.{"\n"}Silahkan tekan tombol di atas untuk menentukan supplier terlebih dahulu.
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
                            {item.tanggal} • Supp: {item.supplier_name}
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
                        Tidak ada berkas riwayat PO terdaftar.
                      </Text>
                    </View>
                  )}
                </>
              )}
            </View>
          )}
        </View>
      </ModalUniversal>

      <PilihSupplierModal 
        visible={modalPilihSuppOpen} 
        onClose={handleBatalPilihSupplier} 
        colors={colors} 
        currentSupplierId={selectedSuppId} 
        onPilihSupplier={(id, name) => handlePilihSupplierInternal(id, name)} 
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
  btnSelectSupp: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 10, borderRadius: 4, borderWidth: 1, flex: 1 } as ViewStyle,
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