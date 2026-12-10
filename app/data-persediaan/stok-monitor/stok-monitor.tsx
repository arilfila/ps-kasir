// app/data-persediaan/stok-monitor/stok-monitor.tsx
import {
    AlertCircle,
    Calendar as CalendarIcon,
    Folder,
    FolderX,
    Search,
    X
} from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { tembakAPI } from '../../../src/services/api';
import { useTokoTheme } from '../../../src/styles/theme';

import { headerStore } from '../../../src/services/headerStore';
import ModalKategori from '../../transaksi-produk/penjualan/ModalKategori';
import RiwayatStokModal from '../data-stok/riwayat-stok';
import ModalUniversal from '../../../src/components/ModalUniversal';

interface ProdukStok {
  id: number;
  code: string;
  name: string;
  unit: string;
  category_id: number;
  selling_price: number;
  stok_saat_ini: number;
  total_stok_masuk: number;
  total_stok_keluar: number;
}

export default function StokMonitorScreen() {
  const { colors, isDark } = useTokoTheme();

  // State Utama List Data Produk & Stok
  const [produkList, setProdukList] = useState<ProdukStok[]>([]);
  const [loadingAwal, setLoadingAwal] = useState<boolean>(true);
  const [loadingLebihBanyak, setLoadingLebihBanyak] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [halamanAktif, setHalamanAktif] = useState<number>(1);
  const [sudahHalamanTerakhir, setSudahHalamanTerakhir] = useState<boolean>(false);

  // State Filter Input & Kategori
  const [cariQuery, setCariQuery] = useState<string>('');
  const [kategoriTerpilihId, setKategoriTerpilihId] = useState<number | null>(null);
  const [kategoriTerpilihNama, setKategoriTerpilihNama] = useState<string>('');
  const [modalKategoriVisible, setModalKategoriVisible] = useState<boolean>(false);

  // State Filter Rentang Tanggal
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [modalFilterTanggalVisible, setModalFilterTanggalVisible] = useState<boolean>(false);

  // State DatePicker
  const [showPicker, setShowPicker] = useState<boolean>(false);
  const [pickerTarget, setPickerTarget] = useState<'start' | 'end'>('start');
  const [tempDate, setTempDate] = useState<Date>(new Date());

  // State Modal Riwayat Stok
  const [produkTerpilih, setProdukTerpilih] = useState<ProdukStok | null>(null);
  const [modalRiwayatVisible, setModalRiwayatVisible] = useState<boolean>(false);

  const delayTimerRef = useRef<any>(null);

  const formatTgl = (d: Date): string => {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  // 🌟 GANTI WIDGET HEADER KANAN ATAS DENGAN ICON TANGGAL
  const hasDateFilter = !!startDate || !!endDate;

  useEffect(() => {
    headerStore.setWidgetKanan(
      <TouchableOpacity 
        onPress={() => setModalFilterTanggalVisible(true)} 
        style={{ 
          padding: 7, 
          backgroundColor: hasDateFilter ? (isDark ? '#1e3a1e' : '#e6f4ea') : (isDark ? '#2a2a2a' : '#f1f5f9'), 
          borderRadius: 8, 
          borderWidth: hasDateFilter ? 1 : 0, 
          borderColor: colors.primary 
        }}
        activeOpacity={0.7}
      >
        <CalendarIcon size={18} color={hasDateFilter ? colors.primary : colors.textMain} strokeWidth={2.3} />
      </TouchableOpacity>
    );
    return () => headerStore.setWidgetKanan(null);
  }, [isDark, colors, hasDateFilter]);

  // Penarikan Data dari API Backend
  const muatDataStok = useCallback(async (
    pageTarget: number, 
    searchQuery: string = cariQuery, 
    catId: number | null = kategoriTerpilihId,
    sDate: string = startDate,
    eDate: string = endDate,
    isRefresh = false
  ) => {
    if (pageTarget > 1 && sudahHalamanTerakhir && !isRefresh) return;

    if (isRefresh) setRefreshing(true);
    else if (pageTarget === 1) setLoadingAwal(true);
    else setLoadingLebihBanyak(true);

    try {
      const payload = {
        action: 'get_products_stok',
        page: pageTarget,
        limit: 15,
        search: searchQuery,
        category_id: catId,
        start_date: sDate,
        end_date: eDate
      };

      const respon = await tembakAPI('/api/stok/data-stok.php', payload);

      if (respon && respon.status === true && Array.isArray(respon.products)) {
        setProdukList(prev => pageTarget === 1 ? respon.products : [...prev, ...respon.products]);
        setHalamanAktif(respon.page);
        setSudahHalamanTerakhir(respon.is_last);
      } else {
        if (pageTarget === 1) setProdukList([]);
      }
    } catch (e) {
      console.error("Gagal mengambil data stok produk:", e);
      if (pageTarget === 1) setProdukList([]);
    } finally {
      setLoadingAwal(false);
      setLoadingLebihBanyak(false);
      setRefreshing(false);
    }
  }, [cariQuery, kategoriTerpilihId, startDate, endDate, sudahHalamanTerakhir]);

  useEffect(() => {
    muatDataStok(1, '', null, '', '');
  }, []);

  const handleRefresh = () => {
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatDataStok(1, cariQuery, kategoriTerpilihId, startDate, endDate, true);
  };

  const handleCariTeks = (text: string) => {
    setCariQuery(text);
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);

    delayTimerRef.current = setTimeout(() => {
      setSudahHalamanTerakhir(false);
      setHalamanAktif(1);
      muatDataStok(1, text, kategoriTerpilihId, startDate, endDate, false);
    }, 400);
  };

  const handleTerapkanTanggal = (s: string, e: string) => {
    setStartDate(s);
    setEndDate(e);
    setModalFilterTanggalVisible(false);
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatDataStok(1, cariQuery, kategoriTerpilihId, s, e, false);
  };

  const handleResetTanggal = () => {
    setStartDate('');
    setEndDate('');
    setModalFilterTanggalVisible(false);
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatDataStok(1, cariQuery, kategoriTerpilihId, '', '', false);
  };

  const handlePilihKategoriFilter = (id: number, name: string) => {
    setKategoriTerpilihId(id);
    setKategoriTerpilihNama(name);
    setModalKategoriVisible(false);
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatDataStok(1, cariQuery, id, startDate, endDate, false);
  };

  const handleHapusFilterKategori = () => {
    setKategoriTerpilihId(null);
    setKategoriTerpilihNama('');
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatDataStok(1, cariQuery, null, startDate, endDate, false);
  };

  const handleKlikBarisProduk = (item: ProdukStok) => {
    setProdukTerpilih(item);
    setModalRiwayatVisible(true);
  };

  const onDateSelected = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') setShowPicker(false);
    if (event.type === 'set' && selectedDate) {
      const formatted = formatTgl(selectedDate);
      if (pickerTarget === 'start') {
        setStartDate(formatted);
      } else {
        setEndDate(formatted);
      }
    }
  };

  const bukaPicker = (target: 'start' | 'end') => {
    setPickerTarget(target);
    setTempDate(new Date());
    setShowPicker(true);
  };

  const renderItemProdukStok = ({ item }: { item: ProdukStok }) => {
    return (
      <TouchableOpacity 
        style={[styles.itemCard, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
        onPress={() => handleKlikBarisProduk(item)}
        activeOpacity={0.7}
      >
        <View style={styles.sisiKiri}>
          <Text style={[styles.txtNamaProduk, { color: colors.textMain }]} numberOfLines={1}>
            {item.name?.toUpperCase()}
          </Text>
          <Text style={[styles.txtKodeProduk, { color: colors.textMuted }]}>
            {item.code || '-'}
          </Text>
          <Text style={[styles.txtUnitProduk, { color: colors.textMuted }]}>
            {item.unit ? item.unit.toUpperCase() : 'PCS'}
          </Text>
        </View>

        <View style={styles.sisiKanan}>
          <Text style={styles.txtStokMasuk}>
            +{item.total_stok_masuk || 0}
          </Text>
          <Text style={styles.txtStokKeluar}>
            -{item.total_stok_keluar || 0}
          </Text>
          <Text style={[styles.txtStokSaatIni, { color: colors.textMain }]}>
            {item.stok_saat_ini || 0}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      
      {/* FILTER PANEL ATAS */}
      <View style={styles.topFilterContainer}>
        {/* Banner Tanggal Aktif jika terpasang */}
        {hasDateFilter && (
          <View style={[styles.badgeFilterTgl, { backgroundColor: colors.primary + '15', borderColor: colors.primary }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <CalendarIcon size={12} color={colors.primary} style={{ marginRight: 6 }} />
              <Text style={[styles.txtBadgeTgl, { color: colors.primary }]} numberOfLines={1}>
                Periode: {startDate || 'Awal'} s/d {endDate || 'Sekarang'}
              </Text>
            </View>
            <TouchableOpacity onPress={handleResetTanggal} style={{ padding: 4 }}>
              <X size={14} color="#ef4444" />
            </TouchableOpacity>
          </View>
        )}

        {/* Filter Kategori */}
        <View style={{ marginBottom: 8 }}>
          {kategoriTerpilihId ? (
            <View style={[styles.btnKategoriAktif, { backgroundColor: colors.primary + '15', borderColor: colors.primary }]}>
              <TouchableOpacity style={styles.btnKategoriAktifFlex} onPress={() => setModalKategoriVisible(true)}>
                <Folder size={14} color={colors.primary} style={{ marginRight: 6 }} />
                <Text style={[styles.txtKategoriAktif, { color: colors.primary }]} numberOfLines={1}>
                  KATEGORI: {kategoriTerpilihNama.toUpperCase()}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnHapusFilter} onPress={handleHapusFilterKategori}>
                <FolderX size={14} color="#ef4444" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity 
              style={[styles.btnPilihKategoriPolos, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => setModalKategoriVisible(true)}
              activeOpacity={0.7}
            >
              <Folder size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
              <Text style={[styles.txtKategoriPolos, { color: colors.textMuted }]}>
                SEMUA KATEGORI (KLIK UNTUK FILTER)
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Input Search */}
        <View style={[styles.searchWrapper, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Search size={14} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchField, { color: colors.textMain }]}
            placeholder="Cari nama atau kode produk..."
            placeholderTextColor={colors.textMuted}
            value={cariQuery}
            onChangeText={handleCariTeks}
          />
        </View>
      </View>

      {/* RENDER LIST DATA STOK PRODUK */}
      {loadingAwal ? (
        <View style={styles.centerFlex}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : produkList.length === 0 ? (
        <View style={styles.centerFlex}>
          <AlertCircle size={40} color={colors.textMuted} style={{ marginBottom: 8 }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>
            Data stok produk tidak ditemukan.
          </Text>
        </View>
      ) : (
        <FlatList
          data={produkList}
          keyExtractor={(item, index) => `${item.id}-${index}`}
          renderItem={renderItemProdukStok}
          contentContainerStyle={styles.listContainer}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          onEndReached={() => !loadingLebihBanyak && !sudahHalamanTerakhir && muatDataStok(halamanAktif + 1, cariQuery, kategoriTerpilihId, startDate, endDate)}
          onEndReachedThreshold={0.4}
          ListFooterComponent={() => loadingLebihBanyak ? <ActivityIndicator size="small" color={colors.primary} style={{ padding: 16 }} /> : null}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* MODAL POP-UP FILTER TANGGAL */}
      <ModalUniversal
        visible={modalFilterTanggalVisible}
        onClose={() => setModalFilterTanggalVisible(false)}
        position="center"
        headerContent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <CalendarIcon size={16} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }}>
              FILTER PERIODE STOK
            </Text>
          </View>
        }
        footerContent={
          <View style={styles.footerModal}>
            <TouchableOpacity 
              style={[styles.btnReset, { borderColor: colors.border }]} 
              onPress={handleResetTanggal}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted }}>RESET</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.btnTerapkan, { backgroundColor: colors.primary }]} 
              onPress={() => handleTerapkanTanggal(startDate, endDate)}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#fff' }}>TERAPKAN</Text>
            </TouchableOpacity>
          </View>
        }
      >
        <View style={{ paddingVertical: 10 }}>
          <Text style={[styles.lblInputTgl, { color: colors.textMuted }]}>Dari Tanggal</Text>
          <TouchableOpacity 
            style={[styles.boxInputTgl, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={() => bukaPicker('start')}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: startDate ? colors.textMain : colors.textMuted }}>
              {startDate || 'Pilih tanggal awal...'}
            </Text>
          </TouchableOpacity>

          <Text style={[styles.lblInputTgl, { color: colors.textMuted, marginTop: 12 }]}>Sampai Tanggal</Text>
          <TouchableOpacity 
            style={[styles.boxInputTgl, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={() => bukaPicker('end')}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: endDate ? colors.textMain : colors.textMuted }}>
              {endDate || 'Pilih tanggal akhir...'}
            </Text>
          </TouchableOpacity>
        </View>
      </ModalUniversal>

      {/* DATE PICKER NATIVE */}
      {showPicker && (
        <DateTimePicker
          value={tempDate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={onDateSelected}
        />
      )}

      {/* MODAL FILTER KATEGORI */}
      <ModalKategori
        visible={modalKategoriVisible}
        onClose={() => setModalKategoriVisible(false)}
        colors={colors}
        currentId={kategoriTerpilihId}
        onPilihKategori={handlePilihKategoriFilter}
      />

      {/* MODAL LOG RIWAYAT STOK */}
      <RiwayatStokModal
        visible={modalRiwayatVisible}
        onClose={() => setModalRiwayatVisible(false)}
        colors={colors}
        produk={produkTerpilih}
      />

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topFilterContainer: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  
  badgeFilterTgl: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 8 },
  txtBadgeTgl: { fontSize: 11, fontWeight: '800' },

  btnPilihKategoriPolos: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, borderStyle: 'dashed' },
  txtKategoriPolos: { fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  btnKategoriAktif: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingLeft: 12 },
  btnKategoriAktifFlex: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingVertical: 9 },
  txtKategoriAktif: { fontSize: 11, fontWeight: '800', flex: 1 },
  btnHapusFilter: { paddingHorizontal: 12, paddingVertical: 9 },

  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 12 },
  searchField: { flex: 1, paddingVertical: 8, fontSize: 12, fontWeight: '500', height: 36 },

  centerFlex: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  listContainer: { paddingHorizontal: 16, paddingBottom: 16 },
  
  itemCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  
  sisiKiri: { flex: 1, paddingRight: 12 },
  txtNamaProduk: { fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  txtKodeProduk: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  txtUnitProduk: { fontSize: 11, fontWeight: '500', marginTop: 1 },

  sisiKanan: { alignItems: 'flex-end', justifyContent: 'center', minWidth: 60 },
  txtStokMasuk: { fontSize: 10, fontWeight: '700', color: '#16a34a' },
  txtStokKeluar: { fontSize: 10, fontWeight: '700', color: '#dc2626', marginTop: 1 },
  txtStokSaatIni: { fontSize: 13, fontWeight: '900', marginTop: 2, letterSpacing: 0.2 },

  // Style Modal Tanggal
  lblInputTgl: { fontSize: 10, fontWeight: '700', marginBottom: 4 },
  boxInputTgl: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 9 },
  footerModal: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, width: '100%' },
  btnReset: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 6, borderWidth: 1 },
  btnTerapkan: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 6 }
});