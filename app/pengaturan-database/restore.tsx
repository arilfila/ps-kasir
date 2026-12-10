// app/pengaturan-database/restore.tsx
import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useTokoTheme } from '../../src/styles/theme';
import { tembakAPI } from '../../src/services/api';

interface RestoreCardConfig {
  id: string;
  title: string;
  subtitle: string;
  endpoint: string;
  icon: keyof typeof Ionicons.glyphMap;
  badgeColor: string;
  formatGuide: string;
}

const DAFTAR_RESTORE: RestoreCardConfig[] = [
  {
    id: 'products',
    title: 'Restore Data Produk',
    subtitle: 'Otomatis normalisasi nama kategori ke category_id, perbarui harga modal & stok.',
    endpoint: '/api/database/restore-products.php',
    icon: 'cube-outline',
    badgeColor: '#2563eb',
    formatGuide: 'Format kolom: product_category_name, product_code, product_name, harga, stok.',
  },
  {
    id: 'suppliers',
    title: 'Restore Data Supplier',
    subtitle: 'Impor nama distributor, kontak telepon, dan penggabungan 5 baris alamat.',
    endpoint: '/api/database/restore-suppliers.php',
    icon: 'people-outline',
    badgeColor: '#059669',
    formatGuide: 'Format kolom: supplier_realname/company, phone, address 1-5.',
  },
  {
    id: 'debt_purchases',
    title: 'Restore Hutang & Detail PO',
    subtitle: 'Impor saldo hutang kredit supplier serta rincian item barang dari sistem lama.',
    endpoint: '/api/database/restore-hutang-pembelian.php',
    icon: 'receipt-outline',
    badgeColor: '#dc2626',
    formatGuide: 'Mendukung CSV Master Hutang (hutang_reference_uxid) & CSV Detail Cart (cart_transaction_uxid).',
  },
];

export default function RestoreHubScreen() {
  const { colors, isDark } = useTokoTheme();

  const [selectedFiles, setSelectedFiles] = useState<{ [key: string]: any }>({});
  const [loadingMap, setLoadingMap] = useState<{ [key: string]: boolean }>({});

  const handlePilihDokumen = async (cardId: string) => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'application/vnd.ms-excel', 'text/comma-separated-values'],
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setSelectedFiles(prev => ({ ...prev, [cardId]: result.assets[0] }));
      }
    } catch {
      Alert.alert('Error', 'Gagal memilih berkas dokumen.');
    }
  };

  const handleEksekusiRestore = (config: RestoreCardConfig) => {
    const file = selectedFiles[config.id];
    if (!file) {
      Alert.alert('Perhatian ⚠️', `Silakan pilih file CSV untuk ${config.title} terlebih dahulu.`);
      return;
    }

    Alert.alert(
      `Konfirmasi ${config.title} 🔄`,
      `Pastikan format kolom berkas sudah sesuai petunjuk.\n\n${config.formatGuide}\n\nLanjutkan pemulihan data ke PostgreSQL?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Jalankan',
          style: 'destructive',
          onPress: async () => {
            setLoadingMap(prev => ({ ...prev, [config.id]: true }));
            try {
              const formData = new FormData();
              formData.append('file', {
                uri: file.uri,
                name: file.name || `${config.id}.csv`,
                type: file.mimeType || 'text/csv',
              } as any);

              // Tembak endpoint menggunakan fungsi universal tembakAPI
              const resJson = await tembakAPI(config.endpoint, formData);

              setLoadingMap(prev => ({ ...prev, [config.id]: false }));

              if (resJson && resJson.status) {
                Alert.alert(
                  'SUKSES RESTORE ✅',
                  `${resJson.message}\n\n• Berhasil Diproses: ${resJson.inserted ?? 0} data\n• Diperbarui: ${resJson.updated ?? 0} data`
                );
                // Bersihkan pilihan file jika sukses
                setSelectedFiles(prev => {
                  const update = { ...prev };
                  delete update[config.id];
                  return update;
                });
              } else {
                Alert.alert('GAGAL ❌', resJson?.message || 'Gagal memproses berkas di server.');
              }
            } catch (error: any) {
              setLoadingMap(prev => ({ ...prev, [config.id]: false }));
              Alert.alert('ERROR SISTEM 💀', error.message || 'Terjadi kesalahan pada sistem.');
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerBanner}>
        <Text style={[styles.mainHeading, { color: colors.textMain }]}>Pusat Restore Database</Text>
        <Text style={[styles.subHeading, { color: colors.textMuted }]}>
          Unggah berkas CSV sesuai kategori tabel untuk memulihkan atau menyinkronkan data secara instan ke PostgreSQL.
        </Text>
      </View>

      {DAFTAR_RESTORE.map((item) => {
        const fileDipilih = selectedFiles[item.id];
        const sedangMemproses = loadingMap[item.id] || false;

        return (
          <View
            key={item.id}
            style={[styles.cardWrapper, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            {/* Header Kartu */}
            <View style={styles.cardTopRow}>
              <View style={[styles.iconContainer, { backgroundColor: item.badgeColor + '15' }]}>
                <Ionicons name={item.icon} size={22} color={item.badgeColor} />
              </View>
              <View style={styles.cardTitleBox}>
                <Text style={[styles.cardTitle, { color: colors.textMain }]}>{item.title}</Text>
                <Text style={[styles.cardDesc, { color: colors.textMuted }]}>{item.subtitle}</Text>
              </View>
            </View>

            {/* Panduan Format Kolom */}
            <View style={[styles.guideBox, { backgroundColor: isDark ? '#1e293b' : '#f8fafc', borderColor: colors.border }]}>
              <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
              <Text style={[styles.guideText, { color: colors.textMuted }]}>{item.formatGuide}</Text>
            </View>

            {/* Tombol Pemilihan Berkas */}
            <TouchableOpacity
              style={[
                styles.btnPick,
                {
                  backgroundColor: fileDipilih ? (isDark ? '#064e3b' : '#ecfdf5') : (isDark ? '#374151' : '#f1f5f9'),
                  borderColor: fileDipilih ? '#10b981' : colors.border,
                },
              ]}
              onPress={() => handlePilihDokumen(item.id)}
              activeOpacity={0.7}
              disabled={sedangMemproses}
            >
              <Ionicons
                name={fileDipilih ? 'checkmark-circle' : 'document-attach-outline'}
                size={16}
                color={fileDipilih ? '#10b981' : colors.primary}
                style={{ marginRight: 8 }}
              />
              <Text
                style={[styles.btnPickText, { color: fileDipilih ? (isDark ? '#34d399' : '#047857') : colors.textMain }]}
                numberOfLines={1}
              >
                {fileDipilih ? fileDipilih.name : 'PILIH FILE CSV'}
              </Text>
            </TouchableOpacity>

            {/* Tombol Eksekusi Upload (Tampil jika Berkas Sudah Dipilih) */}
            {fileDipilih && (
              <TouchableOpacity
                style={[styles.btnExecute, { backgroundColor: item.badgeColor }]}
                onPress={() => handleEksekusiRestore(item)}
                disabled={sedangMemproses}
                activeOpacity={0.8}
              >
                {sedangMemproses ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="cloud-upload-outline" size={16} color="#fff" style={{ marginRight: 6 }} />
                    <Text style={styles.btnExecuteText}>MULAI PROSES RESTORE</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 40 },
  headerBanner: { marginBottom: 16, paddingHorizontal: 4 },
  mainHeading: { fontSize: 16, fontWeight: '900', letterSpacing: 0.3 },
  subHeading: { fontSize: 11.5, marginTop: 4, lineHeight: 17, fontWeight: '500' },
  cardWrapper: { borderWidth: 1, borderRadius: 12, padding: 16, marginBottom: 14, elevation: 1, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 3 },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  iconContainer: { width: 44, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  cardTitleBox: { flex: 1 },
  cardTitle: { fontSize: 13.5, fontWeight: '800' },
  cardDesc: { fontSize: 11, marginTop: 2, lineHeight: 15 },
  guideBox: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, borderWidth: 1, marginBottom: 12 },
  guideText: { fontSize: 10.5, fontWeight: '500', flex: 1 },
  btnPick: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14, minHeight: 40 },
  btnPickText: { fontSize: 11.5, fontWeight: '700' },
  btnExecute: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 8, paddingVertical: 11, marginTop: 10, minHeight: 42 },
  btnExecuteText: { color: '#ffffff', fontSize: 11.5, fontWeight: '800', letterSpacing: 0.3 },
});