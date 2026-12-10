import React from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  FlatList, 
  ActivityIndicator, 
  TouchableOpacity 
} from 'react-native';
import ModalUniversal from '../../src/components/ModalUniversal';
import { History, Calendar, CreditCard, CheckCircle, AlertCircle } from 'lucide-react-native';

export interface RiwayatPembayaranItem {
  id: number;
  tanggal: string;
  nominal: number;
  sumber_dana: string;
  kategori: string;
  kasir: string;
  keterangan: string;
}

interface ModalRiwayatPembayaranProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  loading: boolean;
  info: {
    invoice_number?: string;
    supplier_name?: string;
    grand_total?: number;
    total_terbayar?: number;
    sisa_hutang?: number;
    payment_status?: string;
  } | null;
  riwayat: RiwayatPembayaranItem[];
}

export default function ModalRiwayatPembayaran({
  visible,
  onClose,
  colors,
  loading,
  info,
  riwayat
}: ModalRiwayatPembayaranProps) {
  const isLunas = (info?.sisa_hutang || 0) <= 0;

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="center"
      headerContent={
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <History size={16} color={colors.primary} style={{ marginRight: 6 }} />
          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }}>
            DATA RIWAYAT PEMBAYARAN
          </Text>
        </View>
      }
      footerContent={
        <TouchableOpacity 
          style={[styles.btnTutup, { backgroundColor: colors.border }]} 
          onPress={onClose}
          activeOpacity={0.8}
        >
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMain }}>TUTUP</Text>
        </TouchableOpacity>
      }
    >
      <View style={styles.container}>
        {/* INFO RINGKASAN INVOICE & SISA TAGIHAN */}
        <View style={[styles.cardSummary, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.rowSummary}>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>No. Invoice PO</Text>
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textMain }}>
              {info?.invoice_number || '-'}
            </Text>
          </View>
          <View style={[styles.rowSummary, { marginTop: 4 }]}>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>Supplier</Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary }}>
              {info?.supplier_name?.toUpperCase() || '-'}
            </Text>
          </View>
          <View style={[styles.garisPemisah, { backgroundColor: colors.border }]} />
          <View style={styles.rowSummary}>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>Total Tagihan</Text>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMain }}>
              Rp {Number(info?.grand_total || 0).toLocaleString('id-ID')}
            </Text>
          </View>
          <View style={[styles.rowSummary, { marginTop: 3 }]}>
            <Text style={{ fontSize: 11, color: '#16a34a', fontWeight: '600' }}>Total Dibayar (DP + Cicil)</Text>
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#16a34a' }}>
              Rp {Number(info?.total_terbayar || 0).toLocaleString('id-ID')}
            </Text>
          </View>
          <View style={[styles.rowSummary, { marginTop: 3 }]}>
            <Text style={{ fontSize: 11, color: isLunas ? '#16a34a' : '#dc2626', fontWeight: '700' }}>
              {isLunas ? 'Status' : 'Sisa Hutang'}
            </Text>
            <Text style={{ fontSize: 13, fontWeight: '900', color: isLunas ? '#16a34a' : '#dc2626' }}>
              {isLunas ? 'LUNAS' : `Rp ${Number(info?.sisa_hutang || 0).toLocaleString('id-ID')}`}
            </Text>
          </View>
        </View>

        {/* DAFTAR LOG PEMBAYARAN */}
        <Text style={[styles.lblList, { color: colors.textMuted }]}>
          LOG TRANSAKSI KELUAR / ANGSURAN:
        </Text>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="small" color={colors.primary} />
            <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 6 }}>Memuat riwayat pembayaran...</Text>
          </View>
        ) : riwayat.length === 0 ? (
          <View style={styles.centerBox}>
            <AlertCircle size={28} color={colors.textMuted} style={{ marginBottom: 6, opacity: 0.6 }} />
            <Text style={{ fontSize: 11, color: colors.textMuted, textAlign: 'center' }}>
              Belum ada riwayat pembayaran atau pencatatan kas keluar untuk transaksi ini.
            </Text>
          </View>
        ) : (
          <View style={styles.listWrap}>
            {riwayat.map((item, idx) => {
              const isDP = item.kategori === 'PEMBELIAN_DP';
              return (
                <View 
                  key={item.id.toString()} 
                  style={[styles.itemCard, { backgroundColor: colors.background, borderColor: colors.border }]}
                >
                  <View style={styles.itemHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                      <Calendar size={12} color={colors.textMuted} style={{ marginRight: 4 }} />
                      <Text style={{ fontSize: 10.5, fontWeight: '600', color: colors.textMain }}>
                        {item.tanggal}
                      </Text>
                    </View>
                    <View style={[styles.badgeTipe, { backgroundColor: isDP ? '#dbeafe' : '#dcfce7' }]}>
                      <Text style={[styles.txtBadgeTipe, { color: isDP ? '#1e40af' : '#15803d' }]}>
                        {isDP ? 'UANG MUKA (DP)' : `ANGSURAN #${idx + (riwayat.some(r => r.kategori === 'PEMBELIAN_DP') ? 0 : 1)}`}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.itemBody}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 10, color: colors.textMuted }}>
                        Kas: <Text style={{ fontWeight: '700', color: colors.textMain }}>{item.sumber_dana}</Text> • Kasir: {item.kasir}
                      </Text>
                      {item.keterangan ? (
                        <Text style={{ fontSize: 9.5, color: colors.textMuted, marginTop: 2 }} numberOfLines={1}>
                          {item.keterangan}
                        </Text>
                      ) : null}
                    </View>

                    <Text style={{ fontSize: 13, fontWeight: '900', color: '#16a34a', marginLeft: 8 }}>
                      +Rp {Number(item.nominal).toLocaleString('id-ID')}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', paddingVertical: 4 },
  cardSummary: { padding: 10, borderRadius: 8, borderWidth: 1, marginBottom: 8 },
  rowSummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  garisPemisah: { height: StyleSheet.hairlineWidth, marginVertical: 6 },
  lblList: { fontSize: 10, fontWeight: '800', letterSpacing: 0.3, marginBottom: 6 },
  centerBox: { padding: 24, alignItems: 'center', justifyContent: 'center' },
  listWrap: { maxHeight: 280 },
  itemCard: { padding: 9, borderRadius: 6, borderWidth: 1, marginBottom: 6 },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  badgeTipe: { paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 3 },
  txtBadgeTipe: { fontSize: 8.5, fontWeight: '800' },
  itemBody: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  btnTutup: { width: '100%', paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center' }
});