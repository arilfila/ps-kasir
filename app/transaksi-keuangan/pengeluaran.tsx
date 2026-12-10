// app/transaksi-keuangan/pengeluaran.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { View, Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import Toast from 'react-native-toast-message';
import { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import ModalTransaksiKas, { CashboxItem } from '../../src/components/ModalTransaksiKas';
import { tembakAPI } from '../../src/services/api';

const formatRibuan = (angkaNumOrStr: number | string) => {
  const stringAngka = String(angkaNumOrStr).replace(/\D/g, '');
  if (!stringAngka) return '';
  return parseInt(stringAngka, 10).toLocaleString('id-ID');
};

const keAngkaMurni = (formattedStr: string) => {
  return parseInt(formattedStr.replace(/\D/g, ''), 10) || 0;
};

const formatTanggalString = (dateObj: Date): string => {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
};

const parseTanggalString = (strDate: string): Date => {
  const parts = strDate.split('-');
  if (parts.length === 3) {
    return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
  }
  return new Date();
};

export default function PengeluaranScreen() {
  const router = useRouter();
  const [modalVisible, setModalVisible] = useState(true);

  const [nominalStr, setNominalStr] = useState('');
  const [keterangan, setKeterangan] = useState('Pengeluaran');
  const [tanggal, setTanggal] = useState(formatTanggalString(new Date()));
  const [listCashbox, setListCashbox] = useState<CashboxItem[]>([]);
  const [selectedCashbox, setSelectedCashbox] = useState<CashboxItem | null>(null);
  const [isDropdownCashboxOpen, setIsDropdownCashboxOpen] = useState(false);

  const [loadingCashbox, setLoadingCashbox] = useState(false);
  const [loadingSimpan, setLoadingSimpan] = useState(false);

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerVal, setDatePickerVal] = useState(new Date());

  // 1. Ambil Cashbox
  const ambilCashbox = useCallback(async () => {
    setLoadingCashbox(true);
    try {
      const res = await tembakAPI('/api/transaksi-keuangan/catat-kas.php', { action: 'get_cashboxes' });
      if (res && res.status === true && Array.isArray(res.cashboxes)) {
        setListCashbox(res.cashboxes);
        if (res.cashboxes.length > 0) {
          setSelectedCashbox(res.cashboxes[0]);
        }
      }
    } catch (e) {
      console.error('Gagal mengambil cashbox:', e);
    } finally {
      setLoadingCashbox(false);
    }
  }, []);

  useEffect(() => {
    ambilCashbox();
  }, [ambilCashbox]);

  const handleTutup = () => {
    setModalVisible(false);
    router.back();
  };

  // 2. Simpan Transaksi Pengeluaran
  const handleSimpanPengeluaran = async () => {
    Keyboard.dismiss();
    const nominal = keAngkaMurni(nominalStr);

    if (nominal <= 0) {
      Toast.show({
        type: 'error',
        text1: 'Validasi Gagal',
        text2: 'Nominal pengeluaran harus lebih dari 0.',
        position: 'top'
      });
      return;
    }

    if (!selectedCashbox) {
      Toast.show({
        type: 'error',
        text1: 'Validasi Gagal',
        text2: 'Pilih akun kas / cashbox terlebih dahulu.',
        position: 'top'
      });
      return;
    }

    setLoadingSimpan(true);
    try {
      const payload = {
        action: 'simpan_kas',
        tipe: 'out',
        nominal: nominal,
        cashbox_id: selectedCashbox.id,
        tanggal: tanggal,
        keterangan: keterangan.trim() || 'Pengeluaran'
      };

      const res = await tembakAPI('/api/transaksi-keuangan/catat-kas.php', payload);

      if (res && res.status === true) {
        handleTutup();
        Toast.show({
          type: 'success',
          text1: 'Pengeluaran Berhasil',
          text2: `${nominal.toLocaleString('id-ID')} keluar dari ${selectedCashbox.name}`,
          position: 'top'
        });
      } else {
        Toast.show({
          type: 'error',
          text1: 'Gagal Menyimpan',
          text2: res?.message || 'Terjadi kesalahan sistem.',
          position: 'top'
        });
      }
    } catch (e) {
      Toast.show({
        type: 'error',
        text1: 'Error Koneksi',
        text2: 'Gagal menghubungi server.',
        position: 'top'
      });
    } finally {
      setLoadingSimpan(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <ModalTransaksiKas
        visible={modalVisible}
        tipe="out"
        loadingSimpan={loadingSimpan}
        loadingCashbox={loadingCashbox}
        nominalStr={nominalStr}
        keterangan={keterangan}
        tanggal={tanggal}
        listCashbox={listCashbox}
        selectedCashbox={selectedCashbox}
        isDropdownCashboxOpen={isDropdownCashboxOpen}
        showDatePicker={showDatePicker}
        datePickerVal={datePickerVal}
        onClose={handleTutup}
        onSimpan={handleSimpanPengeluaran}
        onChangeNominal={(text) => setNominalStr(formatRibuan(text))}
        onChangeKeterangan={setKeterangan}
        onToggleDropdownCashbox={() => setIsDropdownCashboxOpen(!isDropdownCashboxOpen)}
        onSelectCashbox={(item) => {
          setSelectedCashbox(item);
          setIsDropdownCashboxOpen(false);
        }}
        onOpenDatePicker={() => {
          setDatePickerVal(parseTanggalString(tanggal));
          setShowDatePicker(true);
        }}
        onChangeDate={(e: DateTimePickerEvent, d?: Date) => {
          setShowDatePicker(false);
          if (e.type === 'set' && d) setTanggal(formatTanggalString(d));
        }}
      />
    </View>
  );
}