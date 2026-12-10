// app/transaksi-produk/pembelian/tambah-produk.tsx
import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, Platform } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';
import { ChevronRight } from 'lucide-react-native';
import ModalKategori from '../penjualan/ModalKategori';

interface ModalFormProps {
  visible: boolean;
  onClose: () => void;
  mode: 'add' | 'update';
  produkTerpilih: any | null;
  colors: any;
  onSukses: (responData?: any) => void;
}

export default function ModalFormProduk({
  visible,
  onClose,
  mode,
  produkTerpilih,
  colors,
  onSukses
}: ModalFormProps) {
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [basePrice, setBasePrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [description, setDescription] = useState('');
  
  const [showInSales, setShowInSales] = useState(true);
  const [showInPurchases, setShowInPurchases] = useState(true);
  
  const [loadingProses, setLoadingProses] = useState(false);
  const [modalKategoriVisible, setModalKategoriVisible] = useState(false);

  const [errorFields, setErrorFields] = useState<{
    categoryId?: string;
    code?: string;
    name?: string;
    basePrice?: string;
    sellingPrice?: string;
    global?: string;
  }>({});

  // 🔍 FORMATTER HARGA DENGAN PEMISAH RIBUAN TITIK DAN KOMA DESIMAL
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

  useEffect(() => {
    if (visible) {
      setErrorFields({});
      setModalKategoriVisible(false);

      if (mode === 'update' && produkTerpilih) {
        setCategoryId(produkTerpilih.category_id ? Number(produkTerpilih.category_id) : null);
        setCategoryName(produkTerpilih.category_name || '');
        setCode(produkTerpilih.code ? produkTerpilih.code.toUpperCase() : '');
        setName(produkTerpilih.name ? produkTerpilih.name.toUpperCase() : '');
        setUnit(produkTerpilih.unit || 'pcs');
        
        const rawBase = produkTerpilih.base_price !== undefined && produkTerpilih.base_price !== null 
          ? produkTerpilih.base_price.toString().replace('.', ',') 
          : '';
        setBasePrice(formatHargaInput(rawBase));

        const rawSell = produkTerpilih.selling_price !== undefined && produkTerpilih.selling_price !== null 
          ? produkTerpilih.selling_price.toString().replace('.', ',') 
          : '';
        setSellingPrice(formatHargaInput(rawSell));

        setDescription(produkTerpilih.description || '');
        setShowInSales(produkTerpilih.show_in_sales !== undefined ? Boolean(produkTerpilih.show_in_sales) : true);
        setShowInPurchases(produkTerpilih.show_in_purchases !== undefined ? Boolean(produkTerpilih.show_in_purchases) : true);
      } else {
        setCategoryId(null);
        setCategoryName('');
        setCode('');
        setName('');
        setUnit('pcs');
        setBasePrice('');
        setSellingPrice('');
        setDescription('');
        setShowInSales(true);
        setShowInPurchases(true);
      }
    }
  }, [visible, mode, produkTerpilih]);

  const handleSubmit = async () => {
    const errors: typeof errorFields = {};
    setErrorFields({});

    const modalNumeric = parseHargaFloat(basePrice);
    const jualNumeric = parseHargaFloat(sellingPrice);

    if (!categoryId) errors.categoryId = 'Harap pilih kategori produk!';
    if (!name.trim()) errors.name = 'Nama produk wajib diisi!';
    if (!code.trim()) errors.code = 'Kode barcode wajib diisi!';
    if (!basePrice) errors.basePrice = 'Harga modal wajib diisi!';
    if (!sellingPrice) errors.sellingPrice = 'Harga jual wajib diisi!';

    if (Object.keys(errors).length > 0) {
      setErrorFields(errors);
      return;
    }

    if (jualNumeric < modalNumeric) {
      errors.sellingPrice = 'Harga jual invalid! Harus lebih besar dari harga modal.';
      setErrorFields(errors);
      return;
    }

    setLoadingProses(true);
    try {
      const payload = {
        action: mode,
        id: mode === 'update' ? produkTerpilih?.id : undefined,
        category_id: categoryId, 
        code: code.trim(),
        name: name.trim(),
        unit: unit.trim(),
        base_price: modalNumeric,
        selling_price: jualNumeric,
        description: description.trim() || null,
        stock: mode === 'update' ? produkTerpilih?.stock : 0,
        show_in_sales: showInSales,
        show_in_purchases: showInPurchases
      };

      const respon = await tembakAPI('/api/produk/update-produk.php', payload);
      if (respon && respon.status === true) {
        onClose(); 
        if (mode === 'add') {
          onSukses({
            id: respon.data?.id || Math.floor(1000 + Math.random() * 9000), 
            category_id: categoryId, 
            code: code.trim().toUpperCase(),
            name: name.trim().toUpperCase(),
            unit: unit.trim(),
            base_price: modalNumeric,
            selling_price: jualNumeric,
            description: description.trim(),
            stock: 0,
            show_in_sales: showInSales,
            show_in_purchases: showInPurchases
          });
        } else {
          onSukses(null);
        }
      } else {
        setErrorFields({ global: respon?.message || 'Terjadi kesalahan sistem server.' });
      }
    } catch (error) {
      setErrorFields({ global: 'Gagal memproses data produk ke server VPS.' });
    } finally {
      setLoadingProses(false);
    }
  };

  return (
    <>
      <ModalUniversal
        visible={visible}
        onClose={onClose}
        position="top"
        scrollable={true}
        headerContent={
          <Text style={[styles.modalHeaderTitle, { color: colors.textMain }]}>
            {mode === 'add' ? '📦 TAMBAH PRODUK BARU' : '📝 EDIT DATA PRODUK'}
          </Text>
        }
        footerContent={
          <View style={{ width: '100%' }}>
            {errorFields.global && <Text style={styles.errorTextGlobal}>{errorFields.global}</Text>}
            <TouchableOpacity style={[styles.btnSimpanUtama, { backgroundColor: colors.primary }]} onPress={handleSubmit} disabled={loadingProses}>
              {loadingProses ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.btnSimpanUtamaText}>LANJUTKAN PROSES</Text>}
            </TouchableOpacity>
          </View>
        }
      >
        <View style={styles.formContainer}>
          
          {/* KATEGORI */}
          <Text style={[styles.labelInput, { color: colors.textMain, marginTop: 0 }]}>Kategori Produk *</Text>
          <TouchableOpacity
            style={[styles.selectorTrigger, { backgroundColor: colors.background, borderColor: errorFields.categoryId ? '#ef4444' : colors.border }]}
            onPress={() => {
              setModalKategoriVisible(true);
              if (errorFields.categoryId) setErrorFields(prev => ({ ...prev, categoryId: undefined }));
            }}
          >
            <Text style={{ fontSize: 13, fontWeight: '700', color: categoryId ? colors.textMain : colors.textMuted }}>
              {categoryId ? categoryName.toUpperCase() : '-- TEKAN UNTUK PILIH KATEGORI --'}
            </Text>
            <ChevronRight size={16} color={colors.textMuted} />
          </TouchableOpacity>
          {errorFields.categoryId && <Text style={styles.errorTextInline}>{errorFields.categoryId}</Text>}

          {/* NAMA LENGKAP */}
          <Text style={[styles.labelInput, { color: colors.textMain }]}>Nama Lengkap Produk *</Text>
          <TextInput 
            style={[styles.textInputStyle, { backgroundColor: colors.background, color: colors.textMain, borderColor: errorFields.name ? '#ef4444' : colors.border }]} 
            value={name} 
            onChangeText={(text) => {
              setName(text.toUpperCase());
              if (errorFields.name) setErrorFields(prev => ({ ...prev, name: undefined }));
            }} 
            autoCapitalize="characters" 
            placeholder="" 
            placeholderTextColor={colors.textMuted} 
          />
          {errorFields.name && <Text style={styles.errorTextInline}>{errorFields.name}</Text>}

          {/* KODE BARCODE */}
          <Text style={[styles.labelInput, { color: colors.textMain }]}>Kode Barcode *</Text>
          <TextInput 
            style={[styles.textInputStyle, styles.barcodeFont, { backgroundColor: colors.background, color: colors.textMain, borderColor: errorFields.code ? '#ef4444' : colors.border }]} 
            value={code} 
            onChangeText={(text) => {
              setCode(text.toUpperCase());
              if (errorFields.code) setErrorFields(prev => ({ ...prev, code: undefined }));
            }} 
            autoCapitalize="characters" 
            placeholder="BRG001" 
            placeholderTextColor={colors.textMuted} 
          />
          {errorFields.code && <Text style={styles.errorTextInline}>{errorFields.code}</Text>}

          {/* SATUAN */}
          <Text style={[styles.labelInput, { color: colors.textMain }]}>Satuan (Unit)</Text>
          <TextInput style={[styles.textInputStyle, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border }]} value={unit} onChangeText={setUnit} placeholder="pcs, box, ltr..." placeholderTextColor={colors.textMuted} />

          {/* HARGA MODAL (Mendukung Koma) */}
          <Text style={[styles.labelInput, { color: colors.textMain }]}>Harga Modal *</Text>
          <TextInput 
            style={[styles.textInputStyle, styles.priceInputText, { backgroundColor: colors.background, color: colors.textMain, borderColor: errorFields.basePrice ? '#ef4444' : colors.border }]} 
            value={basePrice} 
            onChangeText={(text) => {
              setBasePrice(formatHargaInput(text));
              if (errorFields.basePrice) setErrorFields(prev => ({ ...prev, basePrice: undefined }));
            }} 
            keyboardType="decimal-pad" 
            placeholder="0,00" 
            placeholderTextColor={colors.textMuted} 
          />
          {errorFields.basePrice && <Text style={styles.errorTextInline}>{errorFields.basePrice}</Text>}

          {/* HARGA JUAL (Mendukung Koma) */}
          <Text style={[styles.labelInput, { color: colors.textMain }]}>Harga Jual Kasir *</Text>
          <TextInput 
            style={[styles.textInputStyle, styles.priceInputText, { backgroundColor: colors.background, color: colors.textMain, borderColor: errorFields.sellingPrice ? '#ef4444' : colors.border }]} 
            value={sellingPrice} 
            onChangeText={(text) => {
              setSellingPrice(formatHargaInput(text));
              if (errorFields.sellingPrice) setErrorFields(prev => ({ ...prev, sellingPrice: undefined }));
            }} 
            keyboardType="decimal-pad" 
            placeholder="0,00" 
            placeholderTextColor={colors.textMuted} 
          />
          {errorFields.sellingPrice && <Text style={styles.errorTextInline}>{errorFields.sellingPrice}</Text>}

          {/* KETERANGAN TAMBAHAN */}
          <Text style={[styles.labelInput, { color: colors.textMain }]}>Keterangan Tambahan</Text>
          <TextInput style={[styles.textInputStyle, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border, height: 50, textAlignVertical: 'top' }]} value={description} onChangeText={setDescription} multiline={true} placeholder="Deskripsi produk singkat..." placeholderTextColor={colors.textMuted} />

          {/* KONTROL VISIBILITAS */}
          <Text style={[styles.labelInput, { color: colors.textMain, marginTop: 14 }]}>Kontrol Visibilitas Transaksi</Text>
          <View style={styles.switchRowContainer}>
            <View style={[styles.newSwitchRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.newSwitchLabel, { color: colors.textMain }]}>TAMPIL DI PENJUALAN</Text>
              <TouchableOpacity 
                style={[styles.switchTrack, { backgroundColor: showInSales ? colors.primary : '#cbd5e1' }]}
                onPress={() => setShowInSales(!showInSales)}
                activeOpacity={0.8}
              >
                <View style={[styles.switchThumb, showInSales ? styles.thumbOn : styles.thumbOff]} />
              </TouchableOpacity>
            </View>

            <View style={[styles.newSwitchRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.newSwitchLabel, { color: colors.textMain }]}>TAMPIL DI PEMBELIAN</Text>
              <TouchableOpacity 
                style={[styles.switchTrack, { backgroundColor: showInPurchases ? colors.primary : '#cbd5e1' }]}
                onPress={() => setShowInPurchases(!showInPurchases)}
                activeOpacity={0.8}
              >
                <View style={[styles.switchThumb, showInPurchases ? styles.thumbOn : styles.thumbOff]} />
              </TouchableOpacity>
            </View>
          </View>

        </View>
      </ModalUniversal>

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
    </>
  );
}

const styles = StyleSheet.create({
  modalHeaderTitle: { fontSize: 13, fontWeight: '900', marginTop: 2, letterSpacing: 0.2 },
  formContainer: { paddingVertical: 4 },
  labelInput: { fontSize: 11, fontWeight: '800', marginBottom: 6, marginTop: 10 },
  textInputStyle: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, fontWeight: '600' },
  selectorTrigger: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  barcodeFont: { fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace', letterSpacing: 1, fontWeight: 'bold' },
  priceInputText: { fontSize: 14, fontWeight: '700', letterSpacing: 0.5 },
  btnSimpanUtama: { width: '100%', paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
  btnSimpanUtamaText: { color: '#fff', fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
  errorTextInline: { color: '#ef4444', fontSize: 11, fontWeight: '700', marginTop: 4, paddingLeft: 2 },
  errorTextGlobal: { color: '#ef4444', fontSize: 12, fontWeight: '800', textAlign: 'center', marginBottom: 8 },
  switchRowContainer: { marginTop: 4, gap: 6 },
  newSwitchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  newSwitchLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },
  switchTrack: { width: 44, height: 24, borderRadius: 12, padding: 2, justifyContent: 'center' },
  switchThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 2, elevation: 2 },
  thumbOn: { alignSelf: 'flex-end' },
  thumbOff: { alignSelf: 'flex-start' }
});