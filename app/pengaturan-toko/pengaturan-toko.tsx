// app/pengaturan-toko/pengaturan-toko.tsx
import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  ScrollView, 
  ActivityIndicator, 
  StatusBar,
  Alert,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useTokoTheme } from '../../src/styles/theme';
import { Store, MapPin, Phone, FileText, MessageSquare, ShieldAlert, Save } from 'lucide-react-native';
import { tembakAPI } from '../../src/services/api';

export default function PengaturanTokoScreen() {
  const { colors, isDark } = useTokoTheme();

  const [loading, setLoading] = useState(true);
  const [loadingSimpan, setLoadingSimpan] = useState(false);

  const [storeName, setStoreName] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [headerDesc, setHeaderDesc] = useState('');
  const [footerMsg, setFooterMsg] = useState('');
  const [footerNote, setFooterNote] = useState('');

  const ambilPengaturanToko = async () => {
    setLoading(true);
    try {
      // 1. Cek Local Cache Terlebih Dahulu (Agar Satset)
      const cached = await SecureStore.getItemAsync('store_settings_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        isiFormState(parsed);
      }

      // 2. Fetch Data Terkini dari Server
      const res = await tembakAPI('/api/pengaturan/store-settings.php', { action: 'get' });
      if (res && res.status === true && res.data) {
        isiFormState(res.data);
        await SecureStore.setItemAsync('store_settings_cache', JSON.stringify(res.data));
      }
    } catch (e) {
      console.error('Gagal mengambil pengaturan toko:', e);
    } finally {
      setLoading(false);
    }
  };

  const isiFormState = (data: any) => {
    setStoreName(data.store_name || '');
    setStoreAddress(data.store_address || '');
    setStorePhone(data.store_phone || '');
    setHeaderDesc(data.header_description || '');
    setFooterMsg(data.footer_message || '');
    setFooterNote(data.footer_note || '');
  };

  useEffect(() => {
    ambilPengaturanToko();
  }, []);

  const handleSimpan = async () => {
    if (!storeName.trim()) {
      Alert.alert('Perhatian', 'Nama toko/usaha tidak boleh kosong.');
      return;
    }

    setLoadingSimpan(true);
    try {
      const payload = {
        action: 'save',
        store_name: storeName.trim(),
        store_address: storeAddress.trim(),
        store_phone: storePhone.trim(),
        header_description: headerDesc.trim(),
        footer_message: footerMsg.trim(),
        footer_note: footerNote.trim()
      };

      const res = await tembakAPI('/api/pengaturan/store-settings.php', payload);
      if (res && res.status === true && res.data) {
        await SecureStore.setItemAsync('store_settings_cache', JSON.stringify(res.data));
        Alert.alert('Sukses', 'Pengaturan profil toko & nota berhasil diperbarui.');
      } else {
        Alert.alert('Gagal', res?.message || 'Gagal menyimpan pengaturan.');
      }
    } catch (e) {
      Alert.alert('Error', 'Terjadi kesalahan koneksi ke server.');
    } finally {
      setLoadingSimpan(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined} 
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
          
          {/* SEKSI 1: IDENTITAS TOKO */}
          <View style={[styles.cardForm, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.headerCard}>
              <Store size={16} color={colors.primary} style={{ marginRight: 6 }} />
              <Text style={[styles.titleCard, { color: colors.textMain }]}>Profil & Identitas Usaha</Text>
            </View>

            <Text style={styles.labelInput}>Nama Toko / Perusahaan *</Text>
            <View style={[styles.inputBox, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <TextInput
                style={[styles.textField, { color: colors.textMain, fontWeight: '700' }]}
                placeholder="Contoh: TOKO ALPIN POS"
                placeholderTextColor={colors.textMuted}
                value={storeName}
                onChangeText={setStoreName}
              />
            </View>

            <Text style={styles.labelInput}>Nomor Telepon / WhatsApp</Text>
            <View style={[styles.inputBox, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <Phone size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
              <TextInput
                style={[styles.textField, { color: colors.textMain }]}
                placeholder="Contoh: 081234567890"
                placeholderTextColor={colors.textMuted}
                value={storePhone}
                onChangeText={setStorePhone}
                keyboardType="phone-pad"
              />
            </View>

            <Text style={styles.labelInput}>Alamat Toko</Text>
            <View style={[styles.inputBoxArea, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <TextInput
                style={[styles.textAreaField, { color: colors.textMain }]}
                placeholder="Contoh: Jl. Raya Utama No. 123, Ponorogo"
                placeholderTextColor={colors.textMuted}
                value={storeAddress}
                onChangeText={setStoreAddress}
                multiline={true}
                numberOfLines={2}
              />
            </View>
          </View>

          {/* SEKSI 2: KUSTOMISASI NOTA & STRUK */}
          <View style={[styles.cardForm, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 12 }]}>
            <View style={styles.headerCard}>
              <FileText size={16} color={colors.primary} style={{ marginRight: 6 }} />
              <Text style={[styles.titleCard, { color: colors.textMain }]}>Teks Header & Footer Struk</Text>
            </View>

            <Text style={styles.labelInput}>Deskripsi / Slogan Header Struk</Text>
            <View style={[styles.inputBox, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <TextInput
                style={[styles.textField, { color: colors.textMain }]}
                placeholder="Contoh: Solusi Kasir Penjualan Digital Pintar"
                placeholderTextColor={colors.textMuted}
                value={headerDesc}
                onChangeText={setHeaderDesc}
              />
            </View>

            <Text style={styles.labelInput}>Pesan Penutup (Footer Message)</Text>
            <View style={[styles.inputBox, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <MessageSquare size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
              <TextInput
                style={[styles.textField, { color: colors.textMain }]}
                placeholder="Contoh: Terima Kasih Atas Kunjungan Anda"
                placeholderTextColor={colors.textMuted}
                value={footerMsg}
                onChangeText={setFooterMsg}
              />
            </View>

            <Text style={styles.labelInput}>Catatan Ketentuan Barang (Footer Note)</Text>
            <View style={[styles.inputBoxArea, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <TextInput
                style={[styles.textAreaField, { color: colors.textMain }]}
                placeholder="Contoh: Barang yang sudah dibeli tidak dapat ditukar/dikembalikan"
                placeholderTextColor={colors.textMuted}
                value={footerNote}
                onChangeText={setFooterNote}
                multiline={true}
                numberOfLines={2}
              />
            </View>
          </View>

          {/* TOMBOL SIMPAN */}
          <TouchableOpacity 
            style={[styles.btnSimpan, { backgroundColor: colors.primary }]}
            onPress={handleSimpan}
            disabled={loadingSimpan}
            activeOpacity={0.8}
          >
            {loadingSimpan ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Save size={16} color="#ffffff" style={{ marginRight: 8 }} />
                <Text style={styles.txtBtnSimpan}>SIMPAN PENGATURAN</Text>
              </>
            )}
          </TouchableOpacity>

        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollBody: { padding: 14, paddingBottom: 30 },

  cardForm: { borderWidth: 1, borderRadius: 8, padding: 12 },
  headerCard: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#cbd5e1', paddingBottom: 8, marginBottom: 8 },
  titleCard: { fontSize: 12, fontWeight: '800', letterSpacing: 0.2 },

  labelInput: { fontSize: 10, fontWeight: '600', color: '#6b7280', marginTop: 6, marginBottom: 3 },
  inputBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 36 },
  textField: { flex: 1, fontSize: 11, fontWeight: '600', paddingVertical: 0 },

  inputBoxArea: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, height: 55 },
  textAreaField: { fontSize: 11, fontWeight: '600', textAlignVertical: 'top', paddingVertical: 0 },

  btnSimpan: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 8, marginTop: 16 },
  txtBtnSimpan: { color: '#ffffff', fontSize: 12, fontWeight: '800', letterSpacing: 0.3 }
});