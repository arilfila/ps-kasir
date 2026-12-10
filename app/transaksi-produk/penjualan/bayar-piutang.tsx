// app/transaksi-produk/penjualan/bayar-piutang.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

// 🌟 FIXED CODE 1044 & 2459: Mengubah 'public function' menjadi 'export function' agar terbaca oleh penjualan.tsx
export function renderBarisTabelPiutang(item: any, index: number, colors: any) {
  return (
    <View key={index} style={[styles.tableRow, { borderBottomColor: colors.border }]}>
      <View style={[styles.colNo, { borderRightColor: colors.border }]}><Text style={{ color: colors.textMain, textAlign: 'center', fontSize: 12 }}>{item.no}</Text></View>
      
      <View style={[styles.colKeterangan, { borderRightColor: colors.border, paddingHorizontal: 6 }]}>
        <Text style={{ fontSize: 12, color: colors.textMain, fontWeight: '700' }} numberOfLines={1}>{item.keterangan}</Text>
        <Text style={{ fontSize: 9, color: colors.textMuted, marginTop: 2 }}>Tgl Nota: {item.catatan}</Text>
      </View>

      <View style={[styles.colJml, { borderRightColor: colors.border }]}>
        <Text style={{ color: colors.textMain, textAlign: 'center', fontSize: 12 }}>1 Nota</Text>
      </View>

      <View style={styles.colTotal}>
        <Text style={{ color: '#ef4444', textAlign: 'right', fontSize: 12, paddingRight: 6, fontWeight: '800' }}>
          {item.total.toLocaleString('id-ID')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tableRow: { flexDirection: 'row', width: '100%', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  colNo: { width: 45, justifyContent: 'center', borderRightWidth: StyleSheet.hairlineWidth },
  colKeterangan: { flex: 2, justifyContent: 'center' },
  colJml: { width: 85, justifyContent: 'center', borderRightWidth: StyleSheet.hairlineWidth },
  colTotal: { flex: 1, justifyContent: 'center' }
});