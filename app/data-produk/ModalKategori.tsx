import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import ModalUniversal from '../../src/components/ModalUniversal';
import { tembakAPI } from '../../src/services/api';
import { Plus, Check, X, Search } from 'lucide-react-native';

interface ModalKategoriProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  currentId: number | null;
  onPilihKategori: (id: number, name: string) => void;
}

interface Kategori {
  id: number;
  name: string;
}

export default function ModalKategori({
  visible,
  onClose,
  colors,
  currentId,
  onPilihKategori
}: ModalKategoriProps) {
  const [listKategori, setListKategori] = useState<Kategori[]>([]);
  const [cariQuery, setCariQuery] = useState('');
  const [loading, setLoading] = useState(false);
  
  // State Input Tambah Kategori Baru Inline
  const [modeTambah, setModeTambah] = useState(false);
  const [namaBaru, setNamaBaru] = useState('');
  const [loadingSimpan, setLoadingSimpan] = useState(false);
  const [errorInline, setErrorInline] = useState<string | null>(null);

  const ambilKategori = async () => {
    setLoading(true);
    try {
      const respon = await tembakAPI('/api/produk/get-kategori.php', { action: 'get' });
      if (respon && respon.status === true && Array.isArray(respon.categories)) {
        setListKategori(respon.categories);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      setCariQuery('');
      setModeTambah(false);
      setNamaBaru('');
      setErrorInline(null);
      ambilKategori();
    }
  }, [visible]);

  const handleSimpanKategoriBaru = async () => {
    if (!namaBaru.trim()) {
      setErrorInline('Nama kategori tidak boleh kosong!');
      return;
    }
    setLoadingSimpan(true);
    setErrorInline(null);
    try {
      const respon = await tembakAPI('/api/produk/get-kategori.php', {
        action: 'add',
        name: namaBaru.trim()
      });
      if (respon && respon.status === true) {
        onPilihKategori(respon.data.id, respon.data.name);
        onClose();
      } else {
        setErrorInline(respon?.message || 'Gagal menyimpan.');
      }
    } catch (err) {
      setErrorInline('Gangguan koneksi ke server VPS.');
    } finally {
      setLoadingSimpan(false);
    }
  };

  // Filter pencarian kategori lokal
  const dataTerfilter = listKategori.filter(item => 
    item.name.toLowerCase().includes(cariQuery.toLowerCase())
  );

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      headerContent={
        <View style={styles.headerRow}>
          <Text style={[styles.modalHeaderTitle, { color: colors.textMain }]}>📁 PILIH KATEGORI BARANG</Text>
          {!modeTambah && (
            <TouchableOpacity 
              style={[styles.btnMiniAdd, { backgroundColor: colors.primary }]}
              onPress={() => setModeTambah(true)}
            >
              <Plus size={14} color="#fff" strokeWidth={3} />
              <Text style={styles.btnMiniAddText}>BARU</Text>
            </TouchableOpacity>
          )}
        </View>
      }
    >
      <View style={styles.container}>
        {/* PANEL INPUT INLINE KATEGORI BARU */}
        {modeTambah && (
          <View style={[styles.boxTambah, { borderColor: colors.primary }]}>
            <Text style={[styles.labelInputInline, { color: colors.textMain }]}>Nama Kategori Baru *</Text>
            <View style={styles.rowInputInline}>
              <TextInput
                style={[styles.textInputInline, { backgroundColor: colors.background, color: colors.textMain, borderColor: errorInline ? '#ef4444' : colors.border }]}
                placeholder="Misal: Elektronik, Minuman, dll..."
                placeholderTextColor={colors.textMuted}
                value={namaBaru}
                onChangeText={(t) => { setNamaBaru(t); setErrorInline(null); }}
                autoFocus
              />
              <TouchableOpacity style={[styles.btnActionInline, { backgroundColor: colors.success }]} onPress={handleSimpanKategoriBaru} disabled={loadingSimpan}>
                {loadingSimpan ? <ActivityIndicator size="small" color="#fff" /> : <Check size={16} color="#fff" strokeWidth={3} />}
              </TouchableOpacity>
              <TouchableOpacity style={[styles.btnActionInline, { backgroundColor: '#ef4444' }]} onPress={() => setModeTambah(false)}>
                <X size={16} color="#fff" strokeWidth={3} />
              </TouchableOpacity>
            </View>
            {errorInline && <Text style={styles.errorTextInline}>{errorInline}</Text>}
          </View>
        )}

        {/* BAR PENCARIAN KATEGORI */}
        <View style={[styles.searchWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}>
          <Search size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchField, { color: colors.textMain }]}
            placeholder="Cari kategori..."
            placeholderTextColor={colors.textMuted}
            value={cariQuery}
            onChangeText={setCariQuery}
          />
        </View>

        {/* 🌟 FIX AMAN LUNGLUR: Menggunakan .map Bawaan Di Dalam View Biasa */}
        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginVertical: 40 }} />
        ) : (
          <View style={styles.listContainerContainer}>
            {dataTerfilter.map((item) => {
              const isSelected = item.id === currentId;
              return (
                <TouchableOpacity
                  key={item.id.toString()}
                  style={[styles.itemKategori, { borderBottomColor: colors.border, backgroundColor: isSelected ? colors.primary + '15' : 'transparent' }]}
                  onPress={() => {
                    onPilihKategori(item.id, item.name);
                    onClose();
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: isSelected ? '800' : '600', color: isSelected ? colors.primary : colors.textMain }}>
                    {item.name.toUpperCase()}
                  </Text>
                  {isSelected && <Check size={16} color={colors.primary} strokeWidth={3} />}
                </TouchableOpacity>
              );
            })}
            
            {dataTerfilter.length === 0 && (
              <View style={{ padding: 30, alignItems: 'center' }}>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>Kategori tidak ditemukan.</Text>
              </View>
            )}
          </View>
        )}
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 4 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '92%' },
  modalHeaderTitle: { fontSize: 13, fontWeight: '900' },
  btnMiniAdd: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 6, gap: 4 },
  btnMiniAddText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, marginTop: 8 },
  searchField: { flex: 1, paddingVertical: 8, fontSize: 13, fontWeight: '600' },
  boxTambah: { borderWidth: 1, borderRadius: 10, padding: 10, marginBottom: 12, borderStyle: 'dashed' },
  labelInputInline: { fontSize: 10, fontWeight: '800', marginBottom: 4 },
  rowInputInline: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  textInputInline: { flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, fontSize: 13, fontWeight: '600' },
  btnActionInline: { width: 34, height: 34, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  errorTextInline: { color: '#ef4444', fontSize: 10, fontWeight: '700', marginTop: 4 },
  listContainerContainer: { marginTop: 10 },
  itemKategori: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth }
});