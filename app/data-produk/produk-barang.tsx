import { AlertTriangle, Delete, Folder, FolderX, Layers, PackageX, Plus, Search, ShoppingCart, Truck } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { tembakAPI } from '../../src/services/api';
import { headerStore } from '../../src/services/headerStore';
import { useTokoTheme } from '../../src/styles/theme';

import ModalAksiProduk from './ModalAksiProduk';
import ModalFormProduk from './ModalFormProduk';
import ModalKategori from './ModalKategori';
import ModalStokProduk from './ModalStokProduk';

type FilterType = 'all' | 'out_of_stock' | 'sales_only' | 'purchases_only';

const CHIP_FILTERS = [
  { id: 'all', label: 'Semua', Icon: Layers, color: null },
  { id: 'out_of_stock', label: 'Stok Habis', Icon: PackageX, color: '#ef4444' },
  { id: 'sales_only', label: 'Tampil Penjualan', Icon: ShoppingCart, color: '#3b82f6' },
  { id: 'purchases_only', label: 'Tampil Pembelian', Icon: Truck, color: '#eab308' },
] as const;

export default function ProdukBarangScreen() {
  const { colors, isDark } = useTokoTheme();
  // 🔍 Letakkan fungsi ini tepat di bawah fungsi handleSearch (sekitar baris 79):
  const handleClearSearch = () => {
    setSearch('');
    clearTimeout(debounceTimer.current);
    setIsLast(false);
    fetchData(1, '', kategori.id, filterType);
  };

  // State Data & Filter
  const [list, setList] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState('');
  const [kategori, setKategori] = useState<{ id: number | null; name: string }>({ id: null, name: '' });
  const [filterType, setFilterType] = useState<FilterType>('all');

  // State Modals
  const [modals, setModals] = useState({ aksi: false, form: false, stok: false, kategori: false });
  const [formMode, setFormMode] = useState<'add' | 'update'>('add');
  const [selectedProduct, setSelectedProduct] = useState<any | null>(null);

  const debounceTimer = useRef<any>(null);

  // Pasang Widget Header Kanan
  useEffect(() => {
    headerStore.setWidgetKanan(
      <TouchableOpacity
        onPress={() => { setFormMode('add'); setSelectedProduct(null); toggleModal('form', true); }}
        style={[styles.headerBtn, { backgroundColor: isDark ? '#1e3a1e' : '#f0fdf4' }]}
        activeOpacity={0.7}
      >
        <Plus size={24} color="#22c55e" strokeWidth={2.5} />
      </TouchableOpacity>
    );
    return () => headerStore.setWidgetKanan(null);
  }, [isDark]);

  const toggleModal = (key: keyof typeof modals, val: boolean) => setModals(prev => ({ ...prev, [key]: val }));

  // Request Data ke Backend
  const fetchData = useCallback(async (targetPage = 1, query = search, catId = kategori.id, fType = filterType, isRef = false) => {
    if (targetPage > 1 && isLast && !isRef) return;
    isRef ? setRefreshing(true) : targetPage === 1 ? setLoading(true) : setLoadingMore(true);

    try {
      const res = await tembakAPI('/api/produk/get-produk.php', {
        page: targetPage,
        search: query,
        category_id: catId,
        filter_type: fType
      });

      if (res?.status && Array.isArray(res.products)) {
        setList(prev => targetPage === 1 ? res.products : [...prev, ...res.products]);
        setPage(res.page);
        setIsLast(res.is_last);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [search, kategori.id, filterType, isLast]);

  useEffect(() => { fetchData(1, '', null, 'all'); }, []);

  // Handler Input Pencarian
  const handleSearch = (text: string) => {
    setSearch(text);
    clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setIsLast(false);
      fetchData(1, text, kategori.id, filterType);
    }, 350);
  };

  // Helper Styling Visibilitas Card
  const getCardStyle = (item: any) => {
  const isSalesOn = Boolean(item?.show_in_sales ?? true);
  const isPurchasesOn = Boolean(item?.show_in_purchases ?? true);

  return {
    textColor: isSalesOn ? colors.textMain : '#ef4444',
    bgHighlight: isPurchasesOn ? 'transparent' : (isDark ? '#854d0e' : '#fef08a'),
    padHighlight: !isPurchasesOn ? 4 : 0
  };
};
  const renderItem = ({ item }: { item: any }) => {
    const { textColor, bgHighlight, padHighlight } = getCardStyle(item);
    const isOutOfStock = item.stock <= 0;
    const isLowStock = item.stock > 0 && item.stock <= 5;

    return (
      <TouchableOpacity
        style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
        onPress={() => { setSelectedProduct(item); toggleModal('aksi', true); }}
        activeOpacity={0.7}
      >
        <View style={{ flex: 1, paddingRight: 12 }}>
          <View style={{ alignSelf: 'flex-start' }}>
            <Text
              style={[styles.namaText, { color: textColor, backgroundColor: bgHighlight, paddingHorizontal: padHighlight, borderRadius: 3 }]}
              numberOfLines={2}
            >
              {item.name?.toUpperCase()}
            </Text>
          </View>

          <Text style={[styles.kodeText, { color: colors.textMuted }]}>{item.code || '-'}</Text>

          <View style={styles.rowStock}>
                        {isOutOfStock ? (
              <>
                <PackageX size={12} color="#ef4444" strokeWidth={2.5} />
                <Text style={[styles.stokText, { color: '#ef4444' }]}>
                  {item.stock === 0 ? `Habis (0 ${item.unit})` : `Minus: ${item.stock} ${item.unit}`}
                </Text>
              </>
            ) : (
              <>
                {isLowStock && <AlertTriangle size={12} color="#f59e0b" strokeWidth={2.5} />}
                <Text style={[styles.stokText, { color: isLowStock ? '#f59e0b' : colors.textMain }]}>
                  {item.stock} {item.unit}
                </Text>
              </>
            )}
          </View>
        </View>

       <View style={styles.sisiKanan}>
          <Text style={[styles.hargaModal, { color: colors.textMuted }]}>
            {parseFloat(item.base_price || 0).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
          </Text>
          <Text style={[styles.hargaJual, { color: colors.primary }]}>
            {parseFloat(item.selling_price || 0).toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.topFilterContainer}>
        
        {/* Input Search (Dipindah ke Atas) */}
       {/* Input Search dengan Tombol Hapus Cepat */}
        <View style={[styles.searchBox, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Search size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchInput, { color: colors.textMain }]}
            placeholder="Cari nama / kode barcode..."
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={handleSearch}
          />

          {search.length > 0 && (
            <TouchableOpacity 
              onPress={handleClearSearch}
              style={{ padding: 4 }}
              activeOpacity={0.7}
            >
              <Delete size={20} color={colors.primary} />
            </TouchableOpacity>
          )}
        </View>
        

        {/* Selector Kategori (Dipindah ke Bawah Search Bar) */}
        {kategori.id ? (
          <View style={[styles.kategoriBox, { backgroundColor: colors.primary + '15', borderColor: colors.primary, marginTop: 8 }]}>
            <TouchableOpacity style={styles.rowFlex} onPress={() => toggleModal('kategori', true)}>
              <Folder size={15} color={colors.primary} style={{ marginRight: 6 }} />
              <Text style={[styles.katLabel, { color: colors.primary }]} numberOfLines={1}>{kategori.name.toUpperCase()}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setKategori({ id: null, name: '' }); fetchData(1, search, null, filterType); }} style={styles.btnDelKat}>
              <FolderX size={15} color="#ef4444" />
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={[styles.kategoriBox, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 8 }]} onPress={() => toggleModal('kategori', true)}>
            <Folder size={15} color={colors.textMuted} style={{ marginRight: 6 }} />
            <Text style={[styles.katLabel, { color: colors.textMain }]}>SEMUA KATEGORI (FILTER)</Text>
          </TouchableOpacity>
        )}

        {/* Chip Quick Filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
          {CHIP_FILTERS.map(chip => {
            const active = filterType === chip.id;
            const activeColor = chip.color || colors.primary;
            return (
              <TouchableOpacity
                key={chip.id}
                style={[
                  styles.chip,
                  { backgroundColor: active ? activeColor : colors.card, borderColor: active ? activeColor : colors.border }
                ]}
                onPress={() => {
                  const target = active && chip.id !== 'all' ? 'all' : chip.id as FilterType;
                  setFilterType(target);
                  fetchData(1, search, kategori.id, target);
                }}
              >
                <chip.Icon size={12} color={active ? '#fff' : (chip.color || colors.textMain)} strokeWidth={2.2} style={{ marginRight: 5 }} />
                <Text style={[styles.chipText, { color: active ? '#fff' : colors.textMain }]}>{chip.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* List / Empty / Loading */}
      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : list.length === 0 ? (
        <View style={styles.center}>
          <AlertTriangle size={36} color={colors.textMuted} style={{ marginBottom: 6 }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>Produk tidak ditemukan.</Text>
        </View>
      ) : (
        <FlatList
          data={list}
          keyExtractor={(item, idx) => `${item.id}-${idx}`}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16, paddingTop: 4 }}
          refreshing={refreshing}
          onRefresh={() => { setIsLast(false); fetchData(1, search, kategori.id, filterType, true); }}
          onEndReached={() => !loadingMore && !isLast && fetchData(page + 1, search, kategori.id, filterType)}
          onEndReachedThreshold={0.4}
          ListFooterComponent={() => loadingMore ? <ActivityIndicator size="small" color={colors.primary} style={{ padding: 12 }} /> : null}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Modals Terpusat */}
      <ModalAksiProduk
        visible={modals.aksi}
        onClose={() => toggleModal('aksi', false)}
        produk={selectedProduct}
        colors={colors}
        onEditPress={() => { toggleModal('aksi', false); setFormMode('update'); toggleModal('form', true); }}
        onSuksesHapus={() => fetchData(1, search, kategori.id, filterType, true)}
      />

      <ModalFormProduk
        visible={modals.form}
        onClose={() => toggleModal('form', false)}
        mode={formMode}
        produkTerpilih={selectedProduct}
        colors={colors}
        onSukses={(data) => {
          toggleModal('form', false);
          if (formMode === 'add' && data) {
            setSelectedProduct(data);
            setTimeout(() => toggleModal('stok', true), 200);
          } else {
            fetchData(1, search, kategori.id, filterType, true);
          }
        }}
      />

      <ModalStokProduk
        visible={modals.stok}
        onClose={() => toggleModal('stok', false)}
        produkTerbuat={selectedProduct}
        colors={colors}
        onSuksesSimpanStok={() => fetchData(1, search, kategori.id, filterType, true)}
      />

      <ModalKategori
        visible={modals.kategori}
        onClose={() => toggleModal('kategori', false)}
        colors={colors}
        currentId={kategori.id}
        onPilihKategori={(id, name) => {
          setKategori({ id, name });
          toggleModal('kategori', false);
          fetchData(1, search, id, filterType);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  headerBtn: { padding: 6, borderRadius: 6 },
  rowFlex: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  topFilterContainer: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 2 },
  
  kategoriBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9 },
  katLabel: { fontSize: 11, fontWeight: '800' },
  btnDelKat: { paddingHorizontal: 8, paddingVertical: 4 },

  searchBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, marginTop: 2 },
  searchInput: { flex: 1, paddingVertical: 8, fontSize: 13 },

  chipsScroll: { flexDirection: 'row', gap: 6, paddingVertical: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 16, borderWidth: 1 },
  chipText: { fontSize: 11, fontWeight: '700' },

  card: { flexDirection: 'row', justifyContent: 'space-between', padding: 14, borderRadius: 10, borderWidth: 1, marginBottom: 10 },
  namaText: { fontSize: 13, fontWeight: '800', lineHeight: 17 },
  kodeText: { fontSize: 10, fontWeight: '500', marginTop: 2 },
  rowStock: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  stokText: { fontSize: 11, fontWeight: '700' },
  
  sisiKanan: { alignItems: 'flex-end', justifyContent: 'center', minWidth: 90 },
  hargaModal: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  hargaJual: { fontSize: 16, fontWeight: '900' }
});