import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  ActivityIndicator, 
  Alert, 
  ViewStyle, 
  TextStyle, 
  Platform 
} from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { CreditCard, Calendar as CalendarIcon, DollarSign, ChevronDown, Check, Clock } from 'lucide-react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { tembakAPI } from '../../../src/services/api';

interface BayarKreditPembelianModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  dataTransaksi: {
    transaction_id: number | null;
    invoice: string;
    kasir: string;
    catatanNota: string;
    supplier: string;
    supplier_id: number | null;
    totalBelanja: number;
    keranjang: any[];
  };
  onSukses: (dpNum?: number, sisaNum?: number, dueDateStr?: string, resetLayar?: boolean) => void;
}

const DAFTAR_CASHBOX = [
  { id: 1, name: 'KAS UTAMA', type: 'cash' },
  { id: 2, name: 'BANK BRI', type: 'cashless' },
  { id: 3, name: 'BANK BCA', type: 'cashless' },
  { id: 4, name: 'BANK MANDIRI', type: 'cashless' },
  { id: 5, name: 'QRIS', type: 'cashless' },
];

export default function BayarKreditPembelianModal({
  visible,
  onClose,
  colors,
  dataTransaksi,
  onSukses
}: BayarKreditPembelianModalProps) {
  const [loading, setLoading] = useState(false);
  const [tanggal, setTanggal] = useState('');
  const [jatuhTempo, setJatuhTempo] = useState(''); 
  const [uangMukaStr, setUangMukaStr] = useState('0'); 
  const [kuranganKredit, setKuranganKredit] = useState(dataTransaksi.totalBelanja);

  const [activeShortcut, setActiveShortcut] = useState<number | null>(14); 
  const [showPicker, setShowPicker] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'transaksi' | 'jatuhTempo'>('jatuhTempo');
  const [dateValue, setDateValue] = useState(new Date());

  const [selectedCashbox, setSelectedCashbox] = useState(DAFTAR_CASHBOX[0]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const inputDPMaskRef = useRef<TextInput>(null);

  const formatRibuanTitik = (num: number): string => {
    const fixedNum = Number(num.toFixed(2));
    const parts = fixedNum.toString().split('.');
    const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const decimalPart = parts[1] !== undefined ? ',' + parts[1] : '';
    return integerPart + decimalPart;
  };

  const parseHargaFloat = (formattedStr: string) => {
    if (!formattedStr) return 0;
    const normalized = formattedStr.replace(/\./g, '').replace(',', '.');
    return parseFloat(normalized) || 0;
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

  const hitungShortcutJatuhTempo = (jumlahHari: number) => {
    setActiveShortcut(jumlahHari);
    const tgl = new Date();
    tgl.setDate(tgl.getDate() + jumlahHari);
    setJatuhTempo(formatTanggalString(tgl));
  };

  useEffect(() => {
    if (visible) {
      const hariIni = new Date();
      setTanggal(formatTanggalString(hariIni));
      hitungShortcutJatuhTempo(14);

      setSelectedCashbox(DAFTAR_CASHBOX[0]);
      setIsDropdownOpen(false);
      setUangMukaStr('0');
      setKuranganKredit(dataTransaksi.totalBelanja);

      setTimeout(() => inputDPMaskRef.current?.focus(), 400);
    }
  }, [visible, dataTransaksi.totalBelanja]);

  const handleUangMukaChange = (teks: string) => {
    let cleaned = teks.replace(/[^0-9,]/g, '');
    const parts = cleaned.split(',');
    if (parts.length > 2) {
      cleaned = parts[0] + ',' + parts.slice(1).join('');
    }
    if (parts.length > 1 && parts[1].length > 2) {
      cleaned = parts[0] + ',' + parts[1].substring(0, 2);
    }

    const nominal = parseHargaFloat(cleaned);
    if (nominal > dataTransaksi.totalBelanja) {
      Alert.alert('Batas Maksimal', 'Uang muka / DP tidak boleh melebihi Grand Total pembelian.');
      return;
    }

    setUangMukaStr(cleaned);
    const sisa = dataTransaksi.totalBelanja - nominal;
    setKuranganKredit(Number(sisa.toFixed(2)));
  };

  const handleDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') setShowPicker(false);

    if (event.type === 'set' && selectedDate) {
      const formatted = formatTanggalString(selectedDate);
      if (pickerTarget === 'transaksi') {
        setTanggal(formatted);
      } else {
        setJatuhTempo(formatted);
        setActiveShortcut(null);
      }
    }
  };

  const bukaPicker = (target: 'transaksi' | 'jatuhTempo') => {
    setPickerTarget(target);
    const currentStr = target === 'transaksi' ? tanggal : jatuhTempo;
    setDateValue(parseTanggalString(currentStr));
    setShowPicker(true);
  };

  const handleProsesSimpanKredit = async () => {
    if (!dataTransaksi.supplier_id) {
      Alert.alert('Perhatian', 'Data Supplier wajib dipilih untuk transaksi pembelian kredit.');
      return;
    }

    const nominalDP = parseHargaFloat(uangMukaStr);

    setLoading(true);
    try {
      const res = await tembakAPI('/api/pembelian/bayar-kredit.php', {
        transaction_id: dataTransaksi.transaction_id,
        invoice_number: dataTransaksi.invoice,
        supplier_id: dataTransaksi.supplier_id,
        note: dataTransaksi.catatanNota,
        grand_total: dataTransaksi.totalBelanja,
        cash_received: nominalDP,
        kurangan_kredit: kuranganKredit,
        payment_method: selectedCashbox.type,
        cashbox_id: selectedCashbox.id,
        tanggal: tanggal,
        due_date: jatuhTempo,
        keranjang: dataTransaksi.keranjang
      });

      if (res && res.status === true) {
        Alert.alert(
          'Pembelian Kredit Sukses', 
          `Sisa Hutang: Rp ${formatRibuanTitik(kuranganKredit)}\nJatuh Tempo: ${jatuhTempo}`, 
          [
            { 
              text: 'TUTUP', 
              style: 'cancel',
              onPress: () => { 
                onSukses(nominalDP, kuranganKredit, jatuhTempo, false); 
                onClose(); 
              } 
            },
            { 
              text: 'SELESAI', 
              onPress: () => { 
                onSukses(nominalDP, kuranganKredit, jatuhTempo, true); 
                onClose(); 
              } 
            }
          ]
        );
      } else {
        Alert.alert('Gagal Menyimpan', res?.message || 'Gagal menyimpan transaksi pembelian kredit.');
      }
    } catch (e: any) {
      Alert.alert('Error Server', e?.message || 'Koneksi ke server terputus.');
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
        <View style={styles.modalHeader}>
          <CreditCard size={15} color={colors.primary} style={{ marginRight: 6 }} />
          <Text style={[styles.modalHeaderTitle, { color: colors.textMain }]}>BELI SECARA KREDIT (HUTANG)</Text>
        </View>
      }
      footerContent={
        <View style={styles.footerRow}>
          <TouchableOpacity style={[styles.btnBatal, { backgroundColor: colors.border }]} onPress={onClose} disabled={loading}>
            <Text style={styles.txtBtnBatal}>BATAL</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btnSimpan, { backgroundColor: '#d97706' }]} onPress={handleProsesSimpanKredit} disabled={loading}>
            {loading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.txtBtnSimpan}>PROSES</Text>}
          </TouchableOpacity>
        </View>
      }
    >
      <View style={styles.container}>
        <View style={[styles.summaryCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.summaryRowItem}>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Supplier / Distributor</Text>
            <Text style={[styles.summaryValue, { color: colors.primary, fontWeight: '700' }]}>
              {dataTransaksi.supplier ? dataTransaksi.supplier.toUpperCase() : '-'}
            </Text>
          </View>
          <View style={[styles.summaryRowItem, { marginTop: 6 }]}>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>Total Pembelian</Text>
            <Text style={[styles.summaryValue, { color: colors.textMain, fontWeight: '700' }]}>
              Rp {formatRibuanTitik(dataTransaksi.totalBelanja)}
            </Text>
          </View>
        </View>

        <Text style={[styles.labelField, { color: colors.textMuted }]}>Tanggal Transaksi</Text>
        <TouchableOpacity 
          activeOpacity={0.7}
          onPress={() => bukaPicker('transaksi')} 
          style={[styles.inputWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}
        >
          <CalendarIcon size={14} color={colors.primary} style={{ marginRight: 8 }} />
          <TextInput 
            style={[styles.textField, { color: colors.textMain }]} 
            value={tanggal} 
            editable={false} 
            pointerEvents="none"
          />
        </TouchableOpacity>

        <Text style={[styles.labelField, { color: colors.textMuted }]}>Tanggal Jatuh Tempo</Text>
        <TouchableOpacity 
          activeOpacity={0.7}
          onPress={() => bukaPicker('jatuhTempo')} 
          style={[styles.inputWrapper, { borderColor: '#ef4444', backgroundColor: colors.background }]}
        >
          <Clock size={14} color="#ef4444" style={{ marginRight: 8 }} />
          <TextInput 
            style={[styles.textField, { color: colors.textMain, fontWeight: '700' }]} 
            value={jatuhTempo} 
            editable={false} 
            pointerEvents="none"
          />
        </TouchableOpacity>

        <View style={styles.shortcutRow}>
          {[7, 14, 30].map((hari) => {
            const isSelected = activeShortcut === hari;
            return (
              <TouchableOpacity 
                key={hari}
                style={[
                  styles.shortcutBtn,
                  { 
                    backgroundColor: isSelected ? colors.primary : colors.border,
                    borderColor: isSelected ? colors.primary : colors.border
                  }
                ]}
                onPress={() => hitungShortcutJatuhTempo(hari)}
                activeOpacity={0.7}
              >
                <Text style={{ fontSize: 10, fontWeight: '700', color: isSelected ? '#ffffff' : colors.textMain }}>
                  +{hari} Hari
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={[styles.labelField, { color: colors.textMuted, marginTop: 10 }]}>Sumber Kas Pembayaran DP (Cashbox)</Text>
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

        <Text style={[styles.labelField, { color: colors.textMuted }]}>Uang Muka / DP Pembelian</Text>
        <View style={[styles.inputWrapper, { borderColor: '#d97706', backgroundColor: colors.background }]}>
          <DollarSign size={13} color="#d97706" style={{ marginRight: 4 }} />
          <TextInput
            ref={inputDPMaskRef}
            style={[styles.textField, { color: colors.textMain, fontWeight: '700' }]}
            value={uangMukaStr}
            onChangeText={handleUangMukaChange}
            keyboardType="decimal-pad"
            placeholder="0,00"
            placeholderTextColor={colors.textMuted}
            selectTextOnFocus
          />
        </View>

        <View style={[styles.kuranganRow, { borderColor: colors.border }]}>
          <Text style={styles.txtKuranganLabel}>SISA HUTANG SUPPLIER</Text>
          <Text style={styles.txtKuranganValue}>{formatRibuanTitik(kuranganKredit)}</Text>
        </View>
      </View>

      {showPicker && (
        <DateTimePicker
          value={dateValue}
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
  modalHeader: { flexDirection: 'row', alignItems: 'center' } as ViewStyle,
  modalHeaderTitle: { fontSize: 11, fontWeight: '800', letterSpacing: 0.5 } as TextStyle,
  summaryCard: { padding: 10, borderRadius: 6, borderWidth: 1, marginBottom: 8 } as ViewStyle,
  summaryRowItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' } as ViewStyle,
  summaryLabel: { fontSize: 11 } as TextStyle,
  summaryValue: { fontSize: 12 } as TextStyle,
  labelField: { fontSize: 10, fontWeight: '600', marginBottom: 3, marginTop: 6 } as TextStyle,
  inputWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 5, paddingHorizontal: 8, height: 34 } as ViewStyle,
  textField: { flex: 1, fontSize: 11, fontWeight: '500', paddingVertical: 0 } as TextStyle,
  shortcutRow: { flexDirection: 'row', gap: 6, marginTop: 6 } as ViewStyle,
  shortcutBtn: { paddingVertical: 5, paddingHorizontal: 12, borderRadius: 5, borderWidth: 1 } as ViewStyle,
  dropdownTrigger: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 5, paddingHorizontal: 10, height: 34 } as ViewStyle,
  dropdownList: { marginTop: 4, borderRadius: 6, borderWidth: 1, elevation: 4, zIndex: 1000 } as ViewStyle,
  dropdownItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#eee' } as ViewStyle,
  kuranganRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth } as ViewStyle,
  txtKuranganLabel: { fontSize: 10, color: '#ef4444', fontWeight: '700', letterSpacing: 0.2 } as TextStyle,
  txtKuranganValue: { fontSize: 13, color: '#ef4444', fontWeight: '800' } as TextStyle,
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', gap: 8 } as ViewStyle,
  btnBatal: { flex: 1, paddingVertical: 8, borderRadius: 5, alignItems: 'center', justifyContent: 'center' } as ViewStyle,
  btnSimpan: { flex: 1, paddingVertical: 8, borderRadius: 5, alignItems: 'center', justifyContent: 'center' } as ViewStyle,
  txtBtnBatal: { fontSize: 11, fontWeight: '700' } as TextStyle,
  txtBtnSimpan: { color: '#ffffff', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 } as TextStyle
});