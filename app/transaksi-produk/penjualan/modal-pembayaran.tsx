// app/transaksi-produk/penjualan/modal-pembayaran.tsx
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, Alert, ViewStyle, TextStyle, Platform } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { Wallet, Calendar, Banknote, ChevronDown, Check, Eye, EyeOff } from 'lucide-react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { tembakAPI } from '../../../src/services/api';

interface PembayaranModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  isModePiutang: boolean; 
  dataTransaksi: {
    transaction_id: number | null;
    invoice: string;
    catatanNota: string;
    customer_id: number | null;
    customer: string;
    totalBelanja: number;
    keranjang: any[];
  };
  onSukses: (cashReceived?: number, changeReturned?: number, resetLayar?: boolean) => void;
}

const DAFTAR_CASHBOX = [
  { id: 1, name: 'KAS UTAMA', type: 'cash' },
  { id: 2, name: 'BANK BRI', type: 'cashless' },
  { id: 3, name: 'BANK BCA', type: 'cashless' },
  { id: 4, name: 'BANK MANDIRI', type: 'cashless' },
  { id: 5, name: 'QRIS', type: 'cashless' },
];

export default function ModalPembayaran({
  visible,
  onClose,
  colors,
  isModePiutang,
  dataTransaksi,
  onSukses
}: PembayaranModalProps) {
  const [loading, setLoading] = useState(false);
  const [tanggal, setTanggal] = useState('');
  
  // State untuk toggle sembunyikan/tampilkan detail
  const [showDetail, setShowDetail] = useState(false);

  // STATE UNTUK DATE PICKER INTERAKTIF
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerValue, setDatePickerValue] = useState(new Date());

  const [selectedCashbox, setSelectedCashbox] = useState(DAFTAR_CASHBOX[0]); 
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const [nominalBayarStr, setNominalBayarStr] = useState('');
  const [kembalianNum, setKembalianNum] = useState(0);

  const [textSelection, setTextSelection] = useState<{ start: number; end: number } | undefined>(undefined);
  const inputRef = useRef<TextInput>(null);

  const formatRibuanTitik = (num: number): string => {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  };

  const formatTanggalString = (dateObj: Date): string => {
    return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
  };

  const parseTanggalString = (strDate: string): Date => {
    const parts = strDate.split('-');
    if (parts.length === 3) {
      return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    }
    return new Date();
  };

  useEffect(() => {
    let timer: any;

    if (visible) {
      const hariIni = new Date();
      setTanggal(formatTanggalString(hariIni));
      setSelectedCashbox(DAFTAR_CASHBOX[0]); 
      setIsDropdownOpen(false);
      setKembalianNum(0);

      const nominalAwalNum = dataTransaksi.totalBelanja || 0;
      const nominalAwalFormatted = nominalAwalNum > 0 ? formatRibuanTitik(nominalAwalNum) : '';
      
      setNominalBayarStr(nominalAwalFormatted);

      timer = setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          if (nominalAwalFormatted.length > 0) {
            setTextSelection({ start: 0, end: nominalAwalFormatted.length });
          }
        }
      }, 300);

    } else {
      setTextSelection(undefined);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [visible, isModePiutang, dataTransaksi.totalBelanja]);

  const handleNominalChange = (teks: string) => {
    if (textSelection !== undefined) {
      setTextSelection(undefined);
    }

    const bersih = teks.replace(/\D/g, '');
    const nominal = parseInt(bersih, 10) || 0;
    setNominalBayarStr(nominal === 0 ? '' : formatRibuanTitik(nominal));

    const sisa = nominal - dataTransaksi.totalBelanja;
    setKembalianNum(sisa > 0 ? sisa : 0);
  };

  const handleDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') setShowDatePicker(false);
    if (event.type === 'set' && selectedDate) {
      setTanggal(formatTanggalString(selectedDate));
    }
  };

  const handleEksekusiProsesSimpan = async () => {
    const inputUangNum = parseInt(nominalBayarStr.replace(/\./g, ''), 10) || 0;

    if (inputUangNum < dataTransaksi.totalBelanja) {
      Alert.alert('Uang Kurang', 'Nominal uang pembayaran kurang dari grand total.');
      return;
    }

    setLoading(true);
    try {
      const payloadKirim = {
        is_pelunasan_piutang: isModePiutang,
        transaction_id: dataTransaksi.transaction_id,
        invoice_number: dataTransaksi.invoice,
        customer_id: dataTransaksi.customer_id,
        note: dataTransaksi.catatanNota,
        grand_total: dataTransaksi.totalBelanja,
        cash_received: inputUangNum,
        change_returned: kembalianNum,
        kurangan_kredit: 0,
        payment_status: 'lunas',
        payment_method: selectedCashbox.type, 
        cashbox_id: selectedCashbox.id,       
        tanggal: tanggal,
        keranjang: dataTransaksi.keranjang
      };

      const res = await tembakAPI('/api/penjualan/pembayaran.php', payloadKirim);

      if (res && res.status === true) {
        const pesanBerhasil = (kembalianNum > 0) 
          ? `Kembalian Uang: Rp ${formatRibuanTitik(kembalianNum)}` 
          : 'Pembayaran berhasil disimpan.';

        Alert.alert(
          'Transaksi Sukses', 
          pesanBerhasil, 
          [
            { 
              text: 'TUTUP', 
              style: 'cancel',
              onPress: () => { 
                onSukses(inputUangNum, kembalianNum, false); 
                onClose(); 
              } 
            },
            { 
              text: 'SELESAI', 
              onPress: () => { 
                onSukses(inputUangNum, kembalianNum, true); 
                onClose(); 
              } 
            }
          ]
        );
      } else {
        Alert.alert('Gagal', res?.message || 'Gagal menyimpan transaksi ke database.');
      }
    } catch (e) {
      Alert.alert('Error', 'Terjadi kesalahan sistem komunikasi server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="center"
      headerContent={
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Wallet size={15} color={colors.primary} style={{ marginRight: 6 }} />
          <Text style={styles.modalHeaderTitle}>
            {isModePiutang ? "FORM PELUNASAN PIUTANG (+ BELANJA)" : "FORMULIR PEMBAYARAN KASIR"}
          </Text>
        </View>
      }
      footerContent={
        <View style={styles.footerRow}>
          <TouchableOpacity 
            style={[styles.btnBatal, { backgroundColor: colors.border }]} 
            onPress={onClose} 
            disabled={loading}
            activeOpacity={0.8}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMain }}>BATAL</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.btnSimpan, { backgroundColor: isModePiutang ? '#ea580c' : colors.primary }]} 
            onPress={handleEksekusiProsesSimpan} 
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.txtBtnSimpan}>PROSES BAYAR</Text>
            )}
          </TouchableOpacity>
        </View>
      }
    >
      <View style={styles.container}>
        {/* BOX RINGKASAN DENGAN TOGGLE ICON MATA */}
        <View style={[styles.summaryCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <TouchableOpacity 
            style={styles.toggleRow} 
            onPress={() => setShowDetail(!showDetail)}
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>
              {showDetail ? 'Sembunyikan Detail Tagihan' : 'Tampilkan Detail Tagihan'}
            </Text>
            {showDetail ? (
              <EyeOff size={16} color={colors.textMuted} />
            ) : (
              <Eye size={16} color={colors.textMuted} />
            )}
          </TouchableOpacity>

          {showDetail && (
            <View style={[styles.detailContainer, { borderTopColor: colors.border }]}>
              <View style={styles.summaryRowItem}>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>Customer / Debitur</Text>
                <Text style={{ fontSize: 12, color: colors.primary, fontWeight: '700' }}>
                  {dataTransaksi.customer ? dataTransaksi.customer.toUpperCase() : 'UMUM'}
                </Text>
              </View>
              <View style={[styles.summaryCardInner, { marginTop: 6 }]}>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>
                  Total Tagihan + Belanja Baru
                </Text>
                <Text style={{ fontSize: 13, color: colors.textMain, fontWeight: '800' }}>
                  Rp {dataTransaksi.totalBelanja.toLocaleString('id-ID')}
                </Text>
              </View>
            </View>
          )}
        </View>

        {/* TANGGAL TRANSAKSI INTERAKTIF DENGAN DATE PICKER */}
        <Text style={styles.labelField}>Tanggal Transaksi</Text>
        <TouchableOpacity 
          activeOpacity={0.7}
          onPress={() => {
            setDatePickerValue(parseTanggalString(tanggal));
            setShowDatePicker(true);
          }}
          style={[styles.inputWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}
        >
          <Calendar size={13} color={colors.primary} style={{ marginRight: 6 }} />
          <TextInput 
            style={[styles.textField, { color: colors.textMain }]} 
            value={tanggal} 
            editable={false} 
            pointerEvents="none"
            placeholder="YYYY-MM-DD" 
            maxLength={10} 
          />
        </TouchableOpacity>

        <Text style={styles.labelField}>Tujuan Kas / Rekening (Cashbox)</Text>
        <TouchableOpacity 
          style={[styles.dropdownTrigger, { borderColor: colors.primary, backgroundColor: colors.background }]}
          onPress={() => setIsDropdownOpen(!isDropdownOpen)}
          activeOpacity={0.7}
        >
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMain }}>{selectedCashbox.name}</Text>
          <ChevronDown size={14} color={colors.textMain} />
        </TouchableOpacity>

        {isDropdownOpen && (
          <View style={[styles.dropdownList, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {DAFTAR_CASHBOX.map((item) => {
              const isSelected = item.id === selectedCashbox.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.dropdownItem, isSelected && { backgroundColor: colors.primary + '15' }]}
                  onPress={() => {
                    setSelectedCashbox(item);
                    setIsDropdownOpen(false);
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

        <Text style={[styles.labelField, { fontWeight: '700', color: colors.textMain, marginTop: 10 }]}>
          Uang Tunai Diterima (Rp)
        </Text>
        <View style={[styles.inputWrapper, { borderColor: isModePiutang ? '#ea580c' : colors.primary, backgroundColor: colors.background, height: 38 }]}>
          <Banknote size={14} color={isModePiutang ? '#ea580c' : colors.primary} style={{ marginRight: 4 }} />
          <TextInput 
            ref={inputRef} 
            style={[styles.textField, { fontSize: 13, fontWeight: '700', color: colors.textMain }]} 
            value={nominalBayarStr} 
            onChangeText={handleNominalChange} 
            keyboardType="numeric" 
            placeholder="Ketik nominal di sini..."
            placeholderTextColor={colors.textMuted}
            selection={textSelection}
            onSelectionChange={() => {
              if (textSelection !== undefined) {
                setTextSelection(undefined);
              }
            }}
          />
        </View>

        <View style={styles.kuranganRow}>
          <Text style={{ fontSize: 10, fontWeight: '700', color: '#15803d' }}>UANG KEMBALIAN KASIR</Text>
          <Text style={{ fontSize: 14, fontWeight: '800', color: '#15803d' }}>
            Rp {kembalianNum.toLocaleString('id-ID')}
          </Text>
        </View>
      </View>

      {/* NATIVE DATE PICKER DIALOG */}
      {showDatePicker && (
        <DateTimePicker
          value={datePickerValue}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={handleDateChange}
        />
      )}
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' } as ViewStyle,
  modalHeaderTitle: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 } as TextStyle,
  summaryCard: { padding: 10, borderRadius: 6, borderWidth: 1, marginBottom: 6 } as ViewStyle,
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' } as ViewStyle,
  detailContainer: { marginTop: 8, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth } as ViewStyle,
  summaryRowItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' } as ViewStyle,
  summaryCardInner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' } as ViewStyle,
  labelField: { fontSize: 10, fontWeight: '600', marginBottom: 3, marginTop: 6, color: '#6b7280' } as TextStyle,
  inputWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 5, paddingHorizontal: 8, height: 34 } as ViewStyle,
  textField: { flex: 1, fontSize: 11, fontWeight: '500', paddingVertical: 2 } as TextStyle,
  
  dropdownTrigger: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 5, paddingHorizontal: 10, height: 34 },
  dropdownList: { marginTop: 4, borderRadius: 6, borderWidth: 1, elevation: 4, zIndex: 1000 },
  dropdownItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#eee' },

  kuranganRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#ccc' } as ViewStyle,
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', gap: 10 } as ViewStyle,
  btnBatal: { flex: 1, paddingVertical: 11, borderRadius: 6, alignItems: 'center', justifyContent: 'center' } as ViewStyle,
  btnSimpan: { flex: 1, paddingVertical: 11, borderRadius: 6, alignItems: 'center', justifyContent: 'center' } as ViewStyle,
  txtBtnSimpan: { color: '#ffffff', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 } as TextStyle
});