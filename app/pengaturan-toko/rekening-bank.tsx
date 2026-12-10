import {
  CheckCircle2,
  CreditCard,
  Edit3,
  Plus,
  Trash2,
  XCircle,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Toast from 'react-native-toast-message';
import ModalUniversal from '../../src/components/ModalUniversal';
import { tembakAPI } from '../../src/services/api';
import { useTokoTheme } from '../../src/styles/theme';

interface RekeningBankData {
  id: number;
  bank_name: string;
  account_number: string;
  account_holder: string;
  is_active: boolean;
  sort_order: number;
}

export default function RekeningBankScreen() {
  const { colors, isDark } = useTokoTheme();

  const [daftarRekening, setDaftarRekening] = useState<RekeningBankData[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  // State modal tambah / edit
  const [modalFormVisible, setModalFormVisible] = useState<boolean>(false);
  const [modeEdit, setModeEdit] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<number | null>(null);

  const [bankName, setBankName] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [accountHolder, setAccountHolder] = useState<string>('');
  const [sortOrder, setSortOrder] = useState<string>('0');
  const [isActive, setIsActive] = useState<boolean>(true);

  const muatRekening = useCallback(async (isPullRefresh = false) => {
    if (isPullRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const respon = await tembakAPI('/api/pengaturan/rekening-bank.php', {
        action: 'get_all',
        include_inactive: true,
      });

      if (respon && respon.status === true && Array.isArray(respon.data)) {
        const listBersih: RekeningBankData[] = respon.data.map((item: any) => ({
          id: Number(item.id),
          bank_name: String(item.bank_name || ''),
          account_number: String(item.account_number || ''),
          account_holder: String(item.account_holder || ''),
          is_active: Boolean(item.is_active),
          sort_order: Number(item.sort_order ?? 0),
        }));
        setDaftarRekening(listBersih);
      } else {
        setDaftarRekening([]);
        if (respon?.message) {
          Toast.show({ type: 'error', text1: 'GAGAL MEMUAT', text2: respon.message });
        }
      }
    } catch (err: any) {
      console.error('Gagal memuat rekening bank:', err);
      Toast.show({
        type: 'error',
        text1: 'KESALAHAN KONEKSI',
        text2: 'Tidak dapat memuat data rekening bank.',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    muatRekening(false);
  }, [muatRekening]);

  const bukaModalTambah = () => {
    setModeEdit(false);
    setEditingId(null);
    setBankName('');
    setAccountNumber('');
    setAccountHolder('');
    setSortOrder(String(daftarRekening.length + 1));
    setIsActive(true);
    setModalFormVisible(true);
  };

  const bukaModalEdit = (item: RekeningBankData) => {
    setModeEdit(true);
    setEditingId(item.id);
    setBankName(item.bank_name);
    setAccountNumber(item.account_number);
    setAccountHolder(item.account_holder);
    setSortOrder(String(item.sort_order ?? 0));
    setIsActive(item.is_active);
    setModalFormVisible(true);
  };

  const handleSimpanRekening = async () => {
    const namaBank = bankName.trim().toUpperCase();
    const noRek = accountNumber.trim();
    const atasNama = accountHolder.trim().toUpperCase();
    const urutan = parseInt(sortOrder, 10);

    if (!namaBank || !noRek || !atasNama) {
      Alert.alert('Data Belum Lengkap', 'Nama bank, nomor rekening, dan atas nama wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        action: modeEdit ? 'update' : 'create',
        bank_name: namaBank,
        account_number: noRek,
        account_holder: atasNama,
        is_active: isActive,
        sort_order: Number.isNaN(urutan) ? 0 : urutan,
      };

      if (modeEdit && editingId !== null) {
        payload.id = editingId;
      }

      const respon = await tembakAPI('/api/pengaturan/rekening-bank.php', payload);

      if (respon && respon.status === true) {
        Toast.show({
          type: 'success',
          text1: 'BERHASIL',
          text2: respon.message || 'Data rekening bank tersimpan.',
        });
        setModalFormVisible(false);
        await muatRekening(false);
      } else {
        Alert.alert('Gagal Menyimpan', respon?.message || 'Terjadi kesalahan saat menyimpan data.');
      }
    } catch (err) {
      console.error('Gagal menyimpan rekening bank:', err);
      Alert.alert('Error', 'Gagal terhubung ke server.');
    } finally {
      setSaving(false);
    }
  };

  const handleHapusRekening = (item: RekeningBankData) => {
    Alert.alert(
      'Hapus Rekening Bank',
      `Hapus rekening ${item.bank_name} (${item.account_number}) a.n ${item.account_holder}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const respon = await tembakAPI('/api/pengaturan/rekening-bank.php', {
                action: 'delete',
                id: item.id,
              });

              if (respon && respon.status === true) {
                Toast.show({
                  type: 'success',
                  text1: 'TERHAPUS',
                  text2: respon.message || 'Rekening bank berhasil dihapus.',
                });
                await muatRekening(false);
              } else {
                Alert.alert('Gagal Menghapus', respon?.message || 'Tidak dapat menghapus rekening.');
              }
            } catch (err) {
              console.error('Gagal menghapus rekening:', err);
              Alert.alert('Error', 'Gagal terhubung ke server.');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => muatRekening(true)}
            colors={[colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topActionRow}>
          <Text style={[styles.infoText, { color: colors.textMuted }]}>
            Rekening aktif akan otomatis muncul di catatan pembayaran Nota PDF.
          </Text>
          <TouchableOpacity
            style={[styles.btnTambah, { backgroundColor: colors.primary }]}
            onPress={bukaModalTambah}
            activeOpacity={0.8}
          >
            <Plus size={16} color="#ffffff" style={{ marginRight: 5 }} />
            <Text style={styles.txtBtnTambah}>Tambah</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : daftarRekening.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <CreditCard size={34} color={colors.textMuted} style={{ marginBottom: 8 }} />
            <Text style={[styles.txtEmptyTitle, { color: colors.textMain }]}>
              Belum Ada Rekening Bank
            </Text>
            <Text style={[styles.txtEmptySub, { color: colors.textMuted }]}>
              Tekan tombol Tambah untuk memasukkan rekening tujuan transfer pada Nota PDF.
            </Text>
          </View>
        ) : (
          daftarRekening.map((item) => (
            <View
              key={item.id}
              style={[
                styles.rekCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  opacity: item.is_active ? 1 : 0.72,
                },
              ]}
            >
              <View style={styles.rekHeaderRow}>
                <View style={styles.bankBadgeWrap}>
                  <CreditCard size={16} color={colors.primary} />
                  <Text style={[styles.txtBankName, { color: colors.textMain }]}>
                    {item.bank_name}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: item.is_active
                        ? isDark
                          ? '#052e16'
                          : '#dcfce7'
                        : isDark
                        ? '#450a0a'
                        : '#fee2e2',
                    },
                  ]}
                >
                  {item.is_active ? (
                    <CheckCircle2 size={12} color="#16a34a" />
                  ) : (
                    <XCircle size={12} color="#dc2626" />
                  )}
                  <Text
                    style={[
                      styles.txtStatus,
                      { color: item.is_active ? '#16a34a' : '#dc2626' },
                    ]}
                  >
                    {item.is_active ? 'AKTIF' : 'NONAKTIF'}
                  </Text>
                </View>
              </View>

              <Text style={[styles.txtNoRek, { color: colors.primary }]}>
                {item.account_number}
              </Text>
              <Text style={[styles.txtAtasNama, { color: colors.textMain }]}>
                a.n {item.account_holder}
              </Text>
              <Text style={[styles.txtUrutan, { color: colors.textMuted }]}>
                Urutan tampil: {item.sort_order}
              </Text>

              <View style={[styles.cardFooterRow, { borderTopColor: colors.border }]}>
                <TouchableOpacity
                  style={[
                    styles.btnCardAction,
                    { backgroundColor: isDark ? '#1f2937' : '#f1f5f9' },
                  ]}
                  onPress={() => bukaModalEdit(item)}
                  activeOpacity={0.75}
                >
                  <Edit3 size={14} color={colors.textMain} style={{ marginRight: 5 }} />
                  <Text style={[styles.txtCardAction, { color: colors.textMain }]}>Edit</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.btnCardAction,
                    { backgroundColor: isDark ? '#450a0a' : '#fee2e2' },
                  ]}
                  onPress={() => handleHapusRekening(item)}
                  activeOpacity={0.75}
                >
                  <Trash2 size={14} color="#dc2626" style={{ marginRight: 5 }} />
                  <Text style={[styles.txtCardAction, { color: '#dc2626' }]}>Hapus</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <ModalUniversal
        visible={modalFormVisible}
        onClose={() => !saving && setModalFormVisible(false)}
        position="center"
        scrollable={true}
        headerContent={
          <Text style={[styles.modalTitle, { color: colors.textMain }]}>
            {modeEdit ? 'Edit Rekening Bank' : 'Tambah Rekening Bank'}
          </Text>
        }
        footerContent={
          <View style={styles.modalFooterRow}>
            <TouchableOpacity
              style={[styles.btnModalCancel, { backgroundColor: colors.border }]}
              onPress={() => setModalFormVisible(false)}
              disabled={saving}
            >
              <Text style={[styles.txtModalCancel, { color: colors.textMain }]}>Batal</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btnModalSave, { backgroundColor: colors.primary }]}
              onPress={handleSimpanRekening}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.txtModalSave}>Simpan</Text>
              )}
            </TouchableOpacity>
          </View>
        }
      >
        <View style={styles.formGroup}>
          <Text style={[styles.labelInput, { color: colors.textMain }]}>Nama Bank</Text>
          <TextInput
            style={[
              styles.inputField,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.textMain,
              },
            ]}
            placeholder="Contoh: BCA, BRI, Mandiri, SeaBank"
            placeholderTextColor={colors.textMuted}
            value={bankName}
            onChangeText={setBankName}
            autoCapitalize="characters"
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={[styles.labelInput, { color: colors.textMain }]}>Nomor Rekening</Text>
          <TextInput
            style={[
              styles.inputField,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.textMain,
              },
            ]}
            placeholder="Contoh: 1400714572"
            placeholderTextColor={colors.textMuted}
            value={accountNumber}
            onChangeText={setAccountNumber}
            keyboardType="default"
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={[styles.labelInput, { color: colors.textMain }]}>Atas Nama</Text>
          <TextInput
            style={[
              styles.inputField,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.textMain,
              },
            ]}
            placeholder="Nama pemilik rekening"
            placeholderTextColor={colors.textMuted}
            value={accountHolder}
            onChangeText={setAccountHolder}
            autoCapitalize="characters"
          />
        </View>

        <View style={styles.formGroup}>
          <Text style={[styles.labelInput, { color: colors.textMain }]}>Urutan Tampil</Text>
          <TextInput
            style={[
              styles.inputField,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
                color: colors.textMain,
              },
            ]}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            value={sortOrder}
            onChangeText={setSortOrder}
            keyboardType="number-pad"
          />
        </View>

        <View style={styles.switchRow}>
          <Text style={[styles.labelInput, { color: colors.textMain, marginBottom: 0 }]}>
            Tampilkan di Nota PDF (Aktif)
          </Text>
          <Switch
            value={isActive}
            onValueChange={setIsActive}
            thumbColor={isActive ? colors.primary : '#9ca3af'}
            trackColor={{ false: '#cbd5e1', true: colors.primary + '55' }}
          />
        </View>
      </ModalUniversal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 14, paddingBottom: 28, gap: 12 },

  topActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  btnTambah: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 8,
  },
  txtBtnTambah: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '700',
  },

  centerBox: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txtEmptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  txtEmptySub: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },

  rekCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 13,
  },
  rekHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  bankBadgeWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  txtBankName: {
    fontSize: 14,
    fontWeight: '800',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    gap: 4,
  },
  txtStatus: {
    fontSize: 10,
    fontWeight: '800',
  },
  txtNoRek: {
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  txtAtasNama: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  txtUrutan: {
    fontSize: 11,
    marginTop: 4,
  },

  cardFooterRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  btnCardAction: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 7,
  },
  txtCardAction: {
    fontSize: 12,
    fontWeight: '700',
  },

  modalTitle: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  formGroup: {
    marginBottom: 12,
  },
  labelInput: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 5,
  },
  inputField: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 13,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingVertical: 4,
  },
  modalFooterRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btnModalCancel: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txtModalCancel: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  btnModalSave: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txtModalSave: {
    color: '#ffffff',
    fontSize: 12.5,
    fontWeight: '700',
  },
});