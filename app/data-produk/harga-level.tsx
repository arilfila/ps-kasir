// app/data-produk/harga-level.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
  StatusBar,
  NativeSyntheticEvent,
  NativeScrollEvent
} from 'react-native';
import { useTokoTheme } from '../../src/styles/theme';
import { tembakAPI } from '../../src/services/api';
import { headerStore } from '../../src/services/headerStore';
import ModalUniversal from '../../src/components/ModalUniversal';
import {
  Search,
  X,
  Tags,
  Plus,
  Edit3,
  Trash2,
  Check
} from 'lucide-react-native';

interface ProdukItem {
  id: number;
  code: string;
  name: string;
  category_name: string;
  unit: string;
  base_price: number;
  selling_price: number;
  stock?: number;
  total_levels?: number;
}

interface LevelHargaItem {
  id: number;
  product_id: number;
  level_name: string;
  price: number;
}

const formatRibuan = (angka: string) => {
  const nomorSaja = angka.replace(/[^0-9]/g, '');
  return nomorSaja.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export default function HargaLevelScreen() {
  const { colors, isDark } = useTokoTheme();

  // =========================================================================
  // 1. STATE DAFTAR UTAMA (HANYA PRODUK YANG SUDAH ADA LEVEL HARGANYA)
  // =========================================================================
  const [registeredList, setRegisteredList] = useState<ProdukItem[]>([]);
  const [cariUtama, setCariUtama] = useState('');
  const [loadingUtama, setLoadingUtama] = useState(true);
  const [loadingMoreUtama, setLoadingMoreUtama] = useState(false);
  const [refreshingUtama, setRefreshingUtama] = useState(false);
  const [pageUtama, setPageUtama] = useState(1);
  const [isLastUtama, setIsLastUtama] = useState(false);
  const delayUtamaRef = useRef<any>(null);

  // =========================================================================
  // 2. STATE MODAL PILIH PRODUK (DARI TOMBOL '+' DI HEADER KANAN)
  // =========================================================================
  const [modalPilihProdukOpen, setModalPilihProdukOpen] = useState(false);
  const [semuaProdukList, setSemuaProdukList] = useState<ProdukItem[]>([]);
  const [cariModalProduk, setCariModalProduk] = useState('');
  const [loadingModalProduk, setLoadingModalProduk] = useState(false);
  const [loadingMoreModalProduk, setLoadingMoreModalProduk] = useState(false);
  const [pageModalProduk, setPageModalProduk] = useState(1);
  const [isLastModalProduk, setIsLastModalProduk] = useState(false);
  const delayModalProdukRef = useRef<any>(null);

  // =========================================================================
  // 3. STATE MODAL FORM LEVEL HARGA PRODUK TERPILIH
  // =========================================================================
  const [modalLevelOpen, setModalLevelOpen] = useState(false);
  const [produkAktif, setProdukAktif] = useState<ProdukItem | null>(null);
  const [listLevel, setListLevel] = useState<LevelHargaItem[]>([]);
  const [loadingLevel, setLoadingLevel] = useState(false);

  const [editingLevelId, setEditingLevelId] = useState<number | null>(null);
  const [inputNamaLevel, setInputNamaLevel] = useState('');
  const [inputHargaLevel, setInputHargaLevel] = useState('');
  const [savingLevel, setSavingLevel] = useState(false);

  // =========================================================================
  // PASANG TOMBOL '+' DI POJOK KANAN HEADER
  // =========================================================================
  useEffect(() => {
    headerStore.setWidgetKanan(
      <TouchableOpacity
        onPress={handleBukaPilihProdukBaru}
        style={{
          padding: 6,
          backgroundColor: colors.primary,
          borderRadius: 6,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center'
        }}
        activeOpacity={0.75}
      >
        <Plus size={18} color="#ffffff" strokeWidth={2.8} />
      </TouchableOpacity>
    );

    return () => headerStore.setWidgetKanan(null);
  }, [colors.primary]);

  // =========================================================================
  // ENGINE 1: MUAT PRODUK YANG SUDAH TERDAFTAR DI LEVEL HARGA
  // =========================================================================
  const muatRegisteredProducts = async (pageTarget: number, searchStr: string, isRefresh = false) => {
    if (pageTarget > 1 && isLastUtama && !isRefresh) return;

    if (isRefresh) setRefreshingUtama(true);
    else if (pageTarget === 1) setLoadingUtama(true);
    else setLoadingMoreUtama(true);

    try {
      const res = await tembakAPI('/api/produk/level-harga.php', {
        action: 'get_registered_products',
        page: pageTarget,
        search: searchStr
      });

      if (res && res.status === true && Array.isArray(res.products)) {
        setRegisteredList(prev => (pageTarget === 1 ? res.products : [...prev, ...res.products]));
        setPageUtama(res.page);
        setIsLastUtama(res.is_last);
      } else if (pageTarget === 1) {
        setRegisteredList([]);
      }
    } catch (e) {
      console.error('Gagal memuat produk level harga:', e);
    } finally {
      setLoadingUtama(false);
      setLoadingMoreUtama(false);
      setRefreshingUtama(false);
    }
  };

  useEffect(() => {
    muatRegisteredProducts(1, '');
    return () => {
      if (delayUtamaRef.current) clearTimeout(delayUtamaRef.current);
      if (delayModalProdukRef.current) clearTimeout(delayModalProdukRef.current);
    };
  }, []);

  const handleCariUtama = (text: string) => {
    setCariUtama(text);
    if (delayUtamaRef.current) clearTimeout(delayUtamaRef.current);

    delayUtamaRef.current = setTimeout(() => {
      setPageUtama(1);
      setIsLastUtama(false);
      muatRegisteredProducts(1, text);
    }, 300);
  };

  // =========================================================================
  // ENGINE 2: MODAL PILIH PRODUK (GET-PRODUK.PHP) SAAT KLIK TOMBOL '+'
  // =========================================================================
  const muatSemuaProdukModal = async (pageTarget: number, searchStr: string, loadMore = false) => {
    if (pageTarget === 1 && !loadMore) setLoadingModalProduk(true);
    else if (loadMore) setLoadingMoreModalProduk(true);

    try {
      const res = await tembakAPI('/api/produk/get-produk.php', {
        page: pageTarget,
        search: searchStr,
        filter_type: 'all'
      });

      if (res && res.status === true && Array.isArray(res.products)) {
        setSemuaProdukList(prev => (loadMore ? [...prev, ...res.products] : res.products));
        setPageModalProduk(res.page);
        setIsLastModalProduk(res.is_last);
      } else if (!loadMore) {
        setSemuaProdukList([]);
      }
    } catch (e) {
      console.error('Gagal memuat daftar semua produk:', e);
    } finally {
      setLoadingModalProduk(false);
      setLoadingMoreModalProduk(false);
    }
  };

  const handleBukaPilihProdukBaru = () => {
    setCariModalProduk('');
    setPageModalProduk(1);
    setIsLastModalProduk(false);
    setSemuaProdukList([]);
    setModalPilihProdukOpen(true);
    muatSemuaProdukModal(1, '');
  };

  const handleCariModalProduk = (text: string) => {
    setCariModalProduk(text);
    if (delayModalProdukRef.current) clearTimeout(delayModalProdukRef.current);

    delayModalProdukRef.current = setTimeout(() => {
      setPageModalProduk(1);
      setIsLastModalProduk(false);
      muatSemuaProdukModal(1, text);
    }, 300);
  };

  const handleScrollModalProduk = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const dekatBawah = layoutMeasurement.height + contentOffset.y >= contentSize.height - 100;
    if (dekatBawah && !loadingModalProduk && !loadingMoreModalProduk && !isLastModalProduk) {
      muatSemuaProdukModal(pageModalProduk + 1, cariModalProduk, true);
    }
  };

  // =========================================================================
  // ENGINE 3: KELOLA LEVEL HARGA PRODUK TERPILIH
  // =========================================================================
  const muatLevelProduk = async (productId: number) => {
    setLoadingLevel(true);
    try {
      const res = await tembakAPI('/api/produk/level-harga.php', {
        action: 'get_by_product',
        product_id: productId
      });

      if (res && res.status === true && Array.isArray(res.levels)) {
        setListLevel(res.levels);
      } else {
        setListLevel([]);
      }
    } catch (e) {
      console.error('Gagal mengambil level harga:', e);
      setListLevel([]);
    } finally {
      setLoadingLevel(false);
    }
  };

  const resetFormLevel = () => {
    setEditingLevelId(null);
    setInputNamaLevel('');
    setInputHargaLevel('');
  };

  const handleBukaFormLevel = (item: ProdukItem) => {
    setModalPilihProdukOpen(false);
    setProdukAktif(item);
    resetFormLevel();
    setListLevel([]);
    setModalLevelOpen(true);
    muatLevelProduk(item.id);
  };

  const handleSimpanLevel = async () => {
    if (!produkAktif) return;

    const namaTrim = inputNamaLevel.trim();
    const hargaNum = parseFloat(inputHargaLevel.replace(/\./g, '')) || 0;

    if (!namaTrim) {
      Alert.alert('Validasi', 'Nama level harga wajib diisi (contoh: Grosir / Reseller).');
      return;
    }
    if (hargaNum <= 0) {
      Alert.alert('Validasi', 'Harga level harus lebih dari Rp 0.');
      return;
    }

    setSavingLevel(true);
    try {
      const payload = editingLevelId
        ? {
            action: 'update',
            id: editingLevelId,
            level_name: namaTrim,
            price: hargaNum
          }
        : {
            action: 'add',
            product_id: produkAktif.id,
            level_name: namaTrim,
            price: hargaNum
          };

      const res = await tembakAPI('/api/produk/level-harga.php', payload);

      if (res && res.status === true) {
        resetFormLevel();
        await muatLevelProduk(produkAktif.id);
        // Refresh list utama agar produk baru langsung muncul di daftar utama
        muatRegisteredProducts(1, cariUtama);
      } else {
        Alert.alert('Gagal', res?.message || 'Gagal menyimpan level harga.');
      }
    } catch (e) {
      Alert.alert('Error', 'Terjadi kesalahan koneksi ke server.');
    } finally {
      setSavingLevel(false);
    }
  };

  const handleMulaiEditLevel = (lvl: LevelHargaItem) => {
    setEditingLevelId(lvl.id);
    setInputNamaLevel(lvl.level_name);
    setInputHargaLevel(formatRibuan(Math.round(lvl.price).toString()));
  };

  const handleHapusLevel = (lvl: LevelHargaItem) => {
    if (!produkAktif) return;
    Alert.alert(
      'Hapus Level Harga',
      `Hapus level "${lvl.level_name}" (Rp ${lvl.price.toLocaleString('id-ID')})?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await tembakAPI('/api/produk/level-harga.php', {
                action: 'delete',
                id: lvl.id
              });
              if (res && res.status === true) {
                if (editingLevelId === lvl.id) resetFormLevel();
                await muatLevelProduk(produkAktif.id);
                // Refresh list utama (jika semua level dihapus, produk otomatis hilang dari list utama)
                muatRegisteredProducts(1, cariUtama);
              } else {
                Alert.alert('Gagal', res?.message || 'Gagal menghapus level harga.');
              }
            } catch (e) {
              Alert.alert('Error', 'Gagal memproses ke server.');
            }
          }
        }
      ]
    );
  };

  const renderItemUtama = ({ item }: { item: ProdukItem }) => {
    return (
      <TouchableOpacity
        style={[styles.cardProduk, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
        onPress={() => handleBukaFormLevel(item)}
        activeOpacity={0.7}
      >
        <View style={styles.colKiri}>
          <Text style={[styles.txtNamaProduk, { color: colors.textMain }]} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={[styles.txtSubProduk, { color: colors.textMuted }]} numberOfLines={1}>
            Modal: Rp {(item.base_price || 0).toLocaleString('id-ID')} • Jual: Rp {(item.selling_price || 0).toLocaleString('id-ID')}
          </Text>
        </View>

        <View style={[styles.badgeLevelCount, { backgroundColor: colors.primary + '15', borderColor: colors.primary }]}>
          <Tags size={12} color={colors.primary} style={{ marginRight: 4 }} />
          <Text style={[styles.txtBadgeCount, { color: colors.primary }]}>
            {item.total_levels || 1} Level
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />

      {/* SEARCH BAR DAFTAR PRODUK YANG SUDAH PUNYA LEVEL HARGA */}
      <View style={[styles.topBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={[styles.searchBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Search size={15} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchInput, { color: colors.textMain }]}
            placeholder="Cari produk yang memiliki level harga..."
            placeholderTextColor={colors.textMuted}
            value={cariUtama}
            onChangeText={handleCariUtama}
          />
          {cariUtama.length > 0 && (
            <TouchableOpacity onPress={() => handleCariUtama('')}>
              <X size={15} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* LIST UTAMA (HANYA PRODUK TERDAFTAR DI LEVEL HARGA) */}
      {loadingUtama ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : registeredList.length === 0 ? (
        <View style={styles.centerBox}>
          <Tags size={40} color={colors.textMuted} style={{ marginBottom: 8, opacity: 0.5 }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '700', textAlign: 'center' }}>
            Belum ada produk dengan level harga.
          </Text>
          <Text style={{ fontSize: 11, color: colors.textMuted, textAlign: 'center', marginTop: 4 }}>
            Tekan tombol (+) di pojok kanan atas untuk menambahkan level harga produk.
          </Text>
        </View>
      ) : (
        <FlatList
          data={registeredList}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItemUtama}
          contentContainerStyle={styles.listContainer}
          refreshing={refreshingUtama}
          onRefresh={() => {
            setPageUtama(1);
            setIsLastUtama(false);
            muatRegisteredProducts(1, cariUtama, true);
          }}
          onEndReached={() => {
            if (!loadingUtama && !loadingMoreUtama && !isLastUtama) {
              muatRegisteredProducts(pageUtama + 1, cariUtama);
            }
          }}
          onEndReachedThreshold={0.4}
          ListFooterComponent={() =>
            loadingMoreUtama ? <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 12 }} /> : null
          }
        />
      )}

      {/* ===================================================================
          MODAL 1: PILIH PRODUK (DARI TOMBOL '+' POJOK KANAN HEADER)
      =================================================================== */}
      <ModalUniversal
        visible={modalPilihProdukOpen}
        onClose={() => setModalPilihProdukOpen(false)}
        position="top"
        onScroll={handleScrollModalProduk}
        scrollEventThrottle={16}
        headerContent={
          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }}>
            Pilih Produk untuk Level Harga
          </Text>
        }
        subHeaderContent={
          <View style={[styles.searchBox, { backgroundColor: colors.background, borderColor: colors.border, marginTop: 4 }]}>
            <Search size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
            <TextInput
              style={[styles.searchInput, { color: colors.textMain }]}
              placeholder="Cari nama produk atau kode barcode..."
              placeholderTextColor={colors.textMuted}
              value={cariModalProduk}
              onChangeText={handleCariModalProduk}
            />
            {cariModalProduk.length > 0 && (
              <TouchableOpacity onPress={() => handleCariModalProduk('')}>
                <X size={14} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>
        }
        footerContent={
          <TouchableOpacity
            style={[styles.btnTutupModal, { backgroundColor: colors.border }]}
            onPress={() => setModalPilihProdukOpen(false)}
            activeOpacity={0.8}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMain }}>TUTUP</Text>
          </TouchableOpacity>
        }
      >
        <View style={{ width: '100%' }}>
          {loadingModalProduk ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 30 }} />
          ) : semuaProdukList.length === 0 ? (
            <View style={{ padding: 24, alignItems: 'center' }}>
              <Text style={{ fontSize: 11, color: colors.textMuted }}>Produk tidak ditemukan.</Text>
            </View>
          ) : (
            semuaProdukList.map((prod) => (
              <TouchableOpacity
                key={prod.id.toString()}
                style={[styles.itemPilihProduk, { borderBottomColor: colors.border + '60' }]}
                onPress={() => handleBukaFormLevel(prod)}
                activeOpacity={0.7}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textMain }}>
                    {prod.name}
                  </Text>
                  <Text style={{ fontSize: 10.5, color: colors.textMuted, marginTop: 2 }}>
                    {prod.code || '-'} • Modal: Rp {(prod.base_price || 0).toLocaleString('id-ID')}
                  </Text>
                </View>
                <Text style={{ fontSize: 12.5, fontWeight: '800', color: colors.primary }}>
                  Rp {(prod.selling_price || 0).toLocaleString('id-ID')}
                </Text>
              </TouchableOpacity>
            ))
          )}

          {loadingMoreModalProduk && (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 10 }} />
          )}
        </View>
      </ModalUniversal>

      {/* ===================================================================
          MODAL 2: DETAIL PRODUK (NAMA, HARGA DASAR, HARGA JUAL) + FORM LEVEL
      =================================================================== */}
      <ModalUniversal
        visible={modalLevelOpen}
        onClose={() => setModalLevelOpen(false)}
        position="center"
        scrollable={true}
        headerContent={
          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }}>
            Detail Produk & Level Harga
          </Text>
        }
        footerContent={
          <TouchableOpacity
            style={[styles.btnTutupModal, { backgroundColor: colors.border }]}
            onPress={() => setModalLevelOpen(false)}
            activeOpacity={0.8}
          >
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMain }}>TUTUP</Text>
          </TouchableOpacity>
        }
      >
        <View style={styles.modalContent}>
          {/* DETAIL PRODUK: NAMA, HARGA DASAR, HARGA JUAL */}
          <View style={[styles.detailProdukCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLbl, { color: colors.textMuted }]}>Nama Produk</Text>
              <Text style={[styles.detailVal, { color: colors.textMain }]} numberOfLines={2}>
                {produkAktif?.name}
              </Text>
            </View>

            <View style={[styles.detailDivider, { backgroundColor: colors.border }]} />

            <View style={styles.detailDualRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.detailLbl, { color: colors.textMuted }]}>Harga Dasar (Modal)</Text>
                <Text style={[styles.detailPriceVal, { color: colors.textMain }]}>
                  Rp {(produkAktif?.base_price || 0).toLocaleString('id-ID')}
                </Text>
              </View>

              <View style={{ flex: 1, alignItems: 'flex-end' }}>
                <Text style={[styles.detailLbl, { color: colors.textMuted }]}>Harga Jual Normal</Text>
                <Text style={[styles.detailPriceVal, { color: colors.primary }]}>
                  Rp {(produkAktif?.selling_price || 0).toLocaleString('id-ID')}
                </Text>
              </View>
            </View>
          </View>

          {/* FORM INPUT NAMA LEVEL & HARGA */}
          <View style={[styles.formCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={[styles.sectionLabel, { color: colors.textMain }]}>
              {editingLevelId ? 'Edit Level Harga' : 'Isi Level Harga Baru'}
            </Text>

            <TextInput
              style={[styles.inputField, { color: colors.textMain, borderColor: colors.border, backgroundColor: colors.card }]}
              placeholder="Nama Level (Misal: Grosir, Reseller, Partai)"
              placeholderTextColor={colors.textMuted}
              value={inputNamaLevel}
              onChangeText={setInputNamaLevel}
              maxLength={50}
            />

            <TextInput
              style={[styles.inputField, { color: colors.textMain, borderColor: colors.border, backgroundColor: colors.card, marginTop: 8 }]}
              placeholder="Harga Level (Rp)"
              placeholderTextColor={colors.textMuted}
              keyboardType="number-pad"
              value={inputHargaLevel}
              onChangeText={(txt) => setInputHargaLevel(formatRibuan(txt))}
            />

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              {editingLevelId !== null && (
                <TouchableOpacity
                  style={[styles.btnForm, { backgroundColor: colors.border }]}
                  onPress={resetFormLevel}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMain }}>BATAL</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.btnForm, { backgroundColor: colors.primary, flex: 2 }]}
                onPress={handleSimpanLevel}
                disabled={savingLevel}
                activeOpacity={0.8}
              >
                {savingLevel ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    {editingLevelId ? (
                      <Check size={14} color="#ffffff" style={{ marginRight: 5 }} />
                    ) : (
                      <Plus size={14} color="#ffffff" style={{ marginRight: 5 }} />
                    )}
                    <Text style={{ fontSize: 11, fontWeight: '800', color: '#ffffff' }}>
                      {editingLevelId ? 'SIMPAN PERUBAHAN' : 'SIMPAN LEVEL'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* DAFTAR LEVEL HARGA TERDAFTAR PADA PRODUK INI */}
          <Text style={[styles.sectionLabel, { color: colors.textMain, marginTop: 14, marginBottom: 6 }]}>
            Daftar Level Harga Tersimpan ({listLevel.length})
          </Text>

          {loadingLevel ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 16 }} />
          ) : listLevel.length === 0 ? (
            <View style={[styles.emptyLevelBox, { borderColor: colors.border }]}>
              <Text style={{ fontSize: 11, color: colors.textMuted, textAlign: 'center' }}>
                Belum ada level harga tersimpan untuk produk ini.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 6 }}>
              {listLevel.map((lvl) => (
                <View
                  key={lvl.id}
                  style={[
                    styles.levelRowCard,
                    {
                      backgroundColor: colors.card,
                      borderColor: editingLevelId === lvl.id ? colors.primary : colors.border
                    }
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textMain }}>
                      {lvl.level_name}
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary, marginTop: 2 }}>
                      Rp {lvl.price.toLocaleString('id-ID')}
                    </Text>
                  </View>

                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <TouchableOpacity
                      style={[styles.iconActionBtn, { backgroundColor: colors.primary + '15' }]}
                      onPress={() => handleMulaiEditLevel(lvl)}
                    >
                      <Edit3 size={14} color={colors.primary} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.iconActionBtn, { backgroundColor: '#fee2e2' }]}
                      onPress={() => handleHapusLevel(lvl)}
                    >
                      <Trash2 size={14} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ModalUniversal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  searchBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, height: 36 },
  searchInput: { flex: 1, fontSize: 12, fontWeight: '500', paddingVertical: 0 },

  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 28 },
  listContainer: { paddingHorizontal: 14, paddingBottom: 20 },

  cardProduk: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  colKiri: { flex: 1, paddingRight: 10 },
  txtNamaProduk: { fontSize: 13, fontWeight: '800' },
  txtSubProduk: { fontSize: 11, fontWeight: '600', marginTop: 3 },

  badgeLevelCount: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 9,
    paddingVertical: 5
  },
  txtBadgeCount: { fontSize: 11, fontWeight: '800' },

  itemPilihProduk: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 2,
    borderBottomWidth: StyleSheet.hairlineWidth
  },

  modalContent: { width: '100%', paddingVertical: 4 },
  detailProdukCard: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 12
  },
  detailRow: { marginBottom: 6 },
  detailLbl: { fontSize: 10, fontWeight: '600' },
  detailVal: { fontSize: 13, fontWeight: '800', marginTop: 2 },
  detailDivider: { height: StyleSheet.hairlineWidth, marginVertical: 6 },
  detailDualRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailPriceVal: { fontSize: 12.5, fontWeight: '800', marginTop: 2 },

  formCard: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10
  },
  sectionLabel: { fontSize: 11, fontWeight: '800', marginBottom: 6 },
  inputField: {
    height: 38,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    fontSize: 12,
    fontWeight: '600'
  },
  btnForm: {
    flex: 1,
    flexDirection: 'row',
    height: 36,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center'
  },
  emptyLevelBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center'
  },
  levelRowCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  iconActionBtn: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center'
  },
  btnTutupModal: {
    width: '100%',
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center'
  }
});