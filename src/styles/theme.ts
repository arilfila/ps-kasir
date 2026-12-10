// src/styles/theme.ts
import { useColorScheme } from 'react-native';

// 1. PALET WARNA GLOBAL
export const TOKO_COLORS = {
  // 💡 KAMU BISA MENGUBAH WARNA UTAMA (PRIMARY) DI SINI KAPAN SAJA
  primary: '#130483dd',       // Biru Modern / Warna Utama POS (Bisa diganti misal: '#2563eb', '#059669', dll)
  success: '#10b981',       // Hijau Status Lunas
  warning: '#f59e0b',       // Oranye Status Pending
  danger: '#ef4444',        // Merah Batal / Logout
  
  // Tema Terang Kunci (Fixed Light Mode untuk Kenyamanan Kasir)
  light: {
    background: '#f9fafb',  // Abu-abu terang bersih
    card: '#ffffff',        // Putih murni untuk kartu/header
    textMain: '#111827',    // Abu-abu gelap nyaman di mata
    textMuted: '#6b7280',   // Abu-abu sedang
    border: '#e5e7eb',      // Border tipis halus
  }
};

// 2. STANDAR TIPOGRAFI POS
export const TOKO_FONTS = {
  sizeTitle: 24,
  sizeSub: 13,
  sizeLabel: 12,
  sizeContent: 14,
  sizePrice: 16,
  
  weightBold: '800' as const,
  weightMedium: '500' as const,
  weightRegular: '400' as const,
};

// 3. HOOK DYNAMIC UNTUK APLIKASI
export function useTokoTheme() {
  // 🔒 KUNCI TEMA: Paksa selalu false agar tidak mengikuti mode malam sistem HP
  const isDark = false; 
  const modeColors = TOKO_COLORS.light;

  return {
    isDark,
    colors: {
      primary: TOKO_COLORS.primary,
      success: TOKO_COLORS.success,
      warning: TOKO_COLORS.warning,
      danger: TOKO_COLORS.danger,
      ...modeColors
    },
    fonts: TOKO_FONTS
  };
}