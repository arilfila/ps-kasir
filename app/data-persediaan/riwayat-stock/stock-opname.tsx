import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as SecureStore from 'expo-secure-store';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CheckCircle2,
  Delete,
  Folder,
  FolderX,
  History,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';
import { headerStore } from '../../../src/services/headerStore';
import { useTokoTheme } from '../../../src/styles/theme';
import ModalKategori from '../../transaksi-produk/penjualan/ModalKategori';

const STORAGE_OK_IDS_KEY = 'stock_opname_ok_product_ids_v1';

interface ProdukOpname {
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

interface ItemLogRiwayat {
  id: number;
  type: string;
  created_at: string;
  user_name: string;
  qty: number;
  description: string;
}

const formatTanggalISO = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const bacaOkIdsDariStore = async (): Promise<number[]> => {
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_OK_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((id) => Number(id))
      .filter((id) => Number.isInteger(id) && id > 0);
  } catch (e) {
    console.error('Gagal membaca daftar OK stok dari SecureStore:', e);
    return [];
  }
};

const simpanOkIdsKeStore = async (ids: number[]): Promise<void> => {
  try {
    const uniqueIds = Array.from(new Set(ids.filter((id) => Number.isInteger(id) && id > 0)));
    await SecureStore.setItemAsync(STORAGE_OK_IDS_KEY, JSON.stringify(uniqueIds));
  } catch (e) {
    console.error('Gagal menyimpan daftar OK stok ke SecureStore:', e);
  }
};

const hapusOkIdsDariStore = async (): Promise<void> => {
  try {
    await SecureStore.deleteItemAsync(STORAGE_OK_IDS_KEY);
  } catch (e) {
    console.error('Gagal menghapus daftar OK stok dari SecureStore:', e);
  }
};

export default function StockOpnameScreen() {
  const { colors, isDark } = useTokoTheme();

  // Data produk & paginasi
  const [produkList, setProdukList] = useState<ProdukOpname[]>([]);
  const [loadingAwal, setLoadingAwal] = useState<boolean>(true);
  const [loadingLebihBanyak, setLoadingLebihBanyak] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [halamanAktif, setHalamanAktif] = useState<number>(1);
  const [sudahHalamanTerakhir, setSudahHalamanTerakhir] = useState<boolean>(false);

  // Daftar ID produk yang sudah di-OK (sumber kebenaran di SecureStore)
  const [okProductIds, setOkProductIds] = useState<number[]>([]);
  const [okLoaded, setOkLoaded] = useState<boolean>(false);

  // Filter kategori & pencarian
  const [cariQuery, setCariQuery] = useState<string>('');
  const [kategoriTerpilihId, setKategoriTerpilihId] = useState<number | null>(null);
  const [kategoriTerpilihNama, setKategoriTerpilihNama] = useState<string>('');
  const [modalKategoriVisible, setModalKategoriVisible] = useState<boolean>(false);

  // Modal aksi item, set stok, dan riwayat stok
  const [produkTerpilih, setProdukTerpilih] = useState<ProdukOpname | null>(null);
  const [modalAksiVisible, setModalAksiVisible] = useState<boolean>(false);

  const [modalSetStokVisible, setModalSetStokVisible] = useState<boolean>(false);
  const [stokRealInput, setStokRealInput] = useState<string>('');
  const [catatanOpname, setCatatanOpname] = useState<string>('');
  const [tanggalOpnameStr, setTanggalOpnameStr] = useState<string>(formatTanggalISO(new Date()));
  const [dateValue, setDateValue] = useState<Date>(new Date());
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const [menyimpanOpname, setMenyimpanOpname] = useState<boolean>(false);

  const [modalRiwayatVisible, setModalRiwayatVisible] = useState<boolean>(false);
  const [logRiwayatList, setLogRiwayatList] = useState<ItemLogRiwayat[]>([]);
  const [loadingRiwayat, setLoadingRiwayat] = useState<boolean>(false);

  const delayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRealRef = useRef<TextInput>(null);

  // Muat daftar OK persisten saat halaman dibuka
  useEffect(() => {
    let aktif = true;
    (async () => {
      const tersimpan = await bacaOkIdsDariStore();
      if (aktif) {
        setOkProductIds(tersimpan);
        setOkLoaded(true);
      }
    })();
    return () => {
      aktif = false;
    };
  }, []);

  const muatProdukOpname = useCallback(
    async (
      pageTarget: number,
      searchQuery: string,
      catId: number | null,
      isRefresh = false
    ) => {
      if (pageTarget > 1 && sudahHalamanTerakhir && !isRefresh) return;

      if (isRefresh) setRefreshing(true);
      else if (pageTarget === 1) setLoadingAwal(true);
      else setLoadingLebihBanyak(true);

      try {
        const respon = await tembakAPI('/api/stok/data-stok.php', {
          action: 'get_products_stok',
          page: pageTarget,
          limit: 15,
          search: searchQuery,
          category_id: catId,
        });

        if (respon?.status === true && Array.isArray(respon.products)) {
          setProdukList((prev) =>
            pageTarget === 1 ? respon.products : [...prev, ...respon.products]
          );
          setHalamanAktif(respon.page || pageTarget);
          setSudahHalamanTerakhir(Boolean(respon.is_last));
        } else if (pageTarget === 1) {
          setProdukList([]);
        }
      } catch (e) {
        console.error('Gagal memuat produk stock opname:', e);
        if (pageTarget === 1) setProdukList([]);
      } finally {
        setLoadingAwal(false);
        setLoadingLebihBanyak(false);
        setRefreshing(false);
      }
    },
    [sudahHalamanTerakhir]
  );

  // Pull-to-refresh: hanya segarkan data dari server, TIDAK mereset daftar OK di SecureStore
  const handlePullToRefresh = useCallback(() => {
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatProdukOpname(1, cariQuery, kategoriTerpilihId, true);
  }, [cariQuery, kategoriTerpilihId, muatProdukOpname]);

  // Tombol Refresh di header: konfirmasi dulu sebelum reset daftar OK di SecureStore & reload penuh
  const handleRefreshHeader = useCallback(() => {
    Alert.alert(
      'Konfirmasi Refresh Data',
      'Memuat ulang semua produk akan menampilkan kembali produk yang sudah ditandai Cek OK Stok. Lanjutkan?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Refresh',
          onPress: async () => {
            await hapusOkIdsDariStore();
            setOkProductIds([]);
            setSudahHalamanTerakhir(false);
            setHalamanAktif(1);
            muatProdukOpname(1, cariQuery, kategoriTerpilihId, true);
          },
        },
      ]
    );
  }, [cariQuery, kategoriTerpilihId, muatProdukOpname]);

  useEffect(() => {
    headerStore.setWidgetKanan(
      <TouchableOpacity
        onPress={handleRefreshHeader}
        style={{
          padding: 6,
          backgroundColor: isDark ? '#2a2a2a' : '#f1f5f9',
          borderRadius: 6,
        }}
        activeOpacity={0.7}
      >
        <RefreshCw size={18} color={colors.primary} strokeWidth={2.5} />
      </TouchableOpacity>
    );
    return () => headerStore.setWidgetKanan(null);
  }, [handleRefreshHeader, isDark, colors.primary]);

  useEffect(() => {
    muatProdukOpname(1, '', null, false);
    return () => {
      if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    };
  }, [muatProdukOpname]);

  const handleCariTeks = (text: string) => {
    setCariQuery(text);
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    delayTimerRef.current = setTimeout(() => {
      setSudahHalamanTerakhir(false);
      setHalamanAktif(1);
      muatProdukOpname(1, text, kategoriTerpilihId, false);
    }, 350);
  };

  const handleHapusCari = () => {
    setCariQuery('');
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatProdukOpname(1, '', kategoriTerpilihId, false);
  };

  const handlePilihKategori = (id: number, name: string) => {
    setKategoriTerpilihId(id);
    setKategoriTerpilihNama(name);
    setModalKategoriVisible(false);
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatProdukOpname(1, cariQuery, id, false);
  };

  const handleResetKategori = () => {
    setKategoriTerpilihId(null);
    setKategoriTerpilihNama('');
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatProdukOpname(1, cariQuery, null, false);
  };

  const handleKlikProduk = (item: ProdukOpname) => {
    setProdukTerpilih(item);
    setModalAksiVisible(true);
  };

  const handleBukaSetStok = () => {
    if (!produkTerpilih) return;
    const sekarang = new Date();
    setDateValue(sekarang);
    setTanggalOpnameStr(formatTanggalISO(sekarang));
    setStokRealInput(String(produkTerpilih.stok_saat_ini ?? 0));
    setCatatanOpname('');
    setModalAksiVisible(false);
    setModalSetStokVisible(true);

    setTimeout(() => {
      inputRealRef.current?.focus();
    }, 250);
  };

  const handleCekOkStok = async () => {
    if (!produkTerpilih) return;
    const targetId = Number(produkTerpilih.id);

    const terbaru = await bacaOkIdsDariStore();
    const gabungan = terbaru.includes(targetId) ? terbaru : [...terbaru, targetId];
    await simpanOkIdsKeStore(gabungan);

    setOkProductIds(gabungan);
    setModalAksiVisible(false);
    setProdukTerpilih(null);
  };

  const handleBukaRiwayatPopUp = async () => {
    if (!produkTerpilih) return;
    setModalAksiVisible(false);
    setModalRiwayatVisible(true);
    setLoadingRiwayat(true);
    setLogRiwayatList([]);

    try {
      const respon = await tembakAPI('/api/stok/get-riwayat-stok.php', {
        product_id: produkTerpilih.id,
        page: 1,
      });
      if (respon?.status === true && Array.isArray(respon.history)) {
        setLogRiwayatList(respon.history);
      }
    } catch (e) {
      console.error('Gagal memuat riwayat stok modal:', e);
    } finally {
      setLoadingRiwayat(false);
    }
  };

  const handleDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (event.type === 'set' && selectedDate) {
      setDateValue(selectedDate);
      setTanggalOpnameStr(formatTanggalISO(selectedDate));
    }
  };

  const selisihEstimasi = useMemo(() => {
    if (!produkTerpilih) return 0;
    const angkaReal = parseInt(stokRealInput, 10);
    if (Number.isNaN(angkaReal)) return 0;
    return angkaReal - Number(produkTerpilih.stok_saat_ini || 0);
  }, [produkTerpilih, stokRealInput]);

  const handleSimpanSetStok = async () => {
    if (!produkTerpilih || menyimpanOpname) return;
    const angkaReal = parseInt(stokRealInput, 10);

    if (Number.isNaN(angkaReal) || angkaReal < 0) {
      Alert.alert('Input Tidak Valid', 'Masukkan nilai stok real (0 atau lebih).');
      return;
    }

    setMenyimpanOpname(true);
    try {
      const respon = await tembakAPI('/api/stok/stock-opname.php', {
        action: 'set_real_stock',
        product_id: produkTerpilih.id,
        real_stock: angkaReal,
        custom_date: tanggalOpnameStr,
        note: catatanOpname.trim(),
      });

      if (respon?.status === true) {
        Alert.alert('Berhasil', respon.message || 'Stok opname berhasil disimpan.');
        setModalSetStokVisible(false);
        setSudahHalamanTerakhir(false);
        setHalamanAktif(1);
        muatProdukOpname(1, cariQuery, kategoriTerpilihId, false);
      } else {
        Alert.alert('Gagal', respon?.message || 'Gagal memperbarui stok opname.');
      }
    } catch (e) {
      Alert.alert('Kesalahan Jaringan', 'Gagal terhubung ke server.');
    } finally {
      setMenyimpanOpname(false);
    }
  };

  const daftarTampil = useMemo(() => {
    if (!okLoaded) return [];
    const okSet = new Set(okProductIds);
    return produkList.filter((item) => !okSet.has(Number(item.id)));
  }, [produkList, okProductIds, okLoaded]);

  // Jika halaman aktif terfilter habis karena item di-OK, otomatis tarik halaman berikutnya bila masih ada
  useEffect(() => {
    if (
      okLoaded &&
      !loadingAwal &&
      !loadingLebihBanyak &&
      !sudahHalamanTerakhir &&
      produkList.length > 0 &&
      daftarTampil.length === 0
    ) {
      muatProdukOpname(halamanAktif + 1, cariQuery, kategoriTerpilihId, false);
    }
  }, [
    okLoaded,
    loadingAwal,
    loadingLebihBanyak,
    sudahHalamanTerakhir,
    produkList.length,
    daftarTampil.length,
    halamanAktif,
    cariQuery,
    kategoriTerpilihId,
    muatProdukOpname,
  ]);

  const renderItemProduk = ({ item }: { item: ProdukOpname }) => {
    return (
      <TouchableOpacity
        style={[
          styles.itemCard,
          { backgroundColor: colors.card, borderBottomColor: colors.border },
        ]}
        onPress={() => handleKlikProduk(item)}
        activeOpacity={0.7}
      >
        <View style={styles.sisiKiri}>
          <Text style={[styles.txtNama, { color: colors.textMain }]} numberOfLines={1}>
            {item.name?.toUpperCase()}
          </Text>
          <Text style={[styles.txtKode, { color: colors.textMuted }]}>
            Kode: {item.code || '-'}
          </Text>
          <Text style={[styles.txtSatuan, { color: colors.textMuted }]}>
            Satuan: {item.unit ? item.unit.toUpperCase() : 'PCS'}
          </Text>
        </View>

        <View style={styles.sisiKanan}>
          <Text style={styles.txtMasuk}>+{item.total_stok_masuk || 0}</Text>
          <Text style={styles.txtKeluar}>-{item.total_stok_keluar || 0}</Text>
          <Text style={styles.txtReal}>{item.stok_saat_ini ?? 0}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* FILTER KATEGORI & SEARCH BAR */}
      <View style={styles.topFilterWrap}>
        {kategoriTerpilihId ? (
          <View
            style={[
              styles.kategoriAktifBar,
              { backgroundColor: colors.primary + '15', borderColor: colors.primary },
            ]}
          >
            <TouchableOpacity
              style={styles.kategoriAktifClick}
              onPress={() => setModalKategoriVisible(true)}
            >
              <Folder size={14} color={colors.primary} style={{ marginRight: 6 }} />
              <Text
                style={[styles.txtKategoriAktif, { color: colors.primary }]}
                numberOfLines={1}
              >
                Kategori: {kategoriTerpilihNama.toUpperCase()}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.btnResetKategori} onPress={handleResetKategori}>
              <FolderX size={15} color="#ef4444" />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            style={[
              styles.kategoriPolosBtn,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            onPress={() => setModalKategoriVisible(true)}
            activeOpacity={0.75}
          >
            <SlidersHorizontal size={14} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={[styles.txtKategoriPolos, { color: colors.textMain }]}>
              Pilih Kategori
            </Text>
          </TouchableOpacity>
        )}

        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Search size={15} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchInput, { color: colors.textMain }]}
            placeholder="Cari nama atau kode produk..."
            placeholderTextColor={colors.textMuted}
            value={cariQuery}
            onChangeText={handleCariTeks}
          />
          {cariQuery.length > 0 && (
            <TouchableOpacity onPress={handleHapusCari} style={{ padding: 4 }}>
              <Delete size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* LIST PRODUK STOCK OPNAME */}
      {loadingAwal || !okLoaded ? (
        <View style={styles.centerFlex}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : daftarTampil.length === 0 ? (
        <View style={styles.centerFlex}>
          <AlertCircle size={38} color={colors.textMuted} style={{ marginBottom: 8 }} />
          <Text style={[styles.txtKosong, { color: colors.textMuted }]}>
            {okProductIds.length > 0
              ? 'Produk yang belum di-OK pada filter ini kosong. Tekan tombol Refresh di header untuk memunculkan ulang produk yang sudah di-OK.'
              : 'Data produk tidak ditemukan.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={daftarTampil}
          keyExtractor={(item, idx) => `${item.id}-${idx}`}
          renderItem={renderItemProduk}
          contentContainerStyle={styles.listContent}
          refreshing={refreshing}
          onRefresh={handlePullToRefresh}
          onEndReached={() =>
            !loadingLebihBanyak &&
            !sudahHalamanTerakhir &&
            muatProdukOpname(halamanAktif + 1, cariQuery, kategoriTerpilihId, false)
          }
          onEndReachedThreshold={0.35}
          ListFooterComponent={() =>
            loadingLebihBanyak ? (
              <ActivityIndicator size="small" color={colors.primary} style={{ padding: 14 }} />
            ) : null
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* MODAL AKSI SAAT PRODUK DIKLIK */}
      <ModalUniversal
        visible={modalAksiVisible}
        onClose={() => setModalAksiVisible(false)}
        position="bottom"
        scrollable={false}
        headerContent={
          <View>
            <Text style={[styles.aksiSubTitle, { color: colors.textMuted }]}>
              STOK REAL SAAT INI: {produkTerpilih?.stok_saat_ini ?? 0}{' '}
              {produkTerpilih?.unit?.toUpperCase() || 'PCS'}
            </Text>
            <Text style={[styles.aksiTitle, { color: colors.textMain }]} numberOfLines={1}>
              {produkTerpilih?.name?.toUpperCase()}
            </Text>
          </View>
        }
      >
        <View style={styles.aksiWrap}>
          <TouchableOpacity
            style={[styles.btnAksi, { backgroundColor: colors.primary }]}
            onPress={handleBukaSetStok}
            activeOpacity={0.8}
          >
            <Text style={styles.txtBtnAksi}>SET STOK</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnAksi, { backgroundColor: '#16a34a' }]}
            onPress={handleCekOkStok}
            activeOpacity={0.8}
          >
            <CheckCircle2 size={15} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={styles.txtBtnAksi}>CEK OK STOK</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnAksi, { backgroundColor: '#eab308' }]}
            onPress={handleBukaRiwayatPopUp}
            activeOpacity={0.8}
          >
            <History size={15} color="#ffffff" style={{ marginRight: 6 }} />
            <Text style={styles.txtBtnAksi}>RIWAYAT STOK</Text>
          </TouchableOpacity>
        </View>
      </ModalUniversal>

      {/* MODAL SET STOK REAL */}
      <ModalUniversal
        visible={modalSetStokVisible}
        onClose={() => setModalSetStokVisible(false)}
        position="center"
        headerContent={
          <Text style={[styles.modalTitle, { color: colors.textMain }]}>SET STOK REAL</Text>
        }
        footerContent={
          <View style={styles.footerRow}>
            <TouchableOpacity
              style={[styles.btnFooter, { backgroundColor: colors.border }]}
              onPress={() => setModalSetStokVisible(false)}
              disabled={menyimpanOpname}
            >
              <Text style={[styles.txtFooterBatal, { color: colors.textMain }]}>BATAL</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btnFooter, { backgroundColor: colors.primary }]}
              onPress={handleSimpanSetStok}
              disabled={menyimpanOpname}
            >
              {menyimpanOpname ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.txtFooterSimpan}>SIMPAN</Text>
              )}
            </TouchableOpacity>
          </View>
        }
      >
        <View style={styles.formBody}>
          <View
            style={[
              styles.infoProdukBox,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.infoNama, { color: colors.textMain }]}>
              {produkTerpilih?.name?.toUpperCase()}
            </Text>
            <Text style={[styles.infoStokSistem, { color: colors.textMuted }]}>
              Stok Sistem Saat Ini: {produkTerpilih?.stok_saat_ini ?? 0}{' '}
              {produkTerpilih?.unit?.toUpperCase() || 'PCS'}
            </Text>
          </View>

          <View>
            <Text style={[styles.label, { color: colors.textMuted }]}>Tanggal Opname</Text>
            <TouchableOpacity
              style={[
                styles.inputBox,
                styles.dateBtn,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
              onPress={() => setShowDatePicker(true)}
            >
              <CalendarIcon size={15} color={colors.textMuted} style={{ marginRight: 8 }} />
              <Text style={[styles.txtDate, { color: colors.textMain }]}>{tanggalOpnameStr}</Text>
            </TouchableOpacity>
          </View>

          {showDatePicker && (
            <DateTimePicker
              value={dateValue}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={handleDateChange}
            />
          )}

          <View>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              Stok Real (Hasil Hitung Fisik)
            </Text>
            <TextInput
              ref={inputRealRef}
              style={[
                styles.inputBox,
                {
                  color: colors.textMain,
                  borderColor: colors.primary,
                  backgroundColor: colors.background,
                },
              ]}
              keyboardType="numeric"
              placeholder="Masukkan stok real..."
              placeholderTextColor={colors.textMuted}
              value={stokRealInput}
              onChangeText={(val) => setStokRealInput(val.replace(/[^0-9]/g, ''))}
            />
            <Text
              style={[
                styles.txtSelisih,
                {
                  color:
                    selisihEstimasi > 0
                      ? '#16a34a'
                      : selisihEstimasi < 0
                      ? '#dc2626'
                      : colors.textMuted,
                },
              ]}
            >
              Selisih Otomatis:{' '}
              {selisihEstimasi > 0 ? `+${selisihEstimasi}` : selisihEstimasi}{' '}
              {produkTerpilih?.unit?.toUpperCase() || 'PCS'}
            </Text>
          </View>

          <View>
            <Text style={[styles.label, { color: colors.textMuted }]}>Catatan (Opsional)</Text>
            <TextInput
              style={[
                styles.inputBox,
                {
                  color: colors.textMain,
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
              placeholder="Contoh: Selisih fisik rak depan..."
              placeholderTextColor={colors.textMuted}
              value={catatanOpname}
              onChangeText={setCatatanOpname}
            />
          </View>
        </View>
      </ModalUniversal>

      {/* POP-UP MODAL RIWAYAT STOK */}
      <ModalUniversal
        visible={modalRiwayatVisible}
        onClose={() => setModalRiwayatVisible(false)}
        position="center"
        scrollable={false}
        headerContent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <History size={16} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={[styles.modalTitle, { color: colors.textMain }]} numberOfLines={1}>
              RIWAYAT STOK: {produkTerpilih?.name?.toUpperCase()}
            </Text>
          </View>
        }
      >
        <View style={{ width: '100%', height: 340 }}>
          {loadingRiwayat ? (
            <View style={styles.centerFlex}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : logRiwayatList.length === 0 ? (
            <View style={styles.centerFlex}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                Belum ada riwayat stok untuk produk ini.
              </Text>
            </View>
          ) : (
            <FlatList
              data={logRiwayatList}
              keyExtractor={(row) => row.id.toString()}
              showsVerticalScrollIndicator={false}
              renderItem={({ item: log }) => {
                const positif = log.qty > 0;
                return (
                  <View style={[styles.logRow, { borderBottomColor: colors.border }]}>
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text style={[styles.logType, { color: colors.primary }]}>
                        {(log.type || 'STOK').toUpperCase()}
                      </Text>
                      <Text style={[styles.logMeta, { color: colors.textMuted }]}>
                        {log.created_at} • {log.user_name || 'Sistem'}
                      </Text>
                      {log.description ? (
                        <Text style={[styles.logDesc, { color: colors.textMuted }]} numberOfLines={2}>
                          {log.description}
                        </Text>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.logQty,
                        { color: positif ? '#16a34a' : '#dc2626' },
                      ]}
                    >
                      {positif ? `+${log.qty}` : log.qty}
                    </Text>
                  </View>
                );
              }}
            />
          )}
        </View>
      </ModalUniversal>

      {/* MODAL KATEGORI */}
      <ModalKategori
        visible={modalKategoriVisible}
        onClose={() => setModalKategoriVisible(false)}
        colors={colors}
        currentId={kategoriTerpilihId}
        onPilihKategori={handlePilihKategori}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topFilterWrap: { paddingHorizontal: 14, paddingTop: 12, paddingBottom: 6, gap: 8 },
  kategoriPolosBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  txtKategoriPolos: { fontSize: 12, fontWeight: '700' },
  kategoriAktifBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    paddingLeft: 12,
  },
  kategoriAktifClick: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingVertical: 9 },
  txtKategoriAktif: { fontSize: 12, fontWeight: '800', flex: 1 },
  btnResetKategori: { paddingHorizontal: 12, paddingVertical: 9 },

  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, height: 36, fontSize: 12, fontWeight: '500' },

  centerFlex: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  txtKosong: { fontSize: 12, fontWeight: '600', textAlign: 'center', lineHeight: 18 },
  listContent: { paddingHorizontal: 14, paddingBottom: 16 },

  itemCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sisiKiri: { flex: 1, paddingRight: 12 },
  txtNama: { fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  txtKode: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  txtSatuan: { fontSize: 11, fontWeight: '500', marginTop: 1 },

  sisiKanan: { alignItems: 'flex-end', justifyContent: 'center', minWidth: 68 },
  txtMasuk: { fontSize: 11, fontWeight: '700', color: '#16a34a' },
  txtKeluar: { fontSize: 11, fontWeight: '700', color: '#dc2626', marginTop: 1 },
  txtReal: { fontSize: 15, fontWeight: '900', color: '#2563eb', marginTop: 2 },

  aksiSubTitle: { fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  aksiTitle: { fontSize: 13, fontWeight: '800', marginTop: 2 },
  aksiWrap: { width: '100%', gap: 8, paddingVertical: 6 },
  btnAksi: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
  },
  txtBtnAksi: { color: '#ffffff', fontSize: 12, fontWeight: '800', letterSpacing: 0.3 },

  modalTitle: { fontSize: 13, fontWeight: '800', flex: 1 },
  formBody: { width: '100%', gap: 10 },
  infoProdukBox: { padding: 10, borderRadius: 8, borderWidth: 1 },
  infoNama: { fontSize: 12, fontWeight: '800' },
  infoStokSistem: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  label: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  inputBox: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    fontWeight: '600',
  },
  dateBtn: { flexDirection: 'row', alignItems: 'center' },
  txtDate: { fontSize: 12, fontWeight: '700' },
  txtSelisih: { fontSize: 11, fontWeight: '800', marginTop: 4 },

  footerRow: { flexDirection: 'row', gap: 10, width: '100%' },
  btnFooter: { flex: 1, paddingVertical: 10, borderRadius: 6, alignItems: 'center' },
  txtFooterBatal: { fontSize: 11, fontWeight: '700' },
  txtFooterSimpan: { fontSize: 11, fontWeight: '800', color: '#ffffff' },

  logRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  logType: { fontSize: 12, fontWeight: '800' },
  logMeta: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  logDesc: { fontSize: 10, marginTop: 2 },
  logQty: { fontSize: 15, fontWeight: '900' },
});