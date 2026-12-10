// app/transaksi-produk/pembelian/edit-nomor-transaksi.tsx
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Keyboard } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';

interface EditNomorModalProps {
  visible: boolean;
  onClose: () => void;
  currentInvoice: string;
  colors: any;
  onSimpan: (nomorBaru: string) => void;
}

export default function EditNomorTransaksiModal({
  visible,
  onClose,
  currentInvoice,
  colors,
  onSimpan
}: EditNomorModalProps) {
  const [invoiceInput, setInvoiceInput] = useState('');
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setInvoiceInput(currentInvoice);
      // 🌟 JEDA PINTAR: Berikan waktu modal universal selesai transition animasi, 
      // lalu trigger focus agar keyboard otomatis naik & selectTextOnFocus berjalan sempurna
      const timerFokus = setTimeout(() => {
        inputRef.current?.focus();
      }, 250);
      return () => clearTimeout(timerFokus);
    }
  }, [visible, currentInvoice]);

  const handleSimpan = () => {
    const nomorBersih = invoiceInput.trim();
    if (!nomorBersih) {
      // 🌟 KUNCI LOGIKA PEMBELIAN: Jika dihapus/kosong, buat nomor PO acak baru
      const invoiceAcakBaru = `PO-${Math.floor(100000 + Math.random() * 900000)}`;
      onSimpan(invoiceAcakBaru);
    } else {
      onSimpan(nomorBersih);
    }
    onClose();
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="center"
      scrollable={false}
      headerContent={
        <View style={styles.headerWrap}>
          <Text style={[styles.txtTitle, { color: colors.textMain }]}>Ubah Nomor Transaksi PO</Text>
        </View>
      }
      footerContent={
        <View style={styles.footerContainer}>
          <TouchableOpacity 
            style={[styles.btnAction, { backgroundColor: colors.border }]} 
            onPress={onClose}
            activeOpacity={0.8}
          >
            <Text style={[styles.txtBtnAction, { color: colors.textMain }]}>BATAL</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={[styles.btnAction, { backgroundColor: colors.primary }]} 
            onPress={handleSimpan}
            activeOpacity={0.8}
          >
            <Text style={styles.txtBtnAction}>SIMPAN</Text>
          </TouchableOpacity>
        </View>
      }
    >
      <View style={styles.container} onStartShouldSetResponder={() => { Keyboard.dismiss(); return true; }}>
        <View style={styles.rowForm}>
          <Text style={[styles.labelField, { color: colors.textMuted }]}>Nomor PO Pembelian</Text>
          <TextInput
            ref={inputRef}
            style={[styles.inputField, { color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]}
            placeholder="Ketik nomor transaksi PO..."
            placeholderTextColor={colors.textMuted}
            value={invoiceInput}
            onChangeText={setInvoiceInput}
            selectTextOnFocus={true} // Otomatis blokir/sorot seluruh teks lama saat fokus naik
            maxLength={30}
          />
          <Text style={[styles.hintText, { color: colors.textMuted }]}>
            * Catatan: Jika kolom dikosongkan, nomor PO akan di-reset otomatis ke kode acak baru.
          </Text>
        </View>
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  headerWrap: { flex: 1 },
  txtTitle: { fontSize: 13, fontWeight: '700' },
  container: { width: '100%', paddingVertical: 8 },
  rowForm: { width: '100%', marginBottom: 4 },
  labelField: { fontSize: 10, fontWeight: '600', marginBottom: 6, letterSpacing: 0.2 },
  inputField: { width: '100%', height: 38, borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, fontSize: 12, fontWeight: '600' },
  hintText: { fontSize: 9, fontWeight: '500', marginTop: 6, fontStyle: 'italic' },
  footerContainer: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
  btnAction: { flex: 1, paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4 },
  txtBtnAction: { color: '#ffffff', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 }
});