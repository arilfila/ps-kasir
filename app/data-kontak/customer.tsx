// app/data-kontak/customer.tsx
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, FlatList, ActivityIndicator, TextInput, TouchableOpacity, Alert, Linking } from 'react-native';
import { useTokoTheme } from '../../src/styles/theme';
import { tembakAPI } from '../../src/services/api';
import { Search, Plus, Edit3, Trash2, MessageCircle } from 'lucide-react-native';
import { headerStore } from '../../src/services/headerStore';
import ModalUniversal from '../../src/components/ModalUniversal';

interface Customer {
  id: number;
  name: string;
  phone: string;
  address: string;
}

export default function DataCustomerScreen() {
  const { colors, isDark } = useTokoTheme();

  const [customerList, setCustomerList] = useState<Customer[]>([]);
  const [loadingAwal, setLoadingAwal] = useState<boolean>(true);
  const [loadingLebihBanyak, setLoadingLebihBanyak] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [halamanAktif, setHalamanAktif] = useState<number>(1);
  const [sudahHalamanTerakhir, setSudahHalamanTerakhir] = useState<boolean>(false);
  const [cariQuery, setCariQuery] = useState<string>('');

  // Modal State
  const [modalAksiVisible, setModalAksiVisible] = useState(false);
  const [modalFormVisible, setModalFormVisible] = useState(false);
  const [modeForm, setModeForm] = useState<'add' | 'update'>('add');
  const [selectedCust, setSelectedCust] = useState<Customer | null>(null);

  const [namaInput, setNamaInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [loadingSimpan, setLoadingSimpan] = useState(false);

  const delayPencarianRef = useRef<any>(null);

  useEffect(() => {
    headerStore.setWidgetKanan(
      <TouchableOpacity 
        onPress={() => {
          setModeForm('add');
          setSelectedCust(null);
          setNamaInput('');
          setPhoneInput('');
          setAddressInput('');
          setModalFormVisible(true);
        }} 
        style={{ padding: 6, backgroundColor: isDark ? '#1e3a1e' : '#f0fdf4', borderRadius: 6 }}
        activeOpacity={0.7}
      >
        <Plus size={24} color="#22c55e" strokeWidth={2.5} />
      </TouchableOpacity>
    );
    return () => headerStore.setWidgetKanan(null);
  }, [isDark]);

  const muatDataCustomer = async (pageTarget: number, queryKataKunci = '', isRefresh = false) => {
    if (pageTarget > 1 && sudahHalamanTerakhir && !isRefresh) return;
    if (isRefresh) setRefreshing(true);
    else if (pageTarget === 1) setLoadingAwal(true);
    else setLoadingLebihBanyak(true);

    try {
      const respon = await tembakAPI('/api/data-kontak/customer.php', { 
        action: 'get',
        page: pageTarget, 
        search: queryKataKunci
      });

      if (respon && respon.status === true && Array.isArray(respon.customers)) {
        setCustomerList(prev => pageTarget === 1 ? respon.customers : [...prev, ...respon.customers]);
        setHalamanAktif(respon.page);
        setSudahHalamanTerakhir(respon.is_last);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingAwal(false);
      setLoadingLebihBanyak(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { muatDataCustomer(1, ''); }, []);

  const handleRefresh = () => {
    setSudahHalamanTerakhir(false);
    setHalamanAktif(1);
    muatDataCustomer(1, cariQuery, true);
  };

  const handleInputPencarian = (text: string) => {
    setCariQuery(text);
    if (delayPencarianRef.current) clearTimeout(delayPencarianRef.current);
    delayPencarianRef.current = setTimeout(() => {
      setSudahHalamanTerakhir(false);
      setHalamanAktif(1);
      muatDataCustomer(1, text, false);
    }, 400);
  };

  // 🌟 LOGIKA PERBAIKAN PINTAR FORMAT NOMOR WHATSAPP (Akurat & Bebas Potong)
  const handleKirimWhatsApp = (nomorHpRaw: any, namaTarget: string) => {
    setModalAksiVisible(false);
    
    // 1. Konversi ke String murni
    const strNomor = String(nomorHpRaw || '').trim();

    if (!strNomor || strNomor === 'null' || strNomor === 'undefined') {
      Alert.alert('Nomor Kosong', `Customer ${namaTarget} tidak memiliki nomor telepon terdaftar.`);
      return;
    }

    // 2. Ambil hanya karakter digit angka (hilangkan -, +, spasi, dll)
    let nomorBersih = strNomor.replace(/\D/g, ''); 

    // 3. Normalisasi awalan nomor ke format Internasional Indonesia (62)
    if (nomorBersih.startsWith('0')) {
      // Misal: "089510044680" -> "6289510044680"
      nomorBersih = '62' + nomorBersih.slice(1);
    } else if (nomorBersih.startsWith('8')) {
      // Misal jika angka '0' di depan terpotong dari DB: "89510044680" -> "6289510044680"
      nomorBersih = '62' + nomorBersih;
    }

    if (!nomorBersih || nomorBersih.length < 8) {
      Alert.alert('Nomor Tidak Valid', 'Format nomor telepon tidak valid untuk dikirimkan WhatsApp.');
      return;
    }

    const urlWA = `https://wa.me/${nomorBersih}?text=${encodeURIComponent(``)}`;

    Linking.canOpenURL(urlWA).then(supported => {
      if (supported) {
        Linking.openURL(urlWA);
      } else {
        Linking.openURL(urlWA).catch(() => {
          Alert.alert('Gagal', 'Aplikasi WhatsApp tidak dapat dibuka di perangkat ini.');
        });
      }
    }).catch(() => {
      Alert.alert('Error', 'Tidak dapat membuka tautan WhatsApp.');
    });
  };

  const handleSimpanCustomer = async () => {
    if (!namaInput.trim()) {
      Alert.alert('Validasi', 'Nama customer tidak boleh kosong!');
      return;
    }

    setLoadingSimpan(true);
    try {
      const payload = {
        action: modeForm,
        id: modeForm === 'update' ? selectedCust?.id : undefined,
        name: namaInput.trim(),
        phone: phoneInput.trim() || null,
        address: addressInput.trim() || null
      };

      const res = await tembakAPI('/api/data-kontak/customer.php', payload);
      if (res && res.status === true) {
        setModalFormVisible(false);
        handleRefresh();
      } else {
        Alert.alert('Gagal', res?.message || 'Gagal menyimpan customer.');
      }
    } catch (err) {
      Alert.alert('Error', 'Terjadi kesalahan koneksi server.');
    } finally {
      setLoadingSimpan(false);
    }
  };

  const handleHapusCustomer = (item: Customer) => {
    setModalAksiVisible(false);

    Alert.alert('Konfirmasi Hapus', `Hapus customer "${item.name}"?`, [
      { text: 'Batal', style: 'cancel' },
      { 
        text: 'Hapus', style: 'destructive',
        onPress: async () => {
          try {
            const res = await tembakAPI('/api/data-kontak/customer.php', { action: 'delete', id: item.id });
            if (res && res.status === true) handleRefresh();
          } catch (e) {
            Alert.alert('Error', 'Gagal menghapus data.');
          }
        }
      }
    ]);
  };

  const renderItemCustomer = ({ item }: { item: Customer }) => (
    <TouchableOpacity 
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => {
        setSelectedCust(item);
        setModalAksiVisible(true);
      }}
      activeOpacity={0.7}
    >
      <View style={{ flex: 1 }}>
        <Text style={[styles.txtName, { color: colors.textMain }]}>{item.name}</Text>
        <Text style={[styles.txtDetail, { color: colors.textMuted }]}>
          📞 {item.phone ? String(item.phone) : 'Tidak ada nomor telepon'}
        </Text>
        <Text style={[styles.txtDetail, { color: colors.textMuted }]} numberOfLines={2}>
          📍 {item.address || 'Alamat belum diisi'}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
        <View style={[styles.searchWrapper, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Search size={18} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchField, { color: colors.textMain }]}
            placeholder="Cari nama, telepon, atau alamat customer..."
            placeholderTextColor={colors.textMuted}
            value={cariQuery}
            onChangeText={handleInputPencarian}
          />
        </View>
      </View>

      {loadingAwal ? (
        <View style={styles.centerFlex}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : (
        <FlatList
          data={customerList}
          keyExtractor={(item, index) => `${item.id}-${index}`}
          renderItem={renderItemCustomer}
          contentContainerStyle={{ padding: 16 }}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          onEndReached={() => !loadingLebihBanyak && !sudahHalamanTerakhir && muatDataCustomer(halamanAktif + 1, cariQuery)}
          onEndReachedThreshold={0.4}
          ListFooterComponent={() => loadingLebihBanyak ? <ActivityIndicator size="small" color={colors.primary} style={{ padding: 16 }} /> : null}
        />
      )}

      {/* MODAL AKSI BOTTOM SHEET */}
      <ModalUniversal
        visible={modalAksiVisible}
        onClose={() => setModalAksiVisible(false)}
        position="bottom"
        scrollable={false}
        headerContent={
          <View style={{ width: '100%' }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: colors.textMuted, letterSpacing: 0.5 }}>OPSI CUSTOMER</Text>
            <Text style={{ fontSize: 14, fontWeight: '800', color: colors.textMain, marginTop: 2 }}>{selectedCust?.name}</Text>
          </View>
        }
      >
        <View style={{ paddingVertical: 10, gap: 10 }}>
          {/* TOMBOL CHAT WHATSAPP */}
          <TouchableOpacity 
            style={[styles.btnOpsi, { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }]}
            onPress={() => selectedCust && handleKirimWhatsApp(selectedCust.phone, selectedCust.name)}
          >
            <View style={[styles.iconWrapper, { backgroundColor: '#dcfce7' }]}>
              <MessageCircle size={18} color="#16a34a" />
            </View>
            <Text style={[styles.txtOpsi, { color: '#15803d' }]}>Chat WhatsApp</Text>
          </TouchableOpacity>

          {/* TOMBOL EDIT CUSTOMER */}
          <TouchableOpacity 
            style={[styles.btnOpsi, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={() => {
              setModalAksiVisible(false);
              if (selectedCust) {
                setNamaInput(selectedCust.name);
                setPhoneInput(selectedCust.phone ? String(selectedCust.phone) : '');
                setAddressInput(selectedCust.address || '');
                setModeForm('update');
                setModalFormVisible(true);
              }
            }}
          >
            <View style={[styles.iconWrapper, { backgroundColor: '#eff6ff' }]}>
              <Edit3 size={18} color="#3b82f6" />
            </View>
            <Text style={[styles.txtOpsi, { color: colors.textMain }]}>Edit Data Customer</Text>
          </TouchableOpacity>

          {/* TOMBOL HAPUS CUSTOMER */}
          <TouchableOpacity 
            style={[styles.btnOpsi, { backgroundColor: '#fef2f2', borderColor: '#fecaca' }]}
            onPress={() => selectedCust && handleHapusCustomer(selectedCust)}
          >
            <View style={[styles.iconWrapper, { backgroundColor: '#fee2e2' }]}>
              <Trash2 size={18} color="#ef4444" />
            </View>
            <Text style={[styles.txtOpsi, { color: '#ef4444' }]}>Hapus Customer</Text>
          </TouchableOpacity>
        </View>
      </ModalUniversal>

      {/* MODAL FORM TAMBAH / EDIT */}
      <ModalUniversal
        visible={modalFormVisible}
        onClose={() => setModalFormVisible(false)}
        headerContent={
          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }}>
            {modeForm === 'add' ? '👤 TAMBAH CUSTOMER BARU' : '✏️ EDIT DATA CUSTOMER'}
          </Text>
        }
      >
        <View style={{ paddingVertical: 8 }}>
          <Text style={[styles.label, { color: colors.textMain }]}>Nama Customer *</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border }]}
            value={namaInput}
            onChangeText={setNamaInput}
            placeholder="Ketik nama lengkap..."
            placeholderTextColor={colors.textMuted}
          />

          <Text style={[styles.label, { color: colors.textMain, marginTop: 10 }]}>Nomor WhatsApp / Telepon</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border }]}
            value={phoneInput}
            onChangeText={setPhoneInput}
            keyboardType="phone-pad"
            placeholder="081234567xxx"
            placeholderTextColor={colors.textMuted}
          />

          <Text style={[styles.label, { color: colors.textMain, marginTop: 10 }]}>Alamat Lengkap</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border, height: 60, textAlignVertical: 'top' }]}
            value={addressInput}
            onChangeText={setAddressInput}
            multiline={true}
            placeholder="Ketik alamat domisili customer..."
            placeholderTextColor={colors.textMuted}
          />

          <TouchableOpacity 
            style={[styles.btnSimpan, { backgroundColor: colors.primary }]} 
            onPress={handleSimpanCustomer}
            disabled={loadingSimpan}
          >
            {loadingSimpan ? <ActivityIndicator color="#fff" size="small" /> : <Text style={styles.txtBtnSimpan}>SIMPAN DATA</Text>}
          </TouchableOpacity>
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
  card: { padding: 14, borderRadius: 10, borderWidth: 1, marginBottom: 10 },
  txtName: { fontSize: 13, fontWeight: '700' },
  txtDetail: { fontSize: 11, marginTop: 3 },
  
  btnOpsi: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 10, borderWidth: 1 },
  iconWrapper: { padding: 8, borderRadius: 8, marginRight: 12 },
  txtOpsi: { fontSize: 13, fontWeight: '700' },

  label: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 8, fontSize: 13 },
  btnSimpan: { marginTop: 16, paddingVertical: 12, borderRadius: 6, alignItems: 'center' },
  txtBtnSimpan: { color: '#fff', fontSize: 12, fontWeight: '800' }
});