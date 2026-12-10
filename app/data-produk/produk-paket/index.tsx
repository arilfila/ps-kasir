// app/data-produk/produk-paket/index.tsx
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { StyleSheet, Text, View, FlatList, ActivityIndicator, TextInput, TouchableOpacity, Alert, Modal } from 'react-native';
import { useTokoTheme } from '../../../src/styles/theme';
import { tembakAPI } from '../../../src/services/api';
import { headerStore } from '../../../src/services/headerStore';
import { Search, Plus, PackageX, Delete, Box } from 'lucide-react-native';

import ModalFormPaket from './ModalFormPaket';
import ModalAksiPaket from './ModalAksiPaket';
import ModalPilihKomponen, { parseKomponen, normalisasiKomponen } from './ModalPilihKomponent';

// Data paket yang dibandingkan untuk mendeteksi perubahan belum disimpan
const pickMeta = (p: any) => (p ? {
  id: p.id ?? null,
  code: p.code ?? '',
  name: p.name ?? '',
  unit: p.unit ?? '',
  category_id: p.category_id ?? null,
  selling_price: Number(p.selling_price) || 0,
  description: p.description || null,
  show_in_sales: p.show_in_sales !== false,
  show_in_purchases: p.show_in_purchases !== false,
} : null);

const buatSnapshot = (p: any, k: any[]) =>
  JSON.stringify({ meta: pickMeta(p), komponen: normalisasiKomponen(k) });

export default function ProdukPaketScreen() {
  const { colors, isDark } = useTokoTheme();

  const [listPaket, setListPaket] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  // Item daftar yang dipilih untuk menu aksi
  const [itemAksi, setItemAksi] = useState<any | null>(null);

  // Draft paket (belum disimpan ke server sampai tombol simpan final di editor)
  const [paket, setPaket] = useState<any | null>(null);
  const [komponen, setKomponen] = useState<any[]>([]);
  const [snapshotAwal, setSnapshotAwal] = useState<string>(buatSnapshot(null, []));

  const [aksiOpen, setAksiOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'add' | 'update'>('add');

  const debounceTimer = useRef<any>(null);

  useEffect(() => {
    headerStore.setWidgetKanan(
      <TouchableOpacity
        onPress={bukaFormTambah}
        style={[styles.headerBtn, { backgroundColor: isDark ? '#1e3a1e' : '#f0fdf4' }]}
        activeOpacity={0.7}
      >
        <Plus size={24} color="#22c55e" strokeWidth={2.5} />
      </TouchableOpacity>
    );
    return () => headerStore.setWidgetKanan(null);
  }, [isDark]);

  // Edit dari daftar: langsung membuka editor komponen
  const bukaEditor = (item: any) => {
    const awal = parseKomponen(item.components);
    setPaket({ ...item });
    setKomponen(awal);
    setSnapshotAwal(buatSnapshot(item, awal));
    setEditorOpen(true);
  };

  // Tambah paket baru: form dulu
  const bukaFormTambah = () => {
    setFormMode('add');
    setPaket(null);
    setKomponen([]);
    setSnapshotAwal(buatSnapshot(null, []));
    setFormOpen(true);
  };

  // Ikon pensil di editor: form mengambang di atas editor
  const bukaFormEdit = () => {
    setFormMode(paket?.id ? 'update' : 'add');
    setFormOpen(true);
  };

  // Simpan di form hanya memperbarui draft, lalu kembali ke editor
  const onFormSimpan = (meta: any) => {
    setPaket(meta);
    setFormOpen(false);
    setEditorOpen(true);
  };

  const tutupEditor = () => {
    const reset = () => {
      setEditorOpen(false);
      setPaket(null);
      setKomponen([]);
    };
    if (buatSnapshot(paket, komponen) === snapshotAwal) {
      reset();
      return;
    }
    Alert.alert('Perubahan belum disimpan', 'Perubahan pada paket ini belum disimpan dan akan hilang. Yakin keluar?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Keluar', style: 'destructive', onPress: reset },
    ]);
  };

  const fetchPaket = useCallback(async (targetPage = 1, query = search, isRef = false) => {
    if (targetPage > 1 && isLast && !isRef) return;
    if (isRef) setRefreshing(true);
    else if (targetPage === 1) setLoading(true);
    else setLoadingMore(true);

    try {
      const res = await tembakAPI('/api/produk/get-produk.php', {
        page: targetPage,
        search: query,
        filter_type: 'bundle_only',
      });

      if (res?.status && Array.isArray(res.products)) {
        const bundlesOnly = res.products.filter((p: any) => Boolean(p.is_bundle));
        setListPaket(prev => (targetPage === 1 ? bundlesOnly : [...prev, ...bundlesOnly]));
        setPage(res.page);
        setIsLast(res.is_last);
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [search, isLast]);

  useEffect(() => { fetchPaket(1, '', true); }, []);

  const handleSearch = (text: string) => {
    setSearch(text);
    clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setIsLast(false);
      fetchPaket(1, text);
    }, 350);
  };

  const renderItem = ({ item }: { item: any }) => (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => { setItemAksi(item); setAksiOpen(true); }}
      activeOpacity={0.7}
    >
      <View style={{ flex: 1, paddingRight: 12 }}>
        <View style={styles.rowTitle}>
          <Box size={16} color={colors.primary} style={{ marginRight: 6 }} />
          <Text style={[styles.namaText, { color: colors.textMain }]} numberOfLines={2}>
            {item.name?.toUpperCase()}
          </Text>
        </View>
        <Text style={[styles.kodeText, { color: colors.textMuted }]}>Kode: {item.code || '-'}</Text>
        <Text style={[styles.infoPaketText, { color: colors.primary }]}>🎁 Produk Paket / Bundle</Text>
      </View>

      <View style={styles.sisiKanan}>
        <Text style={[styles.hargaModal, { color: colors.textMuted }]}>
          Modal: Rp {parseFloat(item.base_price || 0).toLocaleString('id-ID')}
        </Text>
        <Text style={[styles.hargaJual, { color: colors.primary }]}>
          Rp {parseFloat(item.selling_price || 0).toLocaleString('id-ID')}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.topFilterContainer}>
        <View style={[styles.searchBox, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <Search size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchInput, { color: colors.textMain }]}
            placeholder="Cari nama paket / kode barcode..."
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={handleSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => handleSearch('')} style={{ padding: 4 }}>
              <Delete size={18} color={colors.primary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : listPaket.length === 0 ? (
        <View style={styles.center}>
          <PackageX size={36} color={colors.textMuted} style={{ marginBottom: 6 }} />
          <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>Belum ada data produk paket.</Text>
        </View>
      ) : (
        <FlatList
          data={listPaket}
          keyExtractor={(item, idx) => `${item.id}-${idx}`}
          renderItem={renderItem}
          contentContainerStyle={{ padding: 16, paddingTop: 4 }}
          refreshing={refreshing}
          onRefresh={() => fetchPaket(1, search, true)}
          onEndReached={() => { if (!loadingMore && !isLast) fetchPaket(page + 1, search); }}
          onEndReachedThreshold={0.4}
          ListFooterComponent={() => loadingMore ? <ActivityIndicator size="small" color={colors.primary} style={{ padding: 12 }} /> : null}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* MENU AKSI (EDIT / HAPUS) */}
      <ModalAksiPaket
        visible={aksiOpen}
        onClose={() => setAksiOpen(false)}
        paket={itemAksi}
        colors={colors}
        onEditPress={() => { setAksiOpen(false); bukaEditor(itemAksi); }}
        onSuksesHapus={() => fetchPaket(1, search, true)}
      />

            {/* EDITOR KOMPONEN (fullscreen). Form data paket berada di dalamnya sebagai panel mengambang */}
      <ModalPilihKomponen
        visible={editorOpen}
        onTutup={tutupEditor}
        onBukaForm={bukaFormEdit}
        colors={colors}
        paketData={paket}
        komponen={komponen}
        setKomponen={setKomponen}
        onSuksesSimpan={() => {
          setEditorOpen(false);
          setPaket(null);
          setKomponen([]);
          fetchPaket(1, search, true);
        }}
      >
        <ModalFormPaket
          visible={formOpen && editorOpen}
          onClose={() => setFormOpen(false)}
          mode={formMode}
          paketTerpilih={paket}
          colors={colors}
          onSukses={onFormSimpan}
        />
      </ModalPilihKomponen>

      {/* FORM TAMBAH PAKET BARU (sebelum editor dibuka), juga fullscreen */}
      <Modal
        visible={formOpen && !editorOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setFormOpen(false)}
      >
        <ModalFormPaket
          visible={formOpen && !editorOpen}
          onClose={() => setFormOpen(false)}
          mode={formMode}
          paketTerpilih={paket}
          colors={colors}
          onSukses={onFormSimpan}
        />
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  headerBtn: { padding: 6, borderRadius: 6 },
  topFilterContainer: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  searchBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 12 },
  searchInput: { flex: 1, paddingVertical: 8, fontSize: 13 },
  card: { flexDirection: 'row', justifyContent: 'space-between', padding: 14, borderRadius: 10, borderWidth: 1, marginBottom: 10 },
  rowTitle: { flexDirection: 'row', alignItems: 'center' },
  namaText: { fontSize: 13, fontWeight: '800', flex: 1 },
  kodeText: { fontSize: 10, fontWeight: '500', marginTop: 2 },
  infoPaketText: { fontSize: 10.5, fontWeight: '700', marginTop: 4 },
  sisiKanan: { alignItems: 'flex-end', justifyContent: 'center', minWidth: 100 },
  hargaModal: { fontSize: 11, fontWeight: '600', marginBottom: 2 },
  hargaJual: { fontSize: 14, fontWeight: '900' }
});