// app/data-kredit/hutang-pembelian.tsx
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import {
  AlertCircle,
  Banknote,
  Calendar as CalendarIcon,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  Eye,
  ReceiptText,
  Search, User,
  Wallet,
  X
} from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { tembakAPI } from '../../src/services/api';
import { useTokoTheme } from '../../src/styles/theme';

import ModalUniversal from '../../src/components/ModalUniversal';
import PilihSupplierModal from '../transaksi-produk/pembelian/pilih-supplier';
import ModalRiwayatPembayaran, { RiwayatPembayaranItem } from './modal-riwayat-pembayaran';
import NotaDigitalHutangModal from './nota-digital';
import TransaksiTemplateModal from './transaksi-template';

interface HutangItem {
  id: number;
  invoice_number: string;
  supplier_id: number | null;
  supplier_name: string;
  tanggal: string;
  due_date: string | null;
  grand_total: number;
  dp: number;
  sisa_hutang: number;
  total_min_dp: number;
  payment_status?: string;
}

const DAFTAR_CASHBOX = [
  { id: 1, name: 'KAS UTAMA', type: 'cash' },
  { id: 2, name: 'BANK BRI', type: 'cashless' },
  { id: 3, name: 'BANK BCA', type: 'cashless' },
  { id: 4, name: 'BANK MANDIRI', type: 'cashless' },
  { id: 5, name: 'QRIS', type: 'cashless' },
];

const cekApakahJatuhTempo = (dueDateStr: string | null): boolean => {
  if (!dueDateStr) return false;
  const parts = dueDateStr.split('-');
  if (parts.length === 3) {
    const tglTempo = new Date(parseInt(parts[2], 10), parseInt(parts[1], 10) - 1, parseInt(parts[0], 10));
    const hariIni = new Date();
    hariIni.setHours(0, 0, 0, 0);
    tglTempo.setHours(0, 0, 0, 0);
    return tglTempo <= hariIni;
  }
  return false;
};

const HutangCardItem = React.memo(({ item, colors, isDark, onPressItem }: { item: HutangItem; colors: any; isDark: boolean; onPressItem: (item: HutangItem) => void }) => {
  const isOverdue = cekApakahJatuhTempo(item.due_date);
  const isLunas = (item.sisa_hutang || 0) <= 0;

  // Warna teks sisa hutang
  const warnaNominalHutang = isLunas 
    ? (isDark ? '#6ee7b7' : '#15803d') 
    : (isOverdue ? '#dc2626' : colors.textMain);

  // Background khusus untuk data yang lunas: abu-abu muted/transparan
  const bgCard = isLunas 
    ? (isDark ? 'rgba(55, 65, 81, 0.35)' : 'rgba(241, 245, 249, 0.85)') 
    : colors.card;

  return (
    <TouchableOpacity 
      style={[
        styles.cardHutang, 
        { 
          backgroundColor: bgCard, 
          borderBottomColor: colors.border,
          opacity: isLunas ? 0.62 : 1, // 🌟 Efek transparan/pudar untuk data bekas/lunas
          paddingHorizontal: 8,       // Padding agar efek kartu abu-abu terlihat jelas
          borderRadius: isLunas ? 6 : 0,
          marginVertical: isLunas ? 2 : 0
        }
      ]}
      onPress={() => onPressItem(item)}
      activeOpacity={0.65}
    >
      <View style={styles.colKiri}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text 
            style={[
              styles.txtInvoice, 
              { 
                color: isLunas ? colors.textMuted : colors.textMain,
                textDecorationLine: isLunas ? 'line-through' : 'none' // (Opsional) Coret halus nomor invoice bekas
              }
            ]} 
            numberOfLines={1}
          >
            {item.invoice_number}
          </Text>

          {isLunas && (
            <View style={{ backgroundColor: isDark ? '#064e3b' : '#dcfce7', paddingHorizontal: 4, paddingVertical: 1, borderRadius: 3, marginLeft: 6 }}>
              <Text style={{ fontSize: 8, fontWeight: '800', color: '#16a34a' }}>SELESAI</Text>
            </View>
          )}
        </View>

        <Text style={[styles.txtSupplierMini, { color: colors.textMuted }]} numberOfLines={1}>
          <Text style={{ color: isLunas ? colors.textMuted : colors.primary, fontWeight: '700' }}>
            {item.supplier_name.toUpperCase()}
          </Text>
        </Text>

        <Text style={[styles.txtTanggal, { color: colors.textMuted }]}>
          {item.tanggal}
        </Text>
      </View>

      <View style={styles.colKanan}>
        <Text style={[styles.txtSisaHutang, { color: warnaNominalHutang }]}>
          {isLunas ? 'LUNAS (Rp 0)' : `Rp ${item.sisa_hutang.toLocaleString('id-ID')}`}
        </Text>

        <Text style={[styles.txtPengurangan, { color: colors.textMuted }]}>
          Rp {item.grand_total.toLocaleString('id-ID')} - {item.dp.toLocaleString('id-ID')}
        </Text>

        {item.due_date ? (
          <View 
            style={[
              styles.badgeDueDate, 
              { 
                backgroundColor: isLunas 
                  ? (isDark ? '#1e293b' : '#f1f5f9') 
                  : (isOverdue ? (isDark ? '#450a0a' : '#fee2e2') : (isDark ? '#451a03' : '#fef3c7')) 
              }
            ]}
          >
            <Clock 
              size={10} 
              color={isLunas ? colors.textMuted : (isOverdue ? '#dc2626' : '#d97706')} 
              style={{ marginRight: 3 }} 
            />
            <Text 
              style={[
                styles.txtDueDate, 
                { color: isLunas ? colors.textMuted : (isOverdue ? '#dc2626' : '#d97706') }
              ]}
            >
              {isLunas ? `Tuntas: ${item.due_date}` : (isOverdue ? `Lewat Tempo: ${item.due_date}` : `Tempo: ${item.due_date}`)}
            </Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
});

export default function HutangPembelianScreen() {
  const { colors, isDark, fonts } = useTokoTheme();

  const [listHutang, setListHutang] = useState<HutangItem[]>([]);
  const [cariQuery, setCariQuery] = useState('');
  const [loadingAwal, setLoadingAwal] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);
  const [totalAkumulasiHutang, setTotalAkumulasiHutang] = useState(0);

  // State Filter Supplier
  const [selectedSuppId, setSelectedSuppId] = useState<number | null>(null);
  const [selectedSuppName, setSelectedSuppName] = useState<string>('');
  const [modalPilihSuppOpen, setModalPilihSuppOpen] = useState(false);

  // State Pilihan Item Transaksi Aktif
  const [selectedItem, setSelectedItem] = useState<HutangItem | null>(null);
  const [modalActionBottomOpen, setModalActionBottomOpen] = useState(false);

  // State Modal Bayar (Center)
  const [modalBayarOpen, setModalBayarOpen] = useState(false);
  const [loadingBayar, setLoadingBayar] = useState(false);
  const [tanggalBayar, setTanggalBayar] = useState('');
  const [nominalBayarStr, setNominalBayarStr] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerVal, setDatePickerVal] = useState(new Date());
  const [selectedCashbox, setSelectedCashbox] = useState(DAFTAR_CASHBOX[0]);
  const [isDropdownCashboxOpen, setIsDropdownCashboxOpen] = useState(false);

  const [textSelection, setTextSelection] = useState<{ start: number; end: number } | undefined>(undefined);
  const inputNominalBayarRef = useRef<TextInput>(null);

  // State Template Transaksi Full Screen
  const [modalTemplateOpen, setModalTemplateOpen] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailMaster, setDetailMaster] = useState<any>(null);
  const [detailKeranjang, setDetailKeranjang] = useState<any[]>([]);

  // State Modal Nota Digital
  const [modalNotaDigitalOpen, setModalNotaDigitalOpen] = useState(false);
  const [notaDigitalPayload, setNotaDigitalPayload] = useState<{
    meta: any;
    keranjang: any[];
    totalBelanja: number;
    pembayaran: any;
  } | null>(null);

  // 🌟 STATE BARU: MODAL RIWAYAT PEMBAYARAN
  const [modalRiwayatBayarOpen, setModalRiwayatBayarOpen] = useState(false);
  const [loadingRiwayatBayar, setLoadingRiwayatBayar] = useState(false);
  const [infoRiwayatBayar, setInfoRiwayatBayar] = useState<any>(null);
  const [daftarRiwayatBayar, setDaftarRiwayatBayar] = useState<RiwayatPembayaranItem[]>([]);

  const delayTimerRef = useRef<any>(null);

  const formatRibuan = useCallback((num: number | string): string => {
    const bersih = String(num).replace(/\D/g, '');
    if (!bersih) return '';
    return parseInt(bersih, 10).toLocaleString('id-ID');
  }, []);

  const keAngka = useCallback((str: string): number => {
    return parseInt(str.replace(/\D/g, ''), 10) || 0;
  }, []);

  const formatTanggalString = useCallback((dateObj: Date): string => {
    return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
  }, []);

  const parseTanggalString = useCallback((strDate: string): Date => {
    const parts = strDate.split('-');
    if (parts.length === 3) {
      return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    }
    return new Date();
  }, []);

  const muatDataHutang = useCallback(async (
    pageTarget: number, 
    queryPencarian: string, 
    suppId: number | null, 
    isRefresh = false
  ) => {
    if (pageTarget > 1 && isLast && !isRefresh) return;

    if (isRefresh) {
      setRefreshing(true);
    } else if (pageTarget === 1 && listHutang.length === 0) {
      setLoadingAwal(true);
    } else if (pageTarget > 1) {
      setLoadingMore(true);
    }

    try {
      const respon = await tembakAPI('/api/data-kredit/get-hutang-pembelian.php', {
        page: pageTarget,
        search: queryPencarian,
        supplier_id: suppId || 0
      });

      if (respon && respon.status === true && Array.isArray(respon.hutang)) {
        setListHutang(prev => pageTarget === 1 ? respon.hutang : [...prev, ...respon.hutang]);
        setTotalAkumulasiHutang(respon.total_sisa_hutang || 0);
        setIsLast(respon.is_last);
        setPage(respon.page);
      } else {
        if (pageTarget === 1) {
          setListHutang([]);
          setTotalAkumulasiHutang(0);
        }
      }
    } catch (err) {
      console.error('Gagal mengambil data hutang pembelian:', err);
    } finally {
      setLoadingAwal(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [isLast, listHutang.length]);

  useEffect(() => {
    muatDataHutang(1, '', null);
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
      muatDataHutang(1, text, selectedSuppId);
    }, 250);
  };

  const handlePilihSupplier = (id: number, name: string) => {
    setSelectedSuppId(id);
    setSelectedSuppName(name);
    setModalPilihSuppOpen(false);
    setPage(1);
    setIsLast(false);
    muatDataHutang(1, cariQuery, id);
  };

  const handleClearSupplier = () => {
    setSelectedSuppId(null);
    setSelectedSuppName('');
    setPage(1);
    setIsLast(false);
    muatDataHutang(1, cariQuery, null);
  };

  const handleRefresh = () => {
    setPage(1);
    setIsLast(false);
    muatDataHutang(1, cariQuery, selectedSuppId, true);
  };

  const handleLoadMore = () => {
    if (!loadingAwal && !loadingMore && !isLast) {
      muatDataHutang(page + 1, cariQuery, selectedSuppId);
    }
  };

  const handleKlikRowHutang = useCallback((item: HutangItem) => {
    setSelectedItem(item);
    setModalActionBottomOpen(true);
  }, []);

  // 1. Aksi Tombol Bayar
  const handleBukaModalBayar = () => {
    if (!selectedItem) return;
    setModalActionBottomOpen(false);
    setTanggalBayar(formatTanggalString(new Date()));

    const nominalAwalFormatted = formatRibuan(selectedItem.sisa_hutang);
    setNominalBayarStr(nominalAwalFormatted);
    setSelectedCashbox(DAFTAR_CASHBOX[0]);
    setIsDropdownCashboxOpen(false);
    setModalBayarOpen(true);

    setTimeout(() => {
      if (inputNominalBayarRef.current) {
        inputNominalBayarRef.current.focus();
        if (nominalAwalFormatted.length > 0) {
          setTextSelection({ start: 0, end: nominalAwalFormatted.length });
        }
      }
    }, 300);
  };

  const handleNominalBayarChange = (teks: string) => {
    if (textSelection !== undefined) {
      setTextSelection(undefined);
    }
    setNominalBayarStr(formatRibuan(teks));
  };

  const handleProsesSimpanBayar = async () => {
    if (!selectedItem) return;
    const nominal = keAngka(nominalBayarStr);
    if (nominal <= 0) {
      Alert.alert('Perhatian', 'Nominal pembayaran harus lebih dari Rp 0.');
      return;
    }

    setLoadingBayar(true);
    try {
      const res = await tembakAPI('/api/data-kredit/aksi-hutang.php', {
        action: 'bayar_hutang',
        transaction_id: selectedItem.id,
        nominal_bayar: nominal,
        cashbox_id: selectedCashbox.id,
        tanggal: tanggalBayar
      });

      if (res && res.status === true) {
        const itemSaatIni = selectedItem;
        const sisaSetelahBayar = Math.max(0, itemSaatIni.sisa_hutang - nominal);

        const dataNotaSiap = {
          meta: {
            invoice: itemSaatIni.invoice_number,
            tanggal: tanggalBayar,
            supplier: itemSaatIni.supplier_name,
            kasir: 'Kasir POS',
            catatanNota: ''
          },
          keranjang: [],
          totalBelanja: itemSaatIni.grand_total,
          pembayaran: {
            nominalBayar: nominal,
            sisaHutangSebelumnya: itemSaatIni.sisa_hutang,
            sisaHutangSekarang: sisaSetelahBayar,
            namaCashbox: selectedCashbox.name
          }
        };

        setModalBayarOpen(false);
        handleRefresh();

        Alert.alert(
          'Pembayaran Sukses',
          `Pembayaran hutang Rp ${nominal.toLocaleString('id-ID')} berhasil dicatat.${sisaSetelahBayar === 0 ? '\nStatus Transaksi: LUNAS' : `\nSisa Hutang: Rp ${sisaSetelahBayar.toLocaleString('id-ID')}`}`,
          [
            { 
              text: 'TUTUP', 
              style: 'cancel' 
            },
            { 
              text: 'PRINT NOTA', 
              onPress: () => {
                setNotaDigitalPayload(dataNotaSiap);
                setModalNotaDigitalOpen(true);
              } 
            }
          ]
        );
      } else {
        Alert.alert('Gagal', res?.message || 'Gagal memproses pembayaran hutang.');
      }
    } catch (e) {
      Alert.alert('Error', 'Terjadi kesalahan sistem.');
    } finally {
      setLoadingBayar(false);
    }
  };

  // 2. Aksi Lihat Transaksi
  const handleLihatTransaksi = async () => {
    if (!selectedItem) return;
    
    setDetailMaster({
      id: selectedItem.id,
      invoice_number: selectedItem.invoice_number,
      tanggal: selectedItem.tanggal,
      supplier_name: selectedItem.supplier_name,
      grand_total: selectedItem.grand_total,
      cash_received: selectedItem.dp,
      kurangan_kredit: selectedItem.sisa_hutang,
      due_date: selectedItem.due_date || undefined
    });
    setDetailKeranjang([]);

    setModalActionBottomOpen(false);
    setModalTemplateOpen(true);
    setLoadingDetail(true);

    try {
      const res = await tembakAPI('/api/data-kredit/aksi-hutang.php', {
        action: 'load_detail',
        transaction_id: selectedItem.id
      });

      if (res && res.status === true) {
        setDetailMaster(res.data_master);
        setDetailKeranjang(res.data_keranjang || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingDetail(false);
    }
  };

  // 3. Aksi Set Transaksi Lunas
  const handleSetTransaksiLunas = () => {
    if (!selectedItem) return;
    setModalActionBottomOpen(false);

    Alert.alert(
      'Konfirmasi Set LUNAS',
      `Set transaksi lunas digunakan untuk mengabaikan hutang sehingga tidak terakumulasi dalam laporan keuangan total saldo. Yakin ingin set LUNAS untuk transaksi ${selectedItem.invoice_number}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Set LUNAS',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await tembakAPI('/api/data-kredit/aksi-hutang.php', {
                action: 'set_lunas',
                transaction_id: selectedItem.id
              });

              if (res && res.status === true) {
                Alert.alert('Sukses', `Transaksi ${selectedItem.invoice_number} berhasil di-set LUNAS.`);
                handleRefresh();
              } else {
                Alert.alert('Gagal', res?.message || 'Gagal mengubah status transaksi.');
              }
            } catch (e) {
              Alert.alert('Error', 'Gagal memproses ke server.');
            }
          }
        }
      ]
    );
  };

  // 🌟 4. AKSI BARU: BUKA MODAL RIWAYAT PEMBAYARAN
  const handleBukaDataPembayaran = async () => {
    if (!selectedItem) return;

    setInfoRiwayatBayar({
      invoice_number: selectedItem.invoice_number,
      supplier_name: selectedItem.supplier_name,
      grand_total: selectedItem.grand_total,
      total_terbayar: selectedItem.dp,
      sisa_hutang: selectedItem.sisa_hutang,
      payment_status: 'kredit'
    });
    setDaftarRiwayatBayar([]);

    setModalActionBottomOpen(false);
    setModalRiwayatBayarOpen(true);
    setLoadingRiwayatBayar(true);

    try {
      const res = await tembakAPI('/api/data-kredit/aksi-hutang.php', {
        action: 'get_riwayat_pembayaran',
        transaction_id: selectedItem.id
      });

      if (res && res.status === true) {
        if (res.info) setInfoRiwayatBayar(res.info);
        setDaftarRiwayatBayar(Array.isArray(res.riwayat) ? res.riwayat : []);
      } else {
        Alert.alert('Info', res?.message || 'Gagal memuat riwayat pembayaran.');
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Gagal memuat riwayat pembayaran dari server.');
    } finally {
      setLoadingRiwayatBayar(false);
    }
  };

  const renderItem = useCallback(({ item }: { item: HutangItem }) => {
    return (
      <HutangCardItem 
        item={item} 
        colors={colors} 
        isDark={isDark} 
        onPressItem={handleKlikRowHutang} 
      />
    );
  }, [colors, isDark, handleKlikRowHutang]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />

      {/* FILTER TOP BAR */}
      <View style={[styles.topSection, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={styles.rowSupplierBtn}>
          <TouchableOpacity 
            style={[styles.btnPilihSupp, { backgroundColor: colors.background, borderColor: selectedSuppId ? colors.primary : colors.border }]}
            onPress={() => setModalPilihSuppOpen(true)}
            activeOpacity={0.7}
          >
            <User size={14} color={selectedSuppId ? colors.primary : colors.textMuted} style={{ marginRight: 6 }} />
            <Text style={[styles.txtPilihSupp, { color: selectedSuppId ? colors.primary : colors.textMuted }]} numberOfLines={1}>
              {selectedSuppId ? `SUPPLIER: ${selectedSuppName.toUpperCase()}` : 'SEMUA SUPPLIER / DISTRIBUTOR'}
            </Text>
          </TouchableOpacity>

          {selectedSuppId && (
            <TouchableOpacity style={[styles.btnHapusSupp, { backgroundColor: '#fee2e2' }]} onPress={handleClearSupplier}>
              <X size={15} color="#ef4444" strokeWidth={2.5} />
            </TouchableOpacity>
          )}
        </View>

        <View style={[styles.searchWrapper, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Search size={14} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchField, { color: colors.textMain }]}
            placeholder="Cari nomor invoice transaksi PO..."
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
      </View>

      {/* DAFTAR KARTU HUTANG */}
      {loadingAwal ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      ) : listHutang.length === 0 ? (
        <View style={styles.centerBox}>
          <AlertCircle size={38} color={colors.textMuted} style={{ marginBottom: 8, opacity: 0.5 }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600', textAlign: 'center' }}>
            Tidak ada data hutang pembelian PO yang belum lunas.
          </Text>
        </View>
      ) : (
        <FlatList
          data={listHutang}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.listWrap}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={5}
          removeClippedSubviews={true}
          getItemLayout={(_, index) => ({ length: 65, offset: 65 * index, index })}
          ListFooterComponent={() => loadingMore ? <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 10 }} /> : null}
          showsVerticalScrollIndicator={true}
        />
      )}

      {/* STICKY BOTTOM PANEL TOTAL SISA HUTANG */}
      <View style={[styles.bottomStickyPanel, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <View style={[styles.summaryBannerBottom, { backgroundColor: isDark ? '#2a1215' : '#fef2f2', borderColor: isDark ? '#7f1d1d' : '#fecaca' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <CreditCard size={15} color="#dc2626" style={{ marginRight: 6 }} />
            <Text style={styles.lblSummary}>TOTAL SISA HUTANG PEMBELIAN</Text>
          </View>
          <Text style={styles.valSummary}>Rp {totalAkumulasiHutang.toLocaleString('id-ID')}</Text>
        </View>
      </View>

      {/* MODAL 1: POP-UP AKSI BOTTOM */}
      <ModalUniversal
        visible={modalActionBottomOpen}
        onClose={() => setModalActionBottomOpen(false)}
        position="bottom"
        scrollable={false}
        headerContent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }} numberOfLines={1}>
              {selectedItem?.invoice_number} ({selectedItem?.supplier_name.toUpperCase()})
            </Text>
          </View>
        }
      >
        <View style={styles.actionBottomWrap}>
          {/* Tombol Bayar Hutang hanya muncul jika sisa hutang > 0 */}
          {(selectedItem?.sisa_hutang ?? 0) > 0 && (
            <TouchableOpacity 
              style={[styles.btnActionRow, { backgroundColor: colors.primary }]}
              onPress={handleBukaModalBayar}
              activeOpacity={0.8}
            >
              <Wallet size={16} color="#ffffff" style={{ marginRight: 8 }} />
              <Text style={styles.txtBtnActionRow}>Bayar Hutang</Text>
            </TouchableOpacity>
          )}

          {/* Tombol Data Pembayaran tetap selalu muncul */}
          <TouchableOpacity 
            style={[styles.btnActionRow, { backgroundColor: '#0284c7' }]}
            onPress={handleBukaDataPembayaran}
            activeOpacity={0.8}
          >
            <ReceiptText size={16} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.txtBtnActionRow}>Data Pembayaran</Text>
          </TouchableOpacity>

          {/* Tombol Lihat Transaksi */}
          <TouchableOpacity 
            style={[styles.btnActionRow, { backgroundColor: isDark ? '#374151' : '#e2e8f0' }]}
            onPress={handleLihatTransaksi}
            activeOpacity={0.8}
          >
            <Eye size={16} color={colors.textMain} style={{ marginRight: 8 }} />
            <Text style={[styles.txtBtnActionRow, { color: colors.textMain }]}>
              Lihat Transaksi
            </Text>
          </TouchableOpacity>

          {/* Tombol Set LUNAS hanya muncul jika sisa hutang > 0 */}
          {(selectedItem?.sisa_hutang ?? 0) > 0 && (
            <TouchableOpacity 
              style={[styles.btnActionRow, { backgroundColor: '#15803d' }]}
              onPress={handleSetTransaksiLunas}
              activeOpacity={0.8}
            >
              <CheckCircle2 size={16} color="#ffffff" style={{ marginRight: 8 }} />
              <Text style={styles.txtBtnActionRow}>Set Transaksi LUNAS</Text>
            </TouchableOpacity>
          )}
        </View>
      </ModalUniversal>

      {/* MODAL 2: POP-UP BAYAR HUTANG */}
      <ModalUniversal
        visible={modalBayarOpen}
        onClose={() => {
          setTextSelection(undefined);
          setModalBayarOpen(false);
        }}
        position="center"
        headerContent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Wallet size={15} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textMain }}>
              FORM PEMBAYARAN HUTANG PO
            </Text>
          </View>
        }
        footerContent={
          <View style={styles.footerModalRow}>
            <TouchableOpacity 
              style={[styles.btnBatalModal, { backgroundColor: colors.border }]} 
              onPress={() => {
                setTextSelection(undefined);
                setModalBayarOpen(false);
              }}
              disabled={loadingBayar}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMain }}>BATAL</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.btnSimpanModal, { backgroundColor: colors.primary }]} 
              onPress={handleProsesSimpanBayar}
              disabled={loadingBayar}
            >
              {loadingBayar ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.txtBtnSimpanModal}>SIMPAN</Text>
              )}
            </TouchableOpacity>
          </View>
        }
      >
        <View style={styles.modalBayarBody}>
          <Text style={styles.lblModal}>Tanggal Pembayaran</Text>
          <TouchableOpacity 
            activeOpacity={0.7}
            onPress={() => {
              setDatePickerVal(parseTanggalString(tanggalBayar));
              setShowDatePicker(true);
            }}
            style={[styles.inputWrapperModal, { borderColor: colors.border, backgroundColor: colors.background }]}
          >
            <CalendarIcon size={14} color={colors.primary} style={{ marginRight: 8 }} />
            <TextInput 
              style={[styles.textFieldModal, { color: colors.textMain }]} 
              value={tanggalBayar} 
              editable={false} 
              pointerEvents="none"
            />
          </TouchableOpacity>

          <Text style={styles.lblModal}>Total Transaksi PO</Text>
          <View style={[styles.inputWrapperModal, { borderColor: colors.border, backgroundColor: colors.border + '20' }]}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMain }}>
              Rp {Number(selectedItem?.grand_total || 0).toLocaleString('id-ID')}
            </Text>
          </View>

          <Text style={styles.lblModal}>Kekurangan Pembayaran (Sisa Hutang)</Text>
          <View style={[styles.inputWrapperModal, { borderColor: '#fca5a5', backgroundColor: '#fef2f2' }]}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#dc2626' }}>
              Rp {Number(selectedItem?.sisa_hutang || 0).toLocaleString('id-ID')}
            </Text>
          </View>

          <Text style={[styles.lblModal, { fontWeight: '800', color: colors.textMain }]}>
            Nilai Pembayaran (Rp)
          </Text>
          <View style={[styles.inputWrapperModal, { borderColor: colors.primary, backgroundColor: colors.background, height: 38 }]}>
            <Banknote size={15} color={colors.primary} style={{ marginRight: 6 }} />
            <TextInput
              ref={inputNominalBayarRef}
              style={[styles.textFieldModal, { fontSize: 13, fontWeight: '800', color: colors.textMain }]}
              value={nominalBayarStr}
              onChangeText={handleNominalBayarChange}
              keyboardType="numeric"
              selection={textSelection}
              onSelectionChange={() => {
                if (textSelection !== undefined) {
                  setTextSelection(undefined);
                }
              }}
            />
          </View>

          <Text style={styles.lblModal}>Sumber Dana / Cashbox</Text>
          <TouchableOpacity 
            style={[styles.dropdownTrigger, { borderColor: colors.primary, backgroundColor: colors.background }]}
            onPress={() => setIsDropdownCashboxOpen(!isDropdownCashboxOpen)}
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMain }}>{selectedCashbox.name}</Text>
            <ChevronDown size={14} color={colors.textMain} />
          </TouchableOpacity>

          {isDropdownCashboxOpen && (
            <View style={[styles.dropdownList, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {DAFTAR_CASHBOX.map((item) => {
                const isSelected = item.id === selectedCashbox.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.dropdownItem, isSelected && { backgroundColor: colors.primary + '15' }]}
                    onPress={() => {
                      setSelectedCashbox(item);
                      setIsDropdownCashboxOpen(false);
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: isSelected ? '700' : '500', color: isSelected ? colors.primary : colors.textMain }}>
                      {item.name}
                    </Text>
                    {isSelected && <Check size={12} color={colors.primary} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        {showDatePicker && (
          <DateTimePicker
            value={datePickerVal}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(e: DateTimePickerEvent, d?: Date) => {
              if (Platform.OS === 'android') setShowDatePicker(false);
              if (e.type === 'set' && d) setTanggalBayar(formatTanggalString(d));
            }}
          />
        )}
      </ModalUniversal>

      {/* FULL SCREEN TEMPLATE TRANSAKSI DETAIL */}
      <TransaksiTemplateModal
        visible={modalTemplateOpen}
        onClose={() => setModalTemplateOpen(false)}
        loading={loadingDetail}
        master={detailMaster}
        keranjang={detailKeranjang}
      />

      {/* MODAL NOTA DIGITAL */}
      {notaDigitalPayload && (
        <NotaDigitalHutangModal
          visible={modalNotaDigitalOpen}
          onClose={() => {
            setModalNotaDigitalOpen(false);
            setNotaDigitalPayload(null);
          }}
          colors={colors}
          meta={notaDigitalPayload.meta}
          keranjang={notaDigitalPayload.keranjang}
          totalBelanja={notaDigitalPayload.totalBelanja}
          pembayaran={notaDigitalPayload.pembayaran}
        />
      )}

      {/* 🌟 MODAL BARU: RIWAYAT PEMBAYARAN HUTANG */}
      <ModalRiwayatPembayaran
        visible={modalRiwayatBayarOpen}
        onClose={() => setModalRiwayatBayarOpen(false)}
        colors={colors}
        loading={loadingRiwayatBayar}
        info={infoRiwayatBayar}
        riwayat={daftarRiwayatBayar}
      />

      {/* MODAL PILIH SUPPLIER FILTER */}
      <PilihSupplierModal
        visible={modalPilihSuppOpen}
        onClose={() => setModalPilihSuppOpen(false)}
        colors={colors}
        currentSupplierId={selectedSuppId}
        onPilihSupplier={handlePilihSupplier}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topSection: { paddingHorizontal: 14, paddingTop: 8, paddingBottom: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  
  rowSupplierBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 5 },
  btnPilihSupp: { flex: 1, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 32 },
  txtPilihSupp: { fontSize: 11, fontWeight: '700', flex: 1 },
  btnHapusSupp: { width: 32, height: 32, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },

  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 32 },
  searchField: { flex: 1, fontSize: 11, fontWeight: '500', paddingVertical: 0 },

  bottomStickyPanel: { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth },
  summaryBannerBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 8 },
  lblSummary: { fontSize: 9.5, fontWeight: '800', color: '#dc2626', letterSpacing: 0.3 },
  valSummary: { fontSize: 13, fontWeight: '900', color: '#dc2626' },

  listWrap: { paddingHorizontal: 14, paddingVertical: 2 },
  cardHutang: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 9, paddingHorizontal: 2, borderBottomWidth: StyleSheet.hairlineWidth },
  colKiri: { flex: 1.2, paddingRight: 10 },
  colKanan: { flex: 1.1, alignItems: 'flex-end' },

  txtInvoice: { fontSize: 12.5, fontWeight: '800', letterSpacing: 0.2 },
  txtSupplierMini: { fontSize: 9.5, marginTop: 2, letterSpacing: 0.1 },
  txtTanggal: { fontSize: 9.5, fontWeight: '500', marginTop: 2 },

  txtSisaHutang: { fontSize: 13, fontWeight: '900', letterSpacing: 0.2 },
  txtPengurangan: { fontSize: 10, fontWeight: '600', marginTop: 2 },

  badgeDueDate: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 3, marginTop: 3 },
  txtDueDate: { fontSize: 8.5, fontWeight: '700' },

  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },

  actionBottomWrap: { width: '100%', gap: 8, paddingVertical: 6 },
  btnActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 8 },
  txtBtnActionRow: { color: '#ffffff', fontSize: 12, fontWeight: '700', letterSpacing: 0.2 },

  modalBayarBody: { width: '100%', paddingVertical: 4 },
  lblModal: { fontSize: 10, fontWeight: '600', color: '#6b7280', marginTop: 6, marginBottom: 3 },
  inputWrapperModal: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 34 },
  textFieldModal: { flex: 1, fontSize: 11, fontWeight: '600', paddingVertical: 0 },

  dropdownTrigger: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 5, paddingHorizontal: 10, height: 34 },
  dropdownList: { marginTop: 4, borderRadius: 6, borderWidth: 1, elevation: 4, zIndex: 1000 },
  dropdownItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#eee' },

  footerModalRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', gap: 10 },
  btnBatalModal: { flex: 1, paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  btnSimpanModal: { flex: 1, paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  txtBtnSimpanModal: { color: '#ffffff', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 }
});