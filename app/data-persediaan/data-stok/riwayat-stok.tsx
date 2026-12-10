// app/data-persediaan/data-stock/riwayat-stok.tsx
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, FlatList, ActivityIndicator } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';
import { History, AlertCircle } from 'lucide-react-native';

interface RiwayatStokModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  produk: { id: number; name: string } | null;
}

interface ItemLog {
  id: number;
  type: string;
  created_at: string;
  user_name: string;
  qty: number;
  description: string;
}

export default function RiwayatStokModal({
  visible,
  onClose,
  colors,
  produk
}: RiwayatStokModalProps) {
  const [logList, setLogList] = useState<ItemLog[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible && produk) {
      ambilRiwayatData();
    }
  }, [visible, produk]);

  const ambilRiwayatData = async () => {
    setLoading(true);
    try {
      const res = await tembakAPI('/api/stok/get-riwayat-stok.php', {
        product_id: produk?.id,
        page: 1
      });
      if (res && res.status === true && Array.isArray(res.history)) {
        setLogList(res.history);
      } else {
        setLogList([]);
      }
    } catch (e) {
      console.error(e);
      setLogList([]);
    } finally {
      setLoading(false);
    }
  };

  const renderItemLog = ({ item }: { item: ItemLog }) => {
    const isPositif = item.qty > 0;
    return (
      <View style={[styles.itemCard, { borderBottomColor: colors.border }]}>
        {/* SISI KIRI (3 BARIS DETIL) */}
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={[styles.txtType, { color: colors.primary }]}>
            {(item.type || 'STOK').toUpperCase()}
          </Text>
          <Text style={[styles.txtTanggal, { color: colors.textMuted }]}>
            {item.created_at}
          </Text>
          <Text style={[styles.txtUser, { color: colors.textMuted }]}>
            Oleh: {item.user_name || 'Sistem'}
          </Text>
        </View>

        {/* SISI KANAN (NILAI STOK) */}
        <View style={{ alignItems: 'flex-end', justifyContent: 'center' }}>
          <Text style={[styles.txtQty, { color: isPositif ? '#16a34a' : '#dc2626' }]}>
            {isPositif ? `+${item.qty}` : item.qty}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="center"
      scrollable={false} // 🌟 MATIKAN SCROLLVIEW INTERNAL KARENA GUNAKAN FLATLIST
      headerContent={
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <History size={16} color={colors.primary} style={{ marginRight: 6 }} />
          <Text style={[styles.headerTitle, { color: colors.textMain }]} numberOfLines={1}>
            LOG RIWAYAT: {produk?.name?.toUpperCase()}
          </Text>
        </View>
      }
    >
      <View style={{ width: '100%', height: 350 }}>
        {loading ? (
          <View style={styles.centerFlex}><ActivityIndicator size="large" color={colors.primary} /></View>
        ) : logList.length === 0 ? (
          <View style={styles.centerFlex}>
            <AlertCircle size={32} color={colors.textMuted} style={{ marginBottom: 6 }} />
            <Text style={{ fontSize: 11, color: colors.textMuted }}>Belum ada log riwayat stok.</Text>
          </View>
        ) : (
          <FlatList
            data={logList}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderItemLog}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  headerTitle: { fontSize: 12, fontWeight: '800', flex: 1 },
  centerFlex: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  itemCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  txtType: { fontSize: 12, fontWeight: '800' },
  txtTanggal: { fontSize: 10, fontWeight: '600', marginTop: 2 },
  txtUser: { fontSize: 10, fontWeight: '500', marginTop: 1 },
  txtQty: { fontSize: 15, fontWeight: '900' }
});