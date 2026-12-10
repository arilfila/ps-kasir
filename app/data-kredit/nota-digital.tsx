// app/data-kredit/nota-digital.tsx
import React, { useRef, useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as SecureStore from 'expo-secure-store';
import ModalUniversal from '../../src/components/ModalUniversal';

interface ItemKeranjang {
  id?: number;
  keterangan: string;
  jml: number;
  harga: number;
  total: number;
  catatan?: string;
}

interface NotaDigitalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  tipe?: 'penjualan' | 'pembelian' | 'pelunasan_piutang' | 'pelunasan_hutang';
  meta: {
    invoice: string;
    tanggal: string;
    partner?: string;
    supplier?: string;
    kasir: string;
    catatanNota?: string;
  };
  keranjang?: ItemKeranjang[];
  totalBelanja: number;
  pembayaran?: {
    cashReceived?: number;
    changeReturned?: number;
    kuranganKredit?: number;
    paymentMethod?: string;
    paymentStatus?: string;
    nominalBayar?: number;
    sisaHutangSebelumnya?: number;
    sisaHutangSekarang?: number;
    namaCashbox?: string;
  };
}

export default function NotaDigitalModal({
  visible,
  onClose,
  colors,
  tipe = 'penjualan',
  meta,
  keranjang = [],
  totalBelanja,
  pembayaran
}: NotaDigitalProps) {
  const viewShotRef = useRef<any>(null);
  const [loadingShare, setLoadingShare] = useState(false);

  // State Pengaturan Toko Dinamis
  const [storeData, setStoreData] = useState({
    store_name: 'TOKO ALPIN POS',
    store_address: '',
    store_phone: '',
    header_description: 'Solusi Kasir Penjualan Digital Pintar',
    footer_message: 'Terima Kasih Atas Kunjungan Anda',
    footer_note: 'Barang yang sudah dibeli tidak dapat ditukar/dikembalikan'
  });

  useEffect(() => {
    const muatSettingToko = async () => {
      try {
        const cached = await SecureStore.getItemAsync('store_settings_cache');
        if (cached) {
          const parsed = JSON.parse(cached);
         setStoreData({
  store_name: parsed.store_name || 'TOKO POS', // nama toko tetap wajib ada fallback
  store_address: parsed.store_address ?? '',
  store_phone: parsed.store_phone ?? '',
  header_description: parsed.header_description ?? '',
  footer_message: parsed.footer_message ?? '',
  footer_note: parsed.footer_note ?? ''
});
        }
      } catch (e) {
        console.error('Gagal membaca cache setting toko:', e);
      }
    };
    if (visible) {
      muatSettingToko();
    }
  }, [visible]);

  let labelPartner = 'Pihak Terkait';
  if (tipe === 'penjualan' || tipe === 'pelunasan_piutang') {
    labelPartner = 'Customer';
  } else if (tipe === 'pembelian' || tipe === 'pelunasan_hutang') {
    labelPartner = 'Supplier';
  }

  const isModePelunasan = tipe === 'pelunasan_piutang' || tipe === 'pelunasan_hutang';
  const namaPihak = meta.partner || meta.supplier || 'Umum / Cash';
  const totalQty = keranjang.reduce((acc, curr) => acc + (Number(curr.jml) || 0), 0);

  const formatTanggalLengkap = (tglStr: string) => {
    if (!tglStr) return '';
    if (tglStr.includes(':')) return tglStr;
    const now = new Date();
    const jam = String(now.getHours()).padStart(2, '0');
    const menit = String(now.getMinutes()).padStart(2, '0');
    return `${tglStr} ${jam}:${menit}`;
  };

  const handleKirimWhatsApp = async () => {
    if (!viewShotRef.current) return;
    setLoadingShare(true);

    try {
      const uriGambarTemp = await viewShotRef.current.capture();
      const isBisaShare = await Sharing.isAvailableAsync();
      
      if (!isBisaShare) {
        Alert.alert('Gagal', 'Fitur berbagi tidak didukung di perangkat ini.');
        return;
      }

      await Sharing.shareAsync(uriGambarTemp, {
        mimeType: 'image/png',
        dialogTitle: `Kirim Nota ${meta.invoice}`,
        UTI: 'public.png',
      });
    } catch (e) {
      console.error("Gagal membuat nota digital:", e);
      Alert.alert('Error', 'Gagal memproses gambar nota digital.');
    } finally {
      setLoadingShare(false);
    }
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="center"
      scrollable={true}
      headerContent={
        <View style={styles.headerWrap}>
          <Text style={[styles.txtTitle, { color: colors.textMain }]}>Pratinjau Nota Digital</Text>
        </View>
      }
      footerContent={
        <View style={styles.footerContainer}>
          <TouchableOpacity 
            style={[styles.btnAction, { backgroundColor: colors.border }]} 
            onPress={onClose}
            disabled={loadingShare}
            activeOpacity={0.8}
          >
            <Text style={[styles.txtBtnAction, { color: colors.textMain }]}>TUTUP</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.btnAction, { backgroundColor: '#22c55e' }]} 
            onPress={handleKirimWhatsApp}
            disabled={loadingShare}
            activeOpacity={0.8}
          >
            {loadingShare ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.txtBtnAction}>KIRIM WA</Text>
            )}
          </TouchableOpacity>
        </View>
      }
    >
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.previewScroll}>
        <ViewShot 
          ref={viewShotRef} 
          options={{ format: 'png', quality: 0.95 }}
          style={[styles.strukContainer, { backgroundColor: '#ffffff', borderColor: '#e2e8f0' }]}
        >
          {/* HEADER STRUK DINAMIS */}
          <View style={styles.strukHeader}>
            <Text style={styles.txtNamaToko}>{storeData.store_name.toUpperCase()}</Text>
            {storeData.header_description ? (
              <Text style={styles.txtSubToko}>{storeData.header_description}</Text>
            ) : null}
            {storeData.store_address ? (
              <Text style={styles.txtAlamatToko}>{storeData.store_address}</Text>
            ) : null}
            {storeData.store_phone ? (
              <Text style={styles.txtAlamatToko}>Telp/WA: {storeData.store_phone}</Text>
            ) : null}
            <View style={styles.GarisPutus} />
          </View>

          {/* META INFO */}
          <View style={styles.metaStrukBlock}>
            <View style={styles.rowMetaStruk}>
              <Text style={styles.txtMetaLabel}>No. Faktur / PO</Text>
              <Text style={styles.txtMetaVal}>{meta.invoice}</Text>
            </View>
            <View style={styles.rowMetaStruk}>
              <Text style={styles.txtMetaLabel}>Tanggal & Jam</Text>
              <Text style={styles.txtMetaVal}>{formatTanggalLengkap(meta.tanggal)}</Text>
            </View>
            <View style={styles.rowMetaStruk}>
              <Text style={styles.txtMetaLabel}>Kasir</Text>
              <Text style={styles.txtMetaVal}>{meta.kasir}</Text>
            </View>
            <View style={styles.rowMetaStruk}>
              <Text style={styles.txtMetaLabel}>{labelPartner}</Text>
              <Text style={styles.txtMetaVal}>{namaPihak}</Text>
            </View>
            {pembayaran?.namaCashbox ? (
              <View style={styles.rowMetaStruk}>
                <Text style={styles.txtMetaLabel}>Kas / Rekening</Text>
                <Text style={styles.txtMetaVal}>{pembayaran.namaCashbox}</Text>
              </View>
            ) : null}
            <View style={styles.GarisPutus} />
          </View>

          {/* DAFTAR ITEM (JIKA ADA KERANJANG) */}
          {keranjang && keranjang.length > 0 ? (
            <View style={styles.daftarBelanjaBlock}>
              {keranjang.map((item, idx) => (
                <View key={idx} style={styles.itemStrukRow}>
                  <View style={styles.itemStrukNamaWrap}>
                    <Text style={styles.txtItemNama}>
                      {item.keterangan}
                      {item.catatan ? <Text style={styles.txtItemCatat}> ({item.catatan})</Text> : null}
                    </Text>
                    <Text style={styles.txtItemDetailHitung}>
                      {item.jml} x {Number(item.harga || 0).toLocaleString('id-ID')}
                    </Text>
                  </View>
                  <Text style={styles.txtItemTotalHarga}>
                    {Number(item.total || 0).toLocaleString('id-ID')}
                  </Text>
                </View>
              ))}
              <View style={styles.GarisPutus} />

              {/* STATISTIK BARANG */}
              <View style={styles.summaryRingkasanBlock}>
                <View style={styles.rowSummaryKecil}>
                  <Text style={styles.txtSummaryLabel}>Total Macam Barang</Text>
                  <Text style={styles.txtSummaryVal}>{keranjang.length} Item</Text>
                </View>
                <View style={styles.rowSummaryKecil}>
                  <Text style={styles.txtSummaryLabel}>Total Kuantitas</Text>
                  <Text style={styles.txtSummaryVal}>{totalQty} Pcs</Text>
                </View>
              </View>
            </View>
          ) : null}

          {/* TOTAL & DETAIL BAYAR (TANPA 'Rp') */}
          <View style={styles.grandTotalBlock}>
            <View style={styles.rowTotalStruk}>
              <Text style={styles.txtGrandTotalLabel}>TOTAL TRANSAKSI</Text>
              <Text style={styles.txtGrandTotalVal}>{totalBelanja.toLocaleString('id-ID')}</Text>
            </View>

            {/* KONDISI 1: PELUNASAN KREDIT */}
            {isModePelunasan && pembayaran ? (
              <>
                <View style={[styles.rowSummaryKecil, { marginTop: 4 }]}>
                  <Text style={styles.txtSummaryLabel}>Sisa Tagihan Sebelumnya</Text>
                  <Text style={styles.txtSummaryVal}>
                    {Number(pembayaran.sisaHutangSebelumnya || 0).toLocaleString('id-ID')}
                  </Text>
                </View>
                <View style={styles.rowSummaryKecil}>
                  <Text style={[styles.txtSummaryLabel, { color: '#16a34a', fontWeight: '800' }]}>Nominal Dibayarkan</Text>
                  <Text style={[styles.txtSummaryVal, { color: '#16a34a', fontWeight: '900' }]}>
                    {Number(pembayaran.nominalBayar || 0).toLocaleString('id-ID')}
                  </Text>
                </View>
                <View style={styles.rowSummaryKecil}>
                  <Text style={[styles.txtSummaryLabel, { color: (pembayaran.sisaHutangSekarang || 0) <= 0 ? '#16a34a' : '#dc2626', fontWeight: '800' }]}>
                    Sisa Tagihan Sekarang
                  </Text>
                  <Text style={[styles.txtSummaryVal, { color: (pembayaran.sisaHutangSekarang || 0) <= 0 ? '#16a34a' : '#dc2626', fontWeight: '900', fontSize: 12 }]}>
                    {(pembayaran.sisaHutangSekarang || 0) <= 0 ? 'LUNAS (0)' : Number(pembayaran.sisaHutangSekarang || 0).toLocaleString('id-ID')}
                  </Text>
                </View>
              </>
            ) : null}

            {/* KONDISI 2: TRANSAKSI REGULER */}
            {!isModePelunasan && pembayaran ? (
              <>
                {pembayaran.paymentStatus === 'kredit' ? (
                  <>
                    <View style={[styles.rowSummaryKecil, { marginTop: 4 }]}>
                      <Text style={styles.txtSummaryLabel}>Uang Muka (DP)</Text>
                      <Text style={styles.txtSummaryVal}>
                        {Number(pembayaran.cashReceived || 0).toLocaleString('id-ID')}
                      </Text>
                    </View>
                    <View style={styles.rowSummaryKecil}>
                      <Text style={[styles.txtSummaryLabel, { color: '#ef4444', fontWeight: '700' }]}>Sisa Tagihan / Kredit</Text>
                      <Text style={[styles.txtSummaryVal, { color: '#ef4444', fontWeight: '800' }]}>
                        {Number(pembayaran.kuranganKredit || 0).toLocaleString('id-ID')}
                      </Text>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={[styles.rowSummaryKecil, { marginTop: 4 }]}>
                      <Text style={styles.txtSummaryLabel}>Uang Diterima / Dibayar</Text>
                      <Text style={styles.txtSummaryVal}>
                        {Number(pembayaran.cashReceived || 0).toLocaleString('id-ID')}
                      </Text>
                    </View>
                    <View style={styles.rowSummaryKecil}>
                      <Text style={styles.txtSummaryLabel}>Kembalian</Text>
                      <Text style={styles.txtSummaryVal}>
                        {Number(pembayaran.changeReturned || 0).toLocaleString('id-ID')}
                      </Text>
                    </View>
                  </>
                )}
              </>
            ) : null}

            <View style={styles.GarisPutus} />
          </View>

          {/* CATATAN TRANSAKSI */}
          {meta.catatanNota ? (
            <View style={styles.catatanGlobalBlock}>
              <Text style={styles.txtCatatanHeader}>CATATAN TRANSAKSI:</Text>
              <Text style={styles.txtCatatanIsi}>{meta.catatanNota}</Text>
            </View>
          ) : null}

          {/* FOOTER STRUK DINAMIS */}
          {storeData.footer_message ? (
            <View style={styles.strukFooterPesan}>
              <Text style={styles.txtFooterMsg}>{storeData.footer_message}</Text>
            </View>
          ) : null}

          {storeData.footer_note ? (
            <View style={styles.strukFooterNote}>
              <Text style={styles.txtFooterNote}>* {storeData.footer_note}</Text>
            </View>
          ) : null}

        </ViewShot>
      </ScrollView>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  headerWrap: { flex: 1 },
  txtTitle: { fontSize: 13, fontWeight: '700' },
  previewScroll: { paddingVertical: 10, alignItems: 'center' },
  strukContainer: { width: 330, padding: 16, borderWidth: 1, borderRadius: 4 },
  strukHeader: { alignItems: 'center', marginBottom: 10 },
  txtNamaToko: { fontSize: 14, fontWeight: '900', color: '#1e293b', letterSpacing: 0.3, textAlign: 'center' },
  txtSubToko: { fontSize: 9.5, color: '#64748b', marginTop: 2, fontWeight: '600', textAlign: 'center' },
  txtAlamatToko: { fontSize: 8.5, color: '#94a3b8', marginTop: 1, fontWeight: '500', textAlign: 'center' },

  GarisPutus: { width: '100%', height: 1, borderStyle: 'dashed', borderWidth: 0.8, borderColor: '#cbd5e1', marginVertical: 8 },
  metaStrukBlock: { width: '100%' },
  rowMetaStruk: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  txtMetaLabel: { fontSize: 10, color: '#64748b', fontWeight: '500' },
  txtMetaVal: { fontSize: 10, color: '#334155', fontWeight: '700' },
  daftarBelanjaBlock: { width: '100%' },
  itemStrukRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 },
  itemStrukNamaWrap: { flex: 1, paddingRight: 10 },
  txtItemNama: { fontSize: 11, fontWeight: '700', color: '#1e293b' },
  txtItemCatat: { fontSize: 10, color: '#3b82f6', fontWeight: '600' },
  txtItemDetailHitung: { fontSize: 9, color: '#64748b', marginTop: 2, fontWeight: '500' },
  txtItemTotalHarga: { fontSize: 11, fontWeight: '700', color: '#1e293b', alignSelf: 'center' },
  
  summaryRingkasanBlock: { width: '100%', paddingHorizontal: 2, marginBottom: 2 },
  rowSummaryKecil: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 },
  txtSummaryLabel: { fontSize: 10, color: '#64748b', fontWeight: '500' },
  txtSummaryVal: { fontSize: 10, color: '#475569', fontWeight: '600' },

  grandTotalBlock: { width: '100%' },
  rowTotalStruk: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2 },
  txtGrandTotalLabel: { fontSize: 11, fontWeight: '900', color: '#1e293b' },
  txtGrandTotalVal: { fontSize: 12, fontWeight: '900', color: '#1e293b' },

  catatanGlobalBlock: { width: '100%', padding: 8, backgroundColor: '#f8fafc', borderColor: '#e2e8f0', borderWidth: 1, borderRadius: 6, marginTop: 6, alignItems: 'center' },
  txtCatatanHeader: { fontSize: 9, fontWeight: '800', color: '#0f766e', marginBottom: 2, letterSpacing: 0.3 },
  txtCatatanIsi: { fontSize: 10, color: '#134e4a', fontWeight: '600', textAlign: 'center' },
  
  strukFooterPesan: { alignItems: 'center', marginTop: 6 },
  txtFooterMsg: { fontSize: 9.5, fontWeight: '700', color: '#475569', textAlign: 'center' },
  strukFooterNote: { alignItems: 'center', marginTop: 3, paddingHorizontal: 10 },
  txtFooterNote: { fontSize: 8, fontWeight: '500', color: '#94a3b8', textAlign: 'center', fontStyle: 'italic' },

  logoFooterWrap: { alignItems: 'center', marginTop: 8, marginBottom: 2 },
  txtPowered: { fontSize: 8, color: '#94a3b8', fontWeight: '500' },
  footerContainer: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', gap: 10 },
  btnAction: { flex: 1, paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  txtBtnAction: { color: '#ffffff', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 }
});