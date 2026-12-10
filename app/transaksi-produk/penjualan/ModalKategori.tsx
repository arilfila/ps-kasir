import { Check, Search } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';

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
      ambilKategori();
    }
  }, [visible]);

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
        </View>
      }
    >
      <View style={styles.container}>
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

        {/* LIST KATEGORI */}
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
  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, marginTop: 8 },
  searchField: { flex: 1, paddingVertical: 8, fontSize: 13, fontWeight: '600' },
  listContainerContainer: { marginTop: 10 },
  itemKategori: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth }
});