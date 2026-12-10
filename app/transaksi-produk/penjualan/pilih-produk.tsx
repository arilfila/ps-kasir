// app/transaksi-produk/penjualan/components/pilih-produk.tsx
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';
import { Search, Folder, FolderX, Delete } from 'lucide-react-native';
import ModalKategori from './ModalKategori'; 
import ModalQty from './modal-qty'; 

interface PilihProdukModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  customerId?: number | null; 
  onPilihProduk: (produk: Produk & { hargaKustom?: number; catatanItem?: string }, qty: number) => void;
}

interface Produk {
  id: number;
  code: string;
  name: string;
  unit: string;
  selling_price: string;
  stock: number;
}
const ItemProdukRow = React.memo(({ item, colors, onPress }: { item: Produk; colors: any; onPress: (item: Produk) => void }) => (
  <TouchableOpacity
    style={[styles.itemProduk, { borderBottomColor: colors.border + '40' }]}
    onPress={() => onPress(item)}
    activeOpacity={0.7}
  >
    <View style={styles.sisiKiri}>
      <Text style={[styles.namaProduk, { color: colors.textMain }]}>
        {item.name}
      </Text>
      <Text
        style={[
          styles.stokProduk,
          {
            color: item.stock <= 0
              ? '#ef4444'
              : item.stock <= 5
              ? '#eab308'
              : colors.textMuted
          }
        ]}
      >
        {item.stock <= 5
          ? `⚠️ ${item.stock} ${item.unit || 'pcs'}`
          : `${item.stock} ${item.unit || 'pcs'}`}
      </Text>
    </View>

    <View style={styles.sisiKanan}>
      <Text style={[styles.hargaJual, { color: colors.primary }]}>
        {parseFloat(item.selling_price).toLocaleString('id-ID')}
      </Text>
    </View>
  </TouchableOpacity>
));
export default function PilihProdukModal({
  visible,
  onClose,
  colors,
  customerId, 
  onPilihProduk
}: PilihProdukModalProps) {
  const [produkList, setProdukList] = useState<Produk[]>([]);
  const [cariQuery, setCariQuery] = useState('');
  const [loading, setLoading] = useState(false);
  // 🔍 Letakkan di bawah fungsi handleCariTeks (sekitar baris 110):
  const handleTekanProduk = React.useCallback((item: Produk) => {
    setProdukTerpilih(item);
    setModalQtyVisible(true);
  }, []);
  const handleHapusCari = () => {
    setCariQuery('');
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    setPage(1);
    setIsLast(false);
    ambilProduk(1, '', kategoriTerpilihId);
    inputRef.current?.focus(); // FOKUSKAN KEMBALI INPUTAN
  };
  
  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [kategoriTerpilihId, setKategoriTerpilihId] = useState<number | null>(null);
  const [kategoriTerpilihNama, setKategoriTerpilihNama] = useState<string>('');
  const [modalKategoriVisible, setModalKategoriVisible] = useState(false);

  const [produkTerpilih, setProdukTerpilih] = useState<Produk | null>(null);
  const [modalQtyVisible, setModalQtyVisible] = useState(false);

  const delayTimerRef = useRef<any>(null);
  const inputRef = useRef<TextInput>(null); 

  // 🌟 FUNGSIONALITAS PINTAR: TARIK DATA DARI SERVER
  const ambilProduk = async (pageNumber: number, queryPencarian: string, catId: number | null, loadMore = false) => {
    if (pageNumber === 1 && !loadMore) setLoading(true);
    else if (loadMore) setLoadingMore(true);

    try {
      const respon = await tembakAPI('/api/penjualan/get-produk.php', { 
        page: pageNumber,
        search: queryPencarian,
        category_id: catId
      });

      if (respon?.status === true && Array.isArray(respon.products)) {
        const dataBaru = respon.products;

        setProdukList(prev => loadMore ? [...prev, ...dataBaru] : dataBaru);
        setIsLast(respon.is_last);
        setPage(respon.page);
      }
    } catch (e) {
      console.error("Gagal mengambil produk dari VPS:", e);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (visible) {
      setCariQuery('');
      setKategoriTerpilihId(null);       // 🌟 RESET KE DEFAULT (SEMUA KATEGORI) SAAT PERTAMA DIBUKA
      setKategoriTerpilihNama('');     // 🌟 RESET NAMA KATEGORI
      setProdukTerpilih(null);
      setPage(1);
      setIsLast(false);

      // Ambil produk dengan kategori default (null)
      ambilProduk(1, '', null);

      setTimeout(() => {
        inputRef.current?.focus();
      }, 350);
    }

    return () => {
      if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    };
  }, [visible]);
  
  const handleCariTeks = (text: string) => {
    setCariQuery(text);
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    delayTimerRef.current = setTimeout(() => {
      setPage(1);
      setIsLast(false);
      ambilProduk(1, text, kategoriTerpilihId);
    }, 400); 
  };

  const handlePilihKategoriFilter = (id: number, name: string) => {
    setKategoriTerpilihId(id);
    setKategoriTerpilihNama(name);
    setPage(1);
    setIsLast(false);
    ambilProduk(1, cariQuery, id);
  };

  const handleHapusFilterKategori = () => {
    setKategoriTerpilihId(null);
    setKategoriTerpilihNama('');
    setPage(1);
    setIsLast(false);
    ambilProduk(1, cariQuery, null);
  };

  const handleScrollModal = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const isMendekatiBawah = layoutMeasurement.height + contentOffset.y >= contentSize.height - 100;

    if (isMendekatiBawah && !loading && !loadingMore && !isLast) {
      ambilProduk(page + 1, cariQuery, kategoriTerpilihId, true);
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
        <Text style={[styles.modalHeaderTitle, { color: colors.textMain }]}>
          Pilih Produk
        </Text>
      }
      subHeaderContent={
        <View style={styles.subHeaderContainer}>
          {/* 🔍 Cari bagian searchWrapper (sekitar baris 150): */}
<View style={[styles.searchWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}>
  <Search size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
  <TextInput
    ref={inputRef} 
    style={[styles.searchField, { color: colors.textMain }]}
    placeholder="Cari nama / kode..."
    placeholderTextColor={colors.textMuted}
    value={cariQuery}
    onChangeText={handleCariTeks}
  />

  {/* 🌟 TOMBOL HAPUS INPUTAN SEKALIGUS */}
  {cariQuery.length > 0 && (
    <TouchableOpacity 
      onPress={handleHapusCari}
      style={{ padding: 4 }}
      activeOpacity={0.7}
    >
      <Delete size={20} color={colors.textMuted} />
    </TouchableOpacity>
  )}
</View>

          <View style={{ marginTop: 6 }}>
            {kategoriTerpilihId ? (
              <View style={[styles.btnKategoriAktif, { backgroundColor: colors.primary + '15', borderColor: colors.primary }]}>
                <TouchableOpacity style={styles.btnKategoriAktifFlex} onPress={() => setModalKategoriVisible(true)}>
                  <Folder size={12} color={colors.primary} style={{ marginRight: 6 }} />
                  <Text style={[styles.txtKategoriAktif, { color: colors.primary }]} numberOfLines={1}>
                    Kategori: {kategoriTerpilihNama.toUpperCase()}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btnHapusFilter} onPress={handleHapusFilterKategori}>
                  <FolderX size={12} color="#ef4444" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity 
                style={[styles.btnPilihKategoriPolos, { backgroundColor: colors.primary + '15', borderColor: colors.primary }]}
                onPress={() => setModalKategoriVisible(true)}
                activeOpacity={0.7}
              >
                <Folder size={12} color={colors.primary} style={{ marginRight: 6 }} />
                <Text style={[styles.txtKategoriPolos, { color: colors.primary }]}>Semua Kategori (Filter)</Text>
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
           {produkList.map((item: Produk, index: number) => (
              <ItemProdukRow
                key={`${item.id}-${index}`}
                item={item}
                colors={colors}
                onPress={handleTekanProduk}
              />
            ))}

            {loadingMore && (
              <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 10 }} />
            )}

            {produkList.length === 0 && (
              <View style={{ padding: 20, alignItems: 'center' }}>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>Produk tidak ditemukan.</Text>
              </View>
            )}
          </View>
        )}
      </View>

      <ModalKategori
        visible={modalKategoriVisible}
        onClose={() => setModalKategoriVisible(false)}
        colors={colors}
        currentId={kategoriTerpilihId}
        onPilihKategori={handlePilihKategoriFilter}
      />

      <ModalQty
        visible={modalQtyVisible}
        onClose={() => setModalQtyVisible(false)}
        produk={produkTerpilih}
        customerId={customerId} 
        colors={colors}
        onSimpan={(qtyHasil, hargaKustomHasil, catatanHasil) => {
          if (produkTerpilih) {
            const hargaYangDipakai = hargaKustomHasil !== undefined 
              ? hargaKustomHasil 
              : parseFloat(produkTerpilih.selling_price);

            const produkFinal = {
              ...produkTerpilih,
              selling_price: hargaYangDipakai.toString(),
              hargaKustom: hargaKustomHasil,     
              catatanItem: catatanHasil      
            };

            onPilihProduk(produkFinal, qtyHasil); 
            setModalQtyVisible(false);
            setProdukTerpilih(null);

            // Hanya tarik ulang jika sebelumnya bar pencarian berisi teks
            if (cariQuery.trim() !== '') {
              setCariQuery('');
              setPage(1);
              setIsLast(false);
              ambilProduk(1, '', kategoriTerpilihId);
            }
            
            // Langsung fokuskan kembali ke bar pencarian agar siap scan/ketik barang berikutnya
            setTimeout(() => inputRef.current?.focus(), 100);
          }
        }}
        onHapus={() => console.log("Batal")}
      />
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  modalHeaderTitle: { fontSize: 13, fontWeight: '700', letterSpacing: 0.1 },
  subHeaderContainer: { width: '100%', marginTop: 2 },
  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10 },
  searchField: { flex: 1, paddingVertical: 5, fontSize: 12, fontWeight: '500', height: 32 },
  
  btnPilihKategoriPolos: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
  txtKategoriPolos: { fontSize: 11, fontWeight: '700' },
  btnKategoriAktif: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingLeft: 10 },
  btnKategoriAktifFlex: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingVertical: 6 },
  txtKategoriAktif: { fontSize: 11, fontWeight: '800', flex: 1 },
  btnHapusFilter: { paddingHorizontal: 10, paddingVertical: 6, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: 'rgba(0,0,0,0.1)' },
  
  listContainer: { marginTop: 4 },
  itemProduk: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 10, paddingHorizontal: 2, borderBottomWidth: StyleSheet.hairlineWidth },
  sisiKiri: { flex: 1, paddingRight: 8 },
  sisiKanan: { alignItems: 'flex-end', justifyContent: 'flex-start', paddingTop: 2 },
  namaProduk: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  stokProduk: { fontSize: 12, fontWeight: '800', marginTop: 3 },
  hargaJual: { fontSize: 13, fontWeight: '700' },
  btnTutupFooter: { width: '100%', paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  txtTutupFooter: { fontSize: 12, fontWeight: '600', letterSpacing: 0.2 },
});