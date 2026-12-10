// app/index.tsx
import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TextInput, 
  TouchableOpacity, 
  ActivityIndicator, 
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useTokoTheme } from '../src/styles/theme';
import { tembakAPI } from '../src/services/api';
import ModalUniversal from '../src/components/ModalUniversal';

import Toast from 'react-native-toast-message';
import { Eye, EyeOff, Mail, Lock, ShieldCheck } from 'lucide-react-native';

export default function HomeScreen() {
  const router = useRouter();
  const { colors, fonts, isDark } = useTokoTheme();
  
  const inputEmailRef = useRef<TextInput>(null);
  
  const [modalTerbuka, setModalTerbuka] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tampilkanPassword, setTampilkanPassword] = useState(false);
  const [loading, setLoading] = useState(false);
    const [cekToken, setCekToken] = useState(true);

  useEffect(() => {
    checkExistingToken();
  }, []);

    const checkExistingToken = async () => {
    try {
      const token = await SecureStore.getItemAsync('user_token');
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const masihBerlaku = payload?.exp ? payload.exp * 1000 > Date.now() : true;

        if (masihBerlaku) {
          router.replace('/dashboard');
          return;
        }
        // Token sudah kedaluwarsa: hapus agar tidak diperiksa lagi
        await SecureStore.deleteItemAsync('user_token');
      }
    } catch (e) {
      console.error(e);
    }
    setCekToken(false);
  };

  useEffect(() => {
    if (modalTerbuka) {
      const timer = setTimeout(() => {
        inputEmailRef.current?.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [modalTerbuka]);

  const handleLogin = async () => {
    if (!email || !password) {
      Toast.show({
        type: 'info',
        text1: 'INPUT KOSONG ⚠️',
        text2: 'Mohon isi email dan kata sandi.',
        position: 'top',
        visibilityTime: 2500,
      });
      return;
    }

    setLoading(true);

    try {
      const respon = await tembakAPI('/api/auth/login.php', {
        email: email.trim(),
        password: password
      });

      if (respon && respon.status === true && respon.token) {
        await SecureStore.setItemAsync('user_token', respon.token);
        setModalTerbuka(false);

        const namaUser = respon.user?.username || respon.user?.name || 'Kasir';

        Toast.show({
          type: 'success',
          text1: 'LOGIN BERHASIL! 🎉',
          text2: `Selamat bekerja kembali, ${namaUser}.`,
          position: 'top',
          visibilityTime: 2000,
        });
        
        setTimeout(() => {
          router.replace('/dashboard');
        }, 500);

      } else {
        Toast.show({
          type: 'error',
          text1: 'AKSES DITOLAK ❌',
          text2: respon?.message || 'Email atau password tidak sesuai.',
          position: 'top',
          visibilityTime: 3000,
        });
      }
    } catch (error) {
      console.error(error);
      Toast.show({
        type: 'error',
        text1: 'SERVER DOWN 💀',
        text2: 'Gagal memproses otentikasi data ke VPS Server.',
        position: 'top',
        visibilityTime: 3000,
      });
    } finally {
      setLoading(false);
    }
  };
    // Selama token masih dicek, tampilkan layar kosong agar form login tidak berkedip
  if (cekToken) {
    return <View style={[styles.container, { backgroundColor: colors.background }]} />;
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />
      
      <View style={styles.content}>
        <Text style={[styles.logoTitle, { color: colors.textMain, fontSize: fonts.sizeTitle }]}>
          ⚡ SAERAH POS MOBILE
        </Text>
        <Text style={[styles.desc, { color: colors.textMuted, fontSize: fonts.sizeSub }]}>
          Sistem POS By ArilFilaSofa
        </Text>
        
        <TouchableOpacity 
          style={[styles.tombolUtama, { backgroundColor: colors.primary }]}
          onPress={() => setModalTerbuka(true)}
          activeOpacity={0.8}
        >
          <Text style={styles.teksTombol}>Masuk Ke Sistem Kasir</Text>
        </TouchableOpacity>
      </View>

      <ModalUniversal
        visible={modalTerbuka}
        onClose={() => setModalTerbuka(false)}
        headerContent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <ShieldCheck size={20} color={colors.primary} style={{ marginRight: 8 }} />
            <View>
              <Text style={{ fontSize: 14, fontWeight: '800', color: colors.primary }}>
                Otentikasi Kasir
              </Text>
              <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 1 }}>
                Masukkan akun email resmi outlet toko Anda
              </Text>
            </View>
          </View>
        }
      >
        <View style={styles.modalBodyContainer}>
          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.textMain, fontSize: fonts.sizeLabel }]}>
              Email Kasir
            </Text>
            <View style={[styles.inputWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <Mail size={16} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput 
                ref={inputEmailRef}
                style={[styles.inputField, { color: colors.textMain }]}
                placeholder="Masukkan alamat email..."
                placeholderTextColor={colors.textMuted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.label, { color: colors.textMain, fontSize: fonts.sizeLabel }]}>
              Password
            </Text>
            <View style={[styles.inputWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <Lock size={16} color={colors.textMuted} style={styles.inputIcon} />
              <TextInput 
                style={[styles.inputField, { color: colors.textMain }]}
                placeholder="Masukkan password..."
                placeholderTextColor={colors.textMuted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!tampilkanPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity style={styles.eyeButton} onPress={() => setTampilkanPassword(!tampilkanPassword)} activeOpacity={0.6}>
                {tampilkanPassword ? <EyeOff size={16} color={colors.textMuted} /> : <Eye size={16} color={colors.textMuted} />}
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity 
            style={[styles.btnLogin, { backgroundColor: colors.primary }]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.btnText}>VERIFIKASI & MASUK</Text>
            )}
          </TouchableOpacity>
        </View>
      </ModalUniversal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  logoTitle: { fontWeight: '900', textAlign: 'center' },
  desc: { marginTop: 6, marginBottom: 28, textAlign: 'center' },
  tombolUtama: { paddingHorizontal: 28, paddingVertical: 14, borderRadius: 10, elevation: 3 },
  teksTombol: { color: '#ffffff', fontWeight: '800', fontSize: 13.5 },
  modalBodyContainer: { width: '100%', marginTop: 4 },
  inputGroup: { marginBottom: 12 },
  label: { fontWeight: '700', marginBottom: 4 },
  inputWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, height: 38 },
  inputIcon: { marginRight: 8 },
  inputField: { flex: 1, fontSize: 12.5, fontWeight: '500', paddingVertical: 0 },
  eyeButton: { paddingLeft: 8, paddingVertical: 6, alignItems: 'center', justifyContent: 'center' },
  btnLogin: { paddingVertical: 12, borderRadius: 6, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  btnText: { color: '#ffffff', fontWeight: '800', fontSize: 12.5, letterSpacing: 0.3 }
});