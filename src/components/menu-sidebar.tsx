// src/components/menu-sidebar.tsx
import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { 
  LayoutDashboard, ShoppingCart, Package, FileText, 
  ChevronDown, ChevronRight, LogOut, X, 
  Boxes, TrendingUp, History, ClipboardList, BadgePercent, PackageCheck,
  Users, UserCheck, UserCog, Truck, DollarSign, ArrowLeftRight, 
  CreditCard, ArrowDownLeft, ArrowUpRight, LucideProps, Store,
  Receipt, Sparkles, Database, Download, Upload, RotateCcw, Gift, Printer, Tags, Trophy, Landmark
} from 'lucide-react-native';

export type UserRole = 'owner' | 'cashier' | 'staff';
export type MenuColorTheme = 'emerald' | 'green' | 'blue' | 'default';

export interface SubMenuItem {
  label: string;
  titleHeader: string;
  iconHeader: React.ForwardRefExoticComponent<LucideProps & React.RefAttributes<SVGSVGElement>>;
  path: string;
  isPublic?: boolean;
}

export interface MenuItem {
  id: string;
  label: string;
  titleHeader?: string;
  icon: React.ForwardRefExoticComponent<LucideProps & React.RefAttributes<SVGSVGElement>>;
  iconHeader?: React.ForwardRefExoticComponent<LucideProps & React.RefAttributes<SVGSVGElement>>;
  path?: string;
  hasSubMenu?: boolean;
  isPublic?: boolean;
  colorTheme?: MenuColorTheme;
  subMenus?: SubMenuItem[];
}

let cachedShowMenuIcons = true;
let isCacheLoaded = false;

(async () => {
  try {
    const val = await SecureStore.getItemAsync('sidebar_show_icons');
    if (val !== null) {
      cachedShowMenuIcons = val === 'true';
    }
    isCacheLoaded = true;
  } catch (e) {
    cachedShowMenuIcons = true;
  }
})();

const THEME_PALETTES: Record<MenuColorTheme, {
  mainText: string;
  mainIcon: string;
}> = {
  emerald: { mainText: '#065f46', mainIcon: '#047857' },
  green: { mainText: '#08981e', mainIcon: '#22c55e' },
  blue: { mainText: '#0c0aaa', mainIcon: '#2563eb' },
  default: { mainText: '#1e293b', mainIcon: '#64748b' }
};

export const DAFTAR_MENU: MenuItem[] = [
  { 
    id: 'dashboard', 
    label: 'Dashboard', 
    titleHeader: 'Dashboard Otoritas', 
    icon: LayoutDashboard, 
    iconHeader: LayoutDashboard, 
    path: '/dashboard',
    colorTheme: 'emerald',
    isPublic: true 
  },
  {
    id: 'transaksi_produk',
    label: 'Transaksi Produk',
    icon: BadgePercent,
    hasSubMenu: true,
    colorTheme: 'green',
    subMenus: [
      { label: 'Penjualan', titleHeader: 'Penjualan Toko', iconHeader: ShoppingCart, path: '/transaksi-produk/penjualan/penjualan' },
      { label: 'Pembelian', titleHeader: 'Pembelian Toko', iconHeader: ShoppingCart, path: '/transaksi-produk/pembelian/pembelian' },
      { label: 'Retur Penjualan',titleHeader: 'Retur Penjualan Toko', iconHeader: RotateCcw,path: '/transaksi-produk/retur-penjualan/retur-penjualan'},
    ]
  },
  {
    id: 'transaksi_keuangan',
    label: 'Transaksi Keuangan',
    icon: Receipt,
    hasSubMenu: true,
    colorTheme: 'green',
    subMenus: [
      { label: 'Pemasukan', titleHeader: 'Pemasukan Kas', iconHeader: ArrowDownLeft, path: '/transaksi-keuangan/pemasukan' },
      { label: 'Pengeluaran', titleHeader: 'Pengeluaran Kas', iconHeader: ArrowUpRight, path: '/transaksi-keuangan/pengeluaran' },
    ]
  },
  {
    id: 'produk',
    label: 'Data Produk',
    icon: Package,
    hasSubMenu: true,
    colorTheme: 'blue',
    subMenus: [
      { label: 'Produk Barang', titleHeader: 'Manajemen Data Barang', iconHeader: Boxes, path: '/data-produk/produk-barang' },
      { label: 'Produk Paket', titleHeader: 'Manajemen Produk Paket (Bundle)', iconHeader: Gift, path: '/data-produk/produk-paket' }, // 🌟 Ditambahkan di sini,
      { label: 'Level Harga', titleHeader: 'Manajemen Level Harga Produk', iconHeader: Tags, path: '/data-produk/harga-level' },
    ]
  },
  {
    id: 'persediaan',
    label: 'Data Persediaan',
    icon: ClipboardList,
    hasSubMenu: true,
    colorTheme: 'blue',
    subMenus: [
      { label: 'Stok Monitor', titleHeader: 'Monitor Stok Barang', iconHeader: PackageCheck, path: '/data-persediaan/stok-monitor/stok-monitor' },
      { label: 'Data Stok', titleHeader: 'Data Stok Barang', iconHeader: PackageCheck, path: '/data-persediaan/data-stok/data-stok' },
      { label: 'Riwayat Stok', titleHeader: 'Riwayat Stok Barang', iconHeader: History, path: '/data-persediaan/riwayat-stock/riwayat-stock' },
      { label: 'Stock Opname', titleHeader: 'Opname Stok Barang', iconHeader: History, path: '/data-persediaan/riwayat-stock/stock-opname' },

    ]
  },
  {
    id: 'data_kontak',
    label: 'Data Kontak',
    icon: Users,
    hasSubMenu: true,
    subMenus: [
      { label: 'Data Customer', titleHeader: 'Manajemen Data Customer', iconHeader: UserCheck, path: '/data-kontak/customer' },
      { label: 'Data Kasir / User', titleHeader: 'Manajemen User & Kasir', iconHeader: UserCog, path: '/data-kontak/kasir' },
      { label: 'Data Supplier', titleHeader: 'Manajemen Data Supplier', iconHeader: Truck, path: '/data-kontak/supplier' },
    ]
  },
  {
    id: 'data_kredit',
    label: 'Data Kredit',
    icon: CreditCard,
    hasSubMenu: true,
    subMenus: [
      { label: 'Piutang Penjualan', titleHeader: 'Data Piutang Penjualan', iconHeader: ArrowDownLeft, path: '/data-kredit/piutang-penjualan' },
      { label: 'Hutang Pembelian', titleHeader: 'Data Hutang Pembelian', iconHeader: ArrowUpRight, path: '/data-kredit/hutang-pembelian' },
    ]
  },
  {
    id: 'laporan_transaksi',
    label: 'Laporan Transaksi',
    icon: FileText,
    hasSubMenu: true,
    colorTheme: 'blue', 
    subMenus: [
      { label: 'Penjualan Harian', titleHeader: 'Laporan Penjualan Harian', iconHeader: TrendingUp, path: '/laporan-transaksi/penjualan-harian' },
      { label: 'Pembelian Harian', titleHeader: 'Laporan Pembelian Harian', iconHeader: ShoppingCart, path: '/laporan-transaksi/pembelian-harian' },
    ]
  },
  {
    id: 'laporan_peringkat',
    label: 'Laporan Peringkat',
    icon: Trophy,
    hasSubMenu: true,
    colorTheme: 'blue',
    subMenus: [
      { label: 'Peringkat Customer', titleHeader: 'Peringkat Customer', iconHeader: Trophy, path: '/laporan-peringkat/peringkat-customer' },
    ]
  },
  {
    id: 'laporan_keuangan',
    label: 'Laporan Keuangan',
    icon: DollarSign,
    hasSubMenu: true,
    colorTheme: 'blue', 
    subMenus: [
      { label: 'Arus Uang', titleHeader: 'Laporan Arus Kas / Uang', iconHeader: ArrowLeftRight, path: '/laporan-keuangan/arus-uang' },
    ]
  },
  {
    id: 'laporan_staff',
    label: 'Laporan Staff',
    icon: Users,
    hasSubMenu: true,
    colorTheme: 'blue',
    subMenus: [
      { label: 'Data Staff', titleHeader: 'Laporan Data Staff', iconHeader: UserCheck, path: '/laporan-staff/data-staff/data-staff' },
    ]
  },
    {
    id: 'pengaturan_printer',
    label: 'Pengaturan Printer',
    titleHeader: 'Pengaturan Printer Struk',
    icon: Printer,
    iconHeader: Printer,
    path: '/pengaturan-printer',
    colorTheme: 'emerald',
  },
  // Ganti blok pengaturan_database di DAFTAR_MENU (src/components/menu-sidebar.tsx):
  {
    id: 'pengaturan_database',
    label: 'Pengaturan Database',
    icon: Database,
    hasSubMenu: true,
    colorTheme: 'blue',
    subMenus: [
      { label: 'Backup Data', titleHeader: 'Backup Database Sistem', iconHeader: Download, path: '/pengaturan-database/backup' },
      { label: 'Restore Data', titleHeader: 'Pusat Restore Data Sistem', iconHeader: Upload, path: '/pengaturan-database/restore' },
    ]
  },
  {
    id: 'pengaturan_toko',
    label: 'Pengaturan Toko',
    icon: Store,
    hasSubMenu: true,
    colorTheme: 'emerald',
    subMenus: [
      { label: 'Profil Toko', titleHeader: 'Pengaturan Profil Usaha & Nota', iconHeader: Store, path: '/pengaturan-toko/pengaturan-toko' },
      { label: 'Rekening Bank', titleHeader: 'Pengaturan Rekening Bank', iconHeader: Landmark, path: '/pengaturan-toko/rekening-bank' },
    ]
  },
];

export const cariKonfigurasiHalaman = (pathnameAktif: string) => {
  const pathBersih = pathnameAktif.replace(/\/$/, '');
  for (const menu of DAFTAR_MENU) {
    if (menu.hasSubMenu && menu.subMenus) {
      const subDitemukan = menu.subMenus.find(sub => sub.path === pathBersih);
      if (subDitemukan) {
        return { title: subDitemukan.titleHeader, Icon: subDitemukan.iconHeader };
      }
    } else if (menu.path === pathBersih) {
      return { title: menu.titleHeader, Icon: menu.iconHeader };
    }
  }
  return { title: 'Saerah POS System', Icon: LayoutDashboard };
};

interface MenuSidebarProps {
  pathname: string;
  colors: any;
  isDark: boolean;
  onTutup: () => void;
  onLogout: () => void;
}

export default function MenuSidebar({ pathname, colors, isDark, onTutup, onLogout }: MenuSidebarProps) {
  const router = useRouter();
  const [subMenusTerbuka, setSubMenusTerbuka] = useState<{ [key: string]: boolean }>({});
  const [userRole, setUserRole] = useState<UserRole>('cashier');
  const [userPermissions, setUserPermissions] = useState<Record<string, boolean>>({});
  const [showMenuIcons, setShowMenuIcons] = useState<boolean>(cachedShowMenuIcons);

  useEffect(() => {
    ambilDataSesiUser();
    if (!isCacheLoaded) {
      SecureStore.getItemAsync('sidebar_show_icons').then(val => {
        if (val !== null) {
          const parsed = val === 'true';
          cachedShowMenuIcons = parsed;
          setShowMenuIcons(parsed);
        }
        isCacheLoaded = true;
      });
    }
  }, []);

  const handleToggleIcons = (val: boolean) => {
    cachedShowMenuIcons = val;
    setShowMenuIcons(val);
    SecureStore.setItemAsync('sidebar_show_icons', String(val)).catch(() => {});
  };

  const ambilDataSesiUser = async () => {
    try {
      const token = await SecureStore.getItemAsync('user_token');
      if (token) {
        const payloadJson = JSON.parse(atob(token.split('.')[1]));
        const userData = payloadJson.data || {};
        setUserRole(userData.role || 'cashier');
        setUserPermissions(userData.permissions || {});
      }
    } catch (e) {
      console.error('Gagal mengambil data user dari JWT:', e);
    }
  };

  const toggleSubMenu = (menuId: string) => {
    setSubMenusTerbuka(prev => ({ ...prev, [menuId]: !prev[menuId] }));
  };

  const navigasiKe = (path: string) => {
    onTutup();
    router.push(path as any);
  };

  const cekIzinAkses = (labelMenu: string, isPublic?: boolean) => {
    if (isPublic === true) return true;
    if (userRole === 'owner') return true;
    return userPermissions[labelMenu] === true;
  };

  const handleLogoutDanReset = async () => {
    cachedShowMenuIcons = true;
    isCacheLoaded = false;
    try {
      await SecureStore.deleteItemAsync('sidebar_show_icons');
    } catch (e) {
      console.error(e);
    }
    onLogout();
  };

  return (
    <View style={[styles.sidebarContainer, { backgroundColor: colors.card, borderRightColor: colors.border }]}>
      <View style={[styles.drawerHeader, { borderBottomColor: colors.border }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.brandText, { color: colors.primary }]}>⚡ SAERAH</Text>
          <Text style={[styles.brandSub, { color: colors.textMuted }]}>
            POS GLOBAL SYSTEM ({userRole.toUpperCase()})
          </Text>
        </View>
        <TouchableOpacity onPress={onTutup} style={[styles.closeDrawerBtn, { backgroundColor: isDark ? '#374151' : '#f1f5f9' }]}>
          <X size={17} color={colors.textMain} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.menuScroll} showsVerticalScrollIndicator={false}>
        {DAFTAR_MENU.map((menu) => {
          const IconKomponen = menu.icon;
          const isMenuIniAktif = pathname.startsWith(menu.path || '/tidak-ada');
          const isSubTerbuka = subMenusTerbuka[menu.id];
          const palet = THEME_PALETTES[menu.colorTheme || 'default'];

          if (menu.hasSubMenu) {
            const subMenusLolos = menu.subMenus?.filter(sub => cekIzinAkses(sub.label, sub.isPublic)) || [];
            if (subMenusLolos.length === 0) return null;

            return (
              <View key={menu.id} style={styles.menuGrupWrapper}>
                <TouchableOpacity 
                  style={[styles.menuItem, isSubTerbuka && { backgroundColor: isDark ? '#ffffff08' : '#00000008' }]} 
                  onPress={() => toggleSubMenu(menu.id)} 
                  activeOpacity={0.6}
                >
                  {showMenuIcons && <IconKomponen size={19} color={palet.mainIcon} />}
                  <Text style={[styles.menuText, { color: palet.mainText, fontWeight: isSubTerbuka ? '800' : '700', marginLeft: showMenuIcons ? 11 : 2 }]}>
                    {menu.label}
                  </Text>
                  {isSubTerbuka ? <ChevronDown size={15} color={palet.mainIcon} /> : <ChevronRight size={15} color={palet.mainIcon} style={{ opacity: 0.5 }} />}
                </TouchableOpacity>

                {isSubTerbuka && (
                  <View style={styles.subMenuContainer}>
                    {subMenusLolos.map((sub, idx) => {
                      const isSubAktif = pathname === sub.path;
                      return (
                        <TouchableOpacity 
                          key={idx} 
                          style={[styles.subMenuLink, isSubAktif && { backgroundColor: isDark ? '#ffffff10' : '#00000008', borderColor: colors.border, borderWidth: 1 }]} 
                          onPress={() => navigasiKe(sub.path)}
                          activeOpacity={0.6}
                        >
                          <View style={[styles.titikSub, { backgroundColor: isSubAktif ? colors.primary : '#94a3b8', opacity: isSubAktif ? 1 : 0.6 }]} />
                          <Text style={[styles.subMenuText, { color: isSubAktif ? colors.textMain : '#64748b', fontWeight: isSubAktif ? '800' : '500' }]}>
                            {sub.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          }

          if (!cekIzinAkses(menu.label, menu.isPublic)) return null;

          return (
            <TouchableOpacity 
              key={menu.id} 
              style={[styles.menuItem, isMenuIniAktif && { backgroundColor: isDark ? '#ffffff0d' : '#00000008', borderColor: colors.border, borderWidth: 1 }]} 
              onPress={() => navigasiKe(menu.path!)}
              activeOpacity={0.6}
            >
              {showMenuIcons && <IconKomponen size={19} color={palet.mainIcon} />}
              <Text style={[styles.menuText, { color: palet.mainText, fontWeight: isMenuIniAktif ? '800' : '700', marginLeft: showMenuIcons ? 11 : 2 }]}>
                {menu.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={[styles.bottomControlWrapper, { borderTopColor: colors.border }]}>
        <View style={styles.toggleIconRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Sparkles size={13} color={showMenuIcons ? colors.primary : colors.textMuted} style={{ marginRight: 6 }} />
            <Text style={[styles.txtToggleLabel, { color: colors.textMuted }]}>Ikon Menu</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={[styles.txtToggleStatus, { color: showMenuIcons ? '#16a34a' : '#ef4444', backgroundColor: showMenuIcons ? '#dcfce7' : '#fee2e2' }]}>
              {showMenuIcons ? 'ON' : 'OFF'}
            </Text>
            <Switch
              value={showMenuIcons}
              onValueChange={handleToggleIcons}
              thumbColor={showMenuIcons ? colors.primary : '#94a3af'}
              trackColor={{ false: '#cbd5e1', true: colors.primary + '50' }}
              style={styles.switchControl}
            />
          </View>
        </View>

        <TouchableOpacity style={[styles.menuItemLogout, { backgroundColor: isDark ? '#450a0a' : '#fee2e2' }]} onPress={handleLogoutDanReset} activeOpacity={0.6}>
          <LogOut size={16} color="#dc2626" />
          <Text style={styles.menuTextLogout}>Keluar Akun</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebarContainer: { flex: 1, height: '100%', borderRightWidth: 1, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 10 },
  drawerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, borderBottomWidth: 1, marginBottom: 8, paddingHorizontal: 4 },
  closeDrawerBtn: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  brandText: { fontSize: 16, fontWeight: '900', letterSpacing: 0.5 },
  brandSub: { fontSize: 9, marginTop: 2, fontWeight: '700' },
  menuScroll: { flex: 1 },
  menuGrupWrapper: { marginBottom: 3 },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, marginBottom: 2, minHeight: 44 },
  menuText: { fontSize: 12.5, flex: 1, letterSpacing: 0.1 },
  subMenuContainer: { marginTop: 1, marginBottom: 3, paddingLeft: 10 },
  subMenuLink: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingVertical: 9, borderRadius: 6, marginBottom: 2, minHeight: 38 },
  titikSub: { width: 5, height: 5, borderRadius: 2.5, marginRight: 11 },
  subMenuText: { fontSize: 12, letterSpacing: 0.1 },
  bottomControlWrapper: { paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth },
  toggleIconRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, paddingVertical: 2, marginBottom: 4 },
  txtToggleLabel: { fontSize: 11, fontWeight: '600' },
  txtToggleStatus: { fontSize: 8.5, fontWeight: '900', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 3, overflow: 'hidden', marginRight: 4 },
  switchControl: { transform: [{ scaleX: 0.7 }, { scaleY: 0.7 }] },
  menuItemLogout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, minHeight: 42 },
  menuTextLogout: { fontSize: 12.5, marginLeft: 8, fontWeight: '800', color: '#dc2626' }
});