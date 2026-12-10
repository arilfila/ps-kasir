// app/transaksi-produk/penjualan/components/tambah-customer.tsx
import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';

interface TambahCustomerModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  onCustomerDitambahkan: (id: number, name: string) => void;
}

export default function TambahCustomerModal({
  visible,
  onClose,
  colors,
  onCustomerDitambahkan
}: TambahCustomerModalProps) {
  const [namaBaru, setNamaBaru] = useState('');
  const [teleponBaru, setTeleponBaru] = useState('');
  const [alamatBaru, setAlamatBaru] = useState('');
  const [loadingSimpan, setLoadingSimpan] = useState(false);
  const [errorSimpan, setErrorSimpan] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setNamaBaru('');
      setTeleponBaru('');
      setAlamatBaru('');
      setErrorSimpan(null);
    }
  }, [visible]);

  const handleSimpan = async () => {
    if (!namaBaru.trim()) {
      setErrorSimpan('Nama lengkap customer wajib diisi!');
      return;
    }
    setLoadingSimpan(true);
    setErrorSimpan(null);
    try {
      const respon = await tembakAPI('/api/penjualan/get-customer.php', {
        action: 'add',
        name: namaBaru.trim(),
        phone: teleponBaru.trim() || null,
        address: alamatBaru.trim() || null
      });
      if (respon && respon.status === true) {
        onCustomerDitambahkan(respon.data.id, respon.data.name);
        onClose();
      } else {
        setErrorSimpan(respon?.message || 'Gagal mendaftarkan customer.');
      }
    } catch (err) {
      setErrorSimpan('Gangguan koneksi ke server VPS.');
    } finally {
      setLoadingSimpan(false);
    }
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      headerContent={
        <Text style={{ fontSize: 13, fontWeight: '900', color: colors.textMain }}>
          ➕ REGISTRASI MEMBER / CUSTOMER BARU
        </Text>
      }
      footerContent={
        <View style={styles.actionRow}>
          <TouchableOpacity style={[styles.btnCancel, { borderColor: colors.border }]} onPress={onClose}>
            <Text style={{ color: colors.textMuted, fontWeight: '700' }}>BATAL</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btnSubmit, { backgroundColor: colors.primary }]} onPress={handleSimpan} disabled={loadingSimpan}>
            {loadingSimpan ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnSubmitText}>DAFTARKAN & PILIH</Text>}
          </TouchableOpacity>
        </View>
      }
    >
      <View style={styles.container}>
        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: colors.textMain }]}>Nama Lengkap *</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border }]}
            placeholder="Masukkan nama lengkap..."
            placeholderTextColor={colors.textMuted}
            value={namaBaru}
            onChangeText={setNamaBaru}
            autoFocus
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: colors.textMain }]}>Nomor Telepon / WhatsApp (Opsional)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border }]}
            placeholder="Contoh: 081234567xxx"
            placeholderTextColor={colors.textMuted}
            value={teleponBaru}
            keyboardType="phone-pad"
            onChangeText={setTeleponBaru}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={[styles.label, { color: colors.textMain }]}>Alamat / Tempat Tinggal (Opsional)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border, height: 60, textAlignVertical: 'top' }]}
            placeholder="Masukkan alamat lengkap customer..."
            placeholderTextColor={colors.textMuted}
            value={alamatBaru}
            onChangeText={setAlamatBaru}
            multiline={true}
          />
        </View>

        {errorSimpan && <Text style={styles.errorText}>{errorSimpan}</Text>}
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 10 },
  inputGroup: { marginBottom: 12 },
  label: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, fontWeight: '600' },
  errorText: { color: '#ef4444', fontSize: 11, fontWeight: '700', marginBottom: 12 },
  actionRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, width: '100%' },
  btnCancel: { borderWidth: 1, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8, justifyContent: 'center' },
  btnSubmit: { paddingVertical: 10, paddingHorizontal: 20, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  btnSubmitText: { color: '#fff', fontWeight: '800', fontSize: 13 }
});