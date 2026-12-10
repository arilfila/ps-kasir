import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';

interface EditCatatanReturModalProps {
  visible: boolean;
  onClose: () => void;
  currentNote: string;
  colors: any;
  onSimpan: (noteBaru: string) => void;
}

export default function EditCatatanReturModal({
  visible,
  onClose,
  currentNote,
  colors,
  onSimpan,
}: EditCatatanReturModalProps) {
  const [catatan, setCatatan] = useState('');
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setCatatan(currentNote || '');
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [visible, currentNote]);

  const handleSimpan = () => {
    onSimpan(catatan.trim());
    onClose();
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="center"
      headerContent={
        <Text style={[styles.title, { color: colors.textMain }]}>EDIT CATATAN RETUR</Text>
      }
      footerContent={
        <View style={styles.footerRow}>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: colors.border }]}
            onPress={onClose}
            activeOpacity={0.8}
          >
            <Text style={[styles.txtBtn, { color: colors.textMain }]}>BATAL</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: colors.primary }]}
            onPress={handleSimpan}
            activeOpacity={0.8}
          >
            <Text style={[styles.txtBtn, { color: '#ffffff' }]}>SIMPAN</Text>
          </TouchableOpacity>
        </View>
      }
    >
      <View style={styles.body}>
        <Text style={[styles.label, { color: colors.textMuted }]}>Catatan Retur</Text>
        <TextInput
          ref={inputRef}
          style={[
            styles.input,
            {
              color: colors.textMain,
              borderColor: colors.border,
              backgroundColor: colors.background,
            },
          ]}
          placeholder="Masukkan catatan retur..."
          placeholderTextColor={colors.textMuted}
          value={catatan}
          onChangeText={setCatatan}
          multiline
          maxLength={120}
        />
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 13, fontWeight: '700' },
  body: { width: '100%', paddingVertical: 6 },
  label: { fontSize: 11, fontWeight: '600', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 72,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  footerRow: { flexDirection: 'row', gap: 8, width: '100%' },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 6, alignItems: 'center' },
  txtBtn: { fontSize: 11, fontWeight: '700' },
});