// app/data-produk/produk-paket/components/ModalAksiPaket.tsx
import { Edit3, Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Toast from 'react-native-toast-message';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';

interface ModalAksiPaketProps {
  visible: boolean;
  onClose: () => void;
  paket: any | null;
  colors: any;
  onEditPress: () => void;
  onSuksesHapus: () => void;
}

export default function ModalAksiPaket({
  visible,
  onClose,
  paket,
  colors,
  onEditPress,
  onSuksesHapus
}: ModalAksiPaketProps) {
  const [loadingHapus, setLoadingHapus] = useState(false);

  const handleKonfirmasiHapus = () => {
    if (!paket) return;

    Alert.alert('Konfirmasi Hapus Paket 🗑️', `Hapus produk paket "${paket.name}" secara permanen dari sistem?`, [
      { text: 'Batal', style: 'cancel' },
      { 
        text: 'Ya, Hapus', style: 'destructive',
        onPress: jalankanHapusData
      }
    ]);
  };

  const jalankanHapusData = async () => {
    setLoadingHapus(true);
    try {
      const res = await tembakAPI('/api/produk/update-produk.php', { action: 'delete', id: paket.id });
      if (res && res.status === true) {
        Toast.show({
          type: 'success',
          text1: 'TERHAPUS PERMANEN 🗑️',
          text2: 'Produk paket berhasil dibuang dari sistem.',
        });
        onClose();
        onSuksesHapus();
      } else {
        Toast.show({
          type: 'error',
          text1: 'GAGAL HAPUS ❌',
          text2: res?.message || 'Akses ditolak oleh server.',
        });
      }
    } catch (e) {
      Toast.show({
        type: 'error',
        text1: 'ERROR SERVER 💀',
        text2: 'Gagal memproses penghapusan paket.',
      });
    } finally {
      setLoadingHapus(false);
    }
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="bottom"
      scrollable={false}
      headerContent={
        <View>
          <Text style={[styles.subTitle, { color: colors.textMuted }]}>{paket?.code || 'OPSI PAKET'}</Text>
          <Text style={[styles.title, { color: colors.textMain }]}>{paket?.name?.toUpperCase() || 'NAMA PAKET'}</Text>
        </View>
      }
    >
      <View style={{ paddingVertical: 8 }}>
        <TouchableOpacity style={[styles.btnOpsi, { backgroundColor: colors.background, borderColor: colors.border }]} onPress={onEditPress} disabled={loadingHapus}>
          <View style={styles.rowKiri}>
            <View style={[styles.iconWrap, { backgroundColor: '#eff6ff' }]}>
              <Edit3 size={18} color="#3b82f6" />
            </View>
            <Text style={[styles.txtOpsi, { color: colors.textMain }]}>Edit Produk Paket</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={[styles.btnOpsi, { backgroundColor: colors.background, borderColor: colors.border }]} onPress={handleKonfirmasiHapus} disabled={loadingHapus}>
          <View style={styles.rowKiri}>
            <View style={[styles.iconWrap, { backgroundColor: '#fef2f2' }]}>
              {loadingHapus ? <ActivityIndicator size="small" color="#ef4444" /> : <Trash2 size={18} color="#ef4444" />}
            </View>
            <Text style={[styles.txtOpsi, { color: '#ef4444' }]}>Hapus Paket dari Sistem</Text>
          </View>
        </TouchableOpacity>
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  subTitle: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  title: { fontSize: 14, fontWeight: '900', marginTop: 2 },
  btnOpsi: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: 12, borderWidth: 1, marginBottom: 12 },
  rowKiri: { flexDirection: 'row', alignItems: 'center' },
  iconWrap: { padding: 8, borderRadius: 8, marginRight: 12 },
  txtOpsi: { fontSize: 13, fontWeight: '700' }
});