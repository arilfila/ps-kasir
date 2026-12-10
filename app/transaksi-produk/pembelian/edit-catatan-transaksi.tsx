// app/transaksi-produk/pembelian/edit-catatan-transaksi.tsx
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, Keyboard } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';

interface EditCatatanModalProps {
  visible: boolean;
  onClose: () => void;
  currentNote: string;
  colors: any;
  onSimpan: (catatanBaru: string) => void;
}

export default function EditCatatanTransaksiModal({
  visible,
  onClose,
  currentNote,
  colors,
  onSimpan
}: EditCatatanModalProps) {
  const [noteInput, setNoteInput] = useState('');
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setNoteInput(currentNote);
      const timerFokus = setTimeout(() => {
        inputRef.current?.focus();
      }, 250);
      return () => clearTimeout(timerFokus);
    }
  }, [visible, currentNote]);

  const handleSimpan = () => {
    onSimpan(noteInput.trim());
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
          <Text style={[styles.txtTitle, { color: colors.textMain }]}>Edit Catatan Transaksi PO</Text>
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
          <Text style={[styles.labelField, { color: colors.textMuted }]}>Catatan Nota Pembelian Global</Text>
          <TextInput
            ref={inputRef}
            style={[styles.inputField, { color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]}
            placeholder="Masukkan keterangan/catatan tambahan transaksi pembelian di sini..."
            placeholderTextColor={colors.textMuted}
            value={noteInput}
            onChangeText={setNoteInput}
            multiline={true}
            numberOfLines={3}
            maxLength={150}
          />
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
  inputField: { width: '100%', height: 75, borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12, fontWeight: '600', textAlignVertical: 'top' },
  footerContainer: { flexDirection: 'row', justifyContent: 'space-between', width: '100%' },
  btnAction: { flex: 1, paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginHorizontal: 4 },
  txtBtnAction: { color: '#ffffff', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 }
});