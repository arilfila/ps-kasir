import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, NativeSyntheticEvent, NativeScrollEvent, Alert, TextStyle, ViewStyle } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';
import { Search, Lock, Trash2, FolderOpen } from 'lucide-react-native';

interface DataAntrianModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  onPilihAntrian: (master: any, keranjang: any[]) => void;
}

interface AntrianItem {
  id: number;
  invoice_number?: string | number | null;
  supplier_id?: number | null;
  antrian_name?: string | number | null;
  cashier_name?: string | null;
  note?: string | null;
  grand_total?: number;
  is_open?: boolean;
  tanggal?: string;
}

export default function DataAntrianPembelianModal({
  visible,
  onClose,
  colors,
  onPilihAntrian
}: DataAntrianModalProps) {
  const [listAntrian, setListAntrian] = useState<AntrianItem[]>([]);
  const [cariQuery, setCariQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingDetailId, setLoadingDetailId] = useState<number | null>(null);
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);

  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);

  const delayTimerRef = useRef<any>(null);
  const inputRef = useRef<TextInput>(null);

  const ambilDaftarAntrian = async (pageNumber: number, pencarian: string, loadMore = false) => {
    if (pageNumber === 1) setLoading(true);
    else setLoadingMore(true);

    try {
      const respon = await tembakAPI('/api/pembelian/get-antrian.php', {
        action: 'get_list',
        page: pageNumber,
        search: pencarian
      });

      if (respon && respon.status === true && Array.isArray(respon.queues)) {
        setListAntrian(prev => loadMore ? [...prev, ...respon.queues] : respon.queues);
        setIsLast(respon.is_last);
        setPage(respon.page);
      }
    } catch (err) {
      console.error(err);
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
      setListAntrian([]);
      setActiveMenuId(null);
      ambilDaftarAntrian(1, '');

      setTimeout(() => {
        inputRef.current?.focus();
      }, 350);
    }
    return () => {
      if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    };
  }, [visible]);

  const handleScrollModal = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (activeMenuId !== null) setActiveMenuId(null);

    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const isMendekatiBawah = layoutMeasurement.height + contentOffset.y >= contentSize.height - 100;

    if (isMendekatiBawah && !loading && !loadingMore && !isLast) {
      ambilDaftarAntrian(page + 1, cariQuery, true);
    }
  };

  const handleCariTeks = (text: string) => {
    setCariQuery(text);
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);

    delayTimerRef.current = setTimeout(() => {
      setPage(1);
      setIsLast(false);
      ambilDaftarAntrian(1, text);
    }, 400); 
  };

  const handleToggleMenuRow = (idTrx: number) => {
    setActiveMenuId(prev => (prev === idTrx ? null : idTrx));
  };

  const handleProsesBukaAntrian = async (itemTarget: AntrianItem) => {
    setActiveMenuId(null);
    setLoadingDetailId(itemTarget.id);

    try {
      const respon = await tembakAPI('/api/pembelian/get-antrian.php', {
        action: 'load_detail',
        transaction_id: itemTarget.id
      });

      if (respon && respon.status === true && respon.data_master && Array.isArray(respon.data_keranjang)) {
        const keranjangAman = respon.data_keranjang.map((item: any, idx: number) => ({
          no: idx + 1,
          id_produk: Number(item.id_produk) || 0,
          keterangan: String(item.keterangan || 'Produk Tanpa Nama'),
          jml: Number(item.jml) || 0,
          harga: Number(item.harga) || 0,
          total: Number(item.total) || 0,
          catatan: String(item.catatan || '')
        }));

        const masterAman = {
          ...respon.data_master,
          invoice_number: String(respon.data_master.invoice_number || ''),
          supplier_id: respon.data_master.supplier_id ? Number(respon.data_master.supplier_id) : null,
          supplier_name: String(respon.data_master.supplier_name || ''),
          antrian_name: String(respon.data_master.antrian_name || ''),
          note: String(respon.data_master.note || '')
        };

        onPilihAntrian(masterAman, keranjangAman);
        onClose();
      } else {
        Alert.alert('Gagal Memuat', respon?.message || 'Antrian PO gagal diakses.');
      }
    } catch (err) {
      Alert.alert('PO Terkunci', 'Antrian PO ini sedang dibuka/diproses oleh kasir lain.');
    } finally {
      setLoadingDetailId(null);
    }
  };

  const handleProsesHapusAntrian = (itemTarget: AntrianItem) => {
    setActiveMenuId(null);

    Alert.alert(
      'Hapus Antrian PO',
      `Hapus antrian "${(itemTarget.antrian_name || itemTarget.invoice_number || 'ANTRIAN').toString().toUpperCase()}" dari server?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Hapus',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              const respon = await tembakAPI('/api/pembelian/get-antrian.php', {
                action: 'batal_antrian',
                transaction_id: itemTarget.id
              });

              if (respon && respon.status === true) {
                setListAntrian(prev => prev.filter(a => a.id !== itemTarget.id));
              } else {
                Alert.alert('Gagal Hapus', respon?.message || 'Gagal menghapus antrian PO.');
              }
            } catch (err) {
              Alert.alert('Error', 'Gagal terhubung ke server.');
            } finally {
              setLoading(false);
            }
          }
        }
      ]
    );
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="top"
      onScroll={handleScrollModal}
      scrollEventThrottle={16}
      headerContent={
        <Text style={styles.modalHeaderTitle}>📁 Data Antrian Pembelian (PO)</Text>
      }
      subHeaderContent={
        <View style={styles.subHeaderContainer}>
          <View style={[styles.searchWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}>
            <Search size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
            <TextInput
              ref={inputRef}
              style={[styles.searchField, { color: colors.textMain }]}
              placeholder="Cari label antrian PO..."
              placeholderTextColor={colors.textMuted}
              value={cariQuery}
              onChangeText={handleCariTeks}
            />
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
            {listAntrian.map((item) => {
              const isLockedByOther = !!item.is_open;
              const isCurrentLoading = loadingDetailId === item.id;
              const isMenuOpen = activeMenuId === item.id;

              const rawText = item.antrian_name || item.invoice_number || 'ANTRIAN UNNAMED';
              const labelAntrian = String(rawText).toUpperCase();
              const nominalTotal = Number(item.grand_total) || 0;

              return (
                <View key={item.id.toString()} style={{ position: 'relative' }}>
                  <TouchableOpacity
                    style={[
                      styles.rowAntrian, 
                      { borderBottomColor: colors.border + '40' },
                      isMenuOpen && { backgroundColor: colors.border + '20' }
                    ]}
                    disabled={isLockedByOther || isCurrentLoading}
                    onPress={() => handleToggleMenuRow(item.id)}
                    activeOpacity={0.7}
                  >
                    <Text 
                      style={[
                        styles.txtLabel, 
                        { color: isLockedByOther ? colors.textMuted : colors.textMain }
                      ]}
                      numberOfLines={1}
                    >
                      {labelAntrian}
                    </Text>

                    <View style={styles.rightSection}>
                      <Text 
                        style={[
                          styles.txtTotal, 
                          { 
                            color: isLockedByOther ? colors.textMuted : colors.textMain,
                            fontWeight: isLockedByOther ? '500' : '700'
                          }
                        ]}
                      >
                        Rp {nominalTotal.toLocaleString('id-ID')}
                      </Text>

                      {isLockedByOther && (
                        <Lock size={13} color="#ef4444" style={{ marginLeft: 6 }} strokeWidth={2.5} />
                      )}

                      {isCurrentLoading && (
                        <ActivityIndicator size="small" color={colors.primary} style={{ marginLeft: 6 }} />
                      )}
                    </View>
                  </TouchableOpacity>

                  {isMenuOpen && (
                    <View style={[styles.inlineDropdownMenu, { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <TouchableOpacity 
                        style={styles.dropdownMenuItem}
                        onPress={() => handleProsesBukaAntrian(item)}
                        activeOpacity={0.7}
                      >
                        <FolderOpen size={14} color={colors.primary} style={{ marginRight: 8 }} />
                        <Text style={[styles.txtDropdownItem, { color: colors.textMain }]}>Buka Antrian</Text>
                      </TouchableOpacity>

                      <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />

                      <TouchableOpacity 
                        style={styles.dropdownMenuItem}
                        onPress={() => handleProsesHapusAntrian(item)}
                        activeOpacity={0.7}
                      >
                        <Trash2 size={14} color="#ef4444" style={{ marginRight: 8 }} />
                        <Text style={[styles.txtDropdownItem, { color: '#ef4444' }]}>Hapus Antrian</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })}

            {loadingMore && <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 10 }} />}

            {listAntrian.length === 0 && (
              <View style={{ padding: 30, alignItems: 'center' }}>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>Tidak ada antrian PO aktif.</Text>
              </View>
            )}
          </View>
        )}
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' } as ViewStyle,
  modalHeaderTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.1 } as TextStyle,
  subHeaderContainer: { width: '100%', marginTop: 2 } as ViewStyle,
  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10 } as ViewStyle,
  searchField: { flex: 1, paddingVertical: 5, fontSize: 12, fontWeight: '500', height: 32 } as TextStyle,
  listContainer: { marginTop: 4 } as ViewStyle,
  rowAntrian: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingVertical: 12, 
    paddingHorizontal: 6, 
    borderBottomWidth: StyleSheet.hairlineWidth 
  } as ViewStyle,
  txtLabel: { flex: 1, fontSize: 12, fontWeight: '600' } as TextStyle,
  rightSection: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' } as ViewStyle,
  txtTotal: { fontSize: 12 } as TextStyle,
  btnTutupFooter: { width: '100%', paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center' } as ViewStyle,
  txtTutupFooter: { fontSize: 12, fontWeight: '600', letterSpacing: 0.2 } as TextStyle,
  
  inlineDropdownMenu: {
    marginHorizontal: 10,
    marginTop: 4,
    marginBottom: 8,
    borderRadius: 8,
    borderWidth: 1,
    paddingVertical: 4,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    zIndex: 100
  } as ViewStyle,
  dropdownMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14
  } as ViewStyle,
  txtDropdownItem: {
    fontSize: 12,
    fontWeight: '600'
  } as TextStyle,
  menuDivider: {
    height: StyleSheet.hairlineWidth,
    width: '100%'
  } as ViewStyle
});