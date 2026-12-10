// app/data-persediaan/data-stock/data-stock.tsx
import React, { useEffect, useState, useRef, useCallback } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  FlatList, 
  TouchableOpacity, 
  TextInput, 
  ActivityIndicator 
} from 'react-native';
import { tembakAPI } from '../../../src/services/api';
import { useTokoTheme } from '../../../src/styles/theme';
import { 
  Search, 
  AlertCircle, 
  SlidersHorizontal,
  PlusCircle,
  MinusCircle,
  Edit3,
  History
} from 'lucide-react-native';

import { headerStore } from '../../../src/services/headerStore';
import ModalUniversal from '../../../src/components/ModalUniversal';
import ModalKategori from '../../transaksi-produk/penjualan/ModalKategori'; 
import UpdateStokModal from './update-stok';
import RiwayatStokModal from './riwayat-stok';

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

export default function DataStockScreen() {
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
  const [modalKategoriVisible, setModalKategoriVisible] = useState<boolean>(false);

  // State Modal Opsi Bottom & Modal Form
  const [produkTerpilih, setProdukTerpilih] = useState<ProdukStok | null>(null);
  const [modalOpsiBottomVisible, setModalOpsiBottomVisible] = useState<boolean>(false);
  
  const [modalUpdateVisible, setModalUpdateVisible] = useState<boolean>(false);
  const [modeUpdate, setModeUpdate] = useState<'tambah' | 'kurangi' | 'edit'>('tambah');

  const [modalRiwayatVisible, setModalRiwayatVisible] = useState<boolean>(false);

  const delayTimerRef = useRef<any>(null);

  useEffect(() => {
    headerStore.setWidgetKanan(
      <TouchableOpacity 
        onPress={() => setModalKategoriVisible(true)} 
        style={{ 
          padding: 6, 
          backgroundColor: kategoriTerpilihId ? (isDark ? '#1e3a1e' : '#e6f4ea') : (isDark ? '#2a2a2a' : '#f1f5f9'), 
          borderRadius: 6, 
          borderWidth: kategoriTerpilihId ? 1 : 0, 
          borderColor: colors.primary 
        }}
        activeOpacity={0.7}
      >
        <SlidersHorizontal size={18} color={kategoriTerpilihId ? colors.primary : colors.textMain} strokeWidth={2.5} />
      </TouchableOpacity>
    );
    return () => headerStore.setWidgetKanan(null);
  }, [isDark, colors, kategoriTerpilihId]);

  const muatDataStok = useCallback(async (
    pageTarget: number, 
    searchQuery: string = cariQuery, 
    catId: number | null = kategoriTerpilihId, 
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
        category_id: catId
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
  }, [cariQuery, kategoriTerpilihId, sudahHalamanTerakhir]);

  useEffect(() => {
    muatDataStok(1, '', null);
  }, []);

  const handleRefresh = () => {
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatDataStok(1, cariQuery, kategoriTerpilihId, true);
  };

  const handleCariTeks = (text: string) => {
    setCariQuery(text);
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);

    delayTimerRef.current = setTimeout(() => {
      setSudahHalamanTerakhir(false);
      setHalamanAktif(1);
      muatDataStok(1, text, kategoriTerpilihId, false);
    }, 400);
  };

const handlePilihKategoriFilter = (id: number) => {
  setKategoriTerpilihId(id);
  setModalKategoriVisible(false);
  setSudahHalamanTerakhir(false);
  setHalamanAktif(1);
  muatDataStok(1, cariQuery, id, false);
};


  // HANDLER KLIK BARIS DATA PRODUK
  const handleKlikBarisProduk = (item: ProdukStok) => {
    setProdukTerpilih(item);
    setModalOpsiBottomVisible(true);
  };

  const handleBukaModalUpdate = (mode: 'tambah' | 'kurangi' | 'edit') => {
    setModeUpdate(mode);
    setModalOpsiBottomVisible(false);
    setModalUpdateVisible(true);
  };

  const handleBukaModalRiwayat = () => {
    setModalOpsiBottomVisible(false);
    setModalRiwayatVisible(true);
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
          onEndReached={() => !loadingLebihBanyak && !sudahHalamanTerakhir && muatDataStok(halamanAktif + 1, cariQuery, kategoriTerpilihId)}
          onEndReachedThreshold={0.4}
          ListFooterComponent={() => loadingLebihBanyak ? <ActivityIndicator size="small" color={colors.primary} style={{ padding: 16 }} /> : null}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* 🌟 MODAL BOTTOM POP UP OPSI PRODUK STOK */}
      <ModalUniversal
        visible={modalOpsiBottomVisible}
        onClose={() => setModalOpsiBottomVisible(false)}
        position="bottom"
        scrollable={false}
        headerContent={
          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }} numberOfLines={1}>
            ⚙️ Kelola Stok: {produkTerpilih?.name?.toUpperCase()}
          </Text>
        }
      >
        <View style={{ width: '100%', paddingVertical: 6, gap: 10 }}>
          <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 4 }}>
            Stok Saat Ini: {produkTerpilih?.stok_saat_ini} {produkTerpilih?.unit?.toUpperCase()}
          </Text>

          {/* GRID TOMBOL OPSIONAL 4 MENU */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            <TouchableOpacity 
              style={[styles.btnBottomOpsi, { backgroundColor: '#16a34a' }]} 
              onPress={() => handleBukaModalUpdate('tambah')}
            >
              <PlusCircle size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.txtBtnBottom}>TAMBAH STOK</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.btnBottomOpsi, { backgroundColor: '#dc2626' }]} 
              onPress={() => handleBukaModalUpdate('kurangi')}
            >
              <MinusCircle size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.txtBtnBottom}>KURANGI STOK</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.btnBottomOpsi, { backgroundColor: colors.primary }]} 
              onPress={() => handleBukaModalUpdate('edit')}
            >
              <Edit3 size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.txtBtnBottom}>EDIT STOK</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.btnBottomOpsi, { backgroundColor: '#eab308' }]} 
              onPress={handleBukaModalRiwayat}
            >
              <History size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.txtBtnBottom}>RIWAYAT STOK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ModalUniversal>

      {/* MODAL KATEGORI */}
      <ModalKategori
        visible={modalKategoriVisible}
        onClose={() => setModalKategoriVisible(false)}
        colors={colors}
        currentId={kategoriTerpilihId}
        onPilihKategori={handlePilihKategoriFilter}
      />

      {/* MODAL FORM UPDATE STOK */}
      <UpdateStokModal
        visible={modalUpdateVisible}
        onClose={() => setModalUpdateVisible(false)}
        colors={colors}
        mode={modeUpdate}
        produk={produkTerpilih}
        onSukses={handleRefresh}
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

  btnBottomOpsi: { width: '48%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 6 },
  txtBtnBottom: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 0.2 }
});