// app/transaksi-produk/retur-penjualan/modal-qty.tsx
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Keyboard,
  Pressable,
} from 'react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';

interface Produk {
  id: number;
  code: string;
  name: string;
  unit: string;
  selling_price: string;
  stock: number;
  initialQty?: number;
  catatanItem?: string;
  hargaKustom?: number;
}

interface ModalQtyProps {
  visible: boolean;
  onClose: () => void;
  produk: Produk | null;
  customerId?: number | null;
  colors: any;
  initialQty?: number;
  onSimpan: (qty: number, hargaKustom?: number, catatanItem?: string) => void;
  onHapus?: () => void;
}

const formatRibuan = (angka: string): string => {
  const digits = angka.replace(/[^0-9]/g, '');
  if (!digits) return '0';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

const parseRibuan = (formatted: string): number => {
  const digits = formatted.replace(/\./g, '');
  return parseInt(digits, 10) || 0;
};

export default function ModalQty({
  visible,
  onClose,
  produk,
  colors,
  initialQty,
  onSimpan,
  onHapus,
}: ModalQtyProps) {
  const [qty, setQty] = useState('1');
  const [hargaSatuan, setHargaSatuan] = useState('0');
  const [catatan, setCatatan] = useState('');
  const [textSelection, setTextSelection] = useState<{ start: number; end: number } | undefined>(
    undefined
  );

  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    let timerFokus: ReturnType<typeof setTimeout> | undefined;

    if (visible && produk) {
      const defaultQty = initialQty ?? produk.initialQty ?? 1;
      const strQty = String(defaultQty);
      const hargaAwal =
        produk.hargaKustom !== undefined
          ? produk.hargaKustom
          : parseFloat(produk.selling_price) || 0;

      setQty(strQty);
      setHargaSatuan(formatRibuan(String(Math.round(hargaAwal))));
      setCatatan(produk.catatanItem || '');
      setTextSelection({ start: 0, end: strQty.length });

      timerFokus = setTimeout(() => {
        inputRef.current?.focus();
      }, 250);
    } else {
      setTextSelection(undefined);
    }

    return () => {
      if (timerFokus) clearTimeout(timerFokus);
    };
  }, [visible, produk, initialQty]);

  const totalHarga = useMemo(() => {
    const q = parseInt(qty, 10) || 0;
    const h = parseRibuan(hargaSatuan);
    return q * h;
  }, [qty, hargaSatuan]);

  const handleQtyChange = (text: string) => {
    if (textSelection !== undefined) {
      setTextSelection(undefined);
    }
    setQty(text.replace(/[^0-9]/g, ''));
  };

  const handleHargaChange = (text: string) => {
    setHargaSatuan(formatRibuan(text));
  };

  const handleSimpan = () => {
    const nilaiAngka = parseInt(qty, 10);
    const validQty = isNaN(nilaiAngka) || nilaiAngka <= 0 ? 1 : nilaiAngka;
    const validHarga = parseRibuan(hargaSatuan);

    onSimpan(validQty, validHarga, catatan.trim());
    onClose();
  };

  if (!produk) return null;

  return (
    <ModalUniversal
      visible={visible}
      onClose={onClose}
      position="center"
      scrollable={true}
      headerContent={
        <View style={styles.headerWrap}>
          <Text style={[styles.txtTitle, { color: colors.textMain }]} numberOfLines={1}>
            Set Kuantitas & Harga Retur
          </Text>
        </View>
      }
      footerContent={
        <View style={styles.footerContainer}>
          <TouchableOpacity
            style={[styles.btnAction, { backgroundColor: '#ef4444' }]}
            onPress={() => {
              onHapus?.();
              onClose();
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.txtBtnAction}>BATAL</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnAction, { backgroundColor: colors.primary }]}
            onPress={handleSimpan}
            activeOpacity={0.8}
          >
            <Text style={styles.txtBtnAction}>SIMPAN</Text>
          </TouchableOpacity>
        </View>
      }
    >
      <Pressable style={styles.container} onPress={Keyboard.dismiss}>
        {/* Nama Produk (Read-Only) */}
        <View style={styles.rowForm}>
          <Text style={[styles.labelField, { color: colors.textMuted }]}>Nama Produk</Text>
          <View
            style={[
              styles.readonlyBox,
              { backgroundColor: colors.border + '25', borderColor: colors.border },
            ]}
          >
            <Text style={[styles.readonlyName, { color: colors.textMain }]} numberOfLines={2}>
              {produk.name}
            </Text>
          </View>
        </View>

        {/* Kuantitas */}
        <View style={styles.rowForm}>
          <Text style={[styles.labelField, { color: colors.textMuted }]}>
            Kuantitas ({produk.unit || 'Pcs'})
          </Text>
          <View
            style={[
              styles.inputWrapper,
              { borderColor: colors.border, backgroundColor: colors.background },
            ]}
          >
            <TextInput
              ref={inputRef}
              style={[styles.inputFieldQty, { color: colors.textMain }]}
              keyboardType="number-pad"
              value={qty}
              onChangeText={handleQtyChange}
              selection={textSelection}
              onSelectionChange={() => {
                if (textSelection !== undefined) {
                  setTextSelection(undefined);
                }
              }}
              textAlign="center"
              maxLength={5}
              blurOnSubmit={true}
            />
          </View>
          <Text style={[styles.txtUnitHint, { color: colors.textMuted }]}>
            Stok tersedia: {produk.stock}
          </Text>
        </View>

        {/* Harga Satuan */}
        <View style={styles.rowForm}>
          <Text style={[styles.labelField, { color: colors.textMuted }]}>Harga Satuan (Rp)</Text>
          <TextInput
            style={[
              styles.inputFieldNote,
              {
                color: colors.textMain,
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
            keyboardType="number-pad"
            value={hargaSatuan}
            onChangeText={handleHargaChange}
            selectTextOnFocus={true}
            blurOnSubmit={true}
          />
        </View>

        {/* Total Harga (Otomatis, Read-Only) */}
        <View style={styles.rowForm}>
          <Text style={[styles.labelField, { color: colors.textMuted }]}>Total Harga</Text>
          <View
            style={[
              styles.readonlyBox,
              { backgroundColor: colors.primary + '10', borderColor: colors.primary + '30' },
            ]}
          >
            <Text style={[styles.readonlyTotal, { color: colors.primary }]}>
              Rp {totalHarga.toLocaleString('id-ID')}
            </Text>
          </View>
        </View>

        {/* Catatan */}
        <View style={styles.rowForm}>
          <Text style={[styles.labelField, { color: colors.textMuted }]}>
            Catatan Item (Opsional)
          </Text>
          <TextInput
            style={[
              styles.inputFieldNote,
              {
                color: colors.textMain,
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
            placeholder="Misal: Barang rusak / salah kirim..."
            placeholderTextColor={colors.textMuted}
            value={catatan}
            onChangeText={setCatatan}
            maxLength={40}
            blurOnSubmit={true}
          />
        </View>
      </Pressable>
    </ModalUniversal>
  );
}

const styles = StyleSheet.create({
  headerWrap: { flex: 1 },
  txtTitle: { fontSize: 13, fontWeight: '700' },
  container: { width: '100%', paddingVertical: 8 },
  rowForm: { width: '100%', marginBottom: 12 },
  labelField: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 4,
    letterSpacing: 0.2,
  },
  readonlyBox: {
    width: '100%',
    minHeight: 38,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  readonlyName: { fontSize: 12, fontWeight: '700' },
  readonlyTotal: { fontSize: 14, fontWeight: '800' },
  inputWrapper: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    height: 42,
    justifyContent: 'center',
  },
  inputFieldQty: { fontSize: 18, fontWeight: '700', paddingVertical: 0 },
  txtUnitHint: { fontSize: 10, fontWeight: '500', marginTop: 4 },
  inputFieldNote: {
    width: '100%',
    height: 38,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    fontSize: 12,
    fontWeight: '600',
  },
  footerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    gap: 8,
  },
  btnAction: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txtBtnAction: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});