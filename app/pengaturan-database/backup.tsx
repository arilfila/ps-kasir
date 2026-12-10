// app/pengaturan-database/backup.tsx
import React, { useState } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  ActivityIndicator, 
  Alert, 
  ScrollView 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
// Ganti baris import FileSystem yang lama menjadi legacy:
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as SecureStore from 'expo-secure-store';
import { useTokoTheme } from '../../src/styles/theme';
import { tembakAPI } from '../../src/services/api'; // 👈 Cukup import tembakAPI
export default function BackupScreen() {
  const { colors, isDark } = useTokoTheme();
  const [loading, setLoading] = useState(false);
  const [progressText, setProgressText] = useState('');

  const handleProsesBackup = async () => {
    Alert.alert(
      'Konfirmasi Backup 💾',
      'Sistem akan mencadangkan seluruh data transaksi, produk, dan pengaturan ke berkas SQL. Lanjutkan?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Mulai Backup',
          onPress: eksekusiDownloadDanShare,
        },
      ]
    );
  };

  const eksekusiDownloadDanShare = async () => {
    setLoading(true);
    setProgressText('Menghasilkan berkas cadangan di server...');

    try {
      const token = await SecureStore.getItemAsync('token_jwt_kasir');
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const localUri = `${FileSystem.documentDirectory}backup_pos_${timestamp}.sql`;

      setProgressText('Mengunduh berkas cadangan...');

      // Panggil API backup lewat tembakAPI
      const res = await tembakAPI('/api/database/backup.php', {});

      if (!res || !res.status) {
        throw new Error(res?.message || 'Gagal membuat berkas cadangan dari server.');
      }

      // Tulis isi file SQL ke penyimpanan lokal
      await FileSystem.writeAsStringAsync(localUri, res.sql_content, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      setProgressText('Membuka menu berbagi berkas...');

      const isShareAvailable = await Sharing.isAvailableAsync();
      if (!isShareAvailable) {
        Alert.alert(
          'Sukses Disimpan ✅',
          `Berkas cadangan berhasil disimpan di:\n${localUri}`
        );
        return;
      }

      await Sharing.shareAsync(localUri, {
        mimeType: 'application/sql',
        dialogTitle: 'Simpan / Bagikan Berkas Cadangan Database',
        UTI: 'public.database',
      });

    } catch (error: any) {
      console.error('Error saat proses backup:', error);
      Alert.alert(
        'Gagal Backup ❌',
        error.message || 'Terjadi kesalahan saat memproses cadangan database.'
      );
    } finally {
      setLoading(false);
      setProgressText('');
    }
  };

  return (
    <ScrollView 
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={[styles.iconWrapper, { backgroundColor: colors.primary + '15' }]}>
          <Ionicons name="cloud-download-outline" size={48} color={colors.primary} />
        </View>

        <Text style={[styles.title, { color: colors.textMain }]}>Cadangkan Database (Backup)</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Buat cadangan penuh seluruh tabel database PostgreSQL (transaksi, produk, supplier, kas, dan pengaturan) dalam satu berkas SQL aman.
        </Text>

        <View style={[styles.infoBox, { backgroundColor: isDark ? '#1e293b' : '#f8fafc', borderColor: colors.border }]}>
          <Ionicons name="shield-checkmark-outline" size={16} color="#16a34a" style={{ marginRight: 8 }} />
          <Text style={[styles.infoText, { color: colors.textMuted }]}>
            Setelah selesai, Anda bisa langsung menyimpan berkas cadangan ke Google Drive, WhatsApp, atau memindahkannya ke memori eksternal.
          </Text>
        </View>

        <TouchableOpacity 
          style={[styles.btnBackup, { backgroundColor: colors.primary }]}
          onPress={handleProsesBackup}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <View style={styles.rowLoading}>
              <ActivityIndicator color="#fff" size="small" style={{ marginRight: 8 }} />
              <Text style={styles.btnBackupText}>{progressText || 'Memproses...'}</Text>
            </View>
          ) : (
            <View style={styles.rowLoading}>
              <Ionicons name="share-social-outline" size={18} color="#fff" style={{ marginRight: 8 }} />
              <Text style={styles.btnBackupText}>MULAI CADANGKAN & BAGIKAN</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, flexGrow: 1, justifyContent: 'center' },
  card: { borderRadius: 12, padding: 22, alignItems: 'center', borderWidth: 1, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 4 },
  iconWrapper: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  title: { fontSize: 16, fontWeight: '900', marginBottom: 6, textAlign: 'center' },
  subtitle: { fontSize: 11.5, textAlign: 'center', lineHeight: 17, marginBottom: 18, fontWeight: '500' },
  infoBox: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 8, borderWidth: 1, marginBottom: 20, width: '100%' },
  infoText: { fontSize: 10.5, lineHeight: 15, flex: 1, fontWeight: '500' },
  btnBackup: { width: '100%', paddingVertical: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnBackupText: { color: '#ffffff', fontSize: 12.5, fontWeight: '800', letterSpacing: 0.3 },
  rowLoading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }
});