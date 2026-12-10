// app/data-produk/produk-paket/ModalFormPaket.tsx
// Panel form (bukan Modal) agar bisa tampil di atas editor komponen tanpa modal bersarang.
// Tombol simpan hanya memperbarui draft di layar. Penyimpanan ke server dilakukan di editor.
import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ScrollView, Platform, KeyboardAvoidingView } from 'react-native';
import { ChevronRight, X } from 'lucide-react-native';
import ModalKategori from '../ModalKategori';

interface ModalFormPaketProps {
  visible: boolean;
  onClose: () => void;
  mode: 'add' | 'update';
  paketTerpilih: any | null;
  colors: any;
  onSukses: (meta: any) => void;
}

export default function ModalFormPaket({
  visible,
  onClose,
  mode,
  paketTerpilih,
  colors,
  onSukses
}: ModalFormPaketProps) {
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('paket');
  const [sellingPrice, setSellingPrice] = useState('');
  const [description, setDescription] = useState('');
  const [showInSales, setShowInSales] = useState(true);
  const [showInPurchases, setShowInPurchases] = useState(true);
  const [modalKategoriVisible, setModalKategoriVisible] = useState(false);
  const [errorFields, setErrorFields] = useState<{ code?: string; name?: string; sellingPrice?: string }>({});

  const formatHargaInput = (text: string) => {
    let cleaned = text.replace(/[^0-9,]/g, '');
    const parts = cleaned.split(',');
    if (parts.length > 2) {
      cleaned = parts[0] + ',' + parts.slice(1).join('');
    }
    const integerPart = parts[0];
    const decimalPart = parts.length > 1 ? ',' + parts[1] : '';
    if (!integerPart) return decimalPart;
    const formattedInteger = parseInt(integerPart, 10).toLocaleString('id-ID');
    return formattedInteger + decimalPart;
  };

  const parseHargaFloat = (formattedStr: string) => {
    if (!formattedStr) return 0;
    const normalized = formattedStr.replace(/\./g, '').replace(',', '.');
    return parseFloat(normalized) || 0;
  };

  // Isi form dari draft paket yang sedang dikerjakan (edit, atau kembali dari editor)
  useEffect(() => {
    if (!visible) return;
    setErrorFields({});
    setModalKategoriVisible(false);

    if (paketTerpilih) {
      setCategoryId(paketTerpilih.category_id ? Number(paketTerpilih.category_id) : null);
      setCategoryName(paketTerpilih.category_name || '');
      setCode(String(paketTerpilih.code || '').toUpperCase());
      setName(String(paketTerpilih.name || '').toUpperCase());
      setUnit(String(paketTerpilih.unit || 'paket'));
      const rawSell = paketTerpilih.selling_price
  ? String(paketTerpilih.selling_price).replace('.', ',')
  : '';
      setSellingPrice(formatHargaInput(rawSell));
      setDescription(paketTerpilih.description || '');
      setShowInSales(paketTerpilih.show_in_sales !== false);
      setShowInPurchases(paketTerpilih.show_in_purchases !== false);
    } else {
      setCategoryId(null);
      setCategoryName('');
      setCode('');
      setName('');
      setUnit('paket');
      setSellingPrice('');
      setDescription('');
      setShowInSales(true);
      setShowInPurchases(true);
    }
  }, [visible, mode, paketTerpilih]);

  const handleSubmit = () => {
    const errors: typeof errorFields = {};
    const jualNumeric = parseHargaFloat(sellingPrice);

    if (!name.trim()) errors.name = 'Nama paket wajib diisi!';
    if (!code.trim()) errors.code = 'Kode barcode / SKU wajib diisi!';
    if (Object.keys(errors).length > 0) {
      setErrorFields(errors);
      return;
    }

    onSukses({
      id: paketTerpilih?.id ?? null,
      category_id: categoryId,
      category_name: categoryName,
      code: code.trim(),
      name: name.trim(),
      unit: unit.trim() || 'paket',
      selling_price: jualNumeric,
      description: description.trim() || null,
      show_in_sales: showInSales,
      show_in_purchases: showInPurchases,
    });
  };

  if (!visible) return null;

  return (
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />

      <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.sheetHeader}>
          <Text style={[styles.modalHeaderTitle, { color: colors.textMain }]}>
            {paketTerpilih?.id ? '✏️ EDIT DATA PRODUK PAKET' : '🎁 BUAT PRODUK PAKET BARU'}
          </Text>
          <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
            <X size={20} color={colors.textMain} />
          </TouchableOpacity>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={{ flexShrink: 1 }}>
          <Text style={[styles.labelInput, { color: colors.textMain, marginTop: 0 }]}>Kategori Paket (Opsional)</Text>
          <TouchableOpacity
            style={[styles.selectorTrigger, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={() => setModalKategoriVisible(true)}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: categoryId ? colors.textMain : colors.textMuted }}>
              {categoryId ? categoryName.toUpperCase() : '-- TANPA KATEGORI (PAKET UMUM) --'}
            </Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </TouchableOpacity>

          <Text style={[styles.labelInput, { color: colors.textMain }]}>Nama Paket *</Text>
          <TextInput
            style={[styles.textInputStyle, { backgroundColor: colors.background, color: colors.textMain, borderColor: errorFields.name ? '#ef4444' : colors.border }]}
            value={name}
            onChangeText={(text) => { setName(text.toUpperCase()); if (errorFields.name) setErrorFields(prev => ({ ...prev, name: undefined })); }}
            autoCapitalize="characters"
            placeholder="CONTOH: PAKET USAHA LENGKAP"
            placeholderTextColor={colors.textMuted}
          />
          {errorFields.name && <Text style={styles.errorTextInline}>{errorFields.name}</Text>}

          <Text style={[styles.labelInput, { color: colors.textMain }]}>Kode Barcode / SKU *</Text>
          <TextInput
            style={[styles.textInputStyle, styles.barcodeFont, { backgroundColor: colors.background, color: colors.textMain, borderColor: errorFields.code ? '#ef4444' : colors.border }]}
            value={code}
            onChangeText={(text) => { setCode(text.toUpperCase()); if (errorFields.code) setErrorFields(prev => ({ ...prev, code: undefined })); }}
            autoCapitalize="characters"
            placeholder="PKT001"
            placeholderTextColor={colors.textMuted}
          />
          {errorFields.code && <Text style={styles.errorTextInline}>{errorFields.code}</Text>}

          <Text style={[styles.labelInput, { color: colors.textMain }]}>Satuan (Unit)</Text>
          <TextInput style={[styles.textInputStyle, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border }]} value={unit} onChangeText={setUnit} placeholder="paket, set..." placeholderTextColor={colors.textMuted} />

          <Text style={[styles.labelInput, { color: colors.textMain }]}>Harga Jual Paket *</Text>
          <TextInput
            style={[styles.textInputStyle, styles.priceInputText, { backgroundColor: colors.background, color: colors.textMain, borderColor: errorFields.sellingPrice ? '#ef4444' : colors.border }]}
            value={sellingPrice}
            onChangeText={(text) => { setSellingPrice(formatHargaInput(text)); if (errorFields.sellingPrice) setErrorFields(prev => ({ ...prev, sellingPrice: undefined })); }}
            keyboardType="decimal-pad"
            placeholder="0,00"
            placeholderTextColor={colors.textMuted}
          />
          {errorFields.sellingPrice && <Text style={styles.errorTextInline}>{errorFields.sellingPrice}</Text>}

          <Text style={[styles.labelInput, { color: colors.textMain }]}>Keterangan Tambahan</Text>
          <TextInput style={[styles.textInputStyle, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border, height: 50, textAlignVertical: 'top' }]} value={description} onChangeText={setDescription} multiline={true} placeholder="Deskripsi paket..." placeholderTextColor={colors.textMuted} />

          <Text style={[styles.labelInput, { color: colors.textMain, marginTop: 14 }]}>Kontrol Visibilitas Transaksi</Text>
          <View style={styles.switchRowContainer}>
            <View style={[styles.newSwitchRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.newSwitchLabel, { color: colors.textMain }]}>TAMPIL DI PENJUALAN</Text>
              <View style={styles.switchActionWrapper}>
                <View style={[styles.badgeStatus, showInSales ? styles.badgeOn : styles.badgeOff]}>
                  <Text style={[styles.txtBadgeStatus, { color: showInSales ? '#16a34a' : '#ef4444' }]}>{showInSales ? 'ON' : 'OFF'}</Text>
                </View>
                <TouchableOpacity style={[styles.switchTrack, { backgroundColor: showInSales ? colors.primary : '#cbd5e1' }]} onPress={() => setShowInSales(!showInSales)} activeOpacity={0.8}>
                  <View style={[styles.switchThumb, showInSales ? styles.thumbOn : styles.thumbOff]} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={[styles.newSwitchRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.newSwitchLabel, { color: colors.textMain }]}>TAMPIL DI PEMBELIAN</Text>
              <View style={styles.switchActionWrapper}>
                <View style={[styles.badgeStatus, showInPurchases ? styles.badgeOn : styles.badgeOff]}>
                  <Text style={[styles.txtBadgeStatus, { color: showInPurchases ? '#16a34a' : '#ef4444' }]}>{showInPurchases ? 'ON' : 'OFF'}</Text>
                </View>
                <TouchableOpacity style={[styles.switchTrack, { backgroundColor: showInPurchases ? colors.primary : '#cbd5e1' }]} onPress={() => setShowInPurchases(!showInPurchases)} activeOpacity={0.8}>
                  <View style={[styles.switchThumb, showInPurchases ? styles.thumbOn : styles.thumbOff]} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </ScrollView>

        <View style={styles.sheetFooter}>
          <TouchableOpacity style={[styles.btnSimpanUtama, { backgroundColor: colors.primary }]} onPress={handleSubmit}>
            <Text style={styles.btnSimpanUtamaText}>SIMPAN DATA PAKET</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ModalKategori
        visible={modalKategoriVisible}
        onClose={() => setModalKategoriVisible(false)}
        colors={colors}
        currentId={categoryId}
        onPilihKategori={(id, name) => {
          setCategoryId(id);
          setCategoryName(name);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', alignItems: 'center', padding: 16, zIndex: 100, elevation: 100 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { width: '100%', maxWidth: 480, maxHeight: '90%', borderRadius: 16, borderWidth: 1, padding: 16 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sheetFooter: { paddingTop: 12 },
  modalHeaderTitle: { fontSize: 14, fontWeight: '900', marginTop: 2 },
  labelInput: { fontSize: 11, fontWeight: '800', marginBottom: 6, marginTop: 10 },
  textInputStyle: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, fontWeight: '600' },
  selectorTrigger: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barcodeFont: { fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace', letterSpacing: 1, fontWeight: 'bold' },
  priceInputText: { fontSize: 14, fontWeight: '700', letterSpacing: 0.5 },
  btnSimpanUtama: { width: '100%', paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
  btnSimpanUtamaText: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
  errorTextInline: { color: '#ef4444', fontSize: 11, fontWeight: '700', marginTop: 4, paddingLeft: 2 },
  switchRowContainer: { marginTop: 4, gap: 6 },
  newSwitchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  newSwitchLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },
  switchActionWrapper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badgeStatus: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  badgeOn: { backgroundColor: '#dcfce7', borderColor: '#86efac', shadowColor: '#22c55e', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.45, shadowRadius: 4, elevation: 3 },
  badgeOff: { backgroundColor: '#fee2e2', borderColor: '#fca5a5', shadowColor: '#ef4444', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.45, shadowRadius: 4, elevation: 3 },
  txtBadgeStatus: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  switchTrack: { width: 44, height: 24, borderRadius: 12, padding: 2, justifyContent: 'center' },
  switchThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 2, elevation: 2 },
  thumbOn: { alignSelf: 'flex-end' },
  thumbOff: { alignSelf: 'flex-start' }
});