import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Toast from 'react-native-toast-message';
import ModalUniversal from '../../src/components/ModalUniversal';
import { tembakAPI } from '../../src/services/api';

interface ModalStokProps {
  visible: boolean;
  onClose: () => void;
  produkTerbuat: any | null;
  colors: any;
  onSuksesSimpanStok: () => void;
}

export default function ModalStokProduk({
  visible,
  onClose,
  produkTerbuat,
  colors,
  onSuksesSimpanStok
}: ModalStokProps) {
  const [stock, setStock] = useState('');
  const [loadingProses, setLoadingProses] = useState(false);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (visible) {
      setStock('');
      const timer = setTimeout(() => {
        if (inputRef.current) inputRef.current.focus();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  const handleSimpanStokFisik = async () => {
    // Bersihkan spasi atau input kosong, jika kosong jadikan 0
    const kuantitasStok = parseInt(stock, 10) || 0;

    setLoadingProses(true);
    try {
      const payload = {
        action: 'update',
        id: produkTerbuat?.id,
        category_id: produkTerbuat?.category_id ? Number(produkTerbuat.category_id) : null,
        code: produkTerbuat?.code,
        name: produkTerbuat?.name,
        unit: produkTerbuat?.unit,
        base_price: parseFloat(produkTerbuat?.base_price) || 0,
        selling_price: parseFloat(produkTerbuat?.selling_price) || 0,
        description: produkTerbuat?.description || null,
        stock: kuantitasStok,
        show_in_sales: produkTerbuat?.show_in_sales !== undefined ? Boolean(produkTerbuat.show_in_sales) : true,
        show_in_purchases: produkTerbuat?.show_in_purchases !== undefined ? Boolean(produkTerbuat.show_in_purchases) : true
      };

      const respon = await tembakAPI('/api/produk/update-produk.php', payload);
      if (respon && respon.status === true) {
        Toast.show({
          type: 'success',
          text1: 'PRODUK AKTIF KASIR! 🔢',
          text2: kuantitasStok > 0 
            ? 'Produk dan kuantitas stok awal fisik berhasil dicatat.' 
            : 'Produk berhasil diaktifkan dengan stok 0.',
        });
      } else {
        Toast.show({
          type: 'info',
          text1: 'PERHATIAN ⚠️',
          text2: 'Gagal mengunci stok: ' + (respon?.message || 'Terjadi kesalahan sistem.'),
        });
      }
    } catch (e) {
      Toast.show({
        type: 'error',
        text1: 'KONEKSI PUTUS ❌',
        text2: 'Terputus saat mencoba menyimpan stok awal.',
      });
    } finally {
      setLoadingProses(false);
      onClose();
      onSuksesSimpanStok();
    }
  };

  const handleAbaikan = () => {
    Toast.show({
      type: 'info',
      text1: 'STOK DIABAIKAN ℹ️',
      text2: 'Produk baru disimpan dengan jumlah default (0).',
    });
    onClose();
    onSuksesSimpanStok();
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      headerContent={
        <View>
          <Text style={[styles.modalHeaderSubtitle, { color: colors.textMuted }]}>LANGKAH TERAKHIR</Text>
          <Text style={[styles.modalHeaderTitle, { color: colors.textMain }]} numberOfLines={1}>
            🔢 STOK AWAL: {produkTerbuat?.name?.toUpperCase()}
          </Text>
        </View>
      }
      footerContent={
        <View style={styles.footerRow}>
          <TouchableOpacity style={[styles.btnFooter, { backgroundColor: '#fef2f2', borderColor: '#fee2e2', borderWidth: 1 }]} onPress={handleAbaikan} disabled={loadingProses}>
            <Text style={[styles.btnText, { color: '#ef4444' }]}>ABAIKAN</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.btnFooter, { backgroundColor: colors.primary, flex: 1.5 }]} onPress={handleSimpanStokFisik} disabled={loadingProses}>
            {loadingProses ? <ActivityIndicator size="small" color="#fff" /> : <Text style={[styles.btnText, { color: '#fff' }]}>SIMPAN STOK</Text>}
          </TouchableOpacity>
        </View>
      }
    >
      <View style={styles.formContainer}>
        <Text style={[styles.infoText, { color: colors.textMuted }]}>
          Produk berhasil disimpan ke sistem. Silakan masukkan jumlah stok awal fisik barang yang tersedia saat ini di toko Anda.
        </Text>
        <Text style={[styles.labelInput, { color: colors.textMain }]}>
          Jumlah Kuantitas Fisik ({produkTerbuat?.unit || 'pcs'})
        </Text>
        <TextInput 
          ref={inputRef} 
          style={[styles.textInputStyle, { backgroundColor: colors.background, color: colors.textMain, borderColor: colors.border }]} 
          value={stock} 
          onChangeText={(text) => setStock(text.replace(/\D/g, ''))} // 🌟 Mengamankan input agar murni angka digital
          keyboardType="number-pad" 
          placeholder="0" 
          placeholderTextColor={colors.textMuted} 
        />
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  modalHeaderSubtitle: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  modalHeaderTitle: { fontSize: 13, fontWeight: '900', marginTop: 2 },
  formContainer: { paddingVertical: 4 },
  infoText: { fontSize: 12, lineHeight: 18, marginBottom: 12, fontWeight: '500' },
  labelInput: { fontSize: 11, fontWeight: '800', marginBottom: 6, marginTop: 10 },
  textInputStyle: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  footerRow: { flexDirection: 'row', width: '100%', gap: 12 },
  btnFooter: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 12, fontWeight: '900', letterSpacing: 0.5 }
});