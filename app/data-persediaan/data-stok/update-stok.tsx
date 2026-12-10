import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Platform } from 'react-native';
import { PlusCircle, MinusCircle, Edit3 } from 'lucide-react-native';

interface ColorsProps {
  primary: string;
  border: string;
  textMain: string;
  textMuted: string;
  background: string;
}

interface UpdateStokModalProps {
  visible: boolean;
  onClose: () => void;
  colors: ColorsProps;
  mode: 'tambah' | 'kurangi' | 'edit';
  produk: {
    id: number;
    name: string;
    code: string;
    stok_saat_ini: number;
    total_stok_masuk: number;
    total_stok_keluar: number;
  } | null;
  onSukses: () => void;
}

export default function UpdateStokModal({
  visible,
  onClose,
  colors,
  mode,
  produk,
  onSukses
}: UpdateStokModalProps) {
  const [loading, setLoading] = useState(false);
 const [tanggalStr, setTanggalStr] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [dateValue, setDateValue] = useState(new Date());
  
  // State Mode Tambah / Kurangi
  const [qtyInput, setQtyInput] = useState('');
  const [keterangan, setKeterangan] = useState('');

  // State Mode Edit
  const [stokMasuk, setStokMasuk] = useState('');
  const [stokKeluar, setStokKeluar] = useState('');

  // State Kontrol Seleksi Teks (Mencegah Bug Auto-Replace Berulang pada Android/iOS)
  const [selectionMasuk, setSelectionMasuk] = useState<{ start: number; end: number } | undefined>(undefined);
  const [selectionKeluar, setSelectionKeluar] = useState<{ start: number; end: number } | undefined>(undefined);

  // Ref Input Keyboard
  const inputQtyRef = useRef<TextInput>(null);
  const inputStokMasukRef = useRef<TextInput>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    if (visible && produk) {
      const today = new Date();
      setDateValue(today);
      setTanggalStr(`${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`);
      setQtyInput('');
      setKeterangan(mode === 'tambah' ? 'Tambah Stok' : mode === 'kurangi' ? 'Kurangi Stok' : 'Edit Stok');
      
      const initialMasuk = (produk.total_stok_masuk ?? 0).toString();
      const initialKeluar = (produk.total_stok_keluar ?? 0).toString();

      setStokMasuk(initialMasuk);
      setStokKeluar(initialKeluar);

      setSelectionMasuk({ start: 0, end: initialMasuk.length });
      setSelectionKeluar({ start: 0, end: initialKeluar.length });

      timer = setTimeout(() => {
        if (mode === 'edit') {
          inputStokMasukRef.current?.focus();
        } else {
          inputQtyRef.current?.focus();
        }
      }, 300);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [visible, produk, mode]);

  const handleDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
    }
    if (event.type === 'set' && selectedDate) {
      setDateValue(selectedDate);
      const year = selectedDate.getFullYear();
      const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const day = String(selectedDate.getDate()).padStart(2, '0');
      setTanggalStr(`${year}-${month}-${day}`);
    }
  };
  // Sanitisasi Input Angka
  const handleNumericInput = (
    text: string, 
    setter: (val: string) => void, 
    setSelection: (val: any) => void
  ) => {
    // Lepas blok teks begitu pengguna mulai mengetik angka pertama
    setSelection(undefined);
    
    // Hanya simpan karakter angka 0-9
    const cleanText = text.replace(/[^0-9]/g, '');
    setter(cleanText);
  };

  // Kalkulasi Otomatis Stok Saat Ini untuk Mode Edit
  const kalkulasiStokSaatIniEdit = () => {
    const masuk = parseInt(stokMasuk, 10) || 0;
    const keluar = parseInt(stokKeluar, 10) || 0;
    return masuk - keluar;
  };

  const handleSimpan = async () => {
    if (!produk) {
      Alert.alert('Error', 'Data produk tidak valid.');
      return;
    }

    if (mode === 'edit') {
      Alert.alert(
        'Konfirmasi Edit Stok',
        'Perubahan master stok tidak akan dicatat di menu riwayat stok. Yakin ingin memperbarui?',
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Ya, Simpan', onPress: eksekusiUpdateEdit }
        ]
      );
    } else {
      eksekusiUpdateMutasi();
    }
  };

  const eksekusiUpdateMutasi = async () => {
    const valQty = parseInt(qtyInput, 10) || 0;
    if (valQty <= 0) {
      Alert.alert('Peringatan', 'Jumlah stok yang diinput harus lebih dari 0.');
      return;
    }

    setLoading(true);

    const payload = {
      action: 'mutate_stock',
      product_id: produk?.id,
      qty: valQty,
      type: mode === 'tambah' ? 'Tambah Stok' : 'Kurangi Stok',
      description: keterangan.trim() || (mode === 'tambah' ? 'Tambah Stok' : 'Kurangi Stok'),
      custom_date: tanggalStr // 👈 Mengirimkan tanggal pilihan user ke backend
    };

    // 🔍 [LOG DEBUG 1] CEK PAYLOAD YANG DIKIRIM KE API
    console.log('=============== [DEBUG MUTASI STOK] ===============');
    console.log('1. Mode Request :', mode);
    console.log('2. Endpoint Target:', '/api/stok/data-stok.php');
    console.log('3. Payload JSON  :', JSON.stringify(payload, null, 2));

    try {
      const res = await tembakAPI('/api/stok/data-stok.php', payload);

      // 🔍 [LOG DEBUG 2] CEK RESPON YANG DITERIMA DARI API
      console.log('4. Respon API (Parsed):', JSON.stringify(res, null, 2));
      console.log('==================================================');

      if (res && res.status === true) {
        Alert.alert('Sukses', res.message || 'Stok berhasil diperbarui.');
        onSukses();
        onClose();
      } else {
        Alert.alert('Gagal Mutasi Stok', res?.message || 'Gagal mengubah stok.');
      }
    } catch (e: any) {
      // 🔍 [LOG DEBUG 3] CEK ERROR KETIKA BENTROK/CRASH
      console.error('❌ [ERROR API RESPONS]');
      console.error('Error Object:', e);
      if (e?.response) {
        console.error('Status Code :', e.response.status);
        console.error('Data Mentah  :', e.response.data); // <--- Di sini akan kelihatan teks HTML error PHP-nya jika server crash!
      }
      console.log('==================================================');

      const errorMsg = e?.response?.data?.message || e?.message || 'Koneksi terputus / Timeout.';
      Alert.alert('Error Server', `Terjadi kesalahan sistem: ${errorMsg}`);
    } finally {
      setLoading(false);
    }
  };
  
  const eksekusiUpdateEdit = async () => {
    setLoading(true);

    const payload = {
      action: 'update_stok_detail',
      product_id: produk?.id,
      stok_masuk: parseInt(stokMasuk, 10) || 0,
      stok_keluar: parseInt(stokKeluar, 10) || 0
    };

    try {
      const res = await tembakAPI('/api/stok/data-stok.php', payload);

      if (res && res.status === true) {
        Alert.alert('Sukses', res.message || 'Detail master stok berhasil diperbarui.');
        onSukses();
        onClose();
      } else {
        Alert.alert('Gagal Edit Stok', res?.message || 'Gagal mengubah detail stok.');
      }
    } catch (e: any) {
      const errorMsg = e?.response?.data?.message || e?.message || 'Koneksi terputus / Timeout.';
      Alert.alert('Error Server', `Terjadi kesalahan sistem: ${errorMsg}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="center"
      headerContent={
        <View style={styles.headerContainer}>
          {mode === 'tambah' && <PlusCircle size={18} color="#16a34a" style={styles.iconHeader} />}
          {mode === 'kurangi' && <MinusCircle size={18} color="#dc2626" style={styles.iconHeader} />}
          {mode === 'edit' && <Edit3 size={18} color={colors.primary} style={styles.iconHeader} />}
          <Text style={[styles.titleHeader, { color: colors.textMain }]}>
            {mode === 'tambah' ? 'FORM TAMBAH STOK' : mode === 'kurangi' ? 'FORM KURANGI STOK' : 'FORM EDIT STOK'}
          </Text>
        </View>
      }
      footerContent={
        <View style={styles.footerContainer}>
          <TouchableOpacity 
            style={[styles.btnAction, { backgroundColor: colors.border }]} 
            onPress={onClose} 
            disabled={loading}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMain }}>BATAL</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.btnAction, { backgroundColor: colors.primary }]} 
            onPress={handleSimpan} 
            disabled={loading}
          >
            {loading ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.txtBtnAction}>SIMPAN</Text>}
          </TouchableOpacity>
        </View>
      }
    >
      <View style={styles.bodyContainer}>
        <View style={[styles.cardInfo, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: colors.textMain }}>{produk?.name?.toUpperCase()}</Text>
          <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 2 }}>Kode: {produk?.code || '-'}</Text>
        </View>

        {mode !== 'edit' ? (
          <>
            <View>
              <Text style={styles.label}>Tanggal Mutasi Stok</Text>
              <TouchableOpacity 
                style={[styles.input, { justifyContent: 'center', borderColor: colors.border, backgroundColor: colors.background }]} 
                onPress={() => setShowDatePicker(true)}
              >
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMain }}>
                  {tanggalStr || 'Pilih Tanggal'}
                </Text>
              </TouchableOpacity>
            </View>

            {showDatePicker && (
              <DateTimePicker
                value={dateValue}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleDateChange}
              />
            )}

            <View>
              <Text style={styles.label}>Nilai Stok ({mode === 'tambah' ? '+' : '-'})</Text>
              <TextInput 
                ref={inputQtyRef}
                style={[styles.input, { color: colors.textMain, borderColor: colors.primary, backgroundColor: colors.background }]} 
                keyboardType="numeric" 
                placeholder="Masukkan jumlah stok..." 
                value={qtyInput} 
                onChangeText={(text) => handleNumericInput(text, setQtyInput, () => {})} 
              />
            </View>

            <View>
              <Text style={styles.label}>Keterangan Type</Text>
              <TextInput 
                style={[styles.input, { color: colors.textMain, borderColor: colors.border, backgroundColor: colors.background }]} 
                value={keterangan} 
                onChangeText={setKeterangan} 
              />
            </View>
          </>
        ) : (
          <>
            <View>
              <Text style={styles.label}>Stok Masuk (Bisa Diisi)</Text>
              <TextInput 
                ref={inputStokMasukRef}
                style={[styles.input, { color: '#16a34a', borderColor: '#16a34a', backgroundColor: colors.background }]} 
                keyboardType="numeric" 
                value={stokMasuk} 
                selection={selectionMasuk}
                onSelectionChange={(e) => setSelectionMasuk(e.nativeEvent.selection)}
                onChangeText={(text) => handleNumericInput(text, setStokMasuk, setSelectionMasuk)}
              />
            </View>

            <View>
              <Text style={styles.label}>Stok Keluar (Bisa Diisi)</Text>
              <TextInput 
                style={[styles.input, { color: '#dc2626', borderColor: '#dc2626', backgroundColor: colors.background }]} 
                keyboardType="numeric" 
                value={stokKeluar} 
                selection={selectionKeluar}
                onSelectionChange={(e) => setSelectionKeluar(e.nativeEvent.selection)}
                onChangeText={(text) => handleNumericInput(text, setStokKeluar, setSelectionKeluar)}
              />
            </View>

            <View>
              <Text style={styles.label}>Stok Saat Ini (Otomatis Kalkulasi)</Text>
              <TextInput 
                style={[styles.input, { color: colors.textMain, borderColor: colors.border, backgroundColor: colors.border + '40', fontWeight: '800' }]} 
                value={kalkulasiStokSaatIniEdit().toString()} 
                editable={false} 
              />
            </View>
          </>
        )}
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  headerContainer: { flexDirection: 'row', alignItems: 'center' },
  iconHeader: { marginRight: 6 },
  footerContainer: { flexDirection: 'row', gap: 10 },
  bodyContainer: { width: '100%', gap: 10 },
  titleHeader: { fontSize: 12, fontWeight: '800' },
  cardInfo: { padding: 10, borderRadius: 6, borderWidth: 1 },
  label: { fontSize: 10, fontWeight: '700', color: '#6b7280', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, fontWeight: '600' },
  btnAction: { flex: 1, paddingVertical: 10, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  txtBtnAction: { color: '#ffffff', fontSize: 11, fontWeight: '700' }
});