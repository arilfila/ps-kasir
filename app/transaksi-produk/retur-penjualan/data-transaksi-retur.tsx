import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { Search, RotateCcw, Delete } from 'lucide-react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';

interface DataTransaksiReturModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  onPilihTransaksiRetur: (master: any, keranjang: any[]) => void;
}

export default function DataTransaksiReturModal({
  visible,
  onClose,
  colors,
  onPilihTransaksiRetur,
}: DataTransaksiReturModalProps) {
  const [listRetur, setListRetur] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingDetailId, setLoadingDetailId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);

  const delayRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ambilDataRetur = async (pageNum: number, query: string, loadMore = false) => {
    if (pageNum === 1 && !loadMore) setLoading(true);
    else if (loadMore) setLoadingMore(true);

    try {
      const respon = await tembakAPI('/api/retur-penjualan/get-retur.php', {
        action: 'get_list',
        is_queue: false,
        page: pageNum,
        search: query,
      });

      if (respon?.status === true && Array.isArray(respon.returns)) {
        setListRetur((prev) => (loadMore ? [...prev, ...respon.returns] : respon.returns));
        setIsLast(Boolean(respon.is_last));
        setPage(respon.page || pageNum);
      }
    } catch (error) {
      console.error('Gagal mengambil riwayat retur:', error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (visible) {
      setSearch('');
      setPage(1);
      setIsLast(false);
      ambilDataRetur(1, '');
    }
    return () => {
      if (delayRef.current) clearTimeout(delayRef.current);
    };
  }, [visible]);

  const handleSearch = (text: string) => {
    setSearch(text);
    if (delayRef.current) clearTimeout(delayRef.current);
    delayRef.current = setTimeout(() => {
      setPage(1);
      setIsLast(false);
      ambilDataRetur(1, text);
    }, 350);
  };

  const handleLihatDetail = async (item: any) => {
    if (loadingDetailId !== null) return;
    setLoadingDetailId(item.id);

    try {
      const respon = await tembakAPI('/api/retur-penjualan/get-retur.php', {
        action: 'load_detail',
        return_id: item.id,
      });

      if (respon?.status === true) {
        onClose();
        onPilihTransaksiRetur(respon.data_master, respon.data_keranjang || []);
      } else {
        Alert.alert('Gagal', respon?.message || 'Gagal memuat detail retur.');
      }
    } catch (error) {
      Alert.alert('Kesalahan Jaringan', 'Gagal memuat detail retur dari server.');
    } finally {
      setLoadingDetailId(null);
    }
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const nearBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 90;
    if (nearBottom && !loading && !loadingMore && !isLast) {
      ambilDataRetur(page + 1, search, true);
    }
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="top"
      onScroll={handleScroll}
      headerContent={
        <Text style={[styles.title, { color: colors.textMain }]}>DATA TRANSAKSI RETUR</Text>
      }
      subHeaderContent={
        <View
          style={[
            styles.searchBox,
            { borderColor: colors.border, backgroundColor: colors.background },
          ]}
        >
          <Search size={14} color={colors.textMuted} style={{ marginRight: 6 }} />
          <TextInput
            style={[styles.searchInput, { color: colors.textMain }]}
            placeholder="Cari no retur / ref invoice / customer..."
            placeholderTextColor={colors.textMuted}
            value={search}
            onChangeText={handleSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => handleSearch('')} style={{ padding: 4 }}>
              <Delete size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      }
      footerContent={
        <TouchableOpacity
          style={[styles.btnTutup, { backgroundColor: colors.border }]}
          onPress={onClose}
        >
          <Text style={[styles.txtTutup, { color: colors.textMain }]}>TUTUP</Text>
        </TouchableOpacity>
      }
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 30 }} />
      ) : listRetur.length === 0 ? (
        <View style={styles.emptyBox}>
          <RotateCcw size={32} color={colors.textMuted} style={{ marginBottom: 8, opacity: 0.6 }} />
          <Text style={{ fontSize: 12, color: colors.textMuted }}>
            Belum ada riwayat transaksi retur.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {listRetur.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.cardItem,
                { borderColor: colors.border, backgroundColor: colors.background },
              ]}
              activeOpacity={0.7}
              onPress={() => handleLihatDetail(item)}
              disabled={loadingDetailId !== null}
            >
              <View style={styles.rowBetween}>
                <Text style={[styles.noReturTxt, { color: colors.textMain }]}>
                  {item.return_number}
                </Text>
                {loadingDetailId === item.id ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Text style={[styles.nominalTxt, { color: '#ef4444' }]}>
                    Rp {Number(item.total_refund || 0).toLocaleString('id-ID')}
                  </Text>
                )}
              </View>

              <Text style={[styles.subTxt, { color: colors.textMuted }]}>
                Customer: {item.customer_name || 'Umum'}
                {item.reference_invoice ? ` • Ref: ${item.reference_invoice}` : ''}
              </Text>
              <Text style={[styles.dateTxt, { color: colors.textMuted }]}>
                {item.tanggal} • Kasir: {item.cashier_name}
              </Text>
            </TouchableOpacity>
          ))}

          {loadingMore && (
            <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 10 }} />
          )}
        </View>
      )}
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 13, fontWeight: '700' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
  },
  searchInput: { flex: 1, height: 34, fontSize: 12 },
  emptyBox: { paddingVertical: 36, alignItems: 'center' },
  cardItem: {
    padding: 10,
    borderWidth: 1,
    borderRadius: 8,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  noReturTxt: { fontSize: 13, fontWeight: '800' },
  nominalTxt: { fontSize: 13, fontWeight: '800' },
  subTxt: { fontSize: 11, marginTop: 3, fontWeight: '500' },
  dateTxt: { fontSize: 10, marginTop: 2 },
  btnTutup: { width: '100%', paddingVertical: 10, borderRadius: 6, alignItems: 'center' },
  txtTutup: { fontSize: 11, fontWeight: '700' },
});