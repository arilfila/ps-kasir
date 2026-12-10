// app/transaksi-produk/penjualan/components/modal-detail.tsx
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Keyboard, Pressable, ActivityIndicator, Alert, FlatList } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { History, Clock, Tag, Layers } from 'lucide-react-native';
import { tembakAPI } from '../../../src/services/api';

interface Produk {
  id: number;
  code: string;
  name: string;
  unit: string;
  selling_price: string;
  stock: number;
  catatanItem?: string;
}

interface ModalDetailProps {
  visible: boolean;
  onClose: () => void;
  produk: Produk | null;
  customerId?: number | null;
  colors: any;
  initialQty?: number;
  onSimpan: (qty: number, hargaBaru: number, catatan: string) => void; 
}

const formatRibuan = (angka: string) => {
  const nomorSaja = angka.replace(/[^0-9]/g, '');
  return nomorSaja.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export default function ModalDetail({
  visible,
  onClose,
  produk,
  customerId,
  colors,
  initialQty,
  onSimpan
}: ModalDetailProps) {
  const [qty, setQty] = useState('1');
  const [hargaSatuan, setHargaSatuan] = useState('0');
  const [catatan, setCatatan] = useState(''); 
  const [diskonNilai, setDiskonNilai] = useState('');
  const [tipeDiskon, setTipeDiskon] = useState<'rp' | 'persen'>('rp');
  
 // STATE UNTUK MODAL LEVEL HARGA PRODUK
  const [modalLevelVisible, setModalLevelVisible] = useState(false);
  const [loadingLevel, setLoadingLevel] = useState(false);
  const [listLevelHarga, setListLevelHarga] = useState<any[]>([]);
  const [modalHistoryVisible, setModalHistoryVisible] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listRiwayat, setListRiwayat] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const qtyInputRef = useRef<TextInput>(null); 

  useEffect(() => {
    if (visible && produk) {
      const defaultQty = initialQty !== undefined ? String(initialQty) : '1';
      setQty(defaultQty);
      
      // 👈 2. Ambil catatan dari produk.catatanItem alih-alih dikosongkan ('')
      setCatatan(produk.catatanItem || '');

      const hargaAwal = parseFloat(produk.selling_price) || 0;
      setHargaSatuan(formatRibuan(hargaAwal.toString()));
      setDiskonNilai('');
      setTipeDiskon('rp');

      const timerFokus = setTimeout(() => {
        qtyInputRef.current?.focus();
      }, 250);
      return () => clearTimeout(timerFokus);
    }
  }, [visible, produk, initialQty]);
  const hitungHargaSetelahDiskon = () => {
    const h = parseFloat(hargaSatuan.replace(/\./g, '')) || 0;
    const d = parseFloat(diskonNilai.replace(/\./g, '')) || 0;
    if (d <= 0) return h;

    if (tipeDiskon === 'persen') {
      const persenValid = Math.min(d, 100);
      return Math.max(0, Math.round(h - (h * persenValid) / 100));
    } else {
      return Math.max(0, h - d);
    }
  };

  const hitungHargaTotal = () => {
    const q = parseInt(qty, 10) || 0;
    return q * hitungHargaSetelahDiskon();
  };

  // 🌟 FETCH DATA RIWAYAT HARGA
  const fetchRiwayatHarga = async (pageTarget = 1, isLoadMore = false) => {
    if (!customerId || !produk) return;

    if (isLoadMore) {
      setLoadingMore(true);
    } else {
      setLoadingHistory(true);
    }

    try {
      const res = await tembakAPI('/api/penjualan/get-riwayat-harga.php', {
        product_id: produk.id,
        customer_id: customerId,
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

  // Tombol Riwayat Ditekan
  const handleAmbilRiwayatHarga = () => {
    if (!customerId) {
      Alert.alert('Info Customer', 'Silakan pilih customer terlebih dahulu untuk melihat riwayat harga histori transaksi.');
      return;
    }
    setModalHistoryVisible(true);
    setPage(1);
    setHasMore(true);
    fetchRiwayatHarga(1, false);
  };

  // Scroll mentok bawah
  const handleLoadMore = () => {
    if (!loadingHistory && !loadingMore && hasMore) {
      fetchRiwayatHarga(page + 1, true);
    }
  };
  // FETCH & BUKA MODAL LEVEL HARGA
  const handleBukaLevelHarga = async () => {
    if (!produk) return;
    setModalLevelVisible(true);
    setLoadingLevel(true);

    try {
      const res = await tembakAPI('/api/produk/level-harga.php', {
        action: 'get_by_product',
        product_id: produk.id,
        include_default: true
      });

      if (res && res.status === true && Array.isArray(res.levels)) {
        setListLevelHarga(res.levels);
      } else {
        setListLevelHarga([]);
      }
    } catch (e) {
      console.error(e);
      setListLevelHarga([]);
    } finally {
      setLoadingLevel(false);
    }
  };
  const handleSimpan = () => {
    const finalQty = parseInt(qty, 10) || 1;
    const finalHarga = hitungHargaSetelahDiskon();
    
    onSimpan(finalQty, finalHarga, catatan.trim());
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
            <Text style={[styles.txtTitle, { color: colors.textMain }]}>Detail & Kustomisasi Item</Text>
          </View>
        }
        footerContent={
          <View style={styles.footerContainer}>
            <TouchableOpacity 
              style={[styles.btnAction, { backgroundColor: colors.border }]} 
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={[styles.txtBtnAction, { color: colors.textMain }]}>KEMBALI</Text>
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
        <Pressable 
          style={styles.container} 
          onPress={() => Keyboard.dismiss()}
        >
          {/* 1. Nama Produk */}
          <View style={styles.rowForm}>
            <Text style={[styles.labelField, { color: colors.textMuted }]}>Nama Produk</Text>
            <View style={[styles.disabledInput, { backgroundColor: colors.border + '25', borderColor: colors.border }]}>
              <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '600' }} numberOfLines={1}>
                {produk.name}
              </Text>
            </View>
          </View>

          {/* 2. Kode Produk */}
          <View style={styles.rowForm}>
            <View style={[styles.disabledInput, { backgroundColor: colors.border + '25', borderColor: colors.border }]}>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>{produk.code || '-'}</Text>
            </View>
          </View>

          {/* 3. Kuantitas + TOMBOL IKON RIWAYAT & LEVEL HARGA */}
          <View style={styles.rowForm}>
            <Text style={[styles.labelField, { color: colors.textMuted }]}>Qty ({produk.unit || 'Pcs'})</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TextInput
                ref={qtyInputRef}
                style={[styles.inputField, { flex: 1, color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]}
                keyboardType="number-pad"
                value={qty}
                onChangeText={(txt) => setQty(txt.replace(/[^0-9]/g, ''))}
                selectTextOnFocus={true} 
                maxLength={5}
                blurOnSubmit={true} 
              />

              {/* Tombol Ikon Riwayat Harga */}
              <TouchableOpacity
                style={[styles.btnIconAksi, { backgroundColor: colors.primary + '15', borderColor: colors.primary }]}
                onPress={handleAmbilRiwayatHarga}
                activeOpacity={0.7}
              >
                <History size={17} color={colors.primary} />
              </TouchableOpacity>

              {/* Tombol Ikon Level Harga */}
              <TouchableOpacity
                style={[styles.btnIconAksi, { backgroundColor: colors.primary + '15', borderColor: colors.primary }]}
                onPress={handleBukaLevelHarga}
                activeOpacity={0.7}
              >
                <Layers size={17} color={colors.primary} />
              </TouchableOpacity>
            </View>
          </View>

          {/* 4. Harga Satuan */}
          <View style={styles.rowForm}>
            <Text style={[styles.labelField, { color: colors.textMuted }]}>Harga Satuan (Rp)</Text>
            <TextInput
              style={[styles.inputField, { color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]}
              keyboardType="number-pad" 
              value={hargaSatuan}
              onChangeText={(txt) => setHargaSatuan(formatRibuan(txt))}
              blurOnSubmit={true}
            />
          </View>

          {/* 5. Catatan Item */}
          <View style={styles.rowForm}>
            <Text style={[styles.labelField, { color: colors.textMuted }]}>Catatan Item (Misal: Diskon Pak Yanto)</Text>
            <TextInput
              style={[styles.inputField, { color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]}
              placeholder="Masukkan catatan khusus barang..."
              placeholderTextColor={colors.textMuted}
              value={catatan}
              onChangeText={setCatatan}
              maxLength={40}
              blurOnSubmit={true}
            />
          </View>

          {/* 6. Diskon Item (Rp / %) */}
          <View style={styles.rowForm}>
            <Text style={[styles.labelField, { color: colors.textMuted }]}>
              Diskon Satuan ({tipeDiskon === 'rp' ? 'Rupiah' : 'Persen %'})
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TextInput
                style={[styles.inputField, { flex: 1, color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]}
                keyboardType="number-pad"
                placeholder={tipeDiskon === 'rp' ? '0' : '0 - 100'}
                placeholderTextColor={colors.textMuted}
                value={diskonNilai}
                onChangeText={(txt) => {
                  const clean = txt.replace(/[^0-9]/g, '');
                  if (tipeDiskon === 'persen') {
                    const num = parseInt(clean, 10);
                    setDiskonNilai(!clean ? '' : String(Math.min(num, 100)));
                  } else {
                    setDiskonNilai(formatRibuan(clean));
                  }
                }}
                blurOnSubmit={true}
              />

              <View style={[styles.toggleDiskonWrap, { borderColor: colors.border, backgroundColor: colors.background }]}>
                <TouchableOpacity
                  style={[
                    styles.btnToggleDiskon,
                    tipeDiskon === 'rp' && { backgroundColor: colors.primary }
                  ]}
                  onPress={() => {
                    setTipeDiskon('rp');
                    setDiskonNilai('');
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.txtToggleDiskon, { color: tipeDiskon === 'rp' ? '#ffffff' : colors.textMuted }]}>
                    Rp
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.btnToggleDiskon,
                    tipeDiskon === 'persen' && { backgroundColor: colors.primary }
                  ]}
                  onPress={() => {
                    setTipeDiskon('persen');
                    setDiskonNilai('');
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.txtToggleDiskon, { color: tipeDiskon === 'persen' ? '#ffffff' : colors.textMuted }]}>
                    %
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Hasil Hitung Otomatis */}
          <View style={[styles.boxTotal, { backgroundColor: colors.primary + '08', borderColor: colors.primary + '20' }]}>
            <Text style={[styles.txtTotalLabel, { color: colors.textMuted }]}>TOTAL HARGA ITEM</Text>
            <Text style={[styles.txtTotalValue, { color: colors.primary }]}>
              Rp {hitungHargaTotal().toLocaleString('id-ID')}
            </Text>
          </View>
        </Pressable>
      </ModalUniversal>

      {/* 🌟 MODAL POPUP SUB-RIWAYAT HARGA (DENGAN LAZY LOADING) */}
      <ModalUniversal
        visible={modalHistoryVisible}
        onClose={() => setModalHistoryVisible(false)}
        position="center"
        scrollable={false}
        headerContent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Clock size={14} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textMain }}>
              RIWAYAT HARGA CUSTOMER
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
                    setHargaSatuan(formatRibuan(item.harga.toString()));
                    setModalHistoryVisible(false);
                  }}
                >
                  <View>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMain }}>
                      Rp {item.harga.toLocaleString('id-ID')}
                    </Text>
                    <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 2 }}>
                      {item.tanggal} • Qty: {item.qty} Pcs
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
                    Belum ada riwayat transaksi produk ini untuk customer terpilih.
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

      {/* MODAL POPUP PILIH LEVEL HARGA PRODUK */}
      <ModalUniversal
        visible={modalLevelVisible}
        onClose={() => setModalLevelVisible(false)}
        position="center"
        scrollable={false}
        headerContent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Layers size={14} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textMain }}>
              PILIH LEVEL HARGA
            </Text>
          </View>
        }
      >
        <View style={{ maxHeight: 320, paddingVertical: 6 }}>
          {loadingLevel ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 30 }} />
          ) : (
            <FlatList
              data={listLevelHarga}
              keyExtractor={(item, index) => `${item.id || index}`}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.rowHistoryItem, { borderBottomColor: colors.border }]}
                  onPress={() => {
                    setHargaSatuan(formatRibuan(Math.round(item.price).toString()));
                    setModalLevelVisible(false);
                  }}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textMain }}>
                      {item.level_name}
                    </Text>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary, marginTop: 2 }}>
                      Rp {Number(item.price).toLocaleString('id-ID')}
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
                    Produk ini belum memiliki pengaturan level harga.
                  </Text>
                </View>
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
  txtTitle: { fontSize: 13, fontWeight: '700' },
  container: { width: '100%', paddingVertical: 8 }, 
  
  rowForm: { width: '100%', marginBottom: 16 },     
  labelField: { fontSize: 10, fontWeight: '600', marginBottom: 4, letterSpacing: 0.2 },
  disabledInput: { width: '100%', height: 38, borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, justifyContent: 'center' },
  inputField: { width: '100%', height: 38, borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, fontSize: 12, fontWeight: '600' },
  
  btnIconAksi: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 6, borderWidth: 1 },
  toggleDiskonWrap: { flexDirection: 'row', height: 38, borderRadius: 6, borderWidth: 1, overflow: 'hidden' },
  btnToggleDiskon: { width: 42, height: '100%', alignItems: 'center', justifyContent: 'center' },
  txtToggleDiskon: { fontSize: 12, fontWeight: '800' },
  boxTotal: { width: '100%', borderWidth: 1, borderRadius: 8, padding: 12, alignItems: 'center', marginTop: 4, marginBottom: 12 },
  txtTotalLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 0.5 },
  txtTotalValue: { fontSize: 18, fontWeight: '800', marginTop: 2 },
  footerContainer: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
  btnAction: { flex: 1, paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4 },
  txtBtnAction: { color: '#ffffff', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },

  rowHistoryItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  chipPilih: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4, paddingHorizontal: 8, borderRadius: 4 }
});