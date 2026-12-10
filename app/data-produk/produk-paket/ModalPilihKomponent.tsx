// app/data-produk/produk-paket/ModalPilihKomponent.tsx
// Editor komponen berbentuk panel (bukan Modal penuh) agar form data paket bisa
// tampil mengambang di atasnya. Semua perubahan hanya di layar sampai tombol simpan.
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, FlatList, Modal, Platform, KeyboardAvoidingView, Alert, SafeAreaView, StatusBar } from 'react-native';
import { Search, Plus, Edit3, X, Trash2 } from 'lucide-react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';
import Toast from 'react-native-toast-message';

// Membaca komponen dari array atau string JSON (PDO mengembalikan kolom json sebagai string)
export const parseKomponen = (raw: any): any[] => {
  let v = raw;
  if (typeof v === 'string') {
    try { v = JSON.parse(v); } catch { return []; }
  }
  if (!Array.isArray(v)) return [];
  return v
    .map((c: any) => ({
      product_id: Number(c.product_id ?? c.id),
      name: c.name || c.product_name || 'Produk',
      base_price: Number(c.base_price ?? c.modal ?? 0),
      qty: Math.max(1, parseInt(String(c.qty ?? c.quantity ?? 1), 10) || 1),
    }))
    .filter((c) => c.product_id > 0);
};

export const normalisasiKomponen = (list: any[]) =>
  list.map((c) => ({ product_id: c.product_id, qty: c.qty }));

interface ModalPilihKomponenProps {
  visible: boolean;
  onTutup: () => void;        // parent yang mengecek perubahan belum disimpan
  onBukaForm: () => void;     // ikon pensil: buka form mengambang
  colors: any;
  paketData: any | null;
  komponen: any[];
  setKomponen: (v: any[]) => void;
  onSuksesSimpan: () => void;
  children?: React.ReactNode;
}

export default function ModalPilihKomponen({
  visible,
  onTutup,
  onBukaForm,
  colors,
  paketData,
  komponen,
  setKomponen,
  onSuksesSimpan,
  children
}: ModalPilihKomponenProps) {
  const [listProduk, setListProduk] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);
  const [loadingProduk, setLoadingProduk] = useState(false);
  const [search, setSearch] = useState('');

  const [modalCariVisible, setModalCariVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);

  const [modalQtyVisible, setModalQtyVisible] = useState(false);
  const [qtyInput, setQtyInput] = useState('1');
  const [editTargetIndex, setEditTargetIndex] = useState<number | null>(null);

  const [selectedKomponenIndex, setSelectedKomponenIndex] = useState<number | null>(null);
  const [modalAksiVisible, setModalAksiVisible] = useState(false);

  const [loadingSimpan, setLoadingSimpan] = useState(false);
  const debounceTimer = useRef<any>(null);
  const qtyRef = useRef<TextInput>(null);

  // Tutup sub-modal setiap kali editor dibuka
  useEffect(() => {
    if (visible) {
      setModalCariVisible(false);
      setModalQtyVisible(false);
      setModalAksiVisible(false);
      setSelectedProduct(null);
      setEditTargetIndex(null);
      setSelectedKomponenIndex(null);
    }
  }, [visible]);

  // Fokus ke input qty setelah modal tampil, sehingga keyboard langsung muncul
  useEffect(() => {
    if (!modalQtyVisible) return;
    const t = setTimeout(() => qtyRef.current?.focus(), 350);
    return () => clearTimeout(t);
  }, [modalQtyVisible]);

  const totalModal = komponen.reduce((sum, c) => sum + Number(c.base_price || 0) * Number(c.qty || 1), 0);

  const ambilProdukSatuan = async (targetPage = 1, query = '', isRefresh = false) => {
    if (!isRefresh && loadingProduk) return;
    if (targetPage > 1 && isLast && !isRefresh) return;

    setLoadingProduk(true);
    try {
      const res = await tembakAPI('/api/produk/get-produk.php', {
        page: targetPage,
        search: query,
        filter_type: 'all'
      });
      if (res?.status && Array.isArray(res.products)) {
        const filtered = res.products.filter((p: any) => !p.is_bundle);
        setListProduk(prev => (isRefresh || targetPage === 1 ? filtered : [...prev, ...filtered]));
        setPage(res.page);
        setIsLast(res.is_last);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingProduk(false);
    }
  };

  const bukaCari = () => {
    setSearch('');
    setPage(1);
    setIsLast(false);
    setModalCariVisible(true);
    ambilProdukSatuan(1, '', true);
  };

  const handleSearch = (text: string) => {
    setSearch(text);
    clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setIsLast(false);
      setPage(1);
      ambilProdukSatuan(1, text, true);
    }, 350);
  };

    const handleSimpanQty = () => {
    const q = parseInt(qtyInput, 10);
    if (!q || q < 1) {
      Alert.alert('Jumlah tidak valid', 'Jumlah minimal 1 (bilangan bulat).');
      return;
    }

    const sedangEdit = editTargetIndex !== null;

    if (sedangEdit) {
      setKomponen(komponen.map((c, i) => (i === editTargetIndex ? { ...c, qty: q } : c)));
    } else if (selectedProduct) {
      const ada = komponen.findIndex((c) => c.product_id === Number(selectedProduct.id));
      if (ada >= 0) {
        setKomponen(komponen.map((c, i) => (i === ada ? { ...c, qty: q } : c)));
      } else {
        setKomponen([
          ...komponen,
          {
            product_id: Number(selectedProduct.id),
            name: selectedProduct.name,
            base_price: Number(selectedProduct.base_price || 0),
            qty: q,
          },
        ]);
      }
    }

    setModalQtyVisible(false);
    setSelectedProduct(null);
    setEditTargetIndex(null);
    setQtyInput('1');

    // Setelah menambah komponen baru, langsung buka lagi daftar produk
    if (!sedangEdit) {
      bukaCari();
    }
  };

  const handleHapusKomponen = () => {
    if (selectedKomponenIndex === null) return;
    setKomponen(komponen.filter((_, idx) => idx !== selectedKomponenIndex));
    setModalAksiVisible(false);
    setSelectedKomponenIndex(null);
  };

  // Simpan final: satu-satunya panggilan ke server untuk paket ini
    const handleSimpanFinal = async () => {
    if (!paketData?.name || !paketData?.code) {
      Alert.alert('Data belum lengkap', 'Isi nama dan kode paket lewat ikon pensil di atas.');
      return;
    }
    if (komponen.length === 0) {
      Alert.alert('Komponen kosong', 'Paket harus memiliki minimal 1 komponen.');
      return;
    }

    const hargaJual = Number(paketData.selling_price) || 0;
    if (hargaJual <= 0) {
      Alert.alert('Harga jual belum diisi', 'Isi harga jual lewat ikon pensil di atas sebelum menyimpan.');
      return;
    }
    if (hargaJual < totalModal) {
      Alert.alert(
        'Harga jual terlalu kecil',
        `Harga jual Rp ${hargaJual.toLocaleString('id-ID')} lebih kecil dari total modal komponen Rp ${totalModal.toLocaleString('id-ID')}.`
      );
      return;
    }

    setLoadingSimpan(true);
    try {
      const isUpdate = Boolean(paketData.id);
      const payload = {
        action: isUpdate ? 'update' : 'add',
        id: isUpdate ? paketData.id : undefined,
        category_id: paketData.category_id ?? null,
        code: paketData.code,
        name: paketData.name,
        unit: paketData.unit || 'paket',
        base_price: 0, // dihitung server dari komponen
        selling_price: hargaJual,
        description: paketData.description || null,
        stock: 0,
        is_bundle: true,
        components: normalisasiKomponen(komponen),
        show_in_sales: paketData.show_in_sales !== false,
        show_in_purchases: paketData.show_in_purchases !== false,
      };

      const res = await tembakAPI('/api/produk/update-produk.php', payload);
      if (res && res.status === true) {
        Toast.show({ type: 'success', text1: 'BERHASIL 🎁', text2: 'Produk paket dan komponen berhasil disimpan.' });
        onSuksesSimpan();
      } else {
        Alert.alert('Gagal menyimpan', res?.message || 'Server menolak data paket.');
      }
    } catch (e) {
      Alert.alert('Gagal terhubung', 'Tidak bisa menghubungi server. Periksa koneksi lalu coba lagi.');
    } finally {
      setLoadingSimpan(false);
    }
  };

    return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onTutup}>
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* HEADER */}
      <View style={[styles.headerStyle, { backgroundColor: '#334155' }]}>
        <Text style={styles.headerTitleText}>{paketData?.id ? 'EDIT PRODUK PAKET' : 'PRODUK PAKET BARU'}</Text>
        <View style={styles.headerIconGroup}>
          <TouchableOpacity onPress={onBukaForm} style={styles.headerIconButton}>
            <Edit3 size={20} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={bukaCari} style={styles.headerIconButton}>
            <Plus size={22} color="#fff" strokeWidth={2.5} />
          </TouchableOpacity>
          <TouchableOpacity onPress={onTutup} style={[styles.headerIconButton, { marginLeft: 6 }]}>
            <X size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* RINGKASAN PAKET */}
      <View style={[styles.infoSummaryBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.summaryRow}>
          <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Nama</Text>
          <Text style={[styles.summaryValue, { color: colors.textMain }]} numberOfLines={1}>{paketData?.name?.toUpperCase() || '-'}</Text>
        </View>
        <View style={[styles.summaryRow, { borderTopColor: colors.border }]}>
          <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Kode</Text>
          <Text style={[styles.summaryValue, styles.monoFont, { color: colors.textMain }]}>{paketData?.code || '-'}</Text>
        </View>
        <View style={[styles.summaryRow, { borderTopColor: colors.border }]}>
          <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Harga Modal (hitung)</Text>
          <Text style={[styles.summaryValue, { color: colors.textMain }]}>Rp {totalModal.toLocaleString('id-ID')}</Text>
        </View>
        <View style={[styles.summaryRow, { borderTopColor: colors.border }]}>
          <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Harga Jual</Text>
          <Text style={[styles.summaryValue, { color: colors.primary, fontWeight: '900' }]}>Rp {Number(paketData?.selling_price || 0).toLocaleString('id-ID')}</Text>
        </View>
      </View>

      {/* TABEL KOMPONEN */}
      <View style={styles.tableContainer}>
        <View style={styles.tableHeaderRow}>
          <View style={[styles.thCell, styles.colNo]}><Text style={styles.thText}>NO</Text></View>
          <View style={[styles.thCell, styles.colKet]}><Text style={styles.thText}>KETERANGAN</Text></View>
          <View style={[styles.thCell, styles.colJml]}><Text style={styles.thText}>JML</Text></View>
          <View style={[styles.thCell, styles.colNilai]}><Text style={styles.thText}>NILAI</Text></View>
        </View>

        {komponen.length === 0 ? (
          <View style={styles.emptyTableBox}>
            <Text style={{ fontSize: 12, color: colors.textMuted, fontStyle: 'italic' }}>Belum ada komponen dalam paket ini. Tekan tombol (+) di atas.</Text>
          </View>
        ) : (
          <FlatList
            data={komponen}
            keyExtractor={(item, idx) => `${item.product_id}-${idx}`}
            renderItem={({ item, index }) => {
              const nilaiTotal = Number(item.base_price || 0) * Number(item.qty || 1);
              return (
                <TouchableOpacity
                  style={[styles.trRow, { borderBottomColor: colors.border }]}
                  onPress={() => {
                    setSelectedKomponenIndex(index);
                    setModalAksiVisible(true);
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.tdCell, styles.colNo]}><Text style={[styles.tdText, { color: colors.textMain }]}>{index + 1}</Text></View>
                  <View style={[styles.tdCell, styles.colKet]}>
                    <Text style={[styles.tdText, { color: colors.textMain, fontWeight: '700' }]} numberOfLines={1}>{item.name}</Text>
                  </View>
                  <View style={[styles.tdCell, styles.colJml]}><Text style={[styles.tdText, { color: colors.textMain }]}>{item.qty}</Text></View>
                  <View style={[styles.tdCell, styles.colNilai]}><Text style={[styles.tdText, { color: colors.textMain }]}>{nilaiTotal.toLocaleString('id-ID')}</Text></View>
                </TouchableOpacity>
              );
            }}
          />
        )}
      </View>

      {/* FOOTER */}
      <View style={[styles.footerArea, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.btnSimpanFinal, { backgroundColor: colors.primary }]}
          onPress={handleSimpanFinal}
          disabled={loadingSimpan}
        >
          {loadingSimpan ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnSimpanText}>SIMPAN PAKET & KOMPONEN</Text>}
        </TouchableOpacity>
      </View>

      {/* 1. MODAL CARI PRODUK SATUAN */}
      {modalCariVisible && (
        <Modal visible={modalCariVisible} animationType="fade" transparent={true}>
          <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <View style={[styles.modalContentBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.modalHeaderRow}>
                <Text style={[styles.modalTitle, { color: colors.textMain }]}>📦 TAMBAH KOMPONEN</Text>
                <TouchableOpacity onPress={() => setModalCariVisible(false)}>
                  <X size={20} color={colors.textMain} />
                </TouchableOpacity>
              </View>

              <View style={[styles.searchBoxInner, { borderColor: colors.border, backgroundColor: colors.background }]}>
                <Search size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
                <TextInput
                  style={[styles.searchInputInner, { color: colors.textMain }]}
                  placeholder="Cari produk satuan..."
                  placeholderTextColor={colors.textMuted}
                  value={search}
                  onChangeText={handleSearch}
                />
              </View>

              <FlatList
                data={listProduk}
                keyExtractor={(item, index) => `${item.id}-${index}`}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[styles.productItemRow, { borderBottomColor: colors.border }]}
                    onPress={() => {
                      setSelectedProduct(item);
                      setEditTargetIndex(null);
                      setQtyInput('1');
                      setModalCariVisible(false);
                      setModalQtyVisible(true);
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.itemNameText, { color: colors.textMain }]}>{item.name}</Text>
                      <Text style={[styles.itemSubText, { color: colors.textMuted }]}>Stok: {item.stock} | Rp {Number(item.base_price || 0).toLocaleString('id-ID')}</Text>
                    </View>
                    <Plus size={18} color={colors.primary} />
                  </TouchableOpacity>
                )}
                onEndReached={() => {
                  if (!isLast && !loadingProduk) ambilProdukSatuan(page + 1, search);
                }}
                onEndReachedThreshold={0.4}
                ListFooterComponent={loadingProduk ? <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 12 }} /> : null}
                style={{ maxHeight: 320, marginTop: 6 }}
              />
            </View>
          </KeyboardAvoidingView>
        </Modal>
      )}

      {/* 2. MODAL JUMLAH (BILANGAN BULAT) */}
      {modalQtyVisible && (
        <Modal visible={modalQtyVisible} animationType="fade" transparent={true}>
          <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <View style={[styles.modalContentBox, { backgroundColor: colors.card, borderColor: colors.border, width: 320 }]}>
              <Text style={[styles.modalTitle, { color: colors.textMain, textAlign: 'center', marginBottom: 4 }]}>
                {editTargetIndex !== null ? '✏️ EDIT JUMLAH KOMPONEN' : '➕ ATUR JUMLAH KOMPONEN'}
              </Text>
              <Text style={[styles.itemSubText, { color: colors.textMuted, textAlign: 'center', marginBottom: 12 }]}>
                {editTargetIndex !== null ? komponen[editTargetIndex]?.name : selectedProduct?.name}
              </Text>

              <TextInput
                style={[styles.inputQtyBox, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border }]}
                value={qtyInput}
                onChangeText={(t) => setQtyInput(t.replace(/[^0-9]/g, ''))}
                keyboardType="number-pad"
                ref={qtyRef}
                selectTextOnFocus
              />

              <View style={styles.rowBtnModal}>
                <TouchableOpacity style={[styles.btnBatalModal, { backgroundColor: colors.border }]} onPress={() => { setModalQtyVisible(false); setEditTargetIndex(null); }}>
                  <Text style={styles.txtBatalModal}>BATAL</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btnOkModal, { backgroundColor: colors.primary }]} onPress={handleSimpanQty}>
                  <Text style={styles.txtOkModal}>SIMPAN</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      )}

      {/* 3. OPSI BARIS KOMPONEN */}
      <ModalUniversal
        visible={modalAksiVisible}
        onClose={() => setModalAksiVisible(false)}
        position="bottom"
        scrollable={false}
        headerContent={
          <View>
            <Text style={[styles.modalTitle, { color: colors.textMain }]}>OPSI KOMPONEN</Text>
            <Text style={[styles.itemSubText, { color: colors.textMuted, marginTop: 2 }]}>
              {selectedKomponenIndex !== null && komponen[selectedKomponenIndex]?.name}
            </Text>
          </View>
        }
      >
        <View style={{ paddingVertical: 6 }}>
          <TouchableOpacity
            style={[styles.btnOpsiBaris, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={() => {
              setModalAksiVisible(false);
              if (selectedKomponenIndex !== null) {
                setEditTargetIndex(selectedKomponenIndex);
                setQtyInput(String(komponen[selectedKomponenIndex].qty));
                setModalQtyVisible(true);
              }
            }}
          >
            <View style={styles.rowKiriOpsi}>
              <View style={[styles.iconWrapOpsi, { backgroundColor: '#eff6ff' }]}>
                <Edit3 size={18} color="#3b82f6" />
              </View>
              <Text style={[styles.txtOpsiBaris, { color: colors.textMain }]}>Edit Jumlah (Qty)</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnOpsiBaris, { backgroundColor: colors.background, borderColor: colors.border, marginTop: 10 }]}
            onPress={handleHapusKomponen}
          >
            <View style={styles.rowKiriOpsi}>
              <View style={[styles.iconWrapOpsi, { backgroundColor: '#fef2f2' }]}>
                <Trash2 size={18} color="#ef4444" />
              </View>
              <Text style={[styles.txtOpsiBaris, { color: '#ef4444' }]}>Hapus dari Komponen Paket</Text>
            </View>
          </TouchableOpacity>
        </View>
            </ModalUniversal>

      {children}
        </View>
    </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
    container: { flex: 1, paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 0) : 0 },
  headerStyle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  headerTitleText: { color: '#fff', fontSize: 15, fontWeight: '900', letterSpacing: 0.5 },
  headerIconGroup: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerIconButton: { padding: 4 },

  infoSummaryBox: { margin: 12, borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  summaryLabel: { fontSize: 12, fontWeight: '700' },
  summaryValue: { fontSize: 13, fontWeight: '800' },
  monoFont: { fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace', letterSpacing: 1 },

  tableContainer: { flex: 1, marginHorizontal: 12, marginBottom: 12, borderWidth: 1, borderColor: '#cbd5e1', borderRadius: 6, overflow: 'hidden' },
  tableHeaderRow: { flexDirection: 'row', backgroundColor: '#334155', paddingVertical: 10, paddingHorizontal: 8 },
  thCell: { justifyContent: 'center' },
  thText: { color: '#fff', fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },

  colNo: { width: '12%', alignItems: 'center' },
  colKet: { flex: 1, paddingLeft: 4 },
  colJml: { width: '15%', alignItems: 'center' },
  colNilai: { width: '28%', alignItems: 'flex-end', paddingRight: 4 },

  trRow: { flexDirection: 'row', paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: StyleSheet.hairlineWidth, alignItems: 'center' },
  tdCell: { justifyContent: 'center' },
  tdText: { fontSize: 12, fontWeight: '600' },
  emptyTableBox: { padding: 30, alignItems: 'center', justifyContent: 'center' },

  footerArea: { padding: 12, borderTopWidth: 1 },
  btnSimpanFinal: { width: '100%', paddingVertical: 14, borderRadius: 8, alignItems: 'center' },
  btnSimpanText: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 16 },
  modalContentBox: { width: '100%', maxWidth: 380, borderWidth: 1, borderRadius: 12, padding: 16, maxHeight: '85%' },
  modalHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { fontSize: 13, fontWeight: '900' },
  searchBoxInner: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, marginBottom: 8 },
  searchInputInner: { flex: 1, paddingVertical: 8, fontSize: 12 },
  productItemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  itemNameText: { fontSize: 12, fontWeight: '700' },
  itemSubText: { fontSize: 10, marginTop: 2 },

  inputQtyBox: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 16, fontWeight: 'bold', marginTop: 10, textAlign: 'center' },
  rowBtnModal: { flexDirection: 'row', gap: 10, marginTop: 16 },
  btnBatalModal: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  txtBatalModal: { fontSize: 11, fontWeight: '800' },
  btnOkModal: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  txtOkModal: { color: '#fff', fontSize: 11, fontWeight: '900' },

  btnOpsiBaris: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 12, borderRadius: 10, borderWidth: 1 },
  rowKiriOpsi: { flexDirection: 'row', alignItems: 'center' },
  iconWrapOpsi: { padding: 8, borderRadius: 8, marginRight: 12 },
  txtOpsiBaris: { fontSize: 13, fontWeight: '700' }
});