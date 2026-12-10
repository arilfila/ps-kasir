import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';

interface SimpanAntrianReturModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  dataRetur: {
    no_retur: string;
    ref_transaction_id: number | null;
    ref_invoice: string;
    customer_id: number | null;
    customer: string;
    antrian_name?: string;
    catatanNota: string;
    totalRefund: number;
    keranjang: any[];
  };
  onSukses: () => void;
}

export default function SimpanAntrianReturModal({
  visible,
  onClose,
  colors,
  dataRetur,
  onSukses,
}: SimpanAntrianReturModalProps) {
  const [namaAntrian, setNamaAntrian] = useState('');
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      const defaultNama =
        dataRetur.antrian_name ||
        (dataRetur.customer ? `Retur - ${dataRetur.customer}` : dataRetur.no_retur);
      setNamaAntrian(defaultNama);

      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [visible, dataRetur]);

  const handleSimpanAntrian = async () => {
    if (loading) return;
    if (!dataRetur.keranjang || dataRetur.keranjang.length === 0) {
      Alert.alert('Keranjang Kosong', 'Tidak ada item retur untuk disimpan ke antrian.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        return_number: dataRetur.no_retur,
        reference_transaction_id: dataRetur.ref_transaction_id,
        reference_invoice: dataRetur.ref_invoice || null,
        customer_id: dataRetur.customer_id,
        note: dataRetur.catatanNota || '',
        is_queue: true,
        antrian_name: namaAntrian.trim() || dataRetur.no_retur,
        items: dataRetur.keranjang.map((item) => ({
          product_id: item.id_produk,
          product_name: item.keterangan,
          qty: item.jml,
          price: item.harga,
          subtotal: item.total,
          note: item.catatan || '',
          return_reason: item.alasan_retur || '',
        })),
      };

      const respon = await tembakAPI('/api/retur-penjualan/proses-retur.php', payload);
      if (respon?.status === true) {
        Alert.alert('Tersimpan', respon.message || 'Draft retur berhasil masuk ke antrian.');
        onClose();
        onSukses();
      } else {
        Alert.alert('Gagal', respon?.message || 'Gagal menyimpan antrian retur.');
      }
    } catch (error) {
      Alert.alert('Kesalahan Jaringan', 'Gagal terhubung ke server.');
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
        <Text style={[styles.title, { color: colors.textMain }]}>SIMPAN KE ANTRIAN RETUR</Text>
      }
      footerContent={
        <View style={styles.footerRow}>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: colors.border }]}
            onPress={onClose}
            disabled={loading}
          >
            <Text style={[styles.txtBtn, { color: colors.textMain }]}>BATAL</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btn, { backgroundColor: colors.primary }]}
            onPress={handleSimpanAntrian}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Text style={[styles.txtBtn, { color: '#ffffff' }]}>SIMPAN ANTRIAN</Text>
            )}
          </TouchableOpacity>
        </View>
      }
    >
      <View style={styles.body}>
        <Text style={[styles.label, { color: colors.textMuted }]}>Nama / Label Antrian Retur</Text>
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
          placeholder="Contoh: Pak Budi / Meja 2..."
          placeholderTextColor={colors.textMuted}
          value={namaAntrian}
          onChangeText={setNamaAntrian}
          maxLength={80}
        />

        <View
          style={[
            styles.infoBox,
            { backgroundColor: colors.border + '25', borderColor: colors.border },
          ]}
        >
          <Text style={[styles.infoTxt, { color: colors.textMuted }]}>
            No. Retur: <Text style={{ fontWeight: '700', color: colors.textMain }}>{dataRetur.no_retur}</Text>
          </Text>
          <Text style={[styles.infoTxt, { color: colors.textMuted, marginTop: 4 }]}>
            Total Item: <Text style={{ fontWeight: '700', color: colors.textMain }}>{dataRetur.keranjang.length} item</Text> • Nilai:{' '}
            <Text style={{ fontWeight: '800', color: colors.primary }}>
              Rp {dataRetur.totalRefund.toLocaleString('id-ID')}
            </Text>
          </Text>
        </View>
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 13, fontWeight: '700' },
  body: { width: '100%', paddingVertical: 6 },
  label: { fontSize: 11, fontWeight: '600', marginBottom: 6 },
  input: {
    height: 40,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: '600',
  },
  infoBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 6,
    borderWidth: 1,
  },
  infoTxt: { fontSize: 11 },
  footerRow: { flexDirection: 'row', gap: 8, width: '100%' },
  btn: { flex: 1, paddingVertical: 10, borderRadius: 6, alignItems: 'center' },
  txtBtn: { fontSize: 11, fontWeight: '700' },
});