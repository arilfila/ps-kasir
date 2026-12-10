import React, { useState, useEffect, useRef } from 'react';
import { 
  StyleSheet, 
  Text, 
  View, 
  TouchableOpacity, 
  StatusBar,
  Animated, 
  Easing, 
  Dimensions,
  TouchableWithoutFeedback
} from 'react-native';
import { Slot, useRouter, usePathname } from 'expo-router';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SecureStore from 'expo-secure-store';
import { ThemeProvider, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { useTokoTheme } from '../src/styles/theme';

// 🌟 INTEGRASI KOMPONEN JANGKAR UTAMA TOAST MESSAGE PREMIUM
import Toast from 'react-native-toast-message';

// IMPORT UTAMA CONFIG BARU DAN HEADER STORE
import MenuSidebar, { cariKonfigurasiHalaman } from '../src/components/menu-sidebar';
import { Menu, UserCheck } from 'lucide-react-native';
import { headerStore } from '../src/services/headerStore';

const { width: LEBAR_LAYAR } = Dimensions.get('window');
const LEBAR_SIDEBAR = Math.min(LEBAR_LAYAR * 0.75, 280);

export default function RootLayout() {
  const { colors, isDark } = useTokoTheme(); // isDark sekarang selalu false
  const router = useRouter();
  const pathname = usePathname();

  // State
  const [isMountingSidebar, setIsMountingSidebar] = useState(false);
  const [kasirSesi, setKasirSesi] = useState<any>(null);
  const [loadingSesi, setLoadingSesi] = useState(true);
  
  // State untuk menangkap Widget Header dinamis langsung dari screen/page
  const [customWidgetKanan, setCustomWidgetKanan] = useState<React.ReactNode | null>(null);

  // ANIMASI STATE
  const animasiProgress = useRef(new Animated.Value(0)).current;

  // Efek untuk memuat sesi kasir
  useEffect(() => {
    muatSesiKasir();
  }, [pathname]);

  // Efek berlangganan komponen dari screen aktif
  useEffect(() => {
    const unsubscribe = headerStore.subscribe((widget) => {
      setCustomWidgetKanan(widget);
    });
    return () => unsubscribe();
  }, []);

  const muatSesiKasir = async () => {
    try {
      const token = await SecureStore.getItemAsync('user_token');
      if (token) {
        const dataJson = JSON.parse(atob(token.split('.')[1]));
        setKasirSesi(dataJson.data);
      } else {
        setKasirSesi(null);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingSesi(false);
    }
  };

  const handleLogout = async () => {
    tutupSidebar();
    await SecureStore.deleteItemAsync('user_token');
    router.replace('/');
  };

  const bukaSidebar = () => {
    setIsMountingSidebar(true);
    Animated.timing(animasiProgress, {
      toValue: 1,
      duration: 350,
      easing: Easing.bezier(0.25, 1, 0.5, 1),
      useNativeDriver: true,
    }).start();
  };

  const tutupSidebar = () => {
    Animated.timing(animasiProgress, {
      toValue: 0,
      duration: 300,
      easing: Easing.bezier(0.4, 0, 0.2, 1),
      useNativeDriver: true,
    }).start(() => {
      setIsMountingSidebar(false);
    });
  };

  const translasiX = animasiProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-LEBAR_SIDEBAR, 0], 
  });

  const transparansiBayangan = animasiProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1], 
  });

  // Memotong rute login awal agar tidak memakai header & sidebar global
  if (pathname === '/' || pathname === '/index') {
    return (
      <SafeAreaProvider>
        <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
          <Slot />
          {/* 🌟 Toast diletakkan di sini untuk halaman login awal */}
          <Toast />
        </ThemeProvider>
      </SafeAreaProvider>
    );
  }

  // AMBIL DATA HEADER DINAMIS (JUDUL & IKON)
  const infoHeader = cariKonfigurasiHalaman(pathname);
  const IconHeaderAktif = infoHeader.Icon;

  return (
    <SafeAreaProvider>
      {/* Paksa selalu DefaultTheme (Light) */}
      <ThemeProvider value={DefaultTheme}>
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
          {/* Status bar dengan teks/ikon gelap agar terlihat jelas di background terang */}
          <StatusBar barStyle="dark-content" backgroundColor={colors.card} />
          
          {/* CUSTOM HEADER GLOBAL */}
<View style={[styles.customHeader, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <TouchableOpacity style={styles.hamburgerButton} onPress={bukaSidebar} activeOpacity={0.6}>
                <Menu size={22} color={colors.textMain} />
              </TouchableOpacity>
              
              {/* SUSUNAN HEADER: ICON LUCIDE + TEXT */}
              <View style={styles.headerTitleWrapper}>
                {IconHeaderAktif && <IconHeaderAktif size={18} color={colors.primary} style={{ marginRight: 6 }} />}
                <Text style={[styles.headerMenuTitle, { color: colors.textMain }]} numberOfLines={1}>
                  {(infoHeader.title || 'APLIKASI TOKO').toUpperCase()}
                </Text>
              </View>
            </View>
            
            {/* BAGIAN HEADER KANAN: BISA DI-CUSTOM LANGSUNG OLEH FILE SCREEN NYA */}
            {customWidgetKanan ? (
              <View>{customWidgetKanan}</View>
            ) : (
              <View style={[styles.headerWidgetKanan, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <UserCheck size={12} color={colors.success} style={{ marginRight: 4 }} />
                <Text style={[styles.headerWidgetText, { color: colors.textMain }]}>
                  {loadingSesi ? '...' : kasirSesi?.username || 'Kasir'}
                </Text>
              </View>
            )}
          </View>

          {/* AREA KONTEN */}
          <View style={styles.contentBodyContainer}>
            <Slot /> 

            {/* SIDEBAR OVERLAY */}
            {isMountingSidebar && (
              <View style={styles.absoluteOverlay}>
                <TouchableWithoutFeedback onPress={tutupSidebar}>
                  <Animated.View style={[styles.backdropShadow, { opacity: transparansiBayangan }]} />
                </TouchableWithoutFeedback>

                <Animated.View 
                  style={[
                    styles.animatedSidebarWrapper, 
                    { 
                      width: LEBAR_SIDEBAR,
                      transform: [{ translateX: translasiX }]
                    }
                  ]}
                >
                  <MenuSidebar 
                    pathname={pathname}
                    colors={colors}
                    isDark={isDark}
                    onTutup={tutupSidebar}
                    onLogout={handleLogout}
                  />
                </Animated.View>
              </View>
            )}
          </View>
        </SafeAreaView>

        {/* 🌟 KUNCI UTAMA: Diletakkan paling luar di akhir komponen hirarki agar menembus Modal apa pun */}
        <Toast />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  customHeader: { height: 54, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, borderBottomWidth: 1 },
  hamburgerButton: { padding: 4, marginRight: 8 },
  headerTitleWrapper: { 
    flexDirection: 'row', 
    alignItems: 'center',
    flex: 1,
    paddingRight: 8
  },
  headerMenuTitle: { 
    fontSize: 13, 
    fontWeight: '900', 
    letterSpacing: 0.5,
    flex: 1
  },
  headerWidgetKanan: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, borderWidth: 1 },
  headerWidgetText: { fontSize: 11, fontWeight: '700' },
  contentBodyContainer: { flex: 1, position: 'relative' },
  absoluteOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 9999 },
  backdropShadow: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0, 0, 0, 0.45)' },
  animatedSidebarWrapper: {
    height: '100%',
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    elevation: 20,
    shadowColor: '#000',
    shadowOffset: { width: 5, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 10
  }
});