// app/laporan-keuangan/arus-uang.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  FlatList, 
  ActivityIndicator, 
  StatusBar,
  Alert
} from 'react-native';
import { useTokoTheme } from '../../src/styles/theme';
import { 
  Search, X, Wallet, ChevronDown, Check, AlertCircle, 
  ArrowDownLeft, ArrowUpRight, DollarSign, Eye, FileText, Info 
} from 'lucide-react-native';
import { tembakAPI } from '../../src/services/api';
import ModalUniversal from '../../src/components/ModalUniversal';
import TransaksiTemplateModal from '../data-kredit/transaksi-template';

interface MutasiItem {
  id: number;
  cashbox_id: number;
  transaction_id?: number | null;
  purchase_id?: number | null;
  cashbox_name: string;
  user_name: string;
  type: 'in' | 'out';
  category: string;
  amount: number;
  note: string | null;
  tanggal: string;
  partner_name: string;
}

interface CashboxItem {
  id: number;
  name: string;
  type?: string;
}

// 🌟 KOMPONEN BARIS MUTASI KAS (KIRI: 3 BARIS DENGAN NAMA PARTNER DI BARIS 2)
const MutasiCardItem = React.memo(({ item, colors, isDark, onPressItem }: { item: MutasiItem; colors: any; isDark: boolean; onPressItem: (item: MutasiItem) => void }) => {
  const isIn = item.type === 'in';
  const warnaNominal = isIn ? '#16a34a' : '#ef4444';
  const tandaNominal = isIn ? '' : '- ';

  return (
    <TouchableOpacity 
      style={[styles.cardMutasi, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
      onPress={() => onPressItem(item)}
      activeOpacity={0.65}
    >
      {/* SISI KIRI (3 BARIS) */}
      <View style={styles.colKiri}>
        {/* Baris 1: Nama user/kasir */}
        <Text style={[styles.txtUser, { color: colors.textMain }]} numberOfLines={1}>
          {item.user_name.toUpperCase()}
        </Text>

        {/* Baris 2: Kategori + Nama Customer/Supplier */}
        <Text style={[styles.txtKategori, { color: colors.textMuted }]} numberOfLines={1}>
          {item.category.toUpperCase()}
          {item.partner_name ? (
            <Text style={{ color: colors.primary, fontWeight: '700' }}> • {item.partner_name.toUpperCase()}</Text>
          ) : null}
        </Text>

        {/* Baris 3: Tanggal beserta jam */}
        <Text style={[styles.txtTanggal, { color: colors.textMuted }]}>
          {item.tanggal} • <Text style={{ color: colors.textMain, fontWeight: '600' }}>{item.cashbox_name}</Text>
        </Text>
      </View>

      {/* SISI KANAN (HANYA NOMINAL TANPA 'Rp' DENGAN INDIKATOR WARNA) */}
      <View style={styles.colKanan}>
        <Text style={[styles.txtNominal, { color: warnaNominal }]}>
          {tandaNominal}{item.amount.toLocaleString('id-ID')}
        </Text>
      </View>
    </TouchableOpacity>
  );
});

export default function LaporanArusUangScreen() {
  const { colors, isDark, fonts } = useTokoTheme();

  const [listMutasi, setListMutasi] = useState<MutasiItem[]>([]);
  const [listCashbox, setListCashbox] = useState<CashboxItem[]>([]);
  const [selectedCashbox, setSelectedCashbox] = useState<CashboxItem | null>(null);
  const [modalCashboxOpen, setModalCashboxOpen] = useState(false);

  const [cariQuery, setCariQuery] = useState('');
  const [loadingAwal, setLoadingAwal] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);

  // Ringkasan Keuangan 3 Kolom
  const [totalIn, setTotalIn] = useState(0);
  const [totalOut, setTotalOut] = useState(0);
  const [saldo, setSaldo] = useState(0);

  // State Modal Bottom Aksi & Template Detail Transaksi
  const [selectedItem, setSelectedItem] = useState<MutasiItem | null>(null);
  const [modalActionBottomOpen, setModalActionBottomOpen] = useState(false);
  const [modalManualDetailOpen, setModalManualDetailOpen] = useState(false);
  const [modalTemplateOpen, setModalTemplateOpen] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailTipe, setDetailTipe] = useState<'penjualan' | 'pembelian'>('penjualan');
  const [detailMaster, setDetailMaster] = useState<any>(null);
  const [detailKeranjang, setDetailKeranjang] = useState<any[]>([]);

  const delayTimerRef = useRef<any>(null);

  const ambilDaftarCashbox = async () => {
    try {
      const res = await tembakAPI('/api/laporan-keuangan/arus-uang.php', { action: 'get_cashboxes' });
      if (res && res.status === true && Array.isArray(res.cashboxes)) {
        setListCashbox(res.cashboxes);
      }
    } catch (e) {
      console.error('Gagal mengambil daftar cashbox:', e);
    }
  };

  const muatDataMutasi = useCallback(async (
    pageTarget: number,
    querySearch: string,
    cashboxId: number,
    isRefresh = false
  ) => {
    if (pageTarget > 1 && isLast && !isRefresh) return;

    if (isRefresh) {
      setRefreshing(true);
    } else if (pageTarget === 1 && listMutasi.length === 0) {
      setLoadingAwal(true);
    } else if (pageTarget > 1) {
      setLoadingMore(true);
    }

    try {
      const payload = {
        action: 'get_list',
        cashbox_id: cashboxId,
        search: querySearch,
        page: pageTarget,
        limit: 25
      };

      const res = await tembakAPI('/api/laporan-keuangan/arus-uang.php', payload);

      if (res && res.status === true && Array.isArray(res.mutations)) {
        setListMutasi(prev => pageTarget === 1 ? res.mutations : [...prev, ...res.mutations]);
        setTotalIn(res.total_in || 0);
        setTotalOut(res.total_out || 0);
        setSaldo(res.saldo || 0);
        setIsLast(res.is_last);
        setPage(res.page);
      } else {
        if (pageTarget === 1) {
          setListMutasi([]);
          setTotalIn(0);
          setTotalOut(0);
          setSaldo(0);
        }
      }
    } catch (e) {
      console.error('Gagal memuat arus uang:', e);
    } finally {
      setLoadingAwal(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [isLast, listMutasi.length]);

  useEffect(() => {
    ambilDaftarCashbox();
    muatDataMutasi(1, '', 0);
    return () => {
      if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    };
  }, []);

  const handleCariTeks = (text: string) => {
    setCariQuery(text);
    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);

    delayTimerRef.current = setTimeout(() => {
      setPage(1);
      setIsLast(false);
      muatDataMutasi(1, text, selectedCashbox?.id || 0);
    }, 250);
  };

  const handlePilihCashbox = (cb: CashboxItem | null) => {
    setSelectedCashbox(cb);
    setModalCashboxOpen(false);
    setPage(1);
    setIsLast(false);
    muatDataMutasi(1, cariQuery, cb ? cb.id : 0);
  };

  const handleRefresh = () => {
    setPage(1);
    setIsLast(false);
    muatDataMutasi(1, cariQuery, selectedCashbox?.id || 0, true);
  };

  const handleLoadMore = () => {
    if (!loadingAwal && !loadingMore && !isLast) {
      muatDataMutasi(page + 1, cariQuery, selectedCashbox?.id || 0);
    }
  };

  const handleKlikRow = useCallback((item: MutasiItem) => {
    setSelectedItem(item);
    setModalActionBottomOpen(true);
  }, []);

  // 🌟 Aksi Buka Transaksi
  const handleBukaTransaksi = async () => {
    if (!selectedItem) return;

    // Jika mutasi manual (bensin/kasbon/operasional)
    if (!selectedItem.transaction_id && !selectedItem.purchase_id) {
      setModalActionBottomOpen(false);
      setModalManualDetailOpen(true);
      return;
    }

    setModalActionBottomOpen(false);
    setModalTemplateOpen(true);
    setLoadingDetail(true);
    setDetailMaster(null);
    setDetailKeranjang([]);

    try {
      const res = await tembakAPI('/api/laporan-keuangan/arus-uang.php', {
        action: 'load_detail',
        transaction_id: selectedItem.transaction_id || 0,
        purchase_id: selectedItem.purchase_id || 0
      });

      if (res && res.status === true) {
        setDetailTipe(res.tipe || 'penjualan');
        setDetailMaster(res.data_master);
        setDetailKeranjang(res.data_keranjang || []);
      } else {
        Alert.alert('Gagal', res?.message || 'Gagal memuat detail transaksi.');
        setModalTemplateOpen(false);
      }
    } catch (e) {
      Alert.alert('Error', 'Gagal terhubung ke server.');
      setModalTemplateOpen(false);
    } finally {
      setLoadingDetail(false);
    }
  };

  const renderItem = useCallback(({ item }: { item: MutasiItem }) => {
    return <MutasiCardItem item={item} colors={colors} isDark={isDark} onPressItem={handleKlikRow} />;
  }, [colors, isDark, handleKlikRow]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />

      {/* FILTER TOP BAR */}
      <View style={[styles.topSection, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        
        {/* 1. PILIH CASHBOX DROPDOWN FILTER */}
        <TouchableOpacity 
          style={[styles.filterSelectorBtn, { backgroundColor: colors.background, borderColor: selectedCashbox ? colors.primary : colors.border }]}
          onPress={() => setModalCashboxOpen(true)}
          activeOpacity={0.7}
        >
          <Wallet size={14} color={selectedCashbox ? colors.primary : colors.textMuted} style={{ marginRight: 6 }} />
          <Text style={[styles.txtSelector, { color: selectedCashbox ? colors.primary : colors.textMain }]} numberOfLines={1}>
            {selectedCashbox ? `CASHBOX: ${selectedCashbox.name.toUpperCase()}` : 'SEMUA SUMBER KAS / CASHBOX'}
          </Text>
          <ChevronDown size={14} color={colors.textMuted} />
        </TouchableOpacity>

        {/* 2. SEARCH BAR */}
        <View style={[styles.searchWrapper, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Search size={14} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchField, { color: colors.textMain }]}
            placeholder="Cari kasir, kategori, partner..."
            placeholderTextColor={colors.textMuted}
            value={cariQuery}
            onChangeText={handleCariTeks}
          />
          {cariQuery.length > 0 && (
            <TouchableOpacity onPress={() => handleCariTeks('')}>
              <X size={14} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* 3. TABEL RINGKASAN ARUS UANG 3 KOLOM */}
        <View style={[styles.summaryTableWrapper, { backgroundColor: colors.background, borderColor: colors.border }]}>
          {/* Kolom 1: Uang Masuk */}
          <View style={[styles.summaryCol, { borderRightColor: colors.border, borderRightWidth: 1 }]}>
            <View style={styles.rowLabelSummary}>
              <ArrowDownLeft size={11} color="#16a34a" style={{ marginRight: 3 }} />
              <Text style={[styles.lblColSummary, { color: '#16a34a' }]}>MASUK</Text>
            </View>
            <Text style={[styles.valColSummary, { color: '#16a34a' }]} numberOfLines={1}>
              {totalIn.toLocaleString('id-ID')}
            </Text>
          </View>

          {/* Kolom 2: Uang Keluar */}
          <View style={[styles.summaryCol, { borderRightColor: colors.border, borderRightWidth: 1 }]}>
            <View style={styles.rowLabelSummary}>
              <ArrowUpRight size={11} color="#dc2626" style={{ marginRight: 3 }} />
              <Text style={[styles.lblColSummary, { color: '#dc2626' }]}>KELUAR</Text>
            </View>
            <Text style={[styles.valColSummary, { color: '#dc2626' }]} numberOfLines={1}>
              {totalOut.toLocaleString('id-ID')}
            </Text>
          </View>

          {/* Kolom 3: Saldo Bersih */}
          <View style={styles.summaryCol}>
            <View style={styles.rowLabelSummary}>
              <DollarSign size={11} color={saldo >= 0 ? colors.primary : '#dc2626'} style={{ marginRight: 3 }} />
              <Text style={[styles.lblColSummary, { color: saldo >= 0 ? colors.primary : '#dc2626' }]}>SALDO</Text>
            </View>
            <Text style={[styles.valColSummary, { color: saldo >= 0 ? colors.primary : '#dc2626' }]} numberOfLines={1}>
              {saldo.toLocaleString('id-ID')}
            </Text>
          </View>
        </View>

      </View>

      {/* 4. DAFTAR MUTASI ARUS UANG */}
      {loadingAwal ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : listMutasi.length === 0 ? (
        <View style={styles.centerBox}>
          <AlertCircle size={38} color={colors.textMuted} style={{ marginBottom: 8, opacity: 0.5 }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600', textAlign: 'center' }}>
            Tidak ada riwayat mutasi arus kas pada filter yang dipilih.
          </Text>
        </View>
      ) : (
        <FlatList
          data={listMutasi}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listWrap}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={5}
          removeClippedSubviews={true}
          getItemLayout={(_, index) => ({ length: 65, offset: 65 * index, index })}
          ListFooterComponent={() => loadingMore ? <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 10 }} /> : null}
          showsVerticalScrollIndicator={true}
        />
      )}

      {/* MODAL 1: BOTTOM ACTION MODAL */}
      <ModalUniversal
        visible={modalActionBottomOpen}
        onClose={() => setModalActionBottomOpen(false)}
        position="bottom"
        scrollable={false}
        headerContent={
          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }} numberOfLines={1}>
            {selectedItem?.category.toUpperCase()} • {selectedItem?.user_name.toUpperCase()}
          </Text>
        }
      >
        <View style={styles.actionBottomWrap}>
          <TouchableOpacity 
            style={[styles.btnActionRow, { backgroundColor: colors.primary }]}
            onPress={handleBukaTransaksi}
            activeOpacity={0.8}
          >
            <Eye size={16} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.txtBtnActionRow}>Buka Transaksi</Text>
          </TouchableOpacity>
        </View>
      </ModalUniversal>

      {/* MODAL 2: PILIH CASHBOX */}
      <ModalUniversal
        visible={modalCashboxOpen}
        onClose={() => setModalCashboxOpen(false)}
        position="center"
        headerContent={
          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }}>Pilih Sumber Kas / Cashbox</Text>
        }
      >
        <View style={styles.cashboxListWrap}>
          <TouchableOpacity
            style={[
              styles.btnCashboxItem,
              { backgroundColor: selectedCashbox === null ? colors.primary + '15' : colors.card, borderColor: selectedCashbox === null ? colors.primary : colors.border }
            ]}
            onPress={() => handlePilihCashbox(null)}
          >
            <Text style={[styles.txtCashboxItem, { color: selectedCashbox === null ? colors.primary : colors.textMain, fontWeight: selectedCashbox === null ? '800' : '500' }]}>
              SEMUA CASHBOX / SUMBER KAS
            </Text>
            {selectedCashbox === null && <Check size={14} color={colors.primary} />}
          </TouchableOpacity>

          {listCashbox.map((cb) => {
            const isSelected = selectedCashbox?.id === cb.id;
            return (
              <TouchableOpacity
                key={cb.id}
                style={[
                  styles.btnCashboxItem,
                  { backgroundColor: isSelected ? colors.primary + '15' : colors.card, borderColor: isSelected ? colors.primary : colors.border }
                ]}
                onPress={() => handlePilihCashbox(cb)}
              >
                <Text style={[styles.txtCashboxItem, { color: isSelected ? colors.primary : colors.textMain, fontWeight: isSelected ? '800' : '500' }]}>
                  {cb.name.toUpperCase()}
                </Text>
                {isSelected && <Check size={14} color={colors.primary} />}
              </TouchableOpacity>
            );
          })}
        </View>
      </ModalUniversal>

      {/* MODAL 3: POP-UP DETAIL KHUSUS MUTASI KAS MANUAL (OPERASIONAL / NON-BARANG) */}
      <ModalUniversal
        visible={modalManualDetailOpen}
        onClose={() => setModalManualDetailOpen(false)}
        position="center"
        headerContent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <FileText size={15} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textMain }}>
              DETAIL MUTASI KAS MANUAL
            </Text>
          </View>
        }
        footerContent={
          <TouchableOpacity 
            style={[styles.btnActionRow, { backgroundColor: colors.border }]}
            onPress={() => setModalManualDetailOpen(false)}
            activeOpacity={0.8}
          >
            <Text style={[styles.txtBtnActionRow, { color: colors.textMain }]}>TUTUP</Text>
          </TouchableOpacity>
        }
      >
        <View style={styles.modalManualBody}>
          <View style={styles.rowManualMeta}>
            <Text style={styles.lblManualMeta}>Kasir / User</Text>
            <Text style={[styles.valManualMeta, { color: colors.textMain }]}>{selectedItem?.user_name.toUpperCase()}</Text>
          </View>
          <View style={styles.rowManualMeta}>
            <Text style={styles.lblManualMeta}>Kategori Mutasi</Text>
            <Text style={[styles.valManualMeta, { color: colors.primary }]}>{selectedItem?.category.toUpperCase()}</Text>
          </View>
          <View style={styles.rowManualMeta}>
            <Text style={styles.lblManualMeta}>Sumber Kas</Text>
            <Text style={[styles.valManualMeta, { color: colors.textMain }]}>{selectedItem?.cashbox_name}</Text>
          </View>
          <View style={styles.rowManualMeta}>
            <Text style={styles.lblManualMeta}>Waktu Transaksi</Text>
            <Text style={[styles.valManualMeta, { color: colors.textMain }]}>{selectedItem?.tanggal}</Text>
          </View>
          <View style={styles.rowManualMeta}>
            <Text style={styles.lblManualMeta}>Nominal Mutasi</Text>
            <Text style={[styles.valManualMeta, { color: selectedItem?.type === 'in' ? '#16a34a' : '#ef4444', fontSize: 13, fontWeight: '900' }]}>
              {selectedItem?.type === 'in' ? '' : '- '}{selectedItem?.amount.toLocaleString('id-ID')}
            </Text>
          </View>

          {selectedItem?.note ? (
            <View style={[styles.boxDeskripsiManual, { backgroundColor: isDark ? '#1e293b' : '#f8fafc', borderColor: colors.border }]}>
              <Text style={styles.lblDeskripsiManual}>DESKRIPSI / KETERANGAN:</Text>
              <Text style={[styles.valDeskripsiManual, { color: colors.textMain }]}>{selectedItem.note}</Text>
            </View>
          ) : null}
        </View>
      </ModalUniversal>

      {/* MODAL 4: FULL SCREEN UNIVERSAL TRANSAKSI TEMPLATE (DENGAN BANNER DESKRIPSI MUTASI) */}
      <TransaksiTemplateModal
        visible={modalTemplateOpen}
        onClose={() => setModalTemplateOpen(false)}
        loading={loadingDetail}
        tipe={detailTipe}
        mutasiNote={selectedItem?.note || undefined}
        master={detailMaster}
        keranjang={detailKeranjang}
      />

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topSection: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },

  filterSelectorBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 32, marginBottom: 5 },
  txtSelector: { fontSize: 11, fontWeight: '700', flex: 1 },

  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 32, marginBottom: 6 },
  searchField: { flex: 1, fontSize: 11, fontWeight: '500', paddingVertical: 0 },

  summaryTableWrapper: { flexDirection: 'row', borderWidth: 1, borderRadius: 6, paddingVertical: 5 },
  summaryCol: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  rowLabelSummary: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  lblColSummary: { fontSize: 8.5, fontWeight: '800', letterSpacing: 0.3 },
  valColSummary: { fontSize: 12.5, fontWeight: '900' },

  listWrap: { paddingHorizontal: 14, paddingVertical: 2 },
  cardMutasi: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 2, borderBottomWidth: StyleSheet.hairlineWidth },
  colKiri: { flex: 1.3, paddingRight: 8 },
  colKanan: { flex: 0.9, alignItems: 'flex-end', justifyContent: 'center' },

  txtUser: { fontSize: 12.5, fontWeight: '800', letterSpacing: 0.2 },
  txtKategori: { fontSize: 10, fontWeight: '600', marginTop: 2, letterSpacing: 0.1 },
  txtTanggal: { fontSize: 9.5, fontWeight: '500', marginTop: 2 },

  txtNominal: { fontSize: 13.5, fontWeight: '900', letterSpacing: 0.2 },

  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },

  actionBottomWrap: { width: '100%', paddingVertical: 6 },
  btnActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 8 },
  txtBtnActionRow: { color: '#ffffff', fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },

  cashboxListWrap: { width: '100%', gap: 6, paddingVertical: 4 },
  btnCashboxItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 10 },
  txtCashboxItem: { fontSize: 11.5 },

  modalManualBody: { width: '100%', paddingVertical: 4 },
  rowManualMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#cbd5e1' },
  lblManualMeta: { fontSize: 10, color: '#64748b', fontWeight: '500' },
  valManualMeta: { fontSize: 11, fontWeight: '700' },
  boxDeskripsiManual: { padding: 8, borderWidth: 1, borderRadius: 6, marginTop: 8 },
  lblDeskripsiManual: { fontSize: 9, fontWeight: '800', color: '#64748b', marginBottom: 2, letterSpacing: 0.3 },
  valDeskripsiManual: { fontSize: 11, fontWeight: '600' }
});