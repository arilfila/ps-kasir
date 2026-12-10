// app/pengaturan-database/restore-products.tsx
import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ActivityIndicator, Alert, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useTokoTheme } from '../../src/styles/theme';
import { tembakAPI } from '../../src/services/api';

export default function RestoreProductsScreen() {
  const { colors, isDark } = useTokoTheme();
  const [loading, setLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<any>(null);

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'application/vnd.ms-excel', 'text/comma-separated-values'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setSelectedFile(result.assets[0]);
      }
    } catch (error) {
      Alert.alert('Error', 'Gagal memilih file dokumen.');
    }
  };

  const handleRestore = async () => {
    if (!selectedFile) {
      Alert.alert('Peringatan ⚠️', 'Silakan pilih file CSV produk terlebih dahulu.');
      return;
    }

    Alert.alert(
      'Konfirmasi Restore 🔄',
      'Pastikan format kolom CSV sesuai (Kode, Nama, Satuan, Harga). Lanjutkan proses restore?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Restore',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              const formData = new FormData();
              
              formData.append('file', {
                uri: selectedFile.uri,
                name: selectedFile.name || 'products.csv',
                type: selectedFile.mimeType || 'text/csv',
              } as any);

              console.log('📤 Mengirim file restore ke server...');
              
              // Memanggil endpoint menggunakan tembakAPI secara universal
              const resJson = await tembakAPI('/api/database/restore-products.php', formData);

              setLoading(false);

              if (resJson && resJson.status) {
                Alert.alert(
                  'SUKSES RESTORE ✅',
                  `${resJson.message}\n\n• Baru ditambahkan: ${resJson.inserted ?? 0}\n• Diperbarui: ${resJson.updated ?? 0}`
                );
                setSelectedFile(null);
              } else {
                Alert.alert('GAGAL ❌', resJson?.message || 'Terjadi kesalahan saat memproses data di server.');
              }
            } catch (error: any) {
              setLoading(false);
              console.error('❌ Error Restore:', error);
              Alert.alert('ERROR SISTEM 💀', 'Gagal memproses restore: ' + (error.message || error));
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="cloud-upload-outline" size={64} color={colors.primary} style={styles.icon} />
        <Text style={[styles.title, { color: colors.textMain }]}>Restore Data Produk</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Pilih file Excel berformat CSV (sesuai format data master produk toko) untuk memperbarui atau memasukkan data secara massal ke database POS.
        </Text>

        <TouchableOpacity 
          style={[styles.pickButton, { backgroundColor: isDark ? '#374151' : '#f1f5f9', borderColor: colors.border }]} 
          onPress={pickDocument}
          activeOpacity={0.7}
        >
          <Ionicons name="document-text-outline" size={20} color={colors.primary} style={styles.buttonIcon} />
          <Text style={[styles.pickButtonText, { color: colors.textMain }]} numberOfLines={1}>
            {selectedFile ? selectedFile.name : 'PILIH FILE CSV PRODUK'}
          </Text>
        </TouchableOpacity>

        {selectedFile && (
          <TouchableOpacity 
            style={[styles.restoreButton, { backgroundColor: colors.primary }]} 
            onPress={handleRestore} 
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle-outline" size={20} color="#fff" style={styles.buttonIcon} />
                <Text style={styles.restoreButtonText}>MULAI PROSES RESTORE</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, flexGrow: 1, justifyContent: 'center' },
  card: { borderRadius: 12, padding: 24, alignItems: 'center', borderWidth: 1, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4 },
  icon: { marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '900', marginBottom: 8, textAlign: 'center' },
  subtitle: { fontSize: 13, textAlign: 'center', marginBottom: 24, lineHeight: 20, fontWeight: '500' },
  pickButton: { flexDirection: 'row', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center', marginBottom: 16, width: '100%', justifyContent: 'center', borderWidth: 1 },
  pickButtonText: { fontSize: 12, fontWeight: '800' },
  restoreButton: { flexDirection: 'row', paddingVertical: 14, paddingHorizontal: 20, borderRadius: 10, alignItems: 'center', width: '100%', justifyContent: 'center' },
  restoreButtonText: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
  buttonIcon: { marginRight: 8 },
});