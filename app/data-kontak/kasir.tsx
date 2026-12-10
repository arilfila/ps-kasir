// app/data-kontak/kasir.tsx
import { Edit3, Eye, EyeOff, Plus, Search, ShieldCheck, Trash2, UserCog } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import ModalUniversal from '../../src/components/ModalUniversal';
import { tembakAPI } from '../../src/services/api';
import { headerStore } from '../../src/services/headerStore';
import { useTokoTheme } from '../../src/styles/theme';

interface UserKasir {
  id: number;
  username: string;
  email?: string;
  role: 'cashier' | 'staff';
  permissions?: Record<string, boolean>;
}

// 🌟 ARRAY MANUAL DAFTAR HAK AKSES & OTORITAS KASIR
export const DAFTAR_HAK_AKSES: string[] = [
  'Penjualan',
  'Pembelian', 
  'Pemasukan',
  'Pengeluaran', 
  'Stok Monitor',
  'Data Stok',
  'Riwayat Stok',
  'Data Customer',
  'Data Kasir / User',
  'Data Supplier',
  'Laporan Transaksi',
  'Laporan Keuangan',
  'Data Kredit',
  'Pengaturan Toko',
  'Bisa Edit Nomor Invoice',
  'Bisa Beri Diskon Transaksi',
];

export default function DataKasirScreen() {
  const { colors, isDark } = useTokoTheme();

  // State Data & Pagination
  const [userList, setUserList] = useState<UserKasir[]>([]);
  const [loadingAwal, setLoadingAwal] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [isLast, setIsLast] = useState<boolean>(false);
  const [cariQuery, setCariQuery] = useState<string>('');

  // State Modal Bottom Aksi & User Terpilih
  const [selectedUser, setSelectedUser] = useState<UserKasir | null>(null);
  const [modalAksiBottomVisible, setModalAksiBottomVisible] = useState<boolean>(false);

  // State Modal Form Top
  const [modalFormVisible, setModalFormVisible] = useState<boolean>(false);
  const [modeForm, setModeForm] = useState<'add' | 'update'>('add');
  const [form, setForm] = useState({ username: '', email: '', password: '', role: 'cashier' as 'cashier' | 'staff' });
  const [showPassword, setShowPassword] = useState<boolean>(false); // 🌟 State Show/Hide Password
  const [permissionsState, setPermissionsState] = useState<Record<string, boolean>>({});
  const [loadingSimpan, setLoadingSimpan] = useState<boolean>(false);

  const delayPencarianRef = useRef<any>(null);

  useEffect(() => {
    headerStore.setWidgetKanan(
      <TouchableOpacity 
        onPress={() => bukaFormModal('add')} 
        style={{ padding: 6, backgroundColor: isDark ? '#1e3a1e' : '#f0fdf4', borderRadius: 6 }}
        activeOpacity={0.7}
      >
        <Plus size={24} color="#22c55e" strokeWidth={2.5} />
      </TouchableOpacity>
    );
    return () => headerStore.setWidgetKanan(null);
  }, [isDark]);

  const muatDataKasir = async (pageTarget: number, queryKataKunci = '', isRefresh = false) => {
    if (pageTarget > 1 && isLast && !isRefresh) return;
    if (isRefresh) setRefreshing(true);
    else if (pageTarget === 1) setLoadingAwal(true);
    else setLoadingMore(true);

    try {
      const res = await tembakAPI('/api/data-kontak/kasir.php', { action: 'get', page: pageTarget, search: queryKataKunci });
      if (res?.status === true && Array.isArray(res.users)) {
        setUserList(prev => pageTarget === 1 ? res.users : [...prev, ...res.users]);
        setPage(res.page);
        setIsLast(res.is_last);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingAwal(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { muatDataKasir(1, ''); }, []);

  const handleRefresh = () => { setIsLast(false); setPage(1); muatDataKasir(1, cariQuery, true); };

  const handleCari = (text: string) => {
    setCariQuery(text);
    if (delayPencarianRef.current) clearTimeout(delayPencarianRef.current);
    delayPencarianRef.current = setTimeout(() => { setIsLast(false); setPage(1); muatDataKasir(1, text, false); }, 400);
  };

  const handleKlikCardKasir = (item: UserKasir) => {
    setSelectedUser(item);
    setModalAksiBottomVisible(true);
  };

  const bukaFormModal = (mode: 'add' | 'update') => {
    setModalAksiBottomVisible(false);
    setModeForm(mode);
    setShowPassword(false);
    
    setForm({
      username: mode === 'update' ? selectedUser?.username || '' : '',
      email: mode === 'update' ? selectedUser?.email || '' : '',
      password: '',
      role: mode === 'update' ? selectedUser?.role || 'cashier' : 'cashier'
    });

    const permMap: Record<string, boolean> = {};
    DAFTAR_HAK_AKSES.forEach(key => {
      if (mode === 'add') {
        permMap[key] = ['Dashboard', 'Penjualan', 'Stok Monitor'].includes(key);
      } else {
        permMap[key] = selectedUser?.permissions?.[key] ?? false;
      }
    });

    setPermissionsState(permMap);
    setModalFormVisible(true);
  };

  const handleSimpanKasir = async () => {
    if (!form.username.trim()) return Alert.alert('Validasi', 'Username wajib diisi!');
    if (modeForm === 'add' && !form.password.trim()) return Alert.alert('Validasi', 'Password wajib diisi!');

    setLoadingSimpan(true);
    try {
      const payload = {
        action: modeForm,
        id: modeForm === 'update' ? selectedUser?.id : undefined,
        username: form.username.trim(),
        email: form.email.trim() || undefined,
        password: form.password.trim() || undefined,
        role: form.role,
        permissions: permissionsState
      };

      const res = await tembakAPI('/api/data-kontak/kasir.php', payload);
      
      if (res?.status === true) {
        setModalFormVisible(false);
        handleRefresh();
      } else {
        // 🌟 PENANGANAN PESAN ERROR EMAIL & USERNAME DUPLIKAT RAMAH USER
        let pesanError = res?.message || 'Gagal menyimpan user.';
        if (pesanError.includes('email') || pesanError.includes('users_email_key')) {
          pesanError = `Email "${form.email}" sudah terdaftar pada akun lain. Gunakan email berbeda!`;
        } else if (pesanError.includes('username') || pesanError.includes('users_username_key')) {
          pesanError = `Username "${form.username}" sudah digunakan. Silakan gunakan nama lain!`;
        }
        
        Alert.alert('Peringatan Data', pesanError);
      }
    } catch (err: any) {
      Alert.alert('Error', 'Gagal terhubung ke server.');
    } finally {
      setLoadingSimpan(false);
    }
  };

  const handleHapusKasir = () => {
    if (!selectedUser) return;
    setModalAksiBottomVisible(false);

    Alert.alert('Konfirmasi Hapus', `Apakah Anda yakin ingin menghapus kasir "${selectedUser.username}"?`, [
      { text: 'Batal', style: 'cancel' },
      { 
        text: 'Ya, Hapus', 
        style: 'destructive', 
        onPress: async () => {
          try {
            const res = await tembakAPI('/api/data-kontak/kasir.php', { action: 'delete', id: selectedUser.id });
            if (res?.status === true) handleRefresh();
          } catch (e) {
            Alert.alert('Error', 'Gagal menghapus kasir.');
          }
        }
      }
    ]);
  };

  const renderItemKasir = ({ item }: { item: UserKasir }) => (
    <TouchableOpacity 
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => handleKlikCardKasir(item)}
      activeOpacity={0.7}
    >
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={[styles.txtUsername, { color: colors.textMain }]}>{item.username}</Text>
          <Text style={[styles.roleBadge, { backgroundColor: colors.primary + '15', color: colors.primary }]}>
            {item.role.toUpperCase()}
          </Text>
        </View>

        <Text style={{ fontSize: 11, color: colors.textMuted, marginTop: 3 }}>
          ✉️ {item.email || 'Belum ada email'}
        </Text>
      </View>

      <UserCog size={18} color={colors.textMuted} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* BAR PENCARIAN */}
      <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
        <View style={[styles.searchWrapper, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Search size={18} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchField, { color: colors.textMain }]}
            placeholder="Cari username kasir..."
            placeholderTextColor={colors.textMuted}
            value={cariQuery}
            onChangeText={handleCari}
          />
        </View>
      </View>

      {/* LIST DATA KASIR */}
      {loadingAwal ? (
        <View style={styles.centerFlex}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : (
        <FlatList
          data={userList}
          keyExtractor={(item, idx) => `${item.id}-${idx}`}
          renderItem={renderItemKasir}
          contentContainerStyle={{ padding: 16 }}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          onEndReached={() => !loadingMore && !isLast && muatDataKasir(page + 1, cariQuery)}
          onEndReachedThreshold={0.4}
          ListFooterComponent={() => loadingMore ? <ActivityIndicator size="small" color={colors.primary} style={{ padding: 16 }} /> : null}
        />
      )}

      {/* 1. MODAL BOTTOM MENU AKSI */}
      <ModalUniversal
        visible={modalAksiBottomVisible}
        onClose={() => setModalAksiBottomVisible(false)}
        position="bottom"
        scrollable={false}
        headerContent={
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <ShieldCheck size={18} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }} numberOfLines={1}>
              OPSI AKUN: {selectedUser?.username?.toUpperCase()}
            </Text>
          </View>
        }
      >
        <View style={{ width: '100%', paddingVertical: 10, gap: 10 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity 
              style={[styles.btnBottomOpsi, { backgroundColor: colors.primary }]} 
              onPress={() => bukaFormModal('update')}
            >
              <Edit3 size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.txtBtnBottom}>EDIT DATA</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.btnBottomOpsi, { backgroundColor: '#ef4444' }]} 
              onPress={handleHapusKasir}
            >
              <Trash2 size={16} color="#fff" style={{ marginRight: 6 }} />
              <Text style={styles.txtBtnBottom}>HAPUS KASIR</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ModalUniversal>

      {/* 2. MODAL FORM TOP REGISTRASI / EDIT */}
      <ModalUniversal
        visible={modalFormVisible}
        onClose={() => setModalFormVisible(false)}
        position="top"
        scrollable={true}
        headerContent={
          <Text style={[styles.modalHeaderTitle, { color: colors.textMain }]}>
            {modeForm === 'add' ? '👤 REGISTRASI KASIR BARU' : '✏️ EDIT DATA KASIR'}
          </Text>
        }
        footerContent={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity 
              style={[styles.btnFooter, { backgroundColor: colors.border }]} 
              onPress={() => setModalFormVisible(false)} 
              disabled={loadingSimpan}
            >
              <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textMain }}>BATAL</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.btnFooter, { backgroundColor: colors.primary }]} 
              onPress={handleSimpanKasir} 
              disabled={loadingSimpan}
            >
              {loadingSimpan ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#fff' }}>SIMPAN AKUN</Text>
              )}
            </TouchableOpacity>
          </View>
        }
      >
        <View style={{ gap: 10, paddingVertical: 4 }}>
          <View>
            <Text style={styles.label}>Nama Kasir (Username) *</Text>
            <TextInput 
              style={[styles.input, { color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]} 
              value={form.username} 
              onChangeText={t => setForm({ ...form, username: t })} 
              placeholder="Username..." 
              placeholderTextColor={colors.textMuted} 
            />
          </View>

          <View>
            <Text style={styles.label}>Email Kasir (Untuk Login)</Text>
            <TextInput 
              style={[styles.input, { color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]} 
              value={form.email} 
              onChangeText={t => setForm({ ...form, email: t })} 
              placeholder="email@saerahpos.com" 
              placeholderTextColor={colors.textMuted} 
              keyboardType="email-address" 
              autoCapitalize="none" 
            />
          </View>

          {/* 🌟 INPUT PASSWORD DENGAN IKON SHOW/HIDE (EYE / EYE OFF) */}
          <View>
            <Text style={styles.label}>{modeForm === 'update' ? 'Password Baru (Kosongkan Jika Sama)' : 'Password *'}</Text>
            <View style={[styles.passwordWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}>
              <TextInput 
                style={[styles.passwordInput, { color: colors.textMain }]} 
                value={form.password} 
                onChangeText={t => setForm({ ...form, password: t })} 
                secureTextEntry={!showPassword} 
                placeholder="Password..." 
                placeholderTextColor={colors.textMuted} 
              />
              <TouchableOpacity style={styles.eyeBtn} onPress={() => setShowPassword(!showPassword)}>
                {showPassword ? <EyeOff size={18} color={colors.textMuted} /> : <Eye size={18} color={colors.textMuted} />}
              </TouchableOpacity>
            </View>
          </View>

          <View>
            <Text style={styles.label}>Role / Level Akun</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 2 }}>
              {(['cashier', 'staff'] as const).map(r => (
                <TouchableOpacity 
                  key={r} 
                  style={[styles.btnRole, form.role === r ? { backgroundColor: colors.primary } : { borderColor: colors.border, borderWidth: 1 }]} 
                  onPress={() => setForm({ ...form, role: r })}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: form.role === r ? '#fff' : colors.textMain }}>
                    {r.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* SAKELAR OTORITAS */}
          <Text style={[styles.label, { marginTop: 6 }]}>Otoritas & Hak Akses Fitur</Text>
          <View style={[styles.switchBoxGroup, { backgroundColor: colors.background, borderColor: colors.border }]}>
            {DAFTAR_HAK_AKSES.map(key => {
              const isAktif = permissionsState[key] ?? false;

              return (
                <View key={key} style={styles.switchRow}>
                  <Text style={{ fontSize: 12, color: colors.textMain, fontWeight: '600', flex: 1 }}>
                    {key}
                  </Text>
                  
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={[styles.statusBadge, { color: isAktif ? '#16a34a' : '#dc2626', backgroundColor: isAktif ? '#dcfce7' : '#fee2e2' }]}>
                      {isAktif ? 'ON' : 'OFF'}
                    </Text>

                    <Switch 
                      value={isAktif} 
                      onValueChange={val => setPermissionsState(p => ({ ...p, [key]: val }))} 
                      thumbColor={isAktif ? colors.primary : '#9ca3af'}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      </ModalUniversal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 12 },
  searchField: { flex: 1, paddingVertical: 10, fontSize: 13 },
  centerFlex: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, borderRadius: 10, borderWidth: 1, marginBottom: 10 },
  txtUsername: { fontSize: 13, fontWeight: '700' },
  roleBadge: { fontSize: 9, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  
  btnBottomOpsi: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 6 },
  txtBtnBottom: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.2 },

  modalHeaderTitle: { fontSize: 13, fontWeight: '800' },
  label: { fontSize: 11, fontWeight: '700', marginBottom: 2 },
  input: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, fontSize: 13 },
  
  passwordWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 6, paddingHorizontal: 10 },
  passwordInput: { flex: 1, paddingVertical: 7, fontSize: 13 },
  eyeBtn: { padding: 4 },

  btnRole: { flex: 1, paddingVertical: 8, borderRadius: 6, alignItems: 'center' },
  switchBoxGroup: { padding: 10, borderRadius: 8, borderWidth: 1, gap: 4 },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  statusBadge: { fontSize: 9, fontWeight: '900', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  btnFooter: { flex: 1, paddingVertical: 12, borderRadius: 6, alignItems: 'center', justifyContent: 'center' }
});