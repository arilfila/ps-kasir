// src/components/ModalTransaksiKas.tsx
import React, { useRef } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  ActivityIndicator, 
  Platform
} from 'react-native';
import { useTokoTheme } from '../styles/theme';
import { ArrowDownLeft, ArrowUpRight, Calendar as CalendarIcon, ChevronDown, Check, Banknote } from 'lucide-react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import ModalUniversal from './ModalUniversal';

export interface CashboxItem {
  id: number;
  name: string;
  type?: string;
}

interface ModalTransaksiKasProps {
  visible: boolean;
  tipe: 'in' | 'out';
  loadingSimpan: boolean;
  loadingCashbox: boolean;
  nominalStr: string;
  keterangan: string;
  tanggal: string;
  listCashbox: CashboxItem[];
  selectedCashbox: CashboxItem | null;
  isDropdownCashboxOpen: boolean;
  showDatePicker: boolean;
  datePickerVal: Date;
  onClose: () => void;
  onSimpan: () => void;
  onChangeNominal: (text: string) => void;
  onChangeKeterangan: (text: string) => void;
  onToggleDropdownCashbox: () => void;
  onSelectCashbox: (item: CashboxItem) => void;
  onOpenDatePicker: () => void;
  onChangeDate: (event: DateTimePickerEvent, date?: Date) => void;
}

export default function ModalTransaksiKas({
  visible,
  tipe,
  loadingSimpan,
  loadingCashbox,
  nominalStr,
  keterangan,
  tanggal,
  listCashbox,
  selectedCashbox,
  isDropdownCashboxOpen,
  showDatePicker,
  datePickerVal,
  onClose,
  onSimpan,
  onChangeNominal,
  onChangeKeterangan,
  onToggleDropdownCashbox,
  onSelectCashbox,
  onOpenDatePicker,
  onChangeDate
}: ModalTransaksiKasProps) {
  const { colors } = useTokoTheme();
  const inputNominalRef = useRef<TextInput>(null);

  const isIn = tipe === 'in';
  const judulModal = isIn ? 'CATAT PEMASUKAN KAS' : 'CATAT PENGELUARAN KAS';
  const defaultKet = isIn ? 'Pemasukan' : 'Pengeluaran';

  return (
    <>
      <ModalUniversal
        visible={visible}
        onClose={onClose}
        position="center"
        scrollable={true}
        headerContent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {isIn ? (
              <ArrowDownLeft size={16} color="#16a34a" style={{ marginRight: 6 }} />
            ) : (
              <ArrowUpRight size={16} color="#dc2626" style={{ marginRight: 6 }} />
            )}
            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }}>
              {judulModal}
            </Text>
          </View>
        }
        footerContent={
          <View style={styles.footerRow}>
            <TouchableOpacity 
              style={[styles.btnAction, { backgroundColor: colors.border }]} 
              onPress={onClose}
              disabled={loadingSimpan}
              activeOpacity={0.8}
            >
              <Text style={[styles.txtBtnAction, { color: colors.textMain }]}>BATAL</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.btnAction, { backgroundColor: isIn ? '#16a34a' : '#dc2626' }]} 
              onPress={onSimpan}
              disabled={loadingSimpan}
              activeOpacity={0.8}
            >
              {loadingSimpan ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text style={styles.txtBtnAction}>SIMPAN</Text>
              )}
            </TouchableOpacity>
          </View>
        }
      >
        <View style={styles.bodyWrap}>
          {/* TANGGAL TRANSAKSI */}
          <Text style={styles.lblField}>Tanggal Transaksi</Text>
          <TouchableOpacity 
            activeOpacity={0.7}
            onPress={onOpenDatePicker}
            style={[styles.inputBox, { borderColor: colors.border, backgroundColor: colors.background }]}
          >
            <CalendarIcon size={14} color={colors.primary} style={{ marginRight: 8 }} />
            <TextInput 
              style={[styles.textField, { color: colors.textMain }]} 
              value={tanggal} 
              editable={false} 
              pointerEvents="none"
            />
          </TouchableOpacity>

          {/* NOMINAL (TANPA 'Rp') */}
          <Text style={[styles.lblField, { fontWeight: '800', color: colors.textMain }]}>
            Nominal {isIn ? 'Pemasukan' : 'Pengeluaran'}
          </Text>
          <View style={[styles.inputBox, { borderColor: isIn ? '#16a34a' : '#dc2626', backgroundColor: colors.background, height: 38 }]}>
            <Banknote size={15} color={isIn ? '#16a34a' : '#dc2626'} style={{ marginRight: 6 }} />
            <TextInput
              ref={inputNominalRef}
              style={[styles.textField, { fontSize: 13.5, fontWeight: '900', color: colors.textMain }]}
              placeholder="0"
              placeholderTextColor={colors.textMuted}
              value={nominalStr}
              onChangeText={onChangeNominal}
              keyboardType="numeric"
            />
          </View>

          {/* SUMBER KAS / CASHBOX */}
          <Text style={styles.lblField}>Sumber Kas / Cashbox</Text>
          {loadingCashbox ? (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 8 }} />
          ) : (
            <TouchableOpacity 
              style={[styles.dropdownTrigger, { borderColor: colors.primary, backgroundColor: colors.background }]}
              onPress={onToggleDropdownCashbox}
              activeOpacity={0.7}
            >
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMain }}>
                {selectedCashbox ? selectedCashbox.name.toUpperCase() : 'PILIH CASHBOX'}
              </Text>
              <ChevronDown size={14} color={colors.textMain} />
            </TouchableOpacity>
          )}

          {isDropdownCashboxOpen && (
            <View style={[styles.dropdownList, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {listCashbox.map((item) => {
                const isSelected = item.id === selectedCashbox?.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.dropdownItem, isSelected && { backgroundColor: colors.primary + '15' }]}
                    onPress={() => onSelectCashbox(item)}
                  >
                    <Text style={{ fontSize: 11, fontWeight: isSelected ? '700' : '500', color: isSelected ? colors.primary : colors.textMain }}>
                      {item.name.toUpperCase()}
                    </Text>
                    {isSelected && <Check size={12} color={colors.primary} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* KETERANGAN / DESKRIPSI */}
          <Text style={styles.lblField}>Keterangan Transaksi</Text>
          <View style={[styles.inputBox, { borderColor: colors.border, backgroundColor: colors.background }]}>
            <TextInput
              style={[styles.textField, { color: colors.textMain }]}
              placeholder={`Contoh: ${defaultKet}`}
              placeholderTextColor={colors.textMuted}
              value={keterangan}
              onChangeText={onChangeKeterangan}
            />
          </View>
        </View>
      </ModalUniversal>

      {/* DATE PICKER */}
      {showDatePicker && (
        <DateTimePicker
          value={datePickerVal}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={onChangeDate}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  bodyWrap: { width: '100%', paddingVertical: 4 },
  lblField: { fontSize: 10, fontWeight: '600', color: '#6b7280', marginTop: 6, marginBottom: 3 },
  inputBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 34 },
  textField: { flex: 1, fontSize: 11.5, fontWeight: '600', paddingVertical: 0 },

  dropdownTrigger: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 34 },
  dropdownList: { marginTop: 4, borderRadius: 6, borderWidth: 1, elevation: 4, zIndex: 1000 },
  dropdownItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#eee' },

  footerRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', gap: 10 },
  btnAction: { flex: 1, paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  txtBtnAction: { color: '#ffffff', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 }
});