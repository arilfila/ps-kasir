// app/dashboard.tsx
import * as SecureStore from 'expo-secure-store';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  Globe,
  Receipt,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  ApiStatusInfo,
  BASE_API_URL,
  subscribeApiStatus,
  tembakAPI,
} from '../src/services/api';
import { useTokoTheme } from '../src/styles/theme';
import { DAFTAR_HAK_AKSES } from './data-kontak/kasir';

const SUCCESS = '#16a34a';
const DANGER = '#dc2626';
const WARNING = '#d97706';
const MAX_WIDTH = 720;

type Colors = Record<string, string>;

/* ---------- Komponen kecil ---------- */

interface SectionCardProps {
  colors: Colors;
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

function SectionCard({ colors, icon, title, subtitle, children }: SectionCardProps) {
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.cardHeader}>
        <View style={[styles.iconWrap, { backgroundColor: colors.primary + '14' }]}>{icon}</View>
        <View style={styles.cardHeaderText}>
          <Text style={[styles.cardTitle, { color: colors.textMain }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.cardSubtitle, { color: colors.textMuted }]}>{subtitle}</Text>
          ) : null}
        </View>
      </View>
      <View style={styles.cardBody}>{children}</View>
    </View>
  );
}

interface InfoRowProps {
  colors: Colors;
  label: string;
  value: string;
  valueColor?: string;
  bold?: boolean;
  small?: boolean;
  last?: boolean;
}

function InfoRow({ colors, label, value, valueColor, bold, small, last }: InfoRowProps) {
  return (
    <View
      style={[
        styles.row,
        !last && { borderBottomColor: colors.border + '80', borderBottomWidth: StyleSheet.hairlineWidth },
      ]}
    >
      <Text style={[styles.rowLabel, { color: colors.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[
          styles.rowValue,
          { color: valueColor ?? colors.textMain },
          bold && styles.rowValueBold,
          small && styles.rowValueSmall,
        ]}
        numberOfLines={2}
        selectable
      >
        {value}
      </Text>
    </View>
  );
}

interface StatTileProps {
  colors: Colors;
  icon: React.ReactNode;
  label: string;
  value: string;
  accent: string;
}

function StatTile({ colors, icon, label, value, accent }: StatTileProps) {
  return (
    <View style={[styles.statTile, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.statIcon, { backgroundColor: accent + '18' }]}>{icon}</View>
      <Text style={[styles.statLabel, { color: colors.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.statValue, { color: colors.textMain }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

/* ---------- Halaman utama ---------- */

export default function DashboardScreen() {
  const { colors } = useTokoTheme();
  const { width } = useWindowDimensions();
  const isWide = width >= 640;

  const [sessionData, setSessionData] = useState<any>(null);
  const [userRole, setUserRole] = useState<string>('cashier');
  const [permissions, setPermissions] = useState<Record<string, boolean>>({});
  const [tokenMeta, setTokenMeta] = useState<{ iat?: string; exp?: string }>({});
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [apiStatus, setApiStatus] = useState<ApiStatusInfo>({
    baseUrl: BASE_API_URL,
    lastStatus: null,
    lastUpdatedAt: null,
  });
  const [dbInfo, setDbInfo] = useState<{
    dbName: string;
    sizeFormatted: string;
    totalTransaksi: number | null;
  }>({
    dbName: '-',
    sizeFormatted: 'Menghitung...',
    totalTransaksi: null,
  });

  useEffect(() => {
    const unsubscribe = subscribeApiStatus((info) => setApiStatus(info));
    return unsubscribe;
  }, []);

  const warmupKoneksiAPI = useCallback(async () => {
    try {
      const [, resDb] = await Promise.all([
        tembakAPI('/api/transaksi-keuangan/catat-kas.php', { action: 'get_cashboxes' }),
        tembakAPI('/api/dashboard/info-db.php', {}),
      ]);

      if (resDb?.status === true) {
        setDbInfo({
          dbName: resDb.db_name || '-',
          sizeFormatted: resDb.size_formatted || '0 B',
          totalTransaksi: typeof resDb.total_transaksi === 'number' ? resDb.total_transaksi : 0,
        });
      }
    } catch {
      setDbInfo((prev) => ({
        ...prev,
        sizeFormatted: 'Gagal memuat',
        totalTransaksi: null,
      }));
    }
  }, []);

  const ambilTokenData = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync('user_token');
      if (!token) return;

      const payloadJson = JSON.parse(atob(token.split('.')[1]));
      const dataUser = payloadJson.data || {};

      setSessionData(dataUser);
      setUserRole(dataUser.role || 'cashier');
      setPermissions(dataUser.permissions || {});

      if (payloadJson.iat && payloadJson.exp) {
        setTokenMeta({
          iat: new Date(payloadJson.iat * 1000).toLocaleString('id-ID'),
          exp: new Date(payloadJson.exp * 1000).toLocaleString('id-ID'),
        });
      }
    } catch (e) {
      console.error('Gagal membaca payload JWT:', e);
    }
  }, []);

  useEffect(() => {
    ambilTokenData();
    warmupKoneksiAPI();
  }, [ambilTokenData, warmupKoneksiAPI]);

  const onRefresh = async () => {
    setRefreshing(true);
    await ambilTokenData();
    await warmupKoneksiAPI();
    setRefreshing(false);
  };

  const isOwner = userRole === 'owner';
  const namaKasir = sessionData?.username || sessionData?.name || '-';

  const isOnline =
    apiStatus.lastStatus !== null &&
    apiStatus.lastStatus >= 200 &&
    apiStatus.lastStatus < 300;

  const jumlahAktif = useMemo(
    () =>
      DAFTAR_HAK_AKSES.filter((akses) => isOwner || permissions[akses] === true).length,
    [isOwner, permissions]
  );

  const tanggalHariIni = useMemo(
    () =>
      new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    []
  );

  const formatTotalTransaksi =
    dbInfo.totalTransaksi !== null
      ? `${dbInfo.totalTransaksi.toLocaleString('id-ID')} data`
      : 'Menghitung...';

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />
      }
    >
      <View style={styles.inner}>
        {/* HEADER */}
        <View style={styles.header}>
          <Text style={[styles.greeting, { color: colors.textMuted }]}>{tanggalHariIni}</Text>
          <Text style={[styles.headline, { color: colors.textMain }]} numberOfLines={1}>
            Halo, {namaKasir}
          </Text>
        </View>

        {/* RINGKASAN */}
        <View style={styles.statsGrid}>
          <StatTile
            colors={colors}
            icon={<Globe size={15} color={isOnline ? SUCCESS : DANGER} />}
            label="Server"
            value={isOnline ? 'Online' : 'Offline'}
            accent={isOnline ? SUCCESS : DANGER}
          />
          <StatTile
            colors={colors}
            icon={<Database size={15} color={SUCCESS} />}
            label="Database"
            value={dbInfo.sizeFormatted}
            accent={SUCCESS}
          />
          <StatTile
            colors={colors}
            icon={<Receipt size={15} color={colors.primary} />}
            label="Transaksi"
            value={
              dbInfo.totalTransaksi !== null
                ? dbInfo.totalTransaksi.toLocaleString('id-ID')
                : '...'
            }
            accent={colors.primary}
          />
        </View>

        {/* SERVER & DATABASE */}
        <SectionCard
          colors={colors}
          icon={<Globe size={16} color={colors.primary} />}
          title="Server & Koneksi"
          subtitle="Pastikan alamat server sudah benar"
        >
          <InfoRow colors={colors} label="URL Server" value={apiStatus.baseUrl} valueColor={colors.primary} bold />
          <InfoRow
            colors={colors}
            label="Status terakhir"
            value={`${apiStatus.lastStatus ? `HTTP ${apiStatus.lastStatus}` : 'Menunggu'} • ${apiStatus.lastUpdatedAt || '-'}`}
            small
          />
          <InfoRow
            colors={colors}
            label={`Ukuran database (${dbInfo.dbName})`}
            value={dbInfo.sizeFormatted}
            valueColor={SUCCESS}
            bold
          />
          <InfoRow
            colors={colors}
            label="Total data transaksi"
            value={formatTotalTransaksi}
            valueColor={colors.primary}
            bold
            last
          />

          <View style={styles.warningBox}>
            <AlertTriangle size={15} color={WARNING} style={styles.warningIcon} />
            <Text style={styles.warningText}>
              Pastikan URL server dan database sudah sesuai sebelum bertransaksi. Jika tidak sesuai,
              jangan lakukan transaksi apa pun dan segera hubungi developer.
            </Text>
          </View>
        </SectionCard>

        {/* PROFIL */}
        <SectionCard
          colors={colors}
          icon={<User size={16} color={colors.primary} />}
          title="Profil Kasir"
          subtitle="Akun yang sedang aktif"
        >
          <InfoRow colors={colors} label="Nama" value={namaKasir} bold />
          <InfoRow colors={colors} label="Email" value={sessionData?.email || '-'} />
          <InfoRow colors={colors} label="ID User" value={`#${sessionData?.user_id || sessionData?.id || '-'}`} />
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: colors.textMuted }]}>Role</Text>
            <View style={[styles.roleBadge, { backgroundColor: colors.primary + '16' }]}>
              <Text style={[styles.roleBadgeText, { color: colors.primary }]}>
                {userRole.toUpperCase()}
              </Text>
            </View>
          </View>
        </SectionCard>

        {/* HAK AKSES */}
        <SectionCard
          colors={colors}
          icon={<ShieldCheck size={16} color={SUCCESS} />}
          title="Otoritas Menu"
          subtitle={
            isOwner
              ? `Pemilik toko, akses penuh (${jumlahAktif}/${DAFTAR_HAK_AKSES.length} menu)`
              : `Aktif ${jumlahAktif} dari ${DAFTAR_HAK_AKSES.length} menu`
          }
        >
          <View style={styles.permGrid}>
            {DAFTAR_HAK_AKSES.map((labelAkses) => {
              const diizinkan = isOwner || permissions[labelAkses] === true;
              const accent = diizinkan ? SUCCESS : DANGER;

              return (
                <View
                  key={labelAkses}
                  style={[
                    styles.permItem,
                    {
                      width: isWide ? '48.5%' : '100%',
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.permLeft}>
                    {diizinkan ? (
                      <CheckCircle2 size={14} color={accent} />
                    ) : (
                      <XCircle size={14} color={accent} />
                    )}
                    <Text style={[styles.permLabel, { color: colors.textMain }]} numberOfLines={1}>
                      {labelAkses}
                    </Text>
                  </View>
                  <View style={[styles.permBadge, { backgroundColor: accent + '16' }]}>
                    <Text style={[styles.permBadgeText, { color: accent }]}>
                      {diizinkan ? 'AKTIF' : 'KUNCI'}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </SectionCard>

        {/* SESI JWT */}
        <SectionCard
          colors={colors}
          icon={<Clock size={16} color={WARNING} />}
          title="Sesi Login"
          subtitle="Masa berlaku token akses"
        >
          <InfoRow colors={colors} label="Dimulai" value={tokenMeta.iat || '-'} small />
          <InfoRow colors={colors} label="Berakhir" value={tokenMeta.exp || '-'} valueColor={WARNING} bold small last />
        </SectionCard>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 32,
  },
  inner: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
    gap: 14,
  },

  /* Header */
  header: {
    paddingHorizontal: 2,
    paddingBottom: 4,
    gap: 2,
  },
  greeting: {
    fontSize: 12,
    fontWeight: '500',
  },
  headline: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },

  /* Stat tiles */
  statsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  statTile: {
    flex: 1,
    minWidth: 0,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  statIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  statValue: {
    fontSize: 14,
    fontWeight: '800',
  },

  /* Card */
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeaderText: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  cardSubtitle: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  cardBody: {
    marginTop: 14,
  },

  /* Info row */
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  rowLabel: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 0,
  },
  rowValue: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'right',
  },
  rowValueBold: {
    fontWeight: '800',
  },
  rowValueSmall: {
    fontSize: 11,
  },

  /* Role badge */
  roleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  roleBadgeText: {
    fontSize: 10.5,
    fontWeight: '900',
    letterSpacing: 0.5,
  },

  /* Warning */
  warningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
  },
  warningIcon: {
    marginRight: 8,
    marginTop: 1,
  },
  warningText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 17,
    fontWeight: '500',
    color: '#92400e',
  },

  /* Permissions */
  permGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  permItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  permLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  permLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  permBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  permBadgeText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
});