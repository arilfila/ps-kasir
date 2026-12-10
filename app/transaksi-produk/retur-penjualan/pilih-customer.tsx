// app/transaksi-produk/penjualan/pilih-customer.tsx
import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { tembakAPI } from '../../../src/services/api';
import { Check, Search, MapPin } from 'lucide-react-native';

interface PilihCustomerModalProps {
  visible: boolean;
  onClose: () => void;
  colors: any;
  currentCustomerId: number | null; 
  onPilihCustomer: (id: number, name: string, piutang: number) => void;
}

interface Customer {
  id: number;
  name: string;
  phone: string | null;
  address: string | null;
  total_piutang: number;
}

export default function PilihCustomerModal({
  visible,
  onClose,
  colors,
  currentCustomerId,
  onPilihCustomer
}: PilihCustomerModalProps) {
  const [listCustomer, setListCustomer] = useState<Customer[]>([]);
  const [cariQuery, setCariQuery] = useState('');
  const [loading, setLoading] = useState(false);
  
  const [page, setPage] = useState(1);
  const [isLast, setIsLast] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const delayTimerRef = useRef<any>(null);

  const ambilCustomer = async (pageNumber: number, queryPencarian: string, loadMore = false) => {
    if (pageNumber === 1) setLoading(true);
    else setLoadingMore(true);

    try {
      const respon = await tembakAPI('/api/penjualan/get-customer.php', { 
        action: 'get',
        page: pageNumber,
        search: queryPencarian
      });

      if (respon?.status === true && Array.isArray(respon.customers)) {
        setListCustomer(prev => loadMore ? [...prev, ...respon.customers] : respon.customers);
        setIsLast(respon.is_last);
        setPage(respon.page);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (visible) {
      setCariQuery('');
      setPage(1);
      setIsLast(false);
      setListCustomer([]);
      ambilCustomer(1, '');
    }
    return () => {
      if (delayTimerRef.current) clearTimeout(delayTimerRef.current);
    };
  }, [visible]);

  const handleCariTeks = (text: string) => {
    setCariQuery(text);

    if (delayTimerRef.current) clearTimeout(delayTimerRef.current);

    delayTimerRef.current = setTimeout(() => {
      setPage(1);
      setIsLast(false);
      ambilCustomer(1, text);
    }, 500); 
  };

  const handleScrollModal = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const isMendekatiBawah = layoutMeasurement.height + contentOffset.y >= contentSize.height - 100;

    if (isMendekatiBawah && !loading && !loadingMore && !isLast) {
      ambilCustomer(page + 1, cariQuery, true);
    }
  };

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      onScroll={handleScrollModal} 
      scrollEventThrottle={16}     
      headerContent={
        <View style={styles.headerRow}>
          <Text style={[styles.modalHeaderTitle, { color: colors.textMain }]}>
            👤 PILIH DATA CUSTOMER / MEMBER
          </Text>
        </View>
      }
      footerContent={
        <TouchableOpacity style={[styles.btnTutupFooter, { backgroundColor: colors.border }]} onPress={onClose} activeOpacity={0.8}>
          <Text style={[styles.txtTutupFooter, { color: colors.textMain }]}>TUTUP</Text>
        </TouchableOpacity>
      }
    >
      <View style={styles.container}>
        <View style={[styles.searchWrapper, { borderColor: colors.border, backgroundColor: colors.background }]}>
          <Search size={16} color={colors.textMuted} style={{ marginRight: 8 }} />
          <TextInput
            style={[styles.searchField, { color: colors.textMain }]}
            placeholder="Cari nama, no hp, atau alamat..."
            placeholderTextColor={colors.textMuted}
            value={cariQuery}
            onChangeText={handleCariTeks}
          />
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginVertical: 40 }} />
        ) : (
          <View style={styles.listContainer}>
            {listCustomer.map((item: Customer) => {
              const isSelected = item.id === currentCustomerId; 
              const punyaHutang = item.total_piutang > 0;

              return (
                <TouchableOpacity
                  key={item.id.toString()}
                  style={[
                    styles.itemCustomer, 
                    { 
                      borderBottomColor: colors.border, 
                      backgroundColor: isSelected ? colors.primary + '15' : 'transparent' 
                    }
                  ]}
                  onPress={() => {
                    onPilihCustomer(item.id, item.name, item.total_piutang); 
                    onClose();
                  }}
                >
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    {/* BARIS 1: NAMA (HITAM) | NOMOR HP (BIRU) */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
                      <Text style={{ fontSize: 13, fontWeight: isSelected ? '800' : '700', color: colors.textMain }}>
                        {item.name}
                      </Text>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#2563eb', marginLeft: 6 }}>
                        | {item.phone ? String(item.phone) : 'Tanpa HP'}
                      </Text>
                    </View>

                    {/* BARIS 2: IKON MAP PIN LUCIDE + ALAMAT */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
                      <MapPin size={12} color={colors.textMuted} style={{ marginRight: 4 }} />
                      <Text style={{ fontSize: 11, color: colors.textMuted, flex: 1 }} numberOfLines={2}>
                        {item.address ? String(item.address) : 'Alamat belum diisi'}
                      </Text>
                    </View>
                  </View>

                  {/* INFO TAGIHAN / CHECKMARK SAMPING */}
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    {punyaHutang && (
                      <Text style={styles.badgePiutang}>
                        Hutang: Rp {item.total_piutang.toLocaleString('id-ID')}
                      </Text>
                    )}
                    {isSelected && <Check size={16} color={colors.primary} strokeWidth={3} style={{ marginLeft: 6 }} />}
                  </View>
                </TouchableOpacity>
              );
            })}

            {loadingMore && (
              <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 15 }} />
            )}

            {listCustomer.length === 0 && (
              <View style={{ padding: 30, alignItems: 'center' }}>
                <Text style={{ fontSize: 12, color: colors.textMuted }}>Customer tidak ditemukan.</Text>
              </View>
            )}
          </View>
        )}
      </View>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%' },
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  modalHeaderTitle: { fontSize: 12, fontWeight: '900', letterSpacing: 0.3 },
  searchWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 2, marginBottom: 4 },
  searchField: { flex: 1, paddingVertical: 8, fontSize: 13, fontWeight: '600' },
  listContainer: { marginTop: 4 },
  itemCustomer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  badgePiutang: { fontSize: 9, color: '#ea580c', backgroundColor: '#ffedd5', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, fontWeight: '700', overflow: 'hidden' },
  btnTutupFooter: { width: '100%', paddingVertical: 12, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  txtTutupFooter: { fontSize: 13, fontWeight: '700', letterSpacing: 0.5 },
});