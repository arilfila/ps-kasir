// app/transaksi-produk/penjualan/simpan-antrian.tsx
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';
import { Archive, X, Eye, EyeOff } from 'lucide-react-native';

interface SimpanAntrianModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  dataTransaksi: {
    transaction_id: number | null;
    invoice: string;
    kasir: string;
    catatanNota: string;
    customer: string;
    antrian_name?: string; 
    customer_id: number | null;
    totalBelanja: number;
    keranjang: any[];
  };
  onSukses: () => void;
}

export default function SimpanAntrianModal({
  visible,
  onClose,
  colors,
  dataTransaksi,
  onSukses
}: SimpanAntrianModalProps) {
  const [loading, setLoading] = useState(false);
  const [namaAntrianKustom, setNamaAntrianKustom] = useState('');
  const [showDetail, setShowDetail] = useState(false); // State untuk toggle sembunyikan/tampilkan detail
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    let timer: any;
    if (visible) {
      const namaAwal = dataTransaksi.antrian_name?.trim() || dataTransaksi.customer?.trim() || dataTransaksi.invoice;
      setNamaAntrianKustom(namaAwal);
      
      timer = setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
        }
      }, 250);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [visible, dataTransaksi.transaction_id, dataTransaksi.antrian_name, dataTransaksi.customer, dataTransaksi.invoice]);

  const handleProsesSimpan = async () => {
    const namaFinal = namaAntrianKustom.trim() || dataTransaksi.invoice;
    
    setLoading(true);
    try {
      const respon = await tembakAPI('/api/penjualan/antrian.php', {
        transaction_id: dataTransaksi.transaction_id,
        invoice: dataTransaksi.invoice,
        kasir: dataTransaksi.kasir,
        catatanNota: dataTransaksi.catatanNota,
        customer: namaFinal, 
        customer_id: dataTransaksi.customer_id,
        totalBelanja: dataTransaksi.totalBelanja,
        keranjang: dataTransaksi.keranjang
      });

      if (respon && respon.status === true) {
        onSukses(); 
        onClose();   
      } else {
        Alert.alert('Gagal', respon?.message || 'Gagal menyimpan antrian.');
      }
    } catch (err) {
      console.error(err);
      Alert.alert('Gangguan Koneksi', 'Tidak dapat terhubung ke server VPS.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      headerContent={
        <View style={styles.headerRow}>
          <Text style={[styles.modalHeaderTitle, { color: colors.textMain }]}>
            {dataTransaksi.transaction_id ? 'PERBARUI DATA ANTRIAN' : 'SIMPAN KE ANTRIAN'}
          </Text>
        </View>
      }
    >
      <View style={styles.container}>
        <View style={styles.inputGroup}>
          <Text style={[styles.labelInput, { color: colors.textMain }]}>Nama Label Antrian *</Text>
          <TextInput
            ref={inputRef}
            style={[styles.textInput, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border }]}
            value={namaAntrianKustom}
            onChangeText={setNamaAntrianKustom}
            placeholder="Ketik nama antrian..."
            placeholderTextColor={colors.textMuted}
            selectTextOnFocus    
            clearTextOnFocus={false}
          />
          <Text style={{ fontSize: 9, color: colors.textMuted, marginTop: 4 }}>
            * Boleh diisi nama pembeli/nomor meja untuk mempermudah identifikasi antrian.
          </Text>
        </View>

        {/* Box Detail dengan Tombol Icon Mata */}
        <View style={[styles.infoBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <TouchableOpacity 
            style={styles.toggleRow} 
            onPress={() => setShowDetail(!showDetail)}
            activeOpacity={0.7}
          >
            <Text style={[styles.infoLabel, { color: colors.textMuted }]}>
              {showDetail ? 'Sembunyikan Detail Transaksi' : 'Tampilkan Detail Transaksi'}
            </Text>
            {showDetail ? (
              <EyeOff size={18} color={colors.textMuted} />
            ) : (
              <Eye size={18} color={colors.textMuted} />
            )}
          </TouchableOpacity>

          {showDetail && (
            <View style={[styles.detailContainer, { borderTopColor: colors.border }]}>
              <View style={styles.rowDetail}>
                <Text style={[styles.infoLabel, { color: colors.textMuted }]}>No. Invoice:</Text>
                <Text style={[styles.infoValue, { color: colors.textMain }]}>{dataTransaksi.invoice}</Text>
              </View>
              <View style={styles.rowDetail}>
                <Text style={[styles.infoLabel, { color: colors.textMuted }]}>Total Belanja:</Text>
                <Text style={[styles.infoValue, { color: colors.primary, fontWeight: '800' }]}>
                  Rp {dataTransaksi.totalBelanja.toLocaleString('id-ID')}
                </Text>
              </View>
            </View>
          )}
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity style={[styles.btnBatal, { borderColor: '#ef4444' }]} onPress={onClose} disabled={loading}>
            <X size={16} color="#ef4444" strokeWidth={3} />
            <Text style={styles.btnBatalText}>BATAL</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.btnSimpan, { backgroundColor: colors.success }]} onPress={handleProsesSimpan} disabled={loading}>
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Archive size={16} color="#fff" strokeWidth={2.5} />
                <Text style={styles.btnSimpanText}>{dataTransaksi.transaction_id ? 'SIMPAN' : 'SIMPAN'}</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 6 },
  headerRow: { flexDirection: 'row', alignItems: 'center', width: '92%' },
  modalHeaderTitle: { fontSize: 13, fontWeight: '900' },
  inputGroup: { marginBottom: 14, marginTop: 4 },
  labelInput: { fontSize: 11, fontWeight: '800', marginBottom: 6 },
  textInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontWeight: '700' },
  infoBox: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 12 },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  detailContainer: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, gap: 6 },
  rowDetail: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  infoLabel: { fontSize: 11, fontWeight: '600' },
  infoValue: { fontSize: 12, fontWeight: '700' },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btnBatal: { flex: 1, flexDirection: 'row', height: 44, borderWidth: 1.5, borderRadius: 8, justifyContent: 'center', alignItems: 'center', gap: 6 },
  btnBatalText: { color: '#ef4444', fontSize: 12, fontWeight: '800' },
  btnSimpan: { flex: 1, flexDirection: 'row', height: 44, borderRadius: 8, justifyContent: 'center', alignItems: 'center', gap: 6 },
  btnSimpanText: { color: '#fff', fontSize: 12, fontWeight: '800' }
});