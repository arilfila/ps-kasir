// app/pengaturan-database/restore-suppliers.tsx
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTokoTheme } from '../../src/styles/theme';

export default function RestoreSuppliersScreen() {
  const { colors, isDark } = useTokoTheme();
  const [loading, setLoading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<any>(null);

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel', '*/*'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setSelectedFile(result.assets[0]);
      }
    } catch (error) {
      Alert.alert('Error', 'Gagal memilih berkas dokumen.');
    }
  };

  const handleRestore = async () => {
    if (!selectedFile) {
      Alert.alert('Peringatan ⚠️', 'Silakan pilih file CSV supplier terlebih dahulu.');
      return;
    }

    Alert.alert(
      'Konfirmasi Restore 🔄',
      'Data supplier akan diimpor dan diperbarui ke database PostgreSQL. Lanjutkan?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Restore',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              // 1. Baca isi berkas CSV menjadi teks string
              const csvText = await FileSystem.readAsStringAsync(selectedFile.uri, {
                encoding: FileSystem.EncodingType.UTF8,
              });

              if (!csvText || csvText.trim().length === 0) {
                throw new Error('Berkas CSV kosong atau tidak terbaca.');
              }

              // 2. Ambil token JWT kasir aktif
              const token = await SecureStore.getItemAsync('token_jwt_kasir');

              // 3. Tembak langsung menggunakan URL lengkap
              const targetURL = 'https://kasir.saerah.biz.id/api/database/restore-suppliers.php';

              const response = await fetch(targetURL, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': token ? `Bearer ${token}` : '',
                },
                body: JSON.stringify({
                  csv_content: csvText,
                  file_name: selectedFile.name || 'suppliers.csv',
                }),
              });

              const rawResponseText = await response.text();

              let resJson: any = null;
              try {
                resJson = JSON.parse(rawResponseText);
              } catch (parseErr) {
                console.error('Bukan JSON:', rawResponseText);
                throw new Error(`Server merespons teks mentah:\n${rawResponseText.substring(0, 300)}`);
              }

              setLoading(false);

              if (resJson && resJson.status) {
                Alert.alert(
                  'SUKSES RESTORE ✅',
                  `${resJson.message}\n\n• Data Baru: ${resJson.inserted ?? 0}\n• Diperbarui: ${resJson.updated ?? 0}`
                );
                setSelectedFile(null);
              } else {
                Alert.alert('GAGAL ❌', resJson?.message || 'Terjadi kendala saat memproses data supplier.');
              }
            } catch (error: any) {
              setLoading(false);
              console.error('Error Restore Supplier:', error);
              Alert.alert('ERROR SISTEM 💀', error.message || 'Gagal memproses permintaan ke server.');
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Ionicons name="people-circle-outline" size={64} color={colors.primary} style={styles.icon} />
        <Text style={[styles.title, { color: colors.textMain }]}>Restore Data Supplier</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          Pilih file CSV data supplier untuk diimpor ke PostgreSQL. Data nama, telepon, dan alamat akan dipetakan secara otomatis.
        </Text>

        <TouchableOpacity 
          style={[styles.pickButton, { backgroundColor: isDark ? '#374151' : '#f1f5f9', borderColor: colors.border }]} 
          onPress={pickDocument}
          activeOpacity={0.7}
        >
          <Ionicons name="document-text-outline" size={20} color={colors.primary} style={styles.buttonIcon} />
          <Text style={[styles.pickButtonText, { color: colors.textMain }]} numberOfLines={1}>
            {selectedFile ? selectedFile.name : 'PILIH FILE CSV SUPPLIER'}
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