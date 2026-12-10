import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { tembakAPI } from '../../../src/services/api';
import { useTokoTheme } from '../../../src/styles/theme';

// IMPORT SERVICE & ICON
import { AlertCircle, Calendar as CalendarIcon, Eye, Package, SlidersHorizontal, Trash2, X } from 'lucide-react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { headerStore } from '../../../src/services/headerStore';
import TransaksiTemplateModal from '../../data-kredit/transaksi-template';

// IMPORT SUB-KOMPONEN PILIH PRODUK
import ModalPilihProduk from './ModalPilihProduk';

// IMPORT DATETIME PICKER NATIVE COMMUNITY
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';

interface RiwayatStok {
  id: number;
  product_id: number;
  product_name: string;
  product_code: string;
  product_unit: string;
  user_name: string;
  cust_id?: number | null;
  customer_name?: string;
  sup_id?: number | null;
  supplier_name?: string;
  qty: number;
  type: string;
  description: string;
  created_at: string;
}

export default function RiwayatStockScreen() {
  const { colors, isDark } = useTokoTheme();

  // State Utama List Data Riwayat Stok
  const [riwayatList, setRiwayatList] = useState<RiwayatStok[]>([]);
  const [loadingAwal, setLoadingAwal] = useState<boolean>(true);
  const [loadingLebihBanyak, setLoadingLebihBanyak] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [halamanAktif, setHalamanAktif] = useState<number>(1);
  const [sudahHalamanTerakhir, setSudahHalamanTerakhir] = useState<boolean>(false);

  // State Pemilih Produk (Filter Bar Atas)
  const [produkTerpilihId, setProdukTerpilihId] = useState<number | null>(null);
  const [produkTerpilihNama, setProdukTerpilihNama] = useState<string>('');
  const [modalPilihProdukVisible, setModalPilihProdukVisible] = useState<boolean>(false);

  // State Filter Rentang Tanggal (Header Kanan)
  const [modalTanggalVisible, setModalTanggalVisible] = useState<boolean>(false);
  const [filterTanggalAktif, setFilterTanggalAktif] = useState<boolean>(false);

  // State Kalender
  const [dateAwal, setDateAwal] = useState<Date>(new Date());
  const [dateAkhir, setDateAkhir] = useState<Date>(new Date());
  const [tglAwalStr, setTglAwalStr] = useState<string>('');
  const [tglAkhirStr, setTglAkhirStr] = useState<string>('');
  const [showPickerAwal, setShowPickerAwal] = useState<boolean>(false);
  const [showPickerAkhir, setShowPickerAkhir] = useState<boolean>(false);

  // State Pop-up Aksi Bawah & Detail Transaksi Template
  const [selectedLog, setSelectedLog] = useState<RiwayatStok | null>(null);
  const [modalAksiLogVisible, setModalAksiLogVisible] = useState<boolean>(false);
  const [modalTemplateOpen, setModalTemplateOpen] = useState<boolean>(false);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);
  const [detailTipe, setDetailTipe] = useState<'penjualan' | 'pembelian'>('penjualan');
  const [detailMaster, setDetailMaster] = useState<any>(null);
  const [detailKeranjang, setDetailKeranjang] = useState<any[]>([]);

  const formatKeTanggalPHP = (date: Date): string => {
    const tahun = date.getFullYear();
    const bulan = String(date.getMonth() + 1).padStart(2, '0');
    const hari = String(date.getDate()).padStart(2, '0');
    return `${tahun}-${bulan}-${hari}`;
  };

  // Cek apakah log stok berasal dari stock opname
  const isLogStockOpname = (item: RiwayatStok | null): boolean => {
    if (!item) return false;
    const t = (item.type || '').toLowerCase().trim();
    const d = (item.description || '').toLowerCase();
    return t === 'stock opname' || d.includes('stock opname');
  };

  // Cek apakah log stok berasal dari transaksi penjualan atau pembelian
  const isLogDariTransaksi = (item: RiwayatStok | null): boolean => {
    if (!item || isLogStockOpname(item)) return false;
    const t = (item.type || '').toLowerCase().trim();
    const d = (item.description || '').toLowerCase();
    if (t === 'stock-awal' || d.includes('stok fisik awal')) {
      return false;
    }
    if (item.cust_id || item.sup_id) return true;
    if (['penjualan', 'sale', 'sales', 'jual', 'pembelian', 'purchase', 'purchases', 'beli'].includes(t)) {
      return true;
    }
    return /inv-|po-/i.test(item.description || '');
  };

  const handleHapusLogOpname = () => {
    if (!selectedLog || !isLogStockOpname(selectedLog)) return;
    const targetLog = selectedLog;

    Alert.alert(
      'Hapus Log Stock Opname',
      `Hapus log opname ${targetLog.product_name?.toUpperCase()} (${targetLog.qty > 0 ? `+${targetLog.qty}` : targetLog.qty} ${targetLog.product_unit || 'pcs'})? Stok produk akan dikembalikan otomatis.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Hapus',
          style: 'destructive',
          onPress: async () => {
            setModalAksiLogVisible(false);
            try {
              const res = await tembakAPI('/api/stok/get-riwayat-stok.php', {
                action: 'delete_opname_log',
                stock_history_id: targetLog.id,
              });

              if (res?.status === true) {
                Alert.alert('Berhasil', res.message || 'Log stock opname berhasil dihapus.');
                setSelectedLog(null);
                handleRefresh();
              } else {
                Alert.alert('Gagal', res?.message || 'Gagal menghapus log stock opname.');
              }
            } catch (e) {
              Alert.alert('Error', 'Gagal terhubung ke server saat menghapus log.');
            }
          },
        },
      ]
    );
  };

  // Pasang Ikon Filter di Pojok Kanan Header
  useEffect(() => {
    headerStore.setWidgetKanan(
      <TouchableOpacity
        onPress={() => setModalTanggalVisible(true)}
        style={{
          padding: 6,
          backgroundColor: filterTanggalAktif
            ? isDark ? '#1e3a1e' : '#e6f4ea'
            : isDark ? '#2a2a2a' : '#f1f5f9',
          borderRadius: 6,
          borderWidth: filterTanggalAktif ? 1 : 0,
          borderColor: colors.primary
        }}
        activeOpacity={0.7}
      >
        <SlidersHorizontal size={18} color={filterTanggalAktif ? colors.primary : colors.textMain} strokeWidth={2.5} />
      </TouchableOpacity>
    );
    return () => headerStore.setWidgetKanan(null);
  }, [isDark, colors, filterTanggalAktif]);

  // Engine Read API Riwayat Stok
  const muatRiwayatStok = async (
    pageTarget: number,
    prodId: number | null = null,
    startTgl: string | null = '',
    endTgl: string | null = '',
    isRefresh = false
  ) => {
    if (pageTarget > 1 && sudahHalamanTerakhir && !isRefresh) return;
    if (isRefresh) setRefreshing(true);
    else if (pageTarget === 1) setLoadingAwal(true);
    else setLoadingLebihBanyak(true);

    try {
      const payload = {
        action: 'get_list',
        page: pageTarget,
        product_id: prodId,
        tanggal_awal: startTgl || null,
        tanggal_akhir: endTgl || null
      };
      const respon = await tembakAPI('/api/stok/get-riwayat-stok.php', payload);
      if (respon && respon.status === true && Array.isArray(respon.history)) {
        setRiwayatList(prev => (pageTarget === 1 ? respon.history : [...prev, ...respon.history]));
        setHalamanAktif(respon.page);
        setSudahHalamanTerakhir(respon.is_last);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingAwal(false);
      setLoadingLebihBanyak(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    muatRiwayatStok(1, null, '', '');
  }, []);

  const handleRefresh = () => {
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatRiwayatStok(1, produkTerpilihId, tglAwalStr, tglAkhirStr, true);
  };

  const handlePilihProdukFilter = (id: number, name: string) => {
    setProdukTerpilihId(id);
    setProdukTerpilihNama(name);
    setModalPilihProdukVisible(false);
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatRiwayatStok(1, id, tglAwalStr, tglAkhirStr, false);
  };

  const handleHapusFilterProduk = () => {
    setProdukTerpilihId(null);
    setProdukTerpilihNama('');
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatRiwayatStok(1, null, tglAwalStr, tglAkhirStr, false);
  };

  const onChangeTanggalAwal = (event: DateTimePickerEvent, selectedDate?: Date) => {
    setShowPickerAwal(Platform.OS === 'ios');
    if (selectedDate) {
      setDateAwal(selectedDate);
      setTglAwalStr(formatKeTanggalPHP(selectedDate));
    }
  };

  const onChangeTanggalAkhir = (event: DateTimePickerEvent, selectedDate?: Date) => {
    setShowPickerAkhir(Platform.OS === 'ios');
    if (selectedDate) {
      setDateAkhir(selectedDate);
      setTglAkhirStr(formatKeTanggalPHP(selectedDate));
    }
  };

  const handleTerapkanFilterTanggal = () => {
    setModalTanggalVisible(false);
    setFilterTanggalAktif(!!(tglAwalStr || tglAkhirStr));
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatRiwayatStok(1, produkTerpilihId, tglAwalStr, tglAkhirStr, false);
  };

  const handleResetFilterTanggal = () => {
    setTglAwalStr('');
    setTglAkhirStr('');
    setDateAwal(new Date());
    setDateAkhir(new Date());
    setModalTanggalVisible(false);
    setFilterTanggalAktif(false);
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatRiwayatStok(1, produkTerpilihId, '', '', false);
  };

  // Klik Baris Riwayat Stok -> Buka Pop-up Bawah
  const handleTekanItemRiwayat = (item: RiwayatStok) => {
    setSelectedLog(item);
    setModalAksiLogVisible(true);
  };

  // Klik Tombol "Lihat" -> Muat Detail Transaksi & Tampilkan TransaksiTemplateModal
  const handleLihatTransaksiTerkait = async () => {
    if (!selectedLog) return;

    const tebakanTipe: 'penjualan' | 'pembelian' = selectedLog.sup_id ? 'pembelian' : 'penjualan';
    setDetailTipe(tebakanTipe);
    setDetailMaster(null);
    setDetailKeranjang([]);

    setModalAksiLogVisible(false);
    setModalTemplateOpen(true);
    setLoadingDetail(true);

    try {
      const res = await tembakAPI('/api/stok/get-riwayat-stok.php', {
        action: 'load_transaksi_terkait',
        stock_history_id: selectedLog.id
      });

      if (res && res.status === true) {
        setDetailTipe(res.tipe === 'pembelian' ? 'pembelian' : 'penjualan');
        setDetailMaster(res.data_master);
        setDetailKeranjang(res.data_keranjang || []);
      } else {
        setModalTemplateOpen(false);
        Alert.alert('Info Transaksi', res?.message || 'Data transaksi terkait tidak ditemukan.');
      }
    } catch (e) {
      setModalTemplateOpen(false);
      Alert.alert('Error', 'Gagal memuat detail transaksi dari server.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const renderItemRiwayat = ({ item }: { item: RiwayatStok }) => {
    const isPositif = item.qty > 0;
    const warnaAngka = isPositif ? '#22c55e' : '#ef4444';
    const namaPihakTerkait = item.supplier_name || item.customer_name || '';

    return (
      <TouchableOpacity
        style={[styles.newLogCard, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
        onPress={() => handleTekanItemRiwayat(item)}
        activeOpacity={0.65}
      >
        <View style={styles.newSisiKiri}>
          <Text style={[styles.newNamaProduk, { color: colors.textMain }]} numberOfLines={1}>
            {item.product_name?.toUpperCase()}
          </Text>
          <Text style={[styles.newSubTanggal, { color: colors.textMuted }]}>
            {item.created_at}
          </Text>

          <Text style={[styles.newSubUserInfo, { color: colors.textMuted }]}>
            {item.user_name || 'Sistem'} : <Text style={styles.txtTypeMarker}>{(item.type || 'adjustment').toUpperCase()}</Text>
            {namaPihakTerkait ? (
              <Text style={{ color: colors.primary, fontWeight: '700' }}>
                {` > ${namaPihakTerkait.toUpperCase()}`}
              </Text>
            ) : null}
          </Text>
        </View>

        <View style={styles.newSisiKanan}>
          <Text style={[styles.newQtyText, { color: warnaAngka }]}>
            {isPositif ? `+${item.qty}` : item.qty}
          </Text>
          <Text style={[styles.newUnitText, { color: colors.textMuted }]}>
            {item.product_unit || 'pcs'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

const isOpnameSelected = isLogStockOpname(selectedLog);
  const bisaLihatTransaksi = isLogDariTransaksi(selectedLog);
  return (
    <View style={styles.container}>
      {/* FILTER PANEL JANGKAR ATAS */}
      <View style={styles.topFilterWrapper}>
        {produkTerpilihId ? (
          <View style={[styles.filterBarAktif, { backgroundColor: colors.primary + '15', borderColor: colors.primary }]}>
            <TouchableOpacity style={styles.filterFlexClick} onPress={() => setModalPilihProdukVisible(true)}>
              <Package size={16} color={colors.primary} style={{ marginRight: 6 }} />
              <Text style={[styles.filterTextAktif, { color: colors.primary }]} numberOfLines={1}>
                PRODUK: {produkTerpilihNama.toUpperCase()}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnHapusFilter} onPress={handleHapusFilterProduk}>
              <X size={16} color="#ef4444" strokeWidth={2.5} />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.filterBarPolos, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => setModalPilihProdukVisible(true)}
            activeOpacity={0.7}
          >
            <Package size={16} color={colors.textMuted} style={{ marginRight: 6 }} />
            <Text style={[styles.filterTextPolos, { color: colors.textMuted }]}>PILIH PRODUK</Text>
          </TouchableOpacity>
        )}

        {filterTanggalAktif && (
          <View style={styles.tanggalLabelInfoRow}>
            <CalendarIcon size={12} color={colors.primary} />
            <Text style={[styles.txtTanggalInfoActive, { color: colors.primary }]}>
              Rentang filter tanggal ({tglAwalStr} s/d {tglAkhirStr}) aktif diterapkan.
            </Text>
          </View>
        )}
      </View>

      {/* RENDER LIST RIWAYAT STOK */}
      {loadingAwal ? (
        <View style={styles.centerFlex}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : riwayatList.length === 0 ? (
        <View style={styles.centerFlex}>
          <AlertCircle size={40} color={colors.textMuted} style={{ marginBottom: 8 }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>Belum ada log riwayat stok barang.</Text>
        </View>
      ) : (
        <FlatList
          data={riwayatList}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItemRiwayat}
          contentContainerStyle={styles.listContainer}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          onEndReached={() => !loadingLebihBanyak && !sudahHalamanTerakhir && muatRiwayatStok(halamanAktif + 1, produkTerpilihId, tglAwalStr, tglAkhirStr)}
          onEndReachedThreshold={0.4}
          ListFooterComponent={() => loadingLebihBanyak ? <ActivityIndicator size="small" color={colors.primary} style={{ padding: 16 }} /> : null}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* POP-UP AKSI BOTTOM SAAT DATA STOK DITEKAN */}
      <ModalUniversal
        visible={modalAksiLogVisible}
        onClose={() => setModalAksiLogVisible(false)}
        position="bottom"
        scrollable={false}
        headerContent={
          <View>
            <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.5 }}>
              {(selectedLog?.type || 'LOG STOK').toUpperCase()} • {selectedLog?.created_at}
            </Text>
            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain, marginTop: 2 }} numberOfLines={1}>
              {selectedLog?.product_name?.toUpperCase()} ({selectedLog && selectedLog.qty > 0 ? `+${selectedLog.qty}` : selectedLog?.qty} {selectedLog?.product_unit || 'pcs'})
            </Text>
          </View>
        }
      >
        <View style={styles.actionBottomWrap}>

          {isOpnameSelected ? (
            <TouchableOpacity
              style={[styles.btnActionRow, { backgroundColor: '#dc2626' }]}
              onPress={handleHapusLogOpname}
              activeOpacity={0.8}
            >
              <Trash2 size={16} color="#ffffff" style={{ marginRight: 8 }} />
              <Text style={styles.txtBtnActionRow}>Hapus Log Opname</Text>
            </TouchableOpacity>
          ) : bisaLihatTransaksi ? (
            <TouchableOpacity
              style={[styles.btnActionRow, { backgroundColor: colors.primary }]}
              onPress={handleLihatTransaksiTerkait}
              activeOpacity={0.8}
            >
              <Eye size={16} color="#ffffff" style={{ marginRight: 8 }} />
              <Text style={styles.txtBtnActionRow}>Lihat Transaksi</Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.infoNonTransaksiBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Text style={{ fontSize: 11, color: colors.textMuted, textAlign: 'center', fontWeight: '600' }}>
                Log perubahan stok manual (bukan dari nota transaksi jual/beli).
              </Text>
            </View>
          )}
        </View>
      </ModalUniversal>

      {/* FULL SCREEN TEMPLATE TRANSAKSI DETAIL (SAMA SEPERTI LAPORAN TRANSAKSI) */}
      <TransaksiTemplateModal
        visible={modalTemplateOpen}
        onClose={() => setModalTemplateOpen(false)}
        loading={loadingDetail}
        tipe={detailTipe}
        master={detailMaster}
        keranjang={detailKeranjang}
      />

      {/* MODAL 1: SELEKTOR PRODUK */}
      <ModalPilihProduk
        visible={modalPilihProdukVisible}
        onClose={() => setModalPilihProdukVisible(false)}
        colors={colors}
        onPilihProduk={handlePilihProdukFilter}
      />

      {/* MODAL 2: FILTER RENTANG TANGGAL */}
      <ModalUniversal
        visible={modalTanggalVisible}
        onClose={() => setModalTanggalVisible(false)}
        headerContent={<Text style={[styles.modalTitle, { color: colors.textMain }]}>FILTER RENTANG TANGGAL LOG</Text>}
      >
        <View style={styles.modalBody}>
          <Text style={[styles.lblInputTgl, { color: colors.textMain }]}>Tanggal Awal Mulai</Text>
          <TouchableOpacity
            style={[styles.boxTombolKalender, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={() => setShowPickerAwal(true)}
            activeOpacity={0.7}
          >
            <CalendarIcon size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
            <Text style={{ color: tglAwalStr ? colors.textMain : colors.textMuted, fontSize: 13, fontWeight: '600' }}>
              {tglAwalStr ? tglAwalStr : 'Pilih tanggal mulai...'}
            </Text>
          </TouchableOpacity>

          <Text style={[styles.lblInputTgl, { color: colors.textMain, marginTop: 16 }]}>Tanggal Akhir Selesai</Text>
          <TouchableOpacity
            style={[styles.boxTombolKalender, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={() => setShowPickerAkhir(true)}
            activeOpacity={0.7}
          >
            <CalendarIcon size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
            <Text style={{ color: tglAkhirStr ? colors.textMain : colors.textMuted, fontSize: 13, fontWeight: '600' }}>
              {tglAkhirStr ? tglAkhirStr : 'Pilih tanggal selesai...'}
            </Text>
          </TouchableOpacity>

          <View style={styles.rowBtnTglModal}>
            <TouchableOpacity style={[styles.btnTglAction, { backgroundColor: '#fef2f2', borderColor: '#fee2e2', borderWidth: 1 }]} onPress={handleResetFilterTanggal}>
              <Text style={{ color: '#ef4444', fontSize: 12, fontWeight: '800' }}>RESET</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btnTglAction, { backgroundColor: colors.primary, flex: 2 }]} onPress={handleTerapkanFilterTanggal}>
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>TERAPKAN FILTER</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ModalUniversal>

      {/* DATE PICKER NATIVE */}
      {showPickerAwal && (
        <DateTimePicker
          value={dateAwal}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={onChangeTanggalAwal}
          maximumDate={new Date()}
        />
      )}

      {showPickerAkhir && (
        <DateTimePicker
          value={dateAkhir}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={onChangeTanggalAkhir}
          maximumDate={new Date()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topFilterWrapper: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4 },
  filterBarPolos: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10 },
  filterTextPolos: { fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  filterBarAktif: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingLeft: 12 },
  filterFlexClick: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingVertical: 10 },
  filterTextAktif: { fontSize: 11, fontWeight: '800', flex: 1 },
  btnHapusFilter: { paddingHorizontal: 12, paddingVertical: 10 },
  tanggalLabelInfoRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6, paddingLeft: 2, gap: 4, paddingRight: 16 },
  txtTanggalInfoActive: { fontSize: 10, fontWeight: '700', flex: 1 },

  centerFlex: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  listContainer: { paddingHorizontal: 16, paddingBottom: 16 },

  newLogCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  newSisiKiri: { flex: 1, paddingRight: 12 },
  newNamaProduk: { fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  newSubTanggal: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  newSubUserInfo: { fontSize: 10, fontWeight: '500', marginTop: 1 },
  txtTypeMarker: { fontWeight: '700', letterSpacing: 0.2 },
  newSisiKanan: { alignItems: 'flex-end', justifyContent: 'center', minWidth: 65 },
  newQtyText: { fontSize: 16, fontWeight: '900', letterSpacing: 0.3 },
  newUnitText: { fontSize: 10, fontWeight: '700', marginTop: 1 },

  actionBottomWrap: { width: '100%', gap: 8, paddingVertical: 6 },
  btnActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 8 },
  txtBtnActionRow: { color: '#ffffff', fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },
  infoNonTransaksiBox: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 12 },

  modalTitle: { fontSize: 13, fontWeight: '900' },
  modalBody: { paddingVertical: 4 },
  lblInputTgl: { fontSize: 11, fontWeight: '800', marginBottom: 6 },
  boxTombolKalender: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12
  },
  rowBtnTglModal: { flexDirection: 'row', gap: 10, marginTop: 24, width: '100%' },
  btnTglAction: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }
});