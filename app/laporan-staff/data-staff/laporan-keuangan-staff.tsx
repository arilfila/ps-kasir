// app/laporan-staff/data-staff/laporan-keuangan-staff.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Platform,
  Alert
} from 'react-native';
import { useTokoTheme } from '../../../src/styles/theme';
import { 
  Calendar as CalendarIcon, ArrowLeft, ArrowDownLeft, ArrowUpRight, 
  Wallet, Eye, Info 
} from 'lucide-react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { tembakAPI } from '../../../src/services/api';

import ModalUniversal from '../../../src/components/ModalUniversal';
import TransaksiTemplateModal from '../../data-kredit/transaksi-template';

interface MutationItem {
  id: number;
  cashbox_name: string;
  user_name: string;
  type: 'in' | 'out';
  category: string;
  amount: number;
  note: string;
  tanggal: string;
  transaction_id?: number | null;
  purchase_id?: number | null;
}

interface Props {
  staffUsername: string;
  onKembali: () => void;
}

export default function LaporanKeuanganStaffView({ staffUsername, onKembali }: Props) {
  const { colors } = useTokoTheme();

  const [loading, setLoading] = useState(false);
  const [listMutasi, setListMutasi] = useState<MutationItem[]>([]);
  const [summary, setSummary] = useState({ totalIn: 0, totalOut: 0, saldo: 0 });

  // State Date Picker Harian
  const [selectedTanggal, setSelectedTanggal] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerVal, setDatePickerVal] = useState(new Date());

  // State Modal Bottom Sheet & Detail Template
  const [selectedMutation, setSelectedMutation] = useState<MutationItem | null>(null);
  const [modalActionBottomOpen, setModalActionBottomOpen] = useState(false);
  
  const [modalTemplateOpen, setModalTemplateOpen] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [tipeTransaksi, setTipeTransaksi] = useState<'penjualan' | 'pembelian'>('penjualan');
  const [detailMaster, setDetailMaster] = useState<any>(null);
  const [detailKeranjang, setDetailKeranjang] = useState<any[]>([]);

  const formatTanggalStr = (dateObj: Date): string => {
    return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
  };

  // 🌟 FIX BUG TANGGAL: Mem-parse string YYYY-MM-DD kembali ke objek Date yang akurat
  const parseTanggalStr = (strDate: string): Date => {
    const parts = strDate.split('-');
    if (parts.length === 3) {
      return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    }
    return new Date();
  };

  const muatLaporan = useCallback(async (tgl: string) => {
    setLoading(true);
    try {
      const res = await tembakAPI('/api/laporan-staff/data-staff.php', {
        action: 'get_laporan_keuangan',
        username: staffUsername,
        tanggal: tgl,
        page: 1
      });

      if (res && res.status === true) {
        setListMutasi(res.mutations || []);
        setSummary({
          totalIn: res.total_in || 0,
          totalOut: res.total_out || 0,
          saldo: res.saldo || 0
        });
      } else {
        setListMutasi([]);
        setSummary({ totalIn: 0, totalOut: 0, saldo: 0 });
      }
    } catch (e) {
      console.error('Gagal memuat laporan keuangan staff:', e);
    } finally {
      setLoading(false);
    }
  }, [staffUsername]);

  useEffect(() => {
    muatLaporan(selectedTanggal);
  }, [selectedTanggal, muatLaporan]);

  // Klik Baris Mutasi -> Buka Bottom Sheet Aksi
  const handleKlikRowMutasi = (item: MutationItem) => {
    setSelectedMutation(item);
    setModalActionBottomOpen(true);
  };

  // Buka Detail Faktur Transaksi ke TransaksiTemplateModal
  const handleLihatDetailTransaksi = async () => {
    if (!selectedMutation) return;

    const transId = selectedMutation.transaction_id || 0;
    const purchId = selectedMutation.purchase_id || 0;

    if (transId === 0 && purchId === 0) {
      Alert.alert('Informasi Mutasi', 'Ini adalah mutasi kas manual/operasional tanpa rincian barang.');
      return;
    }

    setModalActionBottomOpen(false);
    setModalTemplateOpen(true);
    setLoadingDetail(true);
    setDetailMaster(null);
    setDetailKeranjang([]);

    try {
      const res = await tembakAPI('/api/laporan-staff/data-staff.php', {
        action: 'load_detail',
        transaction_id: transId,
        purchase_id: purchId
      });

      if (res && res.status === true && !res.is_manual) {
        setTipeTransaksi(res.tipe || 'penjualan');
        setDetailMaster(res.data_master);
        setDetailKeranjang(res.data_keranjang || []);
      } else {
        Alert.alert('Tidak Ada Rincian', 'Rincian transaksi tidak ditemukan di server.');
        setModalTemplateOpen(false);
      }
    } catch (e) {
      Alert.alert('Error', 'Gagal memuat rincian transaksi dari server.');
      setModalTemplateOpen(false);
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* TOP BAR HEADER */}
      <View style={[styles.topBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={onKembali} style={styles.btnBack}>
          <ArrowLeft size={18} color={colors.textMain} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 8 }}>
          <Text style={[styles.titleHeader, { color: colors.textMain }]}>Laporan Keuangan Staff</Text>
          <Text style={[styles.subHeader, { color: colors.primary }]}>{staffUsername.toUpperCase()}</Text>
        </View>
      </View>

      {/* FILTER TANGGAL HARIAN */}
      <View style={[styles.filterContainer, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.btnPicker, { backgroundColor: colors.background, borderColor: colors.border }]}
          onPress={() => {
            setDatePickerVal(parseTanggalStr(selectedTanggal));
            setShowDatePicker(true);
          }}
          activeOpacity={0.7}
        >
          <CalendarIcon size={14} color={colors.primary} style={{ marginRight: 6 }} />
          <Text style={[styles.txtPicker, { color: colors.textMain }]}>TANGGAL: {selectedTanggal}</Text>
        </TouchableOpacity>
      </View>

      {/* TABEL SUMMARY 3 KOLOM x 2 BARIS */}
      <View style={[styles.tableSummary, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.tableHeaderRow, { borderBottomColor: colors.border }]}>
          <View style={[styles.colSummary, { borderRightColor: colors.border }]}>
            <ArrowDownLeft size={13} color="#16a34a" style={{ marginRight: 4 }} />
            <Text style={[styles.lblSummaryHeader, { color: '#16a34a' }]}>MASUK</Text>
          </View>
          <View style={[styles.colSummary, { borderRightColor: colors.border }]}>
            <ArrowUpRight size={13} color="#dc2626" style={{ marginRight: 4 }} />
            <Text style={[styles.lblSummaryHeader, { color: '#dc2626' }]}>KELUAR</Text>
          </View>
          <View style={styles.colSummary}>
            <Wallet size={13} color={colors.primary} style={{ marginRight: 4 }} />
            <Text style={[styles.lblSummaryHeader, { color: colors.primary }]}>SALDO</Text>
          </View>
        </View>

        <View style={styles.tableValueRow}>
          <View style={[styles.colSummary, { borderRightColor: colors.border }]}>
            <Text style={[styles.valSummary, { color: '#16a34a' }]}>{summary.totalIn.toLocaleString('id-ID')}</Text>
          </View>
          <View style={[styles.colSummary, { borderRightColor: colors.border }]}>
            <Text style={[styles.valSummary, { color: '#dc2626' }]}>{summary.totalOut.toLocaleString('id-ID')}</Text>
          </View>
          <View style={styles.colSummary}>
            <Text style={[styles.valSummary, { color: colors.primary }]}>{summary.saldo.toLocaleString('id-ID')}</Text>
          </View>
        </View>
      </View>

      {/* DAFTAR MUTASI KAS STAFF */}
      {loading ? (
        <View style={styles.centerFlex}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={listMutasi}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 12 }}
          renderItem={({ item }) => {
            const isMasuk = item.type === 'in';
            return (
              <TouchableOpacity 
                style={[styles.cardItem, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
                onPress={() => handleKlikRowMutasi(item)}
                activeOpacity={0.65}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[styles.txtCategory, { color: colors.textMain }]}>{item.category || 'Mutasi Kas'}</Text>
                  <Text style={[styles.txtNote, { color: colors.textMuted }]}>{item.note || '-'}</Text>
                  <Text style={[styles.txtSub, { color: colors.textMuted }]}>{item.tanggal} • {item.cashbox_name}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.txtNominal, { color: isMasuk ? '#16a34a' : '#dc2626' }]}>
                    {isMasuk ? '+' : '-'}{item.amount.toLocaleString('id-ID')}
                  </Text>
                  <Text style={[styles.badgeType, { backgroundColor: isMasuk ? '#dcfce7' : '#fee2e2', color: isMasuk ? '#15803d' : '#b91c1c' }]}>
                    {isMasuk ? 'MASUK' : 'KELUAR'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={() => (
            <View style={styles.centerFlex}>
              <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 40 }}>Tidak ada transaksi mutasi kas pada tanggal ini.</Text>
            </View>
          )}
        />
      )}

      {/* MODAL 1: POP-UP AKSI BOTTOM (LIHAT TRANSAKSI) */}
      <ModalUniversal
        visible={modalActionBottomOpen}
        onClose={() => setModalActionBottomOpen(false)}
        position="bottom"
        scrollable={false}
        headerContent={
          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }} numberOfLines={1}>
            {selectedMutation?.category} (Rp {selectedMutation?.amount.toLocaleString('id-ID')})
          </Text>
        }
      >
        <View style={styles.actionBottomWrap}>
          {(selectedMutation?.transaction_id || selectedMutation?.purchase_id) ? (
            <TouchableOpacity 
              style={[styles.btnActionRow, { backgroundColor: colors.primary }]}
              onPress={handleLihatDetailTransaksi}
              activeOpacity={0.8}
            >
              <Eye size={16} color="#ffffff" style={{ marginRight: 8 }} />
              <Text style={styles.txtBtnActionRow}>Lihat Transaksi</Text>
            </TouchableOpacity>
          ) : (
            <View style={[styles.infoBoxManual, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Info size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
              <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
                Mutasi Kas Manual / Non-Transaksi Produk
              </Text>
            </View>
          )}
        </View>
      </ModalUniversal>

      {/* MODAL 2: FULL SCREEN TEMPLATE TRANSAKSI DETAIL */}
      <TransaksiTemplateModal
        visible={modalTemplateOpen}
        onClose={() => setModalTemplateOpen(false)}
        loading={loadingDetail}
        tipe={tipeTransaksi}
        mutasiNote={selectedMutation?.note}
        master={detailMaster}
        keranjang={detailKeranjang}
      />

      {/* DATE PICKER HARIAN */}
      {showDatePicker && (
        <DateTimePicker
          value={datePickerVal}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(e: DateTimePickerEvent, d?: Date) => {
            if (Platform.OS === 'android') setShowDatePicker(false);
            if (e.type === 'set' && d) {
              setSelectedTanggal(formatTanggalStr(d));
            }
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  btnBack: { padding: 4 },
  titleHeader: { fontSize: 13, fontWeight: '800' },
  subHeader: { fontSize: 10, fontWeight: '700', marginTop: 1 },

  filterContainer: { paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  btnPicker: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 32, borderWidth: 1, borderRadius: 6 },
  txtPicker: { fontSize: 11, fontWeight: '700' },

  tableSummary: { margin: 12, borderWidth: 1, borderRadius: 8, overflow: 'hidden' },
  tableHeaderRow: { flexDirection: 'row', borderBottomWidth: 1, paddingVertical: 8, backgroundColor: 'rgba(0,0,0,0.02)' },
  tableValueRow: { flexDirection: 'row', paddingVertical: 10 },
  colSummary: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRightWidth: StyleSheet.hairlineWidth },
  lblSummaryHeader: { fontSize: 10, fontWeight: '800' },
  valSummary: { fontSize: 12, fontWeight: '900' },

  centerFlex: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  cardItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  txtCategory: { fontSize: 12, fontWeight: '700' },
  txtNote: { fontSize: 10, marginTop: 2 },
  txtSub: { fontSize: 9, marginTop: 2 },
  txtNominal: { fontSize: 12, fontWeight: '800' },
  badgeType: { fontSize: 8, fontWeight: '800', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 3, marginTop: 2 },

  actionBottomWrap: { width: '100%', gap: 8, paddingVertical: 6 },
  btnActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 8 },
  txtBtnActionRow: { color: '#ffffff', fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },
  infoBoxManual: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderWidth: 1, borderRadius: 8 }
});