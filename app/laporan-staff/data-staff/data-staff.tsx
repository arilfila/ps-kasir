// app/laporan-staff/data-staff/data-staff.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  ActivityIndicator,
  TextInput,
  TouchableOpacity
} from 'react-native';
import { useTokoTheme } from '../../../src/styles/theme';
import { tembakAPI } from '../../../src/services/api';
import { Search, UserCog, DollarSign } from 'lucide-react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import LaporanKeuanganStaffView from './laporan-keuangan-staff';

interface UserStaff {
  id: number;
  username: string;
  email?: string;
  role: string;
}

export default function DataStaffScreen() {
  const { colors } = useTokoTheme();

  const [staffList, setStaffList] = useState<UserStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [cariQuery, setCariQuery] = useState('');

  const [selectedStaff, setSelectedStaff] = useState<UserStaff | null>(null);
  const [modalAksiOpen, setModalAksiOpen] = useState(false);
  const [tampilLaporan, setTampilLaporan] = useState(false);

  const delayRef = useRef<any>(null);

  const muatDataStaff = async (q = '') => {
    setLoading(true);
    try {
      const res = await tembakAPI('/api/laporan-staff/data-staff.php', {
        action: 'get_staff_list',
        search: q
      });
      if (res && res.status === true) {
        setStaffList(res.staff || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    muatDataStaff('');
  }, []);

  const handleCari = (text: string) => {
    setCariQuery(text);
    if (delayRef.current) clearTimeout(delayRef.current);
    delayRef.current = setTimeout(() => muatDataStaff(text), 400);
  };

  if (tampilLaporan && selectedStaff) {
    return (
      <LaporanKeuanganStaffView
        staffUsername={selectedStaff.username}
        onKembali={() => setTampilLaporan(false)}
      />
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
        <View style={[styles.searchWrapper, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Search size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchField, { color: colors.textMain }]}
            placeholder="Cari nama staff / kasir..."
            placeholderTextColor={colors.textMuted}
            value={cariQuery}
            onChangeText={handleCari}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.centerFlex}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={staffList}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={{ padding: 16 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => {
                setSelectedStaff(item);
                setModalAksiOpen(true);
              }}
              activeOpacity={0.7}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.txtUsername, { color: colors.textMain }]}>{item.username}</Text>
                <Text style={[styles.txtEmail, { color: colors.textMuted }]}>{item.email || 'Belum ada email'}</Text>
              </View>
              <UserCog size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        />
      )}

      {/* MODAL BOTTOM SHEET PILIH AKSI */}
      <ModalUniversal
        visible={modalAksiOpen}
        onClose={() => setModalAksiOpen(false)}
        position="bottom"
        scrollable={false}
        headerContent={
          <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textMain }}>
            AKSI STAFF: {selectedStaff?.username.toUpperCase()}
          </Text>
        }
      >
        <View style={{ width: '100%', paddingVertical: 10, gap: 10 }}>
          <TouchableOpacity
            style={[styles.btnActionRow, { backgroundColor: colors.primary }]}
            onPress={() => {
              setModalAksiOpen(false);
              setTampilLaporan(true);
            }}
          >
            <DollarSign size={16} color="#fff" style={{ marginRight: 8 }} />
            <Text style={styles.txtBtnActionRow}>Laporan Keuangan</Text>
          </TouchableOpacity>
        </View>
      </ModalUniversal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, height: 36 },
  searchField: { flex: 1, fontSize: 12 },
  centerFlex: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  card: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 8, borderWidth: 1, marginBottom: 8 },
  txtUsername: { fontSize: 13, fontWeight: '700' },
  txtEmail: { fontSize: 10, marginTop: 2 },
  btnActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 8 },
  txtBtnActionRow: { color: '#ffffff', fontSize: 12, fontWeight: '700' }
});