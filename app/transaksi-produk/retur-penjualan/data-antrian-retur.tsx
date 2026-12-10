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
import { Search, Trash2, Clock, Delete } from 'lucide-react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';

interface DataAntrianReturModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  onPilihAntrian: (master: any, keranjang: any[]) => void;
}

export default function DataAntrianReturModal({
  visible,
  onClose,
  colors,
  onPilihAntrian,
}: DataAntrianReturModalProps) {
  const [listAntrian, setListAntrian] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingDetailId, setLoadingDetailId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);

  const delayRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ambilDataAntrian = async (pageNum: number, query: string, loadMore = false) => {
    if (pageNum === 1 && !loadMore) setLoading(true);
    else if (loadMore) setLoadingMore(true);

    try {
      const respon = await tembakAPI('/api/retur-penjualan/get-retur.php', {
        action: 'get_list',
        is_queue: true,
        page: pageNum,
        search: query,
      });

      if (respon?.status === true && Array.isArray(respon.returns)) {
        setListAntrian((prev) => (loadMore ? [...prev, ...respon.returns] : respon.returns));
        setIsLast(Boolean(respon.is_last));
        setPage(respon.page || pageNum);
      }
    } catch (error) {
      console.error('Gagal mengambil antrian retur:', error);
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
      ambilDataAntrian(1, '');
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
      ambilDataAntrian(1, text);
    }, 350);
  };

  const handleAmbilAntrian = async (item: any) => {
    if (loadingDetailId !== null) return;
    setLoadingDetailId(item.id);

    try {
      const respon = await tembakAPI('/api/retur-penjualan/get-retur.php', {
        action: 'load_detail',
        return_id: item.id,
      });

      if (respon?.status === true) {
        await tembakAPI('/api/retur-penjualan/get-retur.php', {
          action: 'delete_queue',
          return_id: item.id,
        });

        onClose();
        onPilihAntrian(respon.data_master, respon.data_keranjang || []);
      } else {
        Alert.alert('Gagal', respon?.message || 'Gagal memuat detail antrian retur.');
      }
    } catch (error) {
      Alert.alert('Kesalahan Jaringan', 'Gagal memuat antrian retur dari server.');
    } finally {
      setLoadingDetailId(null);
    }
  };

  const handleHapusAntrian = (item: any) => {
    Alert.alert(
      'Hapus Antrian Retur',
      `Hapus antrian "${item.antrian_name || item.return_number}" secara permanen?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const respon = await tembakAPI('/api/retur-penjualan/get-retur.php', {
                action: 'delete_queue',
                return_id: item.id,
              });
              if (respon?.status === true) {
                setListAntrian((prev) => prev.filter((row) => row.id !== item.id));
              } else {
                Alert.alert('Gagal', respon?.message || 'Gagal menghapus antrian.');
              }
            } catch (e) {
              Alert.alert('Error', 'Gagal terhubung ke server.');
            }
          },
        },
      ]
    );
  };

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const nearBottom = layoutMeasurement.height + contentOffset.y >= contentSize.height - 90;
    if (nearBottom && !loading && !loadingMore && !isLast) {
      ambilDataAntrian(page + 1, search, true);
    }
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="top"
      onScroll={handleScroll}
      headerContent={
        <Text style={[styles.title, { color: colors.textMain }]}>DATA ANTRIAN RETUR</Text>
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
            placeholder="Cari nama antrian / no retur / customer..."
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
      ) : listAntrian.length === 0 ? (
        <View style={styles.emptyBox}>
          <Clock size={32} color={colors.textMuted} style={{ marginBottom: 8, opacity: 0.6 }} />
          <Text style={{ fontSize: 12, color: colors.textMuted }}>
            Tidak ada antrian retur tersimpan.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {listAntrian.map((item) => (
            <View
              key={item.id}
              style={[
                styles.cardItem,
                { borderColor: colors.border, backgroundColor: colors.background },
              ]}
            >
              <TouchableOpacity
                style={styles.cardMain}
                activeOpacity={0.7}
                onPress={() => handleAmbilAntrian(item)}
                disabled={loadingDetailId !== null}
              >
                <View style={styles.rowBetween}>
                  <Text style={[styles.namaAntrian, { color: colors.textMain }]} numberOfLines={1}>
                    {item.antrian_name || item.return_number}
                  </Text>
                  <Text style={[styles.nominalTxt, { color: colors.primary }]}>
                    Rp {Number(item.total_refund || 0).toLocaleString('id-ID')}
                  </Text>
                </View>

                <Text style={[styles.subTxt, { color: colors.textMuted }]}>
                  {item.return_number} • {item.customer_name || 'Umum'}
                </Text>
                <Text style={[styles.dateTxt, { color: colors.textMuted }]}>
                  {item.tanggal} • Kasir: {item.cashier_name}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.btnDelete}
                onPress={() => handleHapusAntrian(item)}
                disabled={loadingDetailId !== null}
              >
                {loadingDetailId === item.id ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Trash2 size={16} color="#ef4444" />
                )}
              </TouchableOpacity>
            </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  cardMain: { flex: 1, padding: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  namaAntrian: { fontSize: 13, fontWeight: '700', flex: 1, paddingRight: 8 },
  nominalTxt: { fontSize: 13, fontWeight: '800' },
  subTxt: { fontSize: 11, marginTop: 3, fontWeight: '500' },
  dateTxt: { fontSize: 10, marginTop: 2 },
  btnDelete: {
    paddingHorizontal: 12,
    paddingVertical: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnTutup: { width: '100%', paddingVertical: 10, borderRadius: 6, alignItems: 'center' },
  txtTutup: { fontSize: 11, fontWeight: '700' },
});