// app/data-kredit/transaksi-template.tsx
import React, { useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  FlatList, 
  TouchableOpacity, 
  StatusBar,
  Modal,
  SafeAreaView,
  ActivityIndicator
} from 'react-native';
import { useTokoTheme } from '../../src/styles/theme';
import { ArrowLeft, Share2, Info, FileText } from 'lucide-react-native';
import NotaDigitalModal from './nota-digital';

interface ItemKeranjang {
  id?: number;
  id_produk?: number;
  keterangan: string;
  jml: number;
  harga: number;
  total: number;
  catatan?: string;
}

interface TransaksiTemplateProps {
  visible: boolean;
  onClose: () => void;
  loading?: boolean;
  tipe?: 'penjualan' | 'pembelian';
  mutasiNote?: string | null; // 🌟 Catatan/Deskripsi Mutasi Kas
  master: {
    id?: number;
    invoice_number: string;
    tanggal: string;
    customer_name?: string;
    supplier_name?: string;
    cashier_name?: string;
    note?: string;
    grand_total: number;
    cash_received?: number;
    change_returned?: number;
    kurangan_kredit?: number;
    payment_status?: string;
    payment_method?: string;
    due_date?: string;
  } | null;
  keranjang: ItemKeranjang[];
}

const toTitleCase = (text: string) => {
  if (!text) return '';
  return text
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

export default function TransaksiTemplateModal({
  visible,
  onClose,
  loading = false,
  tipe = 'pembelian',
  mutasiNote,
  master,
  keranjang
}: TransaksiTemplateProps) {
  const { colors, fonts, isDark } = useTokoTheme();
  const [modalNotaOpen, setModalNotaOpen] = useState(false);

  if (!visible) return null;

  const isPenjualan = tipe === 'penjualan';
  const warnaLatarBlok = isDark ? '#10b981' : '#065f46';
  const warnaIkonTeksBlok = '#ffffff';

  const namaPartner = isPenjualan 
    ? (master?.customer_name || 'Umum / Cash') 
    : (master?.supplier_name || 'Umum / Cash');

  const metaData = [
    { label: 'Kasir', val: master?.cashier_name || 'Kasir POS', color: colors.textMain },
    { label: isPenjualan ? 'No. Faktur' : 'Nomor PO', val: master?.invoice_number || '-', color: colors.textMain },
    { label: 'Tanggal', val: master?.tanggal || '-', color: colors.textMain },
    { label: isPenjualan ? 'Customer' : 'Supplier', val: namaPartner, color: colors.primary },
    { label: 'Status Dokumen', val: '🔒 DETAIL TRANSAKSI (READ-ONLY)', color: '#ef4444' }
  ];

  if (master?.payment_status) {
    metaData.push({ 
      label: 'Status Pembayaran', 
      val: `${master.payment_status.toUpperCase()} (${(master.payment_method || 'CASH').toUpperCase()})`, 
      color: master.payment_status === 'kredit' ? '#d97706' : '#16a34a' 
    });
  }

  if (master?.due_date) {
    metaData.push({ label: 'Jatuh Tempo', val: master.due_date, color: '#d97706' });
  }

  if (master?.note) {
    metaData.push({ label: 'Catatan Faktur', val: master.note, color: colors.textMuted });
  }

  const renderBarisItem = ({ item, index }: { item: ItemKeranjang; index: number }) => {
    return (
      <View style={[styles.tableRow, { borderBottomColor: colors.border }]}>
        <View style={[styles.colNo, { borderRightColor: colors.border }]}>
          <Text style={{ color: colors.textMuted, textAlign: 'center', fontSize: 11 }}>
            {index + 1}
          </Text>
        </View>
        <View style={[styles.colKeterangan, { borderRightColor: colors.border }]}>
          <Text style={{ fontSize: 13, color: colors.textMain, fontWeight: '500' }}>
            {toTitleCase(item.keterangan)}
            {item.catatan ? <Text style={{ color: '#0055de', fontWeight: '700' }}> {item.catatan}</Text> : null}
          </Text>
          <Text style={styles.txtHargaUnit}>
            @{Number(item.harga || 0).toLocaleString('id-ID')}
          </Text>
        </View>
        <View style={[styles.colJml, { borderRightColor: colors.border }]}>
          <Text style={{ color: colors.textMain, textAlign: 'center', fontSize: 12, fontWeight: '600' }}>
            {item.jml}
          </Text>
        </View>
        <View style={styles.colTotal}>
          <Text style={{ color: colors.textMain, textAlign: 'right', fontSize: 13, fontWeight: '700' }}>
            {Number(item.total || 0).toLocaleString('id-ID')}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <>
      <Modal
        visible={visible}
        animationType="slide"
        transparent={false}
        onRequestClose={onClose}
      >
        <SafeAreaView style={[styles.fullContainer, { backgroundColor: colors.background }]}>
          <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.card} />

          {/* TOP BAR HEADER */}
          <View style={[styles.topBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
            <TouchableOpacity onPress={onClose} style={styles.btnKembali} activeOpacity={0.7}>
              <ArrowLeft size={20} color={colors.textMain} />
            </TouchableOpacity>
            
            <View style={{ flex: 1, marginLeft: 6 }}>
              <Text style={[styles.topBarTitle, { color: colors.textMain }]} numberOfLines={1}>
                {isPenjualan ? 'Detail Transaksi Penjualan' : 'Detail Transaksi Pembelian'}
              </Text>
              <Text style={[styles.topBarSub, { color: colors.textMuted }]} numberOfLines={1}>
                {master?.invoice_number || 'Memuat...'}
              </Text>
            </View>

            {master && (
              <TouchableOpacity 
                style={[styles.btnPrintHeader, { backgroundColor: colors.primary + '15', borderColor: colors.primary + '30' }]} 
                onPress={() => setModalNotaOpen(true)}
                activeOpacity={0.7}
              >
                <Share2 size={16} color={colors.primary} />
              </TouchableOpacity>
            )}
          </View>

          {loading ? (
            <View style={styles.centerLoading}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={{ marginTop: 10, fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>
                Memuat rincian dokumen...
              </Text>
            </View>
          ) : (
            <View style={{ flex: 1 }}>

              {/* 🌟 BANNER KHUSUS DESKRIPSI MUTASI KAS (TERPISAH DI ATAS) */}
              {mutasiNote ? (
                <View style={[styles.bannerMutasiNote, { backgroundColor: isDark ? '#1e293b' : '#eff6ff', borderColor: isDark ? '#3b82f6' : '#bfdbfe' }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
                    <Info size={13} color="#2563eb" style={{ marginRight: 5 }} />
                    <Text style={[styles.lblMutasiNote, { color: '#2563eb' }]}>CATATAN DESKRIPSI MUTASI KAS:</Text>
                  </View>
                  <Text style={[styles.valMutasiNote, { color: colors.textMain }]}>{mutasiNote}</Text>
                </View>
              ) : null}

              {/* META INFO */}
              <View style={{ backgroundColor: colors.card }}>
                {metaData.map((it, idx, arr) => (
                  <View 
                    key={idx} 
                    style={[
                      styles.metaRow, 
                      { borderBottomColor: colors.border, borderBottomWidth: idx === arr.length - 1 ? 1 : StyleSheet.hairlineWidth }
                    ]}
                  >
                    <Text style={styles.metaLabelTxt}>{it.label}</Text>
                    <Text style={[styles.metaValTxt, { color: it.color }]}>{it.val}</Text>
                  </View>
                ))}
              </View>

              {/* TABLE HEADER */}
              <View style={[styles.tableHeader, { backgroundColor: warnaLatarBlok, borderBottomColor: colors.border }]}>
                <View style={[styles.colNo, { borderRightColor: colors.border }]}>
                  <Text style={[styles.tableHeaderTxt, { color: warnaIkonTeksBlok }]}>NO</Text>
                </View>
                <View style={[styles.colKeterangan, { borderRightColor: colors.border }]}>
                  <Text style={[styles.tableHeaderTxt, { color: warnaIkonTeksBlok, textAlign: 'left' }]}>KETERANGAN BARANG</Text>
                </View>
                <View style={[styles.colJml, { borderRightColor: colors.border }]}>
                  <Text style={[styles.tableHeaderTxt, { color: warnaIkonTeksBlok }]}>JML</Text>
                </View>
                <View style={styles.colTotal}>
                  <Text style={[styles.tableHeaderTxt, { color: warnaIkonTeksBlok, textAlign: 'right' }]}>TOTAL</Text>
                </View>
              </View>

              {/* DAFTAR ITEM */}
              <FlatList
                data={keranjang}
                keyExtractor={(_, index) => index.toString()}
                renderItem={renderBarisItem}
                style={{ flex: 1 }}
                showsVerticalScrollIndicator={true}
                ListEmptyComponent={
                  <View style={{ padding: 40, alignItems: 'center' }}>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>Tidak ada rincian barang.</Text>
                  </View>
                }
              />

              {/* PANEL SUMMARY BAWAH (TANPA 'Rp') */}
              <View style={[styles.bottomPanel, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
                <View style={styles.rowSummary}>
                  <Text style={[styles.txtSummaryLabel, { color: colors.textMuted }]}>TOTAL TRANSAKSI</Text>
                  <Text style={[styles.txtSummaryVal, { color: colors.textMain, fontWeight: '800' }]}>
                    {Number(master?.grand_total || 0).toLocaleString('id-ID')}
                  </Text>
                </View>

                {master?.payment_status === 'kredit' ? (
                  <>
                    <View style={styles.rowSummary}>
                      <Text style={[styles.txtSummaryLabel, { color: colors.textMuted }]}>UANG MUKA (DP)</Text>
                      <Text style={[styles.txtSummaryVal, { color: colors.textMain }]}>
                        {Number(master?.cash_received || 0).toLocaleString('id-ID')}
                      </Text>
                    </View>
                    <View style={[styles.rowSummary, { marginTop: 4, paddingTop: 4, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border }]}>
                      <Text style={[styles.txtSummaryLabel, { color: '#dc2626', fontWeight: '800' }]}>SISA TAGIHAN / KREDIT</Text>
                      <Text style={[styles.txtSummaryVal, { color: '#dc2626', fontWeight: '900', fontSize: 15 }]}>
                        {Number(master?.kurangan_kredit || 0).toLocaleString('id-ID')}
                      </Text>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={styles.rowSummary}>
                      <Text style={[styles.txtSummaryLabel, { color: colors.textMuted }]}>UANG DITERIMA / DIBAYAR</Text>
                      <Text style={[styles.txtSummaryVal, { color: colors.textMain }]}>
                        {Number(master?.cash_received || 0).toLocaleString('id-ID')}
                      </Text>
                    </View>
                    <View style={styles.rowSummary}>
                      <Text style={[styles.txtSummaryLabel, { color: colors.textMuted }]}>KEMBALIAN</Text>
                      <Text style={[styles.txtSummaryVal, { color: '#16a34a', fontWeight: '700' }]}>
                        {Number(master?.change_returned || 0).toLocaleString('id-ID')}
                      </Text>
                    </View>
                  </>
                )}

                <TouchableOpacity 
                  style={[styles.btnTutupFull, { backgroundColor: colors.border }]} 
                  activeOpacity={0.8} 
                  onPress={onClose}
                >
                  <Text style={[styles.txtBtnTutupFull, { color: colors.textMain, fontWeight: fonts.weightBold }]}>
                    TUTUP
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </SafeAreaView>
      </Modal>

      {/* SUB-MODAL NOTA DIGITAL */}
      {master && (
        <NotaDigitalModal
          visible={modalNotaOpen}
          onClose={() => setModalNotaOpen(false)}
          colors={colors}
          tipe={tipe}
          meta={{
            invoice: master.invoice_number,
            tanggal: master.tanggal,
            partner: namaPartner,
            kasir: master.cashier_name || 'Kasir POS',
            catatanNota: master.note
          }}
          keranjang={keranjang}
          totalBelanja={master.grand_total}
          pembayaran={{
            cashReceived: master.cash_received,
            changeReturned: master.change_returned,
            kuranganKredit: master.kurangan_kredit,
            paymentMethod: master.payment_method,
            paymentStatus: master.payment_status
          }}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  fullContainer: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1 },
  btnKembali: { padding: 6, marginRight: 2 },
  topBarTitle: { fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  topBarSub: { fontSize: 11, fontWeight: '500', marginTop: 1 },
  btnPrintHeader: { width: 34, height: 34, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginLeft: 8 },
  centerLoading: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  // BANNER KHUSUS DESKRIPSI MUTASI
  bannerMutasiNote: { marginHorizontal: 14, marginTop: 10, marginBottom: 6, padding: 8, borderWidth: 1, borderRadius: 6 },
  lblMutasiNote: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.3 },
  valMutasiNote: { fontSize: 11, fontWeight: '600', marginTop: 1 },

  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 4.5 },
  metaLabelTxt: { fontSize: 11, fontWeight: '400', color: '#6b7280' },
  metaValTxt: { fontSize: 11, fontWeight: '600' },

  tableHeader: { flexDirection: 'row', width: '100%', borderTopWidth: 1.5, borderBottomWidth: 1.5 },
  tableHeaderTxt: { fontSize: 10, fontWeight: '800', textAlign: 'center' },

  colNo: { width: 34, paddingVertical: 5, justifyContent: 'center', borderRightWidth: 1.5 },
  colKeterangan: { flex: 3, paddingVertical: 5, paddingHorizontal: 8, justifyContent: 'center', borderRightWidth: 1.5 },
  colJml: { width: 48, paddingVertical: 5, justifyContent: 'center', borderRightWidth: 1.5 },
  colTotal: { flex: 1.3, paddingVertical: 5, paddingRight: 8, justifyContent: 'center' },

  tableRow: { flexDirection: 'row', width: '100%', borderBottomWidth: StyleSheet.hairlineWidth },
  txtHargaUnit: { fontSize: 10, marginTop: 2, fontWeight: '500', color: '#16a34a' },

  bottomPanel: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, borderTopWidth: 1 },
  rowSummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2.5 },
  txtSummaryLabel: { fontSize: 11, fontWeight: '600' },
  txtSummaryVal: { fontSize: 12, fontWeight: '700' },

  btnTutupFull: { width: '100%', paddingVertical: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  txtBtnTutupFull: { fontSize: 12, letterSpacing: 0.3 }
});