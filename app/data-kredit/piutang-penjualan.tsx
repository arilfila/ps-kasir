// app/data-kredit/piutang-penjualan.tsx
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
  Alert,
  Platform
} from 'react-native';
import { useTokoTheme } from '../../src/styles/theme';
import { 
  Search, User, X, CreditCard, AlertCircle, Clock, 
  Wallet, Eye, CheckCircle2, Calendar as CalendarIcon, ChevronDown, Check, Banknote 
} from 'lucide-react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { tembakAPI } from '../../src/services/api';

import ModalUniversal from '../../src/components/ModalUniversal';
import PilihCustomerModal from '../transaksi-produk/penjualan/pilih-customer';
import TransaksiTemplateModal from './transaksi-template';
import NotaDigitalHutangModal from './nota-digital';

interface PiutangItem {
  id: number;
  invoice_number: string;
  customer_id: number | null;
  customer_name: string;
  tanggal: string;
  due_date: string | null;
  grand_total: number;
  dp: number;
  sisa_piutang: number;
  total_min_dp: number;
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

// 🌟 KOMPONEN ITEM PIUTANG PENJUALAN MEMOIZED (SATSET & RINGAN)
const PiutangCardItem = React.memo(({ item, colors, isDark, onPressItem }: { item: PiutangItem; colors: any; isDark: boolean; onPressItem: (item: PiutangItem) => void }) => {
  const isOverdue = cekApakahJatuhTempo(item.due_date);
  const warnaNominal = isOverdue ? '#dc2626' : colors.textMain;

  return (
    <TouchableOpacity 
      style={[styles.cardHutang, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
      onPress={() => onPressItem(item)}
      activeOpacity={0.65}
    >
      <View style={styles.colKiri}>
        <Text style={[styles.txtInvoice, { color: colors.textMain }]} numberOfLines={1}>
          {item.invoice_number}
        </Text>

        <Text style={[styles.txtCustomerMini, { color: colors.textMuted }]} numberOfLines={1}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>{item.customer_name.toUpperCase()}</Text>
        </Text>

        <Text style={[styles.txtTanggal, { color: colors.textMuted }]}>
          {item.tanggal}
        </Text>
      </View>

      <View style={styles.colKanan}>
        <Text style={[styles.txtSisaPiutang, { color: warnaNominal }]}>
          Rp {item.sisa_piutang.toLocaleString('id-ID')}
        </Text>

        <Text style={[styles.txtPengurangan, { color: colors.textMuted }]}>
          Rp {item.grand_total.toLocaleString('id-ID')} - {item.dp.toLocaleString('id-ID')}
        </Text>

        {item.due_date ? (
          <View 
            style={[
              styles.badgeDueDate, 
              { backgroundColor: isOverdue ? (isDark ? '#450a0a' : '#fee2e2') : (isDark ? '#451a03' : '#fef3c7') }
            ]}
          >
            <Clock size={10} color={isOverdue ? '#dc2626' : '#d97706'} style={{ marginRight: 3 }} />
            <Text style={[styles.txtDueDate, { color: isOverdue ? '#dc2626' : '#d97706' }]}>
              {isOverdue ? `Lewat Tempo: ${item.due_date}` : `Tempo: ${item.due_date}`}
            </Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
});

export default function PiutangPenjualanScreen() {
  const { colors, isDark } = useTokoTheme();

  const [listPiutang, setListPiutang] = useState<PiutangItem[]>([]);
  const [cariQuery, setCariQuery] = useState('');
  const [loadingAwal, setLoadingAwal] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);
  const [totalAkumulasiPiutang, setTotalAkumulasiPiutang] = useState(0);

  // State Filter Customer
  const [selectedCustId, setSelectedCustId] = useState<number | null>(null);
  const [selectedCustName, setSelectedCustName] = useState<string>('');
  const [modalPilihCustOpen, setModalPilihCustOpen] = useState(false);

  // State Pilihan Item Transaksi Aktif
  const [selectedItem, setSelectedItem] = useState<PiutangItem | null>(null);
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

  // Auto-sorot ref & state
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

  const muatDataPiutang = useCallback(async (
    pageTarget: number, 
    queryPencarian: string, 
    custId: number | null, 
    isRefresh = false
  ) => {
    if (pageTarget > 1 && isLast && !isRefresh) return;

    if (isRefresh) {
      setRefreshing(true);
    } else if (pageTarget === 1 && listPiutang.length === 0) {
      setLoadingAwal(true);
    } else if (pageTarget > 1) {
      setLoadingMore(true);
    }

    try {
      const respon = await tembakAPI('/api/data-kredit/get-piutang-penjualan.php', {
        page: pageTarget,
        search: queryPencarian,
        customer_id: custId || 0
      });

      if (respon && respon.status === true && Array.isArray(respon.piutang)) {
        setListPiutang(prev => pageTarget === 1 ? respon.piutang : [...prev, ...respon.piutang]);
        setTotalAkumulasiPiutang(respon.total_sisa_piutang || 0);
        setIsLast(respon.is_last);
        setPage(respon.page);
      } else {
        if (pageTarget === 1) {
          setListPiutang([]);
          setTotalAkumulasiPiutang(0);
        }
      }
    } catch (err) {
      console.error('Gagal mengambil data piutang penjualan:', err);
    } finally {
      setLoadingAwal(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [isLast, listPiutang.length]);

  useEffect(() => {
    muatDataPiutang(1, '', null);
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
      muatDataPiutang(1, text, selectedCustId);
    }, 250);
  };

  const handlePilihCustomer = (id: number | null, name: string) => {
    setSelectedCustId(id);
    setSelectedCustName(name);
    setModalPilihCustOpen(false);
    setPage(1);
    setIsLast(false);
    muatDataPiutang(1, cariQuery, id);
  };

  const handleClearCustomer = () => {
    setSelectedCustId(null);
    setSelectedCustName('');
    setPage(1);
    setIsLast(false);
    muatDataPiutang(1, cariQuery, null);
  };

  const handleRefresh = () => {
    setPage(1);
    setIsLast(false);
    muatDataPiutang(1, cariQuery, selectedCustId, true);
  };

  const handleLoadMore = () => {
    if (!loadingAwal && !loadingMore && !isLast) {
      muatDataPiutang(page + 1, cariQuery, selectedCustId);
    }
  };

  const handleKlikRowPiutang = useCallback((item: PiutangItem) => {
    setSelectedItem(item);
    setModalActionBottomOpen(true);
  }, []);

  // 1. Aksi Tombol Bayar
  const handleBukaModalBayar = () => {
    if (!selectedItem) return;
    setModalActionBottomOpen(false);
    setTanggalBayar(formatTanggalString(new Date()));

    const nominalAwalFormatted = formatRibuan(selectedItem.sisa_piutang);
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
      const res = await tembakAPI('/api/data-kredit/aksi-piutang.php', {
        action: 'bayar_piutang',
        transaction_id: selectedItem.id,
        nominal_bayar: nominal,
        cashbox_id: selectedCashbox.id,
        tanggal: tanggalBayar
      });

      if (res && res.status === true) {
        const itemSaatIni = selectedItem;
        const sisaSetelahBayar = Math.max(0, itemSaatIni.sisa_piutang - nominal);

        const dataNotaSiap = {
          meta: {
            invoice: itemSaatIni.invoice_number,
            tanggal: tanggalBayar,
            supplier: itemSaatIni.customer_name,
            kasir: 'Kasir POS',
            catatanNota: ''
          },
          keranjang: [],
          totalBelanja: itemSaatIni.grand_total,
          pembayaran: {
            nominalBayar: nominal,
            sisaHutangSebelumnya: itemSaatIni.sisa_piutang,
            sisaHutangSekarang: sisaSetelahBayar,
            namaCashbox: selectedCashbox.name
          }
        };

        setModalBayarOpen(false);
        handleRefresh();

        Alert.alert(
          'Pembayaran Sukses',
          `Pembayaran piutang Rp ${nominal.toLocaleString('id-ID')} berhasil dicatat.${sisaSetelahBayar === 0 ? '\nStatus Transaksi: LUNAS' : `\nSisa Piutang: Rp ${sisaSetelahBayar.toLocaleString('id-ID')}`}`,
          [
            { text: 'TUTUP', style: 'cancel' },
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
        Alert.alert('Gagal', res?.message || 'Gagal memproses pembayaran piutang.');
      }
    } catch (e) {
      Alert.alert('Error', 'Terjadi kesalahan sistem.');
    } finally {
      setLoadingBayar(false);
    }
  };

  // 2. Aksi Lihat Transaksi (Instan & Full Screen)
  const handleLihatTransaksi = async () => {
    if (!selectedItem) return;
    
    setDetailMaster({
      id: selectedItem.id,
      invoice_number: selectedItem.invoice_number,
      tanggal: selectedItem.tanggal,
      supplier_name: selectedItem.customer_name,
      grand_total: selectedItem.grand_total,
      cash_received: selectedItem.dp,
      kurangan_kredit: selectedItem.sisa_piutang,
      due_date: selectedItem.due_date || undefined
    });
    setDetailKeranjang([]);

    setModalActionBottomOpen(false);
    setModalTemplateOpen(true);
    setLoadingDetail(true);

    try {
      const res = await tembakAPI('/api/data-kredit/aksi-piutang.php', {
        action: 'load_detail',
        transaction_id: selectedItem.id
      });

      if (res && res.status === true) {
        setDetailMaster({
          ...res.data_master,
          supplier_name: res.data_master.customer_name
        });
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
      `Set transaksi lunas digunakan untuk mengabaikan piutang sehingga tidak terakumulasi dalam laporan keuangan total saldo. Yakin ingin set LUNAS untuk transaksi ${selectedItem.invoice_number}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Set LUNAS',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await tembakAPI('/api/data-kredit/aksi-piutang.php', {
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

  const renderItem = useCallback(({ item }: { item: PiutangItem }) => {
    return (
      <PiutangCardItem 
        item={item} 
        colors={colors} 
        isDark={isDark} 
        onPressItem={handleKlikRowPiutang} 
      />
    );
  }, [colors, isDark, handleKlikRowPiutang]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />

      {/* FILTER TOP BAR */}
      <View style={[styles.topSection, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {/* 1. TOMBOL PILIH CUSTOMER */}
        <View style={styles.rowSupplierBtn}>
          <TouchableOpacity 
            style={[styles.btnPilihSupp, { backgroundColor: colors.background, borderColor: selectedCustId ? colors.primary : colors.border }]}
            onPress={() => setModalPilihCustOpen(true)}
            activeOpacity={0.7}
          >
            <User size={14} color={selectedCustId ? colors.primary : colors.textMuted} style={{ marginRight: 6 }} />
            <Text style={[styles.txtPilihSupp, { color: selectedCustId ? colors.primary : colors.textMuted }]} numberOfLines={1}>
              {selectedCustId ? `CUSTOMER: ${selectedCustName.toUpperCase()}` : 'SEMUA CUSTOMER / PELANGGAN'}
            </Text>
          </TouchableOpacity>

          {selectedCustId && (
            <TouchableOpacity style={[styles.btnHapusSupp, { backgroundColor: '#fee2e2' }]} onPress={handleClearCustomer}>
              <X size={15} color="#ef4444" strokeWidth={2.5} />
            </TouchableOpacity>
          )}
        </View>

        {/* 2. SEARCH BAR NO TRANSAKSI */}
        <View style={[styles.searchWrapper, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Search size={14} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchField, { color: colors.textMain }]}
            placeholder="Cari nomor invoice transaksi penjualan..."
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

      {/* 3. DAFTAR KARTU PIUTANG */}
      {loadingAwal ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      ) : listPiutang.length === 0 ? (
        <View style={styles.centerBox}>
          <AlertCircle size={38} color={colors.textMuted} style={{ marginBottom: 8, opacity: 0.5 }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600', textAlign: 'center' }}>
            Tidak ada data piutang penjualan yang belum lunas.
          </Text>
        </View>
      ) : (
        <FlatList
          data={listPiutang}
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

      {/* 4. STICKY BOTTOM PANEL TOTAL SISA PIUTANG */}
      <View style={[styles.bottomStickyPanel, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
        <View style={[styles.summaryBannerBottom, { backgroundColor: isDark ? '#172554' : '#eff6ff', borderColor: isDark ? '#1e40af' : '#bfdbfe' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <CreditCard size={15} color="#2563eb" style={{ marginRight: 6 }} />
            <Text style={[styles.lblSummary, { color: '#2563eb' }]}>TOTAL SISA PIUTANG PENJUALAN</Text>
          </View>
          <Text style={[styles.valSummary, { color: '#2563eb' }]}>Rp {totalAkumulasiPiutang.toLocaleString('id-ID')}</Text>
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
              {selectedItem?.invoice_number} ({selectedItem?.customer_name.toUpperCase()})
            </Text>
          </View>
        }
      >
        <View style={styles.actionBottomWrap}>
          <TouchableOpacity 
            style={[styles.btnActionRow, { backgroundColor: colors.primary }]}
            onPress={handleBukaModalBayar}
            activeOpacity={0.8}
          >
            <Wallet size={16} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.txtBtnActionRow}>Bayar Piutang</Text>
          </TouchableOpacity>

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

          <TouchableOpacity 
            style={[styles.btnActionRow, { backgroundColor: '#15803d' }]}
            onPress={handleSetTransaksiLunas}
            activeOpacity={0.8}
          >
            <CheckCircle2 size={16} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.txtBtnActionRow}>Set Transaksi LUNAS</Text>
          </TouchableOpacity>
        </View>
      </ModalUniversal>

      {/* MODAL 2: POP-UP BAYAR PIUTANG (CENTER) */}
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
              FORM PEMBAYARAN PIUTANG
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

          <Text style={styles.lblModal}>Total Transaksi Penjualan</Text>
          <View style={[styles.inputWrapperModal, { borderColor: colors.border, backgroundColor: colors.border + '20' }]}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMain }}>
              Rp {Number(selectedItem?.grand_total || 0).toLocaleString('id-ID')}
            </Text>
          </View>

          <Text style={styles.lblModal}>Kekurangan Pembayaran (Sisa Piutang)</Text>
          <View style={[styles.inputWrapperModal, { borderColor: '#bfdbfe', backgroundColor: '#eff6ff' }]}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: '#2563eb' }}>
              Rp {Number(selectedItem?.sisa_piutang || 0).toLocaleString('id-ID')}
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

          <Text style={styles.lblModal}>Tujuan Kas / Rekening (Cashbox)</Text>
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

      {/* MODAL NOTA DIGITAL PEMBAYARAN PIUTANG */}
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

      {/* MODAL PILIH CUSTOMER FILTER */}
      <PilihCustomerModal
        visible={modalPilihCustOpen}
        onClose={() => setModalPilihCustOpen(false)}
        colors={colors}
        currentCustomerId={selectedCustId}
        onPilihCustomer={handlePilihCustomer}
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
  lblSummary: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.3 },
  valSummary: { fontSize: 13, fontWeight: '900' },

  listWrap: { paddingHorizontal: 14, paddingVertical: 2 },
  cardHutang: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 9, paddingHorizontal: 2, borderBottomWidth: StyleSheet.hairlineWidth },
  colKiri: { flex: 1.2, paddingRight: 10 },
  colKanan: { flex: 1.1, alignItems: 'flex-end' },

  txtInvoice: { fontSize: 12.5, fontWeight: '800', letterSpacing: 0.2 },
  txtCustomerMini: { fontSize: 9.5, marginTop: 2, letterSpacing: 0.1 },
  txtTanggal: { fontSize: 9.5, fontWeight: '500', marginTop: 2 },

  txtSisaPiutang: { fontSize: 13, fontWeight: '900', letterSpacing: 0.2 },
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