import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { Edit3, Trash2 } from 'lucide-react-native';
import ModalUniversal from '../../src/components/ModalUniversal';
import { tembakAPI } from '../../src/services/api';
import Toast from 'react-native-toast-message';

interface ModalAksiProps {
  visible: boolean;
  onClose: () => void;
  produk: any | null;
  colors: any;
  onEditPress: () => void;
  onSuksesHapus: () => void;
}

export default function ModalAksiProduk({
  visible,
  onClose,
  produk,
  colors,
  onEditPress,
  onSuksesHapus
}: ModalAksiProps) {
  const [loadingHapus, setLoadingHapus] = useState(false);

  const handleKonfirmasiHapus = () => {
    if (!produk) return;

    Alert.alert('Konfirmasi Hapus 🗑️', `Hapus produk "${produk.name}" secara permanen dari system?`, [
      { text: 'Batal', style: 'cancel' },
      { 
        text: 'Ya, Hapus', style: 'destructive',
        onPress: jalankanHapusDataDariServer
      }
    ]);
  };

  const jalankanHapusDataDariServer = async () => {
    setLoadingHapus(true);
    try {
      const respon = await tembakAPI('/api/produk/update-produk.php', { action: 'delete', id: produk.id });
      if (respon && respon.status === true) {
        Toast.show({
          type: 'success',
          text1: 'TERHAPUS PERMANEN 🗑️',
          text2: `Produk berhasil dibuang dari sistem POS outlets.`,
        });
        onClose();
        onSuksesHapus();
      } else {
        Toast.show({
          type: 'error',
          text1: 'GAGAL HAPUS ❌',
          text2: respon?.message || 'Akses VPS dihapus ditolak.',
        });
      }
    } catch (e) {
      Toast.show({
        type: 'error',
        text1: 'ERROR SERVER 💀',
        text2: 'Gagal memproses penghapusan data produk.',
      });
    } finally {
      setLoadingHapus(false);
    }
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="bottom"      // 👈 1. Tambahkan ini agar modal muncul dari bawah
      scrollable={false}     // 👈 2. Tambahkan ini agar layout tidak melar/scroll
      headerContent={
        <View>
          <Text style={[styles.modalHeaderSubtitle, { color: colors.textMuted }]}>
            {produk?.code || 'OPSI BARANG'}
          </Text>
          <Text style={[styles.modalHeaderTitle, { color: colors.textMain }]}>
  {produk?.name ? String(produk.name).toUpperCase() : 'NAMA PRODUK'}
</Text>
        </View>
      }
    >
      <View style={{ paddingVertical: 8 }}>
        {/* BUTTON EDIT */}
        <TouchableOpacity style={[styles.btnOpsi, { backgroundColor: colors.background, borderColor: colors.border }]} onPress={onEditPress} disabled={loadingHapus}>
          <View style={styles.btnOpsiKiri}>
            <View style={[styles.iconWrapper, { backgroundColor: '#eff6ff' }]}>
              <Edit3 size={18} color="#3b82f6" />
            </View>
            <Text style={[styles.btnOpsiText, { color: colors.textMain }]}>Edit Produk</Text>
          </View>
        </TouchableOpacity>

        {/* BUTTON HAPUS PERMANEN */}
        <TouchableOpacity style={[styles.btnOpsi, { backgroundColor: colors.background, borderColor: colors.border }]} onPress={handleKonfirmasiHapus} disabled={loadingHapus}>
          <View style={styles.btnOpsiKiri}>
            <View style={[styles.iconWrapper, { backgroundColor: '#fef2f2' }]}>
              {loadingHapus ? <ActivityIndicator size="small" color="#ef4444" /> : <Trash2 size={18} color="#ef4444" />}
            </View>
            <Text style={[styles.btnOpsiText, { color: '#ef4444' }]}>Hapus Produk Dari System</Text>
          </View>
        </TouchableOpacity>
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  modalHeaderSubtitle: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  modalHeaderTitle: { fontSize: 14, fontWeight: '900', marginTop: 2 },
  btnOpsi: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: 12, borderWidth: 1, marginBottom: 12 },
  btnOpsiKiri: { flexDirection: 'row', alignItems: 'center' },
  iconWrapper: { padding: 8, borderRadius: 8, marginRight: 12 },
  btnOpsiText: { fontSize: 13, fontWeight: '700' },
});