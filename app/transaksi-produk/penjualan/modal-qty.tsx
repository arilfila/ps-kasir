// app/transaksi-produk/penjualan/modal-qty.tsx
import React, { useState, useEffect, useRef } from 'react';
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
import ModalDetail from './modal-detail';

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

export default function ModalQty({
  visible,
  onClose,
  produk,
  customerId,
  colors,
  initialQty,
  onSimpan,
  onHapus,
}: ModalQtyProps) {
  const [qty, setQty] = useState('1');
  const [catatan, setCatatan] = useState('');
  const [textSelection, setTextSelection] = useState<
    { start: number; end: number } | undefined
  >(undefined);
  const [hargaKustomTemp, setHargaKustomTemp] = useState<number | undefined>(
    undefined
  );
  const [modalDetailVisible, setModalDetailVisible] = useState(false);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    let timerFokus: ReturnType<typeof setTimeout> | undefined;

    if (visible && produk) {
      const defaultQty = initialQty ?? produk.initialQty ?? 1;
      const strQty = String(defaultQty);

      setQty(strQty);
      setCatatan(produk.catatanItem || '');
      setHargaKustomTemp(produk.hargaKustom);

      // Sorot seluruh teks hanya sekali saat modal baru terbuka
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

  const handleQtyChange = (text: string) => {
    // Lepas sorotan begitu user mulai mengetik
    if (textSelection !== undefined) setTextSelection(undefined);
    setQty(text.replace(/[^0-9]/g, ''));
  };

  const handleKurangQty = () => {
    setTextSelection(undefined);
    const current = parseInt(qty, 10) || 1;
    if (current > 1) setQty(String(current - 1));
  };

  const handleTambahQty = () => {
    setTextSelection(undefined);
    const current = parseInt(qty, 10) || 0;
    setQty(String(current + 1));
  };

  const handleSimpan = () => {
    const nilaiAngka = parseInt(qty, 10);
    const validQty = isNaN(nilaiAngka) || nilaiAngka <= 0 ? 1 : nilaiAngka;

    onSimpan(validQty, hargaKustomTemp, catatan.trim());
    onClose();
  };

  if (!produk) return null;

  const hargaTampil =
    hargaKustomTemp !== undefined
      ? hargaKustomTemp
      : parseFloat(produk.selling_price || '0');

  const satuan = produk.unit || 'Pcs';

  return (
    <>
      <ModalUniversal
        visible={visible}
        onClose={onClose}
        position="center"
        scrollable={true}
        headerContent={
          <View style={styles.headerWrap}>
            <Text
              style={[styles.txtNamaProduk, { color: colors.textMain }]}
              numberOfLines={2}
            >
              {produk.name}
            </Text>

            <View style={styles.hargaRow}>
              <Text style={[styles.txtHarga, { color: colors.primary }]}>
                Rp {hargaTampil.toLocaleString('id-ID')}
              </Text>
              <Text style={[styles.txtSatuan, { color: colors.textMuted }]}>
                {' '}/ {satuan}
              </Text>
            </View>
          </View>
        }
        footerContent={
          <View style={styles.footerContainer}>
            <TouchableOpacity
              style={[styles.btnAction, { backgroundColor: '#ef4444' }]}
              onPress={() => {
                if (onHapus) onHapus();
                onClose();
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.txtBtnAction}>BATAL</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btnAction, { backgroundColor: colors.border }]}
              onPress={() => setModalDetailVisible(true)}
              activeOpacity={0.8}
            >
              <Text style={[styles.txtBtnAction, { color: colors.textMain }]}>
                DETAIL
              </Text>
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
        <Pressable style={styles.container} onPress={() => Keyboard.dismiss()}>
          <View style={styles.rowForm}>
            <View style={styles.qtyStepperRow}>
              <TouchableOpacity
                style={[styles.btnStepper, { backgroundColor: colors.border }]}
                onPress={handleKurangQty}
                activeOpacity={0.7}
              >
                <Text style={[styles.txtStepper, { color: colors.textMain }]}>
                  -
                </Text>
              </TouchableOpacity>

              <View
                style={[
                  styles.inputWrapper,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.background,
                  },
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
                    if (textSelection !== undefined) setTextSelection(undefined);
                  }}
                  textAlign="center"
                  maxLength={5}
                  blurOnSubmit={true}
                />
              </View>

              <TouchableOpacity
                style={[styles.btnStepper, { backgroundColor: colors.primary }]}
                onPress={handleTambahQty}
                activeOpacity={0.7}
              >
                <Text style={[styles.txtStepper, { color: '#ffffff' }]}>+</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={[styles.rowForm, { marginBottom: 4 }]}>
            <TextInput
              style={[
                styles.inputFieldNote,
                {
                  color: colors.textMain,
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
              placeholder="Catatan item (opsional)..."
              placeholderTextColor={colors.textMuted}
              value={catatan}
              onChangeText={setCatatan}
              maxLength={40}
              blurOnSubmit={true}
            />
          </View>
        </Pressable>
      </ModalUniversal>

      <ModalDetail
        visible={modalDetailVisible}
        onClose={() => {
          setModalDetailVisible(false);
          setTimeout(() => inputRef.current?.focus(), 250);
        }}
        produk={{
          ...produk,
          selling_price:
            hargaKustomTemp !== undefined
              ? hargaKustomTemp.toString()
              : produk.selling_price,
          catatanItem: catatan,
        }}
        initialQty={parseInt(qty, 10) || 1}
        customerId={customerId}
        colors={colors}
        onSimpan={(qtyHasil, hargaHasil, catatanHasil) => {
          setQty(String(qtyHasil));
          setCatatan(catatanHasil);
          setHargaKustomTemp(hargaHasil);

          setModalDetailVisible(false);
          onClose();
          onSimpan(qtyHasil, hargaHasil, catatanHasil);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  headerWrap: {
    width: '100%',
    flexShrink: 1,
  },
  txtNamaProduk: {
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 22,
  },
  hargaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    marginTop: 4,
  },
  txtHarga: {
    fontSize: 16,
    fontWeight: '800',
  },
  txtSatuan: {
    fontSize: 13,
    fontWeight: '600',
  },
  container: {
    width: '100%',
    paddingTop: 0,
    paddingBottom: 8,
  },
  rowForm: {
    width: '100%',
    marginBottom: 12,
    alignItems: 'center',
  },
  qtyStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    gap: 8,
  },
  btnStepper: {
    width: 46,
    height: 44,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txtStepper: {
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 24,
  },
  inputWrapper: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    height: 44,
    justifyContent: 'center',
  },
  inputFieldQty: {
    fontSize: 20,
    fontWeight: '800',
    paddingVertical: 0,
  },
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
    gap: 6,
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