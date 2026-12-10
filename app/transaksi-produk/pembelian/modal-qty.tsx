// app/transaksi-produk/pembelian/modal-qty.tsx
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Keyboard, Pressable, ActivityIndicator, Alert, FlatList } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { useTokoTheme } from '../../../src/styles/theme';
import { History, Clock, Tag } from 'lucide-react-native';
import { tembakAPI } from '../../../src/services/api';

interface Produk {
  id: number;
  code: string;
  name: string;
  unit: string;
  base_price?: string | number;
  selling_price?: string | number;
  stock?: number;
  initialQty?: number;
  catatanItem?: string;
}

interface ModalQtyProps {
  visible: boolean;
  onClose: () => void;
  produk: Produk | null;
  supplierId?: number | null;
  colors: any;
  initialQty?: number;
  onSimpan: (qty: number, hargaBeli: number, hargaJual: number, catatanItem: string) => void;
}

/**
 * Memformat digit angka bulat dengan pemisah ribuan titik (.)
 */
const formatRibuanBulat = (digitsOnly: string): string => {
  if (!digitsOnly) return '';
  const normalized = digitsOnly.replace(/^0+(?=\d)/, '');
  return normalized.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

/**
 * Mengubah nilai angka dari database atau hasil kalkulasi JS
 * menjadi string format Indonesia (contoh: 19500.72 -> "19.500,72")
 */
const formatAngkaKeTeks = (num: number | string | null | undefined): string => {
  if (num === null || num === undefined || num === '') return '';
  const parsed = typeof num === 'number' ? num : parseFloat(String(num).replace(',', '.'));
  if (!Number.isFinite(parsed)) return '';

  const fixed = Number(parsed.toFixed(2));
  const [bulatStr, desimalStr] = fixed.toString().split('.');
  const formattedBulat = formatRibuanBulat(bulatStr);
  return desimalStr ? `${formattedBulat},${desimalStr}` : formattedBulat;
};

/**
 * Memformat input ketikan user secara real-time tanpa membentrokkan
 * titik ribuan lama dengan tanda desimal baru.
 */
const formatKetikanHarga = (text: string, prevText: string): string => {
  if (!text) return '';

  let working = text;

  // Deteksi apakah user baru saja mengetik tombol titik (.) dari keyboard decimal-pad
  const prevDots = (prevText.match(/\./g) || []).length;
  const currDots = (working.match(/\./g) || []).length;

  if (currDots > prevDots && !working.includes(',')) {
    const lastDotIdx = working.lastIndexOf('.');
    working =
      working.slice(0, lastDotIdx).replace(/\./g, '') +
      ',' +
      working.slice(lastDotIdx + 1).replace(/\./g, '');
  } else {
    working = working.replace(/\./g, '');
  }

  // Sisakan hanya digit 0-9 dan koma (,)
  working = working.replace(/[^0-9,]/g, '');

  const firstCommaIdx = working.indexOf(',');
  if (firstCommaIdx === -1) {
    return formatRibuanBulat(working);
  }

  const rawBulat = working.slice(0, firstCommaIdx).replace(/,/g, '');
  const rawDesimal = working
    .slice(firstCommaIdx + 1)
    .replace(/,/g, '')
    .slice(0, 2);

  const formattedBulat = rawBulat ? formatRibuanBulat(rawBulat) : '0';
  return `${formattedBulat},${rawDesimal}`;
};

/**
 * Mengonversi string terformat ("19.500,72") kembali ke angka float (19500.72)
 */
const parseHargaFloat = (raw: string): number => {
  if (!raw) return 0;
  const cleaned = raw.replace(/\./g, '').replace(',', '.');
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
};

export default function ModalQtyPembelian({
  visible,
  onClose,
  produk,
  supplierId,
  colors,
  initialQty,
  onSimpan
}: ModalQtyProps) {
  const { isDark } = useTokoTheme();

  const [qty, setQty] = useState('1');
  const [hargaBeli, setHargaBeli] = useState('');
  const [totalHargaBeli, setTotalHargaBeli] = useState('');
  const [hargaJual, setHargaJual] = useState('');
  const [catatan, setCatatan] = useState('');

  // State Kontrol Seleksi Teks
  const [qtySelection, setQtySelection] = useState<{ start: number; end: number } | undefined>(undefined);
  const inputQtyRef = useRef<TextInput>(null);

  // State Sub-Modal & Lazy Loading Riwayat Harga
  const [modalHistoryVisible, setModalHistoryVisible] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listRiwayat, setListRiwayat] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  useEffect(() => {
    if (visible && produk) {
      const defaultQty = initialQty ?? produk.initialQty ?? 1;
      const strDefaultQty = String(defaultQty);

      setQty(strDefaultQty);

      const formattedBase = formatAngkaKeTeks(produk.base_price);
      const formattedSell = formatAngkaKeTeks(produk.selling_price);
      const hBeliNum = parseHargaFloat(formattedBase);

      setHargaBeli(formattedBase);
      setTotalHargaBeli(formatAngkaKeTeks(defaultQty * hBeliNum));
      setHargaJual(formattedSell);
      setCatatan(produk.catatanItem || '');

      setQtySelection({ start: 0, end: strDefaultQty.length });

      const timerFokus = setTimeout(() => {
        inputQtyRef.current?.focus();
      }, 250);
      return () => clearTimeout(timerFokus);
    }
  }, [visible, produk, initialQty]);

  // Handler Perubahan Input Qty
  const handleUbahQty = (textQty: string) => {
    setQtySelection(undefined);
    const cleanQtyStr = textQty.replace(/[^0-9]/g, '');
    setQty(cleanQtyStr);

    const qNum = parseInt(cleanQtyStr, 10) || 0;
    const hBeliNum = parseHargaFloat(hargaBeli);
    setTotalHargaBeli(formatAngkaKeTeks(qNum * hBeliNum));
  };

  // Handler Perubahan Input Harga Beli
  const handleUbahHargaBeli = (textHargaBeli: string) => {
    const formattedHBeli = formatKetikanHarga(textHargaBeli, hargaBeli);
    setHargaBeli(formattedHBeli);

    const qNum = parseInt(qty, 10) || 0;
    const hBeliNum = parseHargaFloat(formattedHBeli);
    setTotalHargaBeli(formatAngkaKeTeks(qNum * hBeliNum));
  };

  // Handler Perubahan Input Total Harga Beli
  const handleUbahTotalHargaBeli = (textTotalHarga: string) => {
    const formattedTotal = formatKetikanHarga(textTotalHarga, totalHargaBeli);
    setTotalHargaBeli(formattedTotal);

    const totalNum = parseHargaFloat(formattedTotal);
    const qNum = parseInt(qty, 10) || 1;
    const hBeliBaru = qNum > 0 ? totalNum / qNum : 0;

    setHargaBeli(formatAngkaKeTeks(hBeliBaru));
  };

  // Fetch Data Riwayat Harga
  const fetchRiwayatHarga = async (pageTarget = 1, isLoadMore = false) => {
    if (!produk) return;

    if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoadingHistory(true);
    }

    try {
      const res = await tembakAPI('/api/pembelian/get-riwayat-harga.php', {
        product_id: produk.id,
        supplier_id: supplierId || 0,
        page: pageTarget,
        limit: 10
      });

      if (res && res.status === true && Array.isArray(res.history)) {
        if (isLoadMore) {
          setListRiwayat((prev) => [...prev, ...res.history]);
        } else {
          setListRiwayat(res.history);
        }
        setHasMore(res.has_more ?? (res.history.length === 10));
        setPage(pageTarget);
      } else {
        if (!isLoadMore) setListRiwayat([]);
        setHasMore(false);
      }
    } catch (e) {
      console.error(e);
      if (!isLoadMore) setListRiwayat([]);
    } finally {
      setLoadingHistory(false);
      setLoadingMore(false);
    }
  };

  const handleAmbilRiwayatHarga = () => {
    if (!supplierId) {
      Alert.alert('Info Supplier', 'Silakan pilih supplier terlebih dahulu untuk melihat riwayat harga historis pembelian.');
      return;
    }
    setModalHistoryVisible(true);
    setPage(1);
    setHasMore(true);
    fetchRiwayatHarga(1, false);
  };

  const handleLoadMore = () => {
    if (!loadingHistory && !loadingMore && hasMore) {
      fetchRiwayatHarga(page + 1, true);
    }
  };

  const handleSimpan = () => {
    const qNum = parseInt(qty, 10) || 1;
    const validQty = qNum <= 0 ? 1 : qNum;
    const validHargaBeli = parseHargaFloat(hargaBeli);
    const validHargaJual = parseHargaFloat(hargaJual);

    onSimpan(validQty, validHargaBeli, validHargaJual, catatan.trim());
    onClose();
  };

  if (!produk) return null;

  return (
    <>
      <ModalUniversal
        visible={visible}
        onClose={onClose}
        position="center"
        scrollable={true}
        headerContent={
          <View style={styles.headerWrap}>
            <Text style={[styles.txtTitle, { color: colors.textMain }]}>
              Edit Belanjaan
            </Text>
          </View>
        }
        footerContent={
          <View style={styles.footerContainer}>
            <TouchableOpacity
              style={[styles.btnAction, { backgroundColor: colors.border }]}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={[styles.txtBtnAction, { color: colors.textMain }]}>TUTUP</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btnAction, { backgroundColor: colors.primary }]}
              onPress={handleSimpan}
              activeOpacity={0.8}
            >
              <Text style={styles.txtBtnAction}>SIMPAN</Text>
            </TouchableOpacity>
          </View>
        }
      >
        <Pressable style={styles.container} onPress={() => Keyboard.dismiss()}>

          {/* NAMA PRODUK */}
          <View style={styles.rowForm}>
            <Text style={[styles.labelField, { color: colors.textMuted }]}>Nama Produk</Text>
            <View style={[styles.inputWrapperDisabled, { borderColor: colors.border, backgroundColor: isDark ? '#374151' : '#e5e7eb' }]}>
              <Text style={[styles.txtDisabled, { color: isDark ? '#9ca3af' : '#6b7280' }]} numberOfLines={1}>
                {produk.name}
              </Text>
            </View>
          </View>

          {/* INPUT QTY */}
          <View style={styles.rowForm}>
            <Text style={[styles.labelField, { color: colors.textMuted }]}>
              Jumlah / Qty ({produk.unit || 'Pcs'})
            </Text>
            <View style={[styles.inputWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <TextInput
                ref={inputQtyRef}
                style={[styles.inputField, { color: colors.textMain, fontWeight: '800' }]}
                keyboardType="number-pad"
                value={qty}
                onChangeText={handleUbahQty}
                selection={qtySelection}
                onSelectionChange={() => setQtySelection(undefined)}
                maxLength={6}
              />
            </View>
          </View>

          {/* HARGA SATUAN BELI + TOMBOL RIWAYAT */}
          <View style={styles.rowForm}>
            <Text style={[styles.labelField, { color: colors.textMuted }]}>Harga Satuan Beli (Rp)</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.inputWrapperFlex, { borderColor: colors.border, backgroundColor: colors.background }]}>
                <TextInput
                  style={[styles.inputField, { color: colors.textMain }]}
                  keyboardType="decimal-pad"
                  value={hargaBeli}
                  onChangeText={handleUbahHargaBeli}
                  placeholder="0,00"
                  placeholderTextColor={colors.textMuted}
                />
              </View>

              <TouchableOpacity
                style={[styles.btnRiwayatHistory, { backgroundColor: colors.primary + '15', borderColor: colors.primary }]}
                onPress={handleAmbilRiwayatHarga}
                activeOpacity={0.7}
              >
                <History size={16} color={colors.primary} />
                <Text style={[styles.txtBtnHistory, { color: colors.primary }]}>Riwayat</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* TOTAL HARGA BELI */}
          <View style={styles.rowForm}>
            <Text style={[styles.labelField, { color: colors.textMuted }]}>Total Harga Beli (Rp)</Text>
            <View style={[styles.inputWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <TextInput
                style={[styles.inputField, { color: colors.primary, fontWeight: '800' }]}
                keyboardType="decimal-pad"
                value={totalHargaBeli}
                onChangeText={handleUbahTotalHargaBeli}
                placeholder="0,00"
                placeholderTextColor={colors.textMuted}
              />
            </View>
          </View>

          {/* SET HARGA JUAL SATUAN */}
          <View style={styles.rowForm}>
            <Text style={[styles.labelField, { color: colors.textMuted }]}>Set Harga Jual Satuan (Rp)</Text>
            <View style={[styles.inputWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <TextInput
                style={[styles.inputField, { color: colors.textMain }]}
                keyboardType="decimal-pad"
                value={hargaJual}
                onChangeText={(text) => setHargaJual(formatKetikanHarga(text, hargaJual))}
                placeholder="0,00"
                placeholderTextColor={colors.textMuted}
              />
            </View>
          </View>

          {/* CATATAN ITEM */}
          <View style={styles.rowForm}>
            <Text style={[styles.labelField, { color: colors.textMuted }]}>Catatan (Opsional)</Text>
            <TextInput
              style={[styles.inputFieldNote, { color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]}
              placeholder="Masukkan catatan item..."
              placeholderTextColor={colors.textMuted}
              value={catatan}
              onChangeText={setCatatan}
              maxLength={60}
            />
          </View>

        </Pressable>
      </ModalUniversal>

      {/* SUB-MODAL RIWAYAT HARGA BELI */}
      <ModalUniversal
        visible={modalHistoryVisible}
        onClose={() => setModalHistoryVisible(false)}
        position="center"
        scrollable={false}
        headerContent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Clock size={14} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textMain }}>
              RIWAYAT HARGA BELI SUPPLIER
            </Text>
          </View>
        }
      >
        <View style={{ height: 320, paddingVertical: 6 }}>
          {loadingHistory ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 30 }} />
          ) : (
            <FlatList
              data={listRiwayat}
              keyExtractor={(item, index) => `${item.invoice_number || ''}-${index}`}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.rowHistoryItem, { borderBottomColor: colors.border }]}
                  onPress={() => {
                    const formattedRiwayat = formatAngkaKeTeks(item.harga);
                    setHargaBeli(formattedRiwayat);
                    const qNum = parseInt(qty, 10) || 0;
                    setTotalHargaBeli(formatAngkaKeTeks(qNum * parseHargaFloat(formattedRiwayat)));
                    setModalHistoryVisible(false);
                  }}
                >
                  <View>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMain }}>
                      Rp {Number(item.harga).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                    </Text>
                    <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 2 }}>
                      {item.tanggal} • Qty: {item.qty} {produk.unit || 'Pcs'}
                    </Text>
                  </View>
                  <View style={[styles.chipPilih, { backgroundColor: colors.primary }]}>
                    <Tag size={10} color="#fff" style={{ marginRight: 3 }} />
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#fff' }}>Gunakan</Text>
                  </View>
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={{ padding: 20, alignItems: 'center' }}>
                  <Text style={{ fontSize: 11, color: colors.textMuted, textAlign: 'center' }}>
                    Belum ada riwayat transaksi pembelian produk ini dari supplier terpilih.
                  </Text>
                </View>
              }
              onEndReached={handleLoadMore}
              onEndReachedThreshold={0.3}
              ListFooterComponent={
                loadingMore ? (
                  <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 10 }} />
                ) : null
              }
            />
          )}
        </View>
      </ModalUniversal>
    </>
  );
}

const styles = StyleSheet.create({
  headerWrap: { flex: 1 },
  txtTitle: { fontSize: 13, fontWeight: '800' },
  container: { width: '100%', paddingVertical: 4 },
  rowForm: { width: '100%', marginBottom: 10 },
  labelField: { fontSize: 11, fontWeight: '700', marginBottom: 4 },

  inputWrapperFlex: { flex: 1, borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 38, justifyContent: 'center' },
  btnRiwayatHistory: { flexDirection: 'row', alignItems: 'center', height: 38, paddingHorizontal: 10, borderRadius: 6, borderWidth: 1 },
  txtBtnHistory: { fontSize: 11, fontWeight: '700', marginLeft: 4 },

  inputWrapper: { width: '100%', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 38, justifyContent: 'center' },
  inputWrapperDisabled: { width: '100%', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 38, justifyContent: 'center' },

  inputField: { fontSize: 13, fontWeight: '600', paddingVertical: 0 },
  txtDisabled: { fontSize: 13, fontWeight: '700' },

  inputFieldNote: { width: '100%', height: 38, borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, fontSize: 12, fontWeight: '600' },

  footerContainer: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', gap: 8 },
  btnAction: { flex: 1, paddingVertical: 12, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  txtBtnAction: { color: '#ffffff', fontSize: 12, fontWeight: '800', letterSpacing: 0.3 },

  rowHistoryItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  chipPilih: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 4 }
});