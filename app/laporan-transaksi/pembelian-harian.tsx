// app/laporan-transaksi/pembelian-harian.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  FlatList, 
  ActivityIndicator, 
  StatusBar,
  Alert,
  Platform
} from 'react-native';
import { useTokoTheme } from '../../src/styles/theme';
import { 
  Search, Calendar as CalendarIcon, X, ShoppingCart, AlertCircle, 
  Eye, Trash2, ChevronDown, Check
} from 'lucide-react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { tembakAPI } from '../../src/services/api';

import ModalUniversal from '../../src/components/ModalUniversal';
import TransaksiTemplateModal from '../data-kredit/transaksi-template';

interface PembelianItem {
  id: number;
  invoice_number: string;
  supplier_id: number | null;
  supplier_name: string;
  tanggal: string;
  grand_total: number;
  cash_received: number;
  change_returned: number;
  kurangan_kredit: number;
  payment_status: 'lunas' | 'kredit';
  payment_method: 'cash' | 'cashless';
  cashier_name: string;
  note: string | null;
}

const DAFTAR_BULAN = [
  { id: '01', name: 'Januari' },
  { id: '02', name: 'Februari' },
  { id: '03', name: 'Maret' },
  { id: '04', name: 'April' },
  { id: '05', name: 'Mei' },
  { id: '06', name: 'Juni' },
  { id: '07', name: 'Juli' },
  { id: '08', name: 'Agustus' },
  { id: '09', name: 'September' },
  { id: '10', name: 'Oktober' },
  { id: '11', name: 'November' },
  { id: '12', name: 'Desember' }
];

// 🌟 KOMPONEN BARIS TRANSAKSI PEMBELIAN DENGAN STRUKTUR 3 BARIS (KIRI) & TANPA 'Rp'
const PembelianCardItem = React.memo(({ item, colors, isDark, onPressItem }: { item: PembelianItem; colors: any; isDark: boolean; onPressItem: (item: PembelianItem) => void }) => {
  const isKredit = item.payment_status === 'kredit';

  return (
    <TouchableOpacity 
      style={[styles.cardTransaksi, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
      onPress={() => onPressItem(item)}
      activeOpacity={0.65}
    >
      {/* SISI KIRI (3 BARIS) */}
      <View style={styles.colKiri}>
        {/* Baris 1: invoice : nama supplier */}
        <Text style={[styles.txtInvoiceSupp, { color: colors.textMain }]} numberOfLines={1}>
          {item.invoice_number} : <Text style={{ color: colors.primary, fontWeight: '700' }}>{(item.supplier_name || 'Umum / Cash').toUpperCase()}</Text>
        </Text>

        {/* Baris 2: Nama kasir langsung */}
        <Text style={[styles.txtKasirMini, { color: colors.textMuted }]} numberOfLines={1}>
          {item.cashier_name || 'Kasir POS'}
        </Text>

        {/* Baris 3: Tanggal beserta jam */}
        <Text style={[styles.txtTanggal, { color: colors.textMuted }]}>
          {item.tanggal}
        </Text>
      </View>

      {/* SISI KANAN (NOMINAL TANPA 'Rp' + BADGES) */}
      <View style={styles.colKanan}>
        <Text style={[styles.txtGrandTotal, { color: colors.textMain }]}>
          {item.grand_total.toLocaleString('id-ID')}
        </Text>

        <View style={styles.rowBadges}>
          <Text style={[styles.badgeStatus, { backgroundColor: isKredit ? '#fef3c7' : '#dcfce7', color: isKredit ? '#d97706' : '#15803d' }]}>
            {item.payment_status.toUpperCase()}
          </Text>
          <Text style={[styles.badgeMethod, { backgroundColor: isDark ? '#374151' : '#f1f5f9', color: colors.textMuted }]}>
            {item.payment_method.toUpperCase()}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
});

export default function LaporanPembelianScreen() {
  const { colors, isDark } = useTokoTheme();

  const [listPembelian, setListPembelian] = useState<PembelianItem[]>([]);
  const [cariQuery, setCariQuery] = useState('');
  const [loadingAwal, setLoadingAwal] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);
  const [totalBelanja, setTotalBelanja] = useState(0);

  // State Mode Filter Waktu ('harian' | 'bulanan')
  const [filterMode, setFilterMode] = useState<'harian' | 'bulanan'>('harian');
  
  // Format Tanggal: YYYY-MM-DD
  const [selectedTanggal, setSelectedTanggal] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerVal, setDatePickerVal] = useState(new Date());

  // Format Bulan: YYYY-MM
  const [selectedTahun, setSelectedTahun] = useState(new Date().getFullYear().toString());
  const [selectedBulan, setSelectedBulan] = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [modalBulanOpen, setModalBulanOpen] = useState(false);

  // State Modal Aksi Bottom & Detail Template
  const [selectedItem, setSelectedItem] = useState<PembelianItem | null>(null);
  const [modalActionBottomOpen, setModalActionBottomOpen] = useState(false);
  const [modalTemplateOpen, setModalTemplateOpen] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailMaster, setDetailMaster] = useState<any>(null);
  const [detailKeranjang, setDetailKeranjang] = useState<any[]>([]);

  const delayTimerRef = useRef<any>(null);

  const formatTanggalStr = (dateObj: Date): string => {
    return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
  };

  const parseTanggalStr = (strDate: string): Date => {
    const parts = strDate.split('-');
    if (parts.length === 3) {
      return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    }
    return new Date();
  };

  const muatDataLaporan = useCallback(async (
    pageTarget: number,
    querySearch: string,
    mode: 'harian' | 'bulanan',
    tglStr: string,
    thnStr: string,
    blnStr: string,
    isRefresh = false
  ) => {
    if (pageTarget > 1 && isLast && !isRefresh) return;

    if (isRefresh) {
      setRefreshing(true);
    } else if (pageTarget === 1 && listPembelian.length === 0) {
      setLoadingAwal(true);
    } else if (pageTarget > 1) {
      setLoadingMore(true);
    }

    try {
      const payload = {
        action: 'get_list',
        filter_tipe: mode,
        tanggal: tglStr,
        bulan: `${thnStr}-${blnStr}`,
        search: querySearch,
        page: pageTarget,
        limit: 20
      };

      const respon = await tembakAPI('/api/laporan-transaksi/pembelian.php', payload);

      if (respon && respon.status === true && Array.isArray(respon.purchases)) {
        setListPembelian(prev => pageTarget === 1 ? respon.purchases : [...prev, ...respon.purchases]);
        setTotalBelanja(respon.total_belanja || 0);
        setIsLast(respon.is_last);
        setPage(respon.page);
      } else {
        if (pageTarget === 1) {
          setListPembelian([]);
          setTotalBelanja(0);
        }
      }
    } catch (e) {
      console.error('Gagal mengambil laporan pembelian:', e);
    } finally {
      setLoadingAwal(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [isLast, listPembelian.length]);

  useEffect(() => {
    muatDataLaporan(1, cariQuery, filterMode, selectedTanggal, selectedTahun, selectedBulan);
    return () => {
      if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    };
  }, [filterMode, selectedTanggal, selectedTahun, selectedBulan]);

  const handleCariTeks = (text: string) => {
    setCariQuery(text);
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);

    delayTimerRef.current = setTimeout(() => {
      setPage(1);
      setIsLast(false);
      muatDataLaporan(1, text, filterMode, selectedTanggal, selectedTahun, selectedBulan);
    }, 250);
  };

  const handleRefresh = () => {
    setPage(1);
    setIsLast(false);
    muatDataLaporan(1, cariQuery, filterMode, selectedTanggal, selectedTahun, selectedBulan, true);
  };

  const handleLoadMore = () => {
    if (!loadingAwal && !loadingMore && !isLast) {
      muatDataLaporan(page + 1, cariQuery, filterMode, selectedTanggal, selectedTahun, selectedBulan);
    }
  };

  const handleKlikRow = useCallback((item: PembelianItem) => {
    setSelectedItem(item);
    setModalActionBottomOpen(true);
  }, []);

  // 1. Aksi Buka Transaksi
  const handleBukaTransaksi = async () => {
    if (!selectedItem) return;

    setDetailMaster({
      id: selectedItem.id,
      invoice_number: selectedItem.invoice_number,
      tanggal: selectedItem.tanggal,
      supplier_name: selectedItem.supplier_name,
      cashier_name: selectedItem.cashier_name,
      grand_total: selectedItem.grand_total,
      cash_received: selectedItem.cash_received,
      change_returned: selectedItem.change_returned,
      kurangan_kredit: selectedItem.kurangan_kredit,
      payment_status: selectedItem.payment_status,
      payment_method: selectedItem.payment_method,
      note: selectedItem.note || undefined
    });
    setDetailKeranjang([]);

    setModalActionBottomOpen(false);
    setModalTemplateOpen(true);
    setLoadingDetail(true);

    try {
      const res = await tembakAPI('/api/laporan-transaksi/pembelian.php', {
        action: 'load_detail',
        transaction_id: selectedItem.id
      });

      if (res && res.status === true) {
        setDetailMaster(res.data_master);
        setDetailKeranjang(res.data_keranjang || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingDetail(false);
    }
  };

  // 2. Aksi Hapus Transaksi
  const handleHapusTransaksi = () => {
    if (!selectedItem) return;
    setModalActionBottomOpen(false);

    Alert.alert(
      'Hapus Transaksi',
      `Apakah Anda yakin ingin menghapus transaksi "${selectedItem.invoice_number}"? Stok produk akan disesuaikan kembali.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await tembakAPI('/api/laporan-transaksi/pembelian.php', {
                action: 'hapus_transaksi',
                transaction_id: selectedItem.id
              });

              if (res && res.status === true) {
                Alert.alert('Sukses', res.message);
                handleRefresh();
              } else {
                Alert.alert('Gagal Hapus', res?.message || 'Gagal menghapus transaksi.');
              }
            } catch (e) {
              Alert.alert('Error', 'Gagal memproses ke server.');
            }
          }
        }
      ]
    );
  };

  const renderItem = useCallback(({ item }: { item: PembelianItem }) => {
    return (
      <PembelianCardItem 
        item={item} 
        colors={colors} 
        isDark={isDark} 
        onPressItem={handleKlikRow} 
      />
    );
  }, [colors, isDark, handleKlikRow]);

  const namaBulanTerpilih = DAFTAR_BULAN.find(b => b.id === selectedBulan)?.name || 'Bulan';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />

      {/* FILTER TOP BAR */}
      <View style={[styles.topSection, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        
        {/* 1. TOGGLE HARIAN / BULANAN */}
        <View style={[styles.toggleContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <TouchableOpacity 
            style={[styles.toggleBtn, filterMode === 'harian' && { backgroundColor: colors.primary }]}
            onPress={() => {
              setFilterMode('harian');
              setPage(1);
              setIsLast(false);
            }}
            activeOpacity={0.7}
          >
            <Text style={[styles.toggleTxt, { color: filterMode === 'harian' ? '#ffffff' : colors.textMuted }]}>
              Harian
            </Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.toggleBtn, filterMode === 'bulanan' && { backgroundColor: colors.primary }]}
            onPress={() => {
              setFilterMode('bulanan');
              setPage(1);
              setIsLast(false);
            }}
            activeOpacity={0.7}
          >
            <Text style={[styles.toggleTxt, { color: filterMode === 'bulanan' ? '#ffffff' : colors.textMuted }]}>
              Bulanan
            </Text>
          </TouchableOpacity>
        </View>

        {/* 2. PEMILIH TANGGAL / BULAN */}
        {filterMode === 'harian' ? (
          <TouchableOpacity 
            style={[styles.filterSelectorBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={() => {
              setDatePickerVal(parseTanggalStr(selectedTanggal));
              setShowDatePicker(true);
            }}
            activeOpacity={0.7}
          >
            <CalendarIcon size={14} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={[styles.txtSelector, { color: colors.textMain }]}>
              TANGGAL: {selectedTanggal}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity 
            style={[styles.filterSelectorBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={() => setModalBulanOpen(true)}
            activeOpacity={0.7}
          >
            <CalendarIcon size={14} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={[styles.txtSelector, { color: colors.textMain }]}>
              BULAN: {namaBulanTerpilih.toUpperCase()} {selectedTahun}
            </Text>
            <ChevronDown size={14} color={colors.textMuted} />
          </TouchableOpacity>
        )}

        {/* 3. SEARCH BAR INVOICE / SUPPLIER */}
        <View style={[styles.searchWrapper, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Search size={14} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchField, { color: colors.textMain }]}
            placeholder="Cari nomor invoice / supplier..."
            placeholderTextColor={colors.textMuted}
            value={cariQuery}
            onChangeText={handleCariTeks}
          />
          {cariQuery.length > 0 && (
            <TouchableOpacity onPress={() => handleCariTeks('')}>
              <X size={14} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* 4. DAFTAR TRANSAKSI PEMBELIAN DENGAN LAZY LOADING */}
      {loadingAwal ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : listPembelian.length === 0 ? (
        <View style={styles.centerBox}>
          <AlertCircle size={38} color={colors.textMuted} style={{ marginBottom: 8, opacity: 0.5 }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600', textAlign: 'center' }}>
            Tidak ada data transaksi pembelian pada periode ini.
          </Text>
        </View>
      ) : (
        <FlatList
          data={listPembelian}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listWrap}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews={true}
          getItemLayout={(_, index) => ({ length: 65, offset: 65 * index, index })}
          ListFooterComponent={() => loadingMore ? <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 10 }} /> : null}
          showsVerticalScrollIndicator={true}
        />
      )}

      {/* 5. STICKY BOTTOM PANEL TOTAL BELANJA (TANPA 'Rp') */}
      <View style={[styles.bottomStickyPanel, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <View style={[styles.summaryBannerBottom, { backgroundColor: isDark ? '#1e293b' : '#f8fafc', borderColor: colors.border }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <ShoppingCart size={15} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={[styles.lblSummary, { color: colors.textMain }]}>TOTAL PENGELUARAN PEMBELIAN</Text>
          </View>
          <Text style={[styles.valSummary, { color: colors.primary }]}>{totalBelanja.toLocaleString('id-ID')}</Text>
        </View>
      </View>

      {/* MODAL 1: POP-UP AKSI BOTTOM (BUKA & HAPUS) */}
      <ModalUniversal
        visible={modalActionBottomOpen}
        onClose={() => setModalActionBottomOpen(false)}
        position="bottom"
        scrollable={false}
        headerContent={
          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }} numberOfLines={1}>
            {selectedItem?.invoice_number} ({selectedItem?.supplier_name.toUpperCase()})
          </Text>
        }
      >
        <View style={styles.actionBottomWrap}>
          <TouchableOpacity 
            style={[styles.btnActionRow, { backgroundColor: colors.primary }]}
            onPress={handleBukaTransaksi}
            activeOpacity={0.8}
          >
            <Eye size={16} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.txtBtnActionRow}>Buka Transaksi</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.btnActionRow, { backgroundColor: '#ef4444' }]}
            onPress={handleHapusTransaksi}
            activeOpacity={0.8}
          >
            <Trash2 size={16} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.txtBtnActionRow}>Hapus Transaksi</Text>
          </TouchableOpacity>
        </View>
      </ModalUniversal>

      {/* MODAL 2: PILIH BULAN */}
      <ModalUniversal
        visible={modalBulanOpen}
        onClose={() => setModalBulanOpen(false)}
        position="center"
        headerContent={
          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }}>Pilih Bulan Transaksi</Text>
        }
      >
        <View style={styles.bulanListWrap}>
          {DAFTAR_BULAN.map((bln) => {
            const isSelected = bln.id === selectedBulan;
            return (
              <TouchableOpacity
                key={bln.id}
                style={[
                  styles.btnBulanItem,
                  { backgroundColor: isSelected ? colors.primary + '15' : colors.card, borderColor: isSelected ? colors.primary : colors.border }
                ]}
                onPress={() => {
                  setSelectedBulan(bln.id);
                  setModalBulanOpen(false);
                }}
              >
                <Text style={[styles.txtBulanItem, { color: isSelected ? colors.primary : colors.textMain, fontWeight: isSelected ? '800' : '500' }]}>
                  {bln.name}
                </Text>
                {isSelected && <Check size={14} color={colors.primary} />}
              </TouchableOpacity>
            );
          })}
        </View>
      </ModalUniversal>

      {/* DATE PICKER HARIAN */}
      {showDatePicker && (
        <DateTimePicker
          value={datePickerVal}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(e: DateTimePickerEvent, d?: Date) => {
            if (Platform.OS === 'android') setShowDatePicker(false);
            if (e.type === 'set' && d) {
              setSelectedTanggal(formatTanggalStr(d));
            }
          }}
        />
      )}

      {/* FULL SCREEN TEMPLATE TRANSAKSI DETAIL */}
      <TransaksiTemplateModal
        visible={modalTemplateOpen}
        onClose={() => setModalTemplateOpen(false)}
        loading={loadingDetail}
        tipe="pembelian"
        master={detailMaster}
        keranjang={detailKeranjang}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topSection: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  
  toggleContainer: { flexDirection: 'row', borderWidth: 1, borderRadius: 6, padding: 2, marginBottom: 5 },
  toggleBtn: { flex: 1, paddingVertical: 5, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  toggleTxt: { fontSize: 11, fontWeight: '700' },

  filterSelectorBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 32, marginBottom: 5 },
  txtSelector: { fontSize: 11, fontWeight: '700', flex: 1 },

  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 32 },
  searchField: { flex: 1, fontSize: 11, fontWeight: '500', paddingVertical: 0 },

  bottomStickyPanel: { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  summaryBannerBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 8 },
  lblSummary: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.3 },
  valSummary: { fontSize: 13, fontWeight: '900' },

  listWrap: { paddingHorizontal: 14, paddingVertical: 2 },
  cardTransaksi: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 9, paddingHorizontal: 2, borderBottomWidth: StyleSheet.hairlineWidth },
  colKiri: { flex: 1.2, paddingRight: 10 },
  colKanan: { flex: 1.1, alignItems: 'flex-end' },

  txtInvoiceSupp: { fontSize: 12.5, fontWeight: '800', letterSpacing: 0.2 },
  txtKasirMini: { fontSize: 9.5, marginTop: 2, letterSpacing: 0.1 },
  txtTanggal: { fontSize: 9.5, fontWeight: '500', marginTop: 2 },

  txtGrandTotal: { fontSize: 13, fontWeight: '900', letterSpacing: 0.2 },
  rowBadges: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  badgeStatus: { fontSize: 8.5, fontWeight: '800', paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 3, overflow: 'hidden' },
  badgeMethod: { fontSize: 8.5, fontWeight: '700', paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 3, overflow: 'hidden' },

  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },

  actionBottomWrap: { width: '100%', gap: 8, paddingVertical: 6 },
  btnActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 8 },
  txtBtnActionRow: { color: '#ffffff', fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },

  bulanListWrap: { width: '100%', gap: 6, paddingVertical: 4 },
  btnBulanItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 10 },
  txtBulanItem: { fontSize: 12 }
});