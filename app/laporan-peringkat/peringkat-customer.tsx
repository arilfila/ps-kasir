import { Award, Calendar, ChevronDown, Trophy } from 'lucide-react-native';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import ModalUniversal from '../../src/components/ModalUniversal';
import { tembakAPI } from '../../src/services/api';
import { useTokoTheme } from '../../src/styles/theme';

type TipePeriode = 'bulanan' | 'triwulan' | 'semester' | 'tahunan';

interface ItemPeringkatCustomer {
  no: number;
  customer_id: number;
  customer_name: string;
  total_transaksi: number;
  total_qty: number;
  laba: number;
  nilai: number;
}

interface ItemDetailProdukCustomer {
  no: number;
  product_id: number;
  keterangan: string;
  unit: string;
  jml: number;
  laba: number;
  nilai: number;
}

const DAFTAR_PERIODE: { key: TipePeriode; label: string }[] = [
  { key: 'bulanan', label: 'Bulanan' },
  { key: 'triwulan', label: 'Triwulan' },
  { key: 'semester', label: 'Semester' },
  { key: 'tahunan', label: 'Tahunan' },
];

const DAFTAR_BULAN: { value: number; label: string }[] = [
  { value: 1, label: 'Januari' },
  { value: 2, label: 'Februari' },
  { value: 3, label: 'Maret' },
  { value: 4, label: 'April' },
  { value: 5, label: 'Mei' },
  { value: 6, label: 'Juni' },
  { value: 7, label: 'Juli' },
  { value: 8, label: 'Agustus' },
  { value: 9, label: 'September' },
  { value: 10, label: 'Oktober' },
  { value: 11, label: 'November' },
  { value: 12, label: 'Desember' },
];

const DAFTAR_TRIWULAN: { value: number; label: string }[] = [
  { value: 1, label: 'Triwulan I (Jan - Mar)' },
  { value: 2, label: 'Triwulan II (Apr - Jun)' },
  { value: 3, label: 'Triwulan III (Jul - Sep)' },
  { value: 4, label: 'Triwulan IV (Okt - Des)' },
];

const DAFTAR_SEMESTER: { value: number; label: string }[] = [
  { value: 1, label: 'Semester 1 (Jan - Jun)' },
  { value: 2, label: 'Semester 2 (Jul - Des)' },
];

const formatRupiah = (nominal: number): string => {
  const angka = Number.isFinite(Number(nominal)) ? Number(nominal) : 0;
  return `Rp ${Math.round(angka).toLocaleString('id-ID')}`;
};

export default function PeringkatCustomerScreen() {
  const { colors, isDark } = useTokoTheme();

  const sekarang = new Date();
  const tahunSekarang = sekarang.getFullYear();
  const bulanSekarang = sekarang.getMonth() + 1;
  const triwulanSekarang = Math.ceil(bulanSekarang / 3);
  const semesterSekarang = bulanSekarang <= 6 ? 1 : 2;

  // Filter periode bisnis & tahun
  const [periode, setPeriode] = useState<TipePeriode>('bulanan');
  const [tahun, setTahun] = useState<number>(tahunSekarang);
  const [bulan, setBulan] = useState<number>(bulanSekarang);
  const [triwulan, setTriwulan] = useState<number>(triwulanSekarang);
  const [semester, setSemester] = useState<number>(semesterSekarang);
  const [availableYears, setAvailableYears] = useState<number[]>([tahunSekarang]);

  // Modal pemilih sub-periode / tahun
  const [modalOpsiVisible, setModalOpsiVisible] = useState<boolean>(false);
  const [jenisOpsi, setJenisOpsi] = useState<'tahun' | 'bulan' | 'triwulan' | 'semester'>('tahun');

  // Data tabel peringkat utama
  const [peringkatList, setPeringkatList] = useState<ItemPeringkatCustomer[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  // Modal pop-up riwayat transaksi customer per produk
  const [modalDetailVisible, setModalDetailVisible] = useState<boolean>(false);
  const [customerTerpilih, setCustomerTerpilih] = useState<ItemPeringkatCustomer | null>(null);
  const [detailItems, setDetailItems] = useState<ItemDetailProdukCustomer[]>([]);
  const [loadingDetail, setLoadingDetail] = useState<boolean>(false);

  const muatPeringkat = useCallback(
    async (isPullRefresh = false) => {
      if (isPullRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        const respon = await tembakAPI('/api/laporan-peringkat/peringkat-customer.php', {
          action: 'get_peringkat',
          periode,
          tahun,
          bulan,
          triwulan,
          semester,
        });

        if (respon?.status === true) {
          if (Array.isArray(respon.available_years) && respon.available_years.length > 0) {
            const yearsNum = respon.available_years.map((y: any) => Number(y));
            setAvailableYears(yearsNum);
            if (!yearsNum.includes(tahun)) {
              setTahun(yearsNum[0]);
            }
          }
          setPeringkatList(Array.isArray(respon.peringkat) ? respon.peringkat : []);
        } else {
          setPeringkatList([]);
        }
      } catch (e) {
        console.error('Gagal memuat peringkat customer:', e);
        setPeringkatList([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [periode, tahun, bulan, triwulan, semester]
  );

  useEffect(() => {
    muatPeringkat(false);
  }, [muatPeringkat]);

  const handleBukaDetailCustomer = async (item: ItemPeringkatCustomer) => {
    setCustomerTerpilih(item);
    setDetailItems([]);
    setModalDetailVisible(true);
    setLoadingDetail(true);

    try {
      const respon = await tembakAPI('/api/laporan-peringkat/peringkat-customer.php', {
        action: 'get_detail_customer',
        customer_id: item.customer_id,
        periode,
        tahun,
        bulan,
        triwulan,
        semester,
      });

      if (respon?.status === true && Array.isArray(respon.items)) {
        setDetailItems(respon.items);
      } else {
        setDetailItems([]);
      }
    } catch (e) {
      console.error('Gagal memuat riwayat produk customer:', e);
      setDetailItems([]);
    } finally {
      setLoadingDetail(false);
    }
  };

  const labelSubPeriodeAktif = (): string => {
    if (periode === 'bulanan') {
      return DAFTAR_BULAN.find((b) => b.value === bulan)?.label || 'Bulanan';
    }
    if (periode === 'triwulan') {
      return DAFTAR_TRIWULAN.find((t) => t.value === triwulan)?.label || 'Triwulan';
    }
    if (periode === 'semester') {
      return DAFTAR_SEMESTER.find((s) => s.value === semester)?.label || 'Semester';
    }
    return `Tahun ${tahun}`;
  };

  const bukaPickerOpsi = (tipe: 'tahun' | 'bulan' | 'triwulan' | 'semester') => {
    setJenisOpsi(tipe);
    setModalOpsiVisible(true);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => muatPeringkat(true)}
            colors={[colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* PILIHAN PERIODE BISNIS (BULANAN, TRIWULAN, SEMESTER, TAHUNAN) */}
        <View style={[styles.filterCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.periodeRow}>
            {DAFTAR_PERIODE.map((item) => {
              const aktif = periode === item.key;
              return (
                <TouchableOpacity
                  key={item.key}
                  style={[
                    styles.periodeBtn,
                    {
                      backgroundColor: aktif
                        ? colors.primary
                        : isDark
                        ? '#1f2937'
                        : '#f1f5f9',
                      borderColor: aktif ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setPeriode(item.key)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.txtPeriodeBtn,
                      { color: aktif ? '#ffffff' : colors.textMain },
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* PILIHAN TAHUN & SUB-PERIODE */}
          <View style={styles.tahunSubRow}>
            <TouchableOpacity
              style={[
                styles.selectorBox,
                styles.tahunBox,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
              onPress={() => bukaPickerOpsi('tahun')}
              activeOpacity={0.75}
            >
              <Calendar size={14} color={colors.primary} style={{ marginRight: 6 }} />
              <Text style={[styles.txtSelector, { color: colors.textMain }]}>{tahun}</Text>
              <ChevronDown size={14} color={colors.textMuted} style={{ marginLeft: 'auto' }} />
            </TouchableOpacity>

            {periode !== 'tahunan' && (
              <TouchableOpacity
                style={[
                  styles.selectorBox,
                  { flex: 1.6, backgroundColor: colors.background, borderColor: colors.border },
                ]}
                onPress={() =>
                  bukaPickerOpsi(
                    periode === 'bulanan'
                      ? 'bulan'
                      : periode === 'triwulan'
                      ? 'triwulan'
                      : 'semester'
                  )
                }
                activeOpacity={0.75}
              >
                <Text
                  style={[styles.txtSelector, { color: colors.textMain }]}
                  numberOfLines={1}
                >
                  {labelSubPeriodeAktif()}
                </Text>
                <ChevronDown size={14} color={colors.textMuted} style={{ marginLeft: 'auto' }} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* TABEL PERINGKAT CUSTOMER */}
        <View style={[styles.tableCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View
            style={[
              styles.tableHeader,
              {
                backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                borderBottomColor: colors.border,
              },
            ]}
          >
            <Text style={[styles.thText, styles.colNo, { color: colors.textMuted }]}>NO</Text>
            <Text style={[styles.thText, styles.colNama, { color: colors.textMuted }]}>
              NAMA CUSTOMER
            </Text>
            <Text style={[styles.thText, styles.colUang, { color: colors.textMuted }]}>LABA</Text>
            <Text style={[styles.thText, styles.colUang, { color: colors.textMuted }]}>NILAI</Text>
          </View>

          {loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : peringkatList.length === 0 ? (
            <View style={styles.emptyWrap}>
              <Trophy size={32} color={colors.textMuted} style={{ marginBottom: 6 }} />
              <Text style={[styles.txtEmpty, { color: colors.textMuted }]}>
                Belum ada data peringkat customer pada periode ini.
              </Text>
            </View>
          ) : (
            peringkatList.map((row) => {
              const isTop3 = row.no <= 3;
              return (
                <TouchableOpacity
                  key={row.customer_id}
                  style={[styles.tableRow, { borderBottomColor: colors.border }]}
                  onPress={() => handleBukaDetailCustomer(row)}
                  activeOpacity={0.65}
                >
                  <View style={[styles.colNo, styles.noCenter]}>
                    {isTop3 ? (
                      <View
                        style={[
                          styles.badgeTop,
                          {
                            backgroundColor:
                              row.no === 1
                                ? '#fef08a'
                                : row.no === 2
                                ? '#e2e8f0'
                                : '#fed7aa',
                          },
                        ]}
                      >
                        <Award
                          size={12}
                          color={
                            row.no === 1
                              ? '#a16207'
                              : row.no === 2
                              ? '#475569'
                              : '#c2410c'
                          }
                        />
                        <Text
                          style={[
                            styles.txtNoBadge,
                            {
                              color:
                                row.no === 1
                                  ? '#854d0e'
                                  : row.no === 2
                                  ? '#334155'
                                  : '#9a3412',
                            },
                          ]}
                        >
                          {row.no}
                        </Text>
                      </View>
                    ) : (
                      <Text style={[styles.txtNo, { color: colors.textMuted }]}>{row.no}</Text>
                    )}
                  </View>

                  <View style={styles.colNama}>
                    <Text
                      style={[styles.txtCustomer, { color: colors.textMain }]}
                      numberOfLines={2}
                    >
                      {row.customer_name.toUpperCase()}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.txtNominal,
                      styles.colUang,
                      { color: row.laba >= 0 ? '#16a34a' : '#dc2626' },
                    ]}
                    numberOfLines={1}
                  >
                    {formatRupiah(row.laba)}
                  </Text>

                  <Text
                    style={[styles.txtNominal, styles.colUang, { color: colors.textMain }]}
                    numberOfLines={1}
                  >
                    {formatRupiah(row.nilai)}
                  </Text>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* MODAL PILIH TAHUN / BULAN / TRIWULAN / SEMESTER */}
      <ModalUniversal
        visible={modalOpsiVisible}
        onClose={() => setModalOpsiVisible(false)}
        position="center"
        headerContent={
          <Text style={[styles.modalTitle, { color: colors.textMain }]}>
            {jenisOpsi === 'tahun'
              ? 'PILIH TAHUN'
              : jenisOpsi === 'bulan'
              ? 'PILIH BULAN'
              : jenisOpsi === 'triwulan'
              ? 'PILIH TRIWULAN'
              : 'PILIH SEMESTER'}
          </Text>
        }
      >
        <View style={styles.opsiListWrap}>
          {jenisOpsi === 'tahun' &&
            availableYears.map((thn) => {
              const terpilih = thn === tahun;
              return (
                <TouchableOpacity
                  key={thn}
                  style={[
                    styles.opsiItem,
                    {
                      borderBottomColor: colors.border,
                      backgroundColor: terpilih ? colors.primary + '15' : 'transparent',
                    },
                  ]}
                  onPress={() => {
                    setTahun(thn);
                    setModalOpsiVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.txtOpsiItem,
                      { color: terpilih ? colors.primary : colors.textMain },
                    ]}
                  >
                    {thn}
                  </Text>
                </TouchableOpacity>
              );
            })}

          {jenisOpsi === 'bulan' &&
            DAFTAR_BULAN.map((bln) => {
              const terpilih = bln.value === bulan;
              return (
                <TouchableOpacity
                  key={bln.value}
                  style={[
                    styles.opsiItem,
                    {
                      borderBottomColor: colors.border,
                      backgroundColor: terpilih ? colors.primary + '15' : 'transparent',
                    },
                  ]}
                  onPress={() => {
                    setBulan(bln.value);
                    setModalOpsiVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.txtOpsiItem,
                      { color: terpilih ? colors.primary : colors.textMain },
                    ]}
                  >
                    {bln.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

          {jenisOpsi === 'triwulan' &&
            DAFTAR_TRIWULAN.map((tw) => {
              const terpilih = tw.value === triwulan;
              return (
                <TouchableOpacity
                  key={tw.value}
                  style={[
                    styles.opsiItem,
                    {
                      borderBottomColor: colors.border,
                      backgroundColor: terpilih ? colors.primary + '15' : 'transparent',
                    },
                  ]}
                  onPress={() => {
                    setTriwulan(tw.value);
                    setModalOpsiVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.txtOpsiItem,
                      { color: terpilih ? colors.primary : colors.textMain },
                    ]}
                  >
                    {tw.label}
                  </Text>
                </TouchableOpacity>
              );
            })}

          {jenisOpsi === 'semester' &&
            DAFTAR_SEMESTER.map((sm) => {
              const terpilih = sm.value === semester;
              return (
                <TouchableOpacity
                  key={sm.value}
                  style={[
                    styles.opsiItem,
                    {
                      borderBottomColor: colors.border,
                      backgroundColor: terpilih ? colors.primary + '15' : 'transparent',
                    },
                  ]}
                  onPress={() => {
                    setSemester(sm.value);
                    setModalOpsiVisible(false);
                  }}
                >
                  <Text
                    style={[
                      styles.txtOpsiItem,
                      { color: terpilih ? colors.primary : colors.textMain },
                    ]}
                  >
                    {sm.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
        </View>
      </ModalUniversal>

      {/* POP-UP RIWAYAT TRANSAKSI CUSTOMER PER PRODUK */}
      <ModalUniversal
        visible={modalDetailVisible}
        onClose={() => setModalDetailVisible(false)}
        position="center"
        scrollable={true}
        headerContent={
          <View>
            <Text style={[styles.modalSubTitle, { color: colors.textMuted }]}>
              RIWAYAT TRANSAKSI PER PRODUK • {labelSubPeriodeAktif().toUpperCase()} {tahun}
            </Text>
            <Text style={[styles.modalTitle, { color: colors.textMain }]} numberOfLines={1}>
              {customerTerpilih?.customer_name?.toUpperCase() || 'CUSTOMER'}
            </Text>
          </View>
        }
      >
        {loadingDetail ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : detailItems.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={[styles.txtEmpty, { color: colors.textMuted }]}>
              Tidak ada rincian produk pada periode ini.
            </Text>
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={true}>
            <View style={styles.detailTableMinWidth}>
              <View
                style={[
                  styles.detailHeaderRow,
                  {
                    backgroundColor: isDark ? '#1e293b' : '#f8fafc',
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.dTh, styles.dColNo, { color: colors.textMuted }]}>NO</Text>
                <Text style={[styles.dTh, styles.dColKet, { color: colors.textMuted }]}>
                  KETERANGAN
                </Text>
                <Text style={[styles.dTh, styles.dColJml, { color: colors.textMuted }]}>JML</Text>
                <Text style={[styles.dTh, styles.dColUang, { color: colors.textMuted }]}>
                  LABA
                </Text>
                <Text style={[styles.dTh, styles.dColUang, { color: colors.textMuted }]}>
                  NILAI
                </Text>
              </View>

              {detailItems.map((prod) => (
                <View
                  key={prod.product_id}
                  style={[styles.detailBodyRow, { borderBottomColor: colors.border }]}
                >
                  <Text style={[styles.dTd, styles.dColNo, { color: colors.textMuted }]}>
                    {prod.no}
                  </Text>
                  <Text
                    style={[styles.dTdKet, styles.dColKet, { color: colors.textMain }]}
                    numberOfLines={2}
                  >
                    {prod.keterangan.toUpperCase()}
                  </Text>
                  <Text style={[styles.dTdJml, styles.dColJml, { color: colors.textMain }]}>
                    {prod.jml}
                  </Text>
                  <Text
                    style={[
                      styles.dTdUang,
                      styles.dColUang,
                      { color: prod.laba >= 0 ? '#16a34a' : '#dc2626' },
                    ]}
                    numberOfLines={1}
                  >
                    {formatRupiah(prod.laba)}
                  </Text>
                  <Text
                    style={[styles.dTdUang, styles.dColUang, { color: colors.textMain }]}
                    numberOfLines={1}
                  >
                    {formatRupiah(prod.nilai)}
                  </Text>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </ModalUniversal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 14, paddingBottom: 24, gap: 12 },

  filterCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 8,
  },
  periodeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  periodeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txtPeriodeBtn: {
    fontSize: 11,
    fontWeight: '800',
  },
  tahunSubRow: {
    flexDirection: 'row',
    gap: 8,
  },
  selectorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  tahunBox: {
    flex: 1,
  },
  txtSelector: {
    fontSize: 12,
    fontWeight: '700',
  },

  tableCard: {
    borderWidth: 1,
    borderRadius: 10,
    overflow: 'hidden',
  },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
  },
  thText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  colNo: {
    width: 34,
  },
  noCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeTop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 2,
  },
  txtNoBadge: {
    fontSize: 10,
    fontWeight: '900',
  },
  txtNo: {
    fontSize: 11,
    fontWeight: '700',
  },
  colNama: {
    flex: 1.35,
    paddingRight: 6,
  },
  txtCustomer: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  colUang: {
    flex: 1,
    textAlign: 'right',
  },
  txtNominal: {
    fontSize: 11,
    fontWeight: '800',
  },

  loadingWrap: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    paddingVertical: 32,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txtEmpty: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },

  modalSubTitle: {
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  modalTitle: {
    fontSize: 13,
    fontWeight: '900',
    marginTop: 2,
  },
  opsiListWrap: {
    width: '100%',
  },
  opsiItem: {
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: 6,
  },
  txtOpsiItem: {
    fontSize: 12.5,
    fontWeight: '700',
  },

  detailTableMinWidth: {
    minWidth: 430,
  },
  detailHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
  },
  dTh: {
    fontSize: 10,
    fontWeight: '900',
  },
  detailBodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  dColNo: {
    width: 30,
  },
  dColKet: {
    width: 145,
    paddingRight: 6,
  },
  dColJml: {
    width: 45,
    textAlign: 'center',
  },
  dColUang: {
    width: 105,
    textAlign: 'right',
  },
  dTd: {
    fontSize: 11,
    fontWeight: '700',
  },
  dTdKet: {
    fontSize: 11,
    fontWeight: '800',
  },
  dTdJml: {
    fontSize: 11,
    fontWeight: '800',
  },
  dTdUang: {
    fontSize: 11,
    fontWeight: '800',
  },
});