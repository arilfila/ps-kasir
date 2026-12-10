// app/transaksi-produk/retur-penjualan/retur-penjualan.tsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TouchableOpacity,
  StatusBar,
  TouchableWithoutFeedback,
  Alert,
  ActivityIndicator,
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useTokoTheme } from '../../../src/styles/theme';
import {
  ShoppingCart,
  FileEdit,
  FolderOpen,
  Share2,
  Save,
  Trash2,
  Edit3,
  RotateCcw,
  ArrowLeftRight,
} from 'lucide-react-native';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { useKeepAwake } from 'expo-keep-awake';
import { tembakAPI } from '../../../src/services/api';

import PilihCustomerModal from './pilih-customer';
import PilihTransaksiReturModal from './pilih-transaksi-retur';
import PilihProdukModal from './pilih-produk';
import ModalQty from './modal-qty';
import EditCatatanReturModal from './edit-catatan-retur';
import SimpanAntrianReturModal from './simpan-antrian-retur';
import DataAntrianReturModal from './data-antrian-retur';
import DataTransaksiReturModal from './data-transaksi-retur';

interface ItemKeranjangRetur {
  no: number;
  id_produk: number;
  keterangan: string;
  jml: number;
  harga: number;
  total: number;
  catatan: string;
  alasan_retur?: string;
}

interface ProdukReturEdit {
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

interface MetaRetur {
  kasir: string;
  no_retur: string;
  ref_transaction_id: number | null;
  ref_invoice: string;
  tanggal: string;
  customer_id: number | null;
  customer: string;
  antrian_name: string;
  catatanNota: string;
}

const generateNoRetur = (): string => `RTR-${Math.floor(100000 + Math.random() * 900000)}`;

const formatTanggalHariIni = (): string => {
  const today = new Date();
  return `${today.getFullYear()}/${String(today.getMonth() + 1).padStart(2, '0')}/${String(
    today.getDate()
  ).padStart(2, '0')}`;
};

const DummyModal = ({
  visible,
  onClose,
  title,
  colors,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  colors: any;
}) => (
  <ModalUniversal
    visible={visible}
    onClose={onClose}
    position="center"
    headerContent={
      <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textMain }}>{title}</Text>
    }
    footerContent={
      <TouchableOpacity
        style={{
          width: '100%',
          paddingVertical: 10,
          borderRadius: 6,
          backgroundColor: colors.border,
          alignItems: 'center',
        }}
        onPress={onClose}
      >
        <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMain }}>TUTUP</Text>
      </TouchableOpacity>
    }
  >
    <View style={{ paddingVertical: 20, alignItems: 'center' }}>
      <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>
        Tampilan UI Modal{' '}
        <Text style={{ fontWeight: '700', color: '#ef4444' }}>{title}</Text> akan dibuat pada tahap
        berikutnya.
      </Text>
    </View>
  </ModalUniversal>
);

const menuDataRetur = [
  {
    id: 'trx_member',
    Icon: ArrowLeftRight,
    wrapper: 'menuWrapperKiri',
    arrow: 'arrowKiri',
    pos: { left: 0 },
    items: [
      { label: 'Pilih Transaksi Asal', actionValue: 'Pilih Transaksi Asal' },
      { label: 'Pilih Customer', actionValue: 'Pilih Customer' },
      { label: 'Hapus Customer', actionValue: 'Hapus Customer', textColor: '#ef4444' },
    ],
  },
  {
    id: 'cart',
    Icon: ShoppingCart,
    wrapper: 'menuWrapperKiri',
    arrow: 'arrowKiriAltered',
    pos: { left: -20 },
    items: [{ label: 'Pilih Produk Retur', actionValue: 'Pilih Produk' }],
  },
  {
    id: 'edit',
    Icon: FileEdit,
    wrapper: 'menuWrapperTengah',
    arrow: 'arrowTengah',
    pos: { left: -80 },
    items: [{ label: 'Edit Catatan Retur', actionValue: 'Edit Catatan' }],
  },
  {
    id: 'folder',
    Icon: FolderOpen,
    wrapper: 'menuWrapperTengah',
    arrow: 'arrowTengah',
    pos: { left: -80 },
    items: [
      { label: 'Data Antrian Retur', actionValue: 'Data Antrian' },
      { label: 'Data Transaksi Retur', actionValue: 'Data Transaksi' },
    ],
  },
  {
    id: 'share',
    Icon: Share2,
    wrapper: 'menuWrapperKanan',
    arrow: 'arrowKananAltered',
    pos: { right: -20 },
    items: [{ label: 'Nota Digital Retur', actionValue: 'Nota Digital' }],
  },
  {
    id: 'save',
    Icon: Save,
    wrapper: 'menuWrapperKanan',
    arrow: 'arrowKanan',
    pos: { right: 0 },
    items: [{ label: 'Simpan Ke Antrian Retur', actionValue: 'Simpan Antrian' }],
  },
];

const decodeJwtUsername = (token: string): string => {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return 'Kasir Aktif';
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload)?.data?.username || 'Kasir Aktif';
  } catch (e) {
    return 'Kasir Aktif';
  }
};

const toTitleCase = (text: string): string => {
  if (!text) return '';
  return text
    .toLowerCase()
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const ActionDropdown = React.memo(
  ({ menu, menuTerbuka, toggleMenu, onAction, colors, warnaIkonTeksBlok, isDisabled }: any) => {
    return (
      <View style={styles[menu.wrapper as keyof typeof styles]}>
        <TouchableOpacity
          style={[styles.actionButtonTouch, isDisabled && { opacity: 0.35 }]}
          onPress={() => !isDisabled && toggleMenu(menu.id)}
          disabled={isDisabled}
          activeOpacity={0.6}
        >
          <menu.Icon size={22} color={warnaIkonTeksBlok} />
        </TouchableOpacity>

        {menuTerbuka === menu.id && !isDisabled && (
          <View
            style={[
              styles.dropdownBox,
              menu.pos,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles[menu.arrow as keyof typeof styles],
                { borderBottomColor: colors.card },
              ]}
            />
            {menu.items.map((item: any, idx: number) => (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.dropdownItem,
                  idx === menu.items.length - 1 && { borderBottomWidth: 0 },
                ]}
                onPress={() => onAction(item.actionValue)}
              >
                <Text
                  style={{
                    color: item.textColor || colors.textMain,
                    fontWeight: '500',
                    fontSize: 13,
                    letterSpacing: 0.1,
                  }}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    );
  }
);

export default function ReturPenjualanScreen() {
  useKeepAwake();
  const { colors, fonts, isDark } = useTokoTheme();

  const [menuTerbuka, setMenuTerbuka] = useState<string | null>(null);
  const [keranjangRetur, setKeranjangRetur] = useState<ItemKeranjangRetur[]>([]);
  const [lastEditedIndex, setLastEditedIndex] = useState<number | null>(null);
  const [selectedCartItem, setSelectedCartItem] = useState<{
    item: ItemKeranjangRetur;
    index: number;
  } | null>(null);
  const [modalAksiItemVisible, setModalAksiItemVisible] = useState(false);

  const [editingCartIndex, setEditingCartIndex] = useState<number | null>(null);
  const [produkEditQty, setProdukEditQty] = useState<ProdukReturEdit | null>(null);
  const [modalEditQtyVisible, setModalEditQtyVisible] = useState(false);

  const [modalPilihCustVisible, setModalPilihCustVisible] = useState(false);
  const [modalPilihTrxReturVisible, setModalPilihTrxReturVisible] = useState(false);
  const [isFromTrxAsal, setIsFromTrxAsal] = useState(false);
  const [statusViewRetur, setStatusViewRetur] = useState(false);

  const [modalProdukVisible, setModalProdukVisible] = useState(false);
  const [modalEditCatatanVisible, setModalEditCatatanVisible] = useState(false);
  const [modalSimpanAntrianVisible, setModalSimpanAntrianVisible] = useState(false);
  const [modalDataAntrianVisible, setModalDataAntrianVisible] = useState(false);
  const [modalDataTransaksiVisible, setModalDataTransaksiVisible] = useState(false);
  const [isProcessingRetur, setIsProcessingRetur] = useState(false);
  const [activeModalTitle, setActiveModalTitle] = useState<string | null>(null);

  const [meta, setMeta] = useState<MetaRetur>({
    kasir: '-',
    no_retur: '',
    ref_transaction_id: null,
    ref_invoice: '',
    tanggal: '',
    customer_id: null,
    customer: '',
    antrian_name: '',
    catatanNota: '',
  });

  useEffect(() => {
    const initReturPOS = async () => {
      let username = 'Kasir Aktif';
      let savedCustomer = '';
      let savedCustomerCustId: number | null = null;
      let savedNoRetur = '';
      let savedRefTrxId: number | null = null;
      let savedRefInvoice = '';
      let savedNote = '';

      try {
        const token = await SecureStore.getItemAsync('user_token');
        if (token) username = decodeJwtUsername(token);

        savedCustomer = (await SecureStore.getItemAsync('retur_saved_customer')) || '';
        const cid = await SecureStore.getItemAsync('retur_saved_customer_id');
        if (cid) savedCustomerCustId = parseInt(cid, 10);

        savedNoRetur = (await SecureStore.getItemAsync('retur_saved_no_retur')) || '';
        const rtid = await SecureStore.getItemAsync('retur_saved_ref_trx_id');
        if (rtid) savedRefTrxId = parseInt(rtid, 10);

        savedRefInvoice = (await SecureStore.getItemAsync('retur_saved_ref_invoice')) || '';
        savedNote = (await SecureStore.getItemAsync('retur_saved_note')) || '';

        const localCart = await SecureStore.getItemAsync('retur_saved_cart');
        if (localCart) setKeranjangRetur(JSON.parse(localCart));
      } catch (e) {
        console.error('Gagal inisialisasi Retur POS:', e);
      }

      setMeta({
        kasir: String(username),
        no_retur: savedNoRetur || generateNoRetur(),
        ref_transaction_id: savedRefTrxId,
        ref_invoice: savedRefInvoice,
        tanggal: formatTanggalHariIni(),
        customer_id: savedCustomerCustId,
        customer: savedCustomer,
        antrian_name: '',
        catatanNota: savedNote,
      });
    };
    initReturPOS();
  }, []);

  const bersihkanStateSetelahSelesai = useCallback(async () => {
    try {
      setKeranjangRetur([]);
      setIsFromTrxAsal(false);
      setStatusViewRetur(false);
      setLastEditedIndex(null);

      await SecureStore.deleteItemAsync('retur_saved_cart');
      await SecureStore.deleteItemAsync('retur_saved_no_retur');
      await SecureStore.deleteItemAsync('retur_saved_ref_trx_id');
      await SecureStore.deleteItemAsync('retur_saved_ref_invoice');
      await SecureStore.deleteItemAsync('retur_saved_note');
      await SecureStore.deleteItemAsync('retur_saved_customer');
      await SecureStore.deleteItemAsync('retur_saved_customer_id');

      setMeta((prev) => ({
        ...prev,
        no_retur: generateNoRetur(),
        ref_transaction_id: null,
        ref_invoice: '',
        tanggal: formatTanggalHariIni(),
        customer_id: null,
        customer: '',
        antrian_name: '',
        catatanNota: '',
      }));
    } catch (e) {
      console.error('Gagal membersihkan state retur:', e);
    }
  }, []);

  const eksekusiResetStateRetur = useCallback(() => {
    if (statusViewRetur) {
      bersihkanStateSetelahSelesai();
      return;
    }

    Alert.alert(
      'Konfirmasi Reset',
      'Apakah Anda yakin ingin membatalkan dan mereset keranjang retur ini?',
      [
        { text: 'Tidak', style: 'cancel' },
        {
          text: 'Ya, Reset',
          style: 'destructive',
          onPress: bersihkanStateSetelahSelesai,
        },
      ]
    );
  }, [statusViewRetur, bersihkanStateSetelahSelesai]);

  const isMenuDisabled = useCallback(
    (menuId: string) => {
      if (statusViewRetur) {
        return menuId === 'trx_member' || menuId === 'cart' || menuId === 'edit' || menuId === 'save';
      }
      return false;
    },
    [statusViewRetur]
  );

  const updateSavedCustomer = useCallback(async (idCust: number | null, namaCust: string) => {
    try {
      const namaVal = namaCust || '';
      setMeta((prev) => ({ ...prev, customer_id: idCust, customer: namaVal }));
      if (namaVal) {
        await SecureStore.setItemAsync('retur_saved_customer', namaVal);
        if (idCust !== null) {
          await SecureStore.setItemAsync('retur_saved_customer_id', String(idCust));
        } else {
          await SecureStore.deleteItemAsync('retur_saved_customer_id');
        }
      } else {
        await SecureStore.deleteItemAsync('retur_saved_customer');
        await SecureStore.deleteItemAsync('retur_saved_customer_id');
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const updateSavedNote = useCallback(async (catatanBaru: string) => {
    try {
      const val = catatanBaru || '';
      setMeta((prev) => ({ ...prev, catatanNota: val }));
      if (val) {
        await SecureStore.setItemAsync('retur_saved_note', val);
      } else {
        await SecureStore.deleteItemAsync('retur_saved_note');
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const handleProsesRetur = useCallback(async () => {
    if (isProcessingRetur || statusViewRetur) return;

    if (keranjangRetur.length === 0) {
      Alert.alert('Keranjang Kosong', 'Tambahkan minimal 1 item produk untuk diproses retur.');
      return;
    }

    setIsProcessingRetur(true);
    try {
      const payload = {
        return_number: meta.no_retur,
        reference_transaction_id: meta.ref_transaction_id,
        reference_invoice: meta.ref_invoice || null,
        customer_id: meta.customer_id,
        note: meta.catatanNota || '',
        is_queue: false,
        items: keranjangRetur.map((item) => ({
          product_id: item.id_produk,
          product_name: item.keterangan,
          qty: item.jml,
          price: item.harga,
          subtotal: item.total,
          note: item.catatan || '',
          return_reason: item.alasan_retur || '',
        })),
      };

      const respon = await tembakAPI('/api/retur-penjualan/proses-retur.php', payload);

      if (respon?.status === true) {
        Alert.alert('Berhasil', respon.message || 'Retur penjualan berhasil diproses.', [
          {
            text: 'OK',
            onPress: bersihkanStateSetelahSelesai,
          },
        ]);
      } else {
        Alert.alert('Gagal', respon?.message || 'Gagal memproses retur penjualan.');
      }
    } catch (error) {
      console.error('Error proses retur:', error);
      Alert.alert('Kesalahan Jaringan', 'Tidak dapat terhubung ke server untuk memproses retur.');
    } finally {
      setIsProcessingRetur(false);
    }
  }, [isProcessingRetur, statusViewRetur, keranjangRetur, meta, bersihkanStateSetelahSelesai]);

  const handleTambahProdukManual = useCallback(
    (produk: any, qty: number) => {
      if (statusViewRetur) return;
      const hargaNominal = parseFloat(produk.selling_price) || 0;

      setKeranjangRetur((prev) => {
        const indexAda = prev.findIndex((item) => item.id_produk === produk.id);
        let barisBaru: ItemKeranjangRetur[];

        if (indexAda !== -1) {
          barisBaru = prev.map((item, idx) => {
            if (idx === indexAda) {
              const newQty = item.jml + qty;
              return {
                ...item,
                jml: newQty,
                harga: hargaNominal,
                total: newQty * hargaNominal,
                catatan: produk.catatanItem || item.catatan,
              };
            }
            return item;
          });
          setLastEditedIndex(indexAda);
        } else {
          const newItem: ItemKeranjangRetur = {
            no: prev.length + 1,
            id_produk: produk.id,
            keterangan: produk.name,
            jml: qty,
            harga: hargaNominal,
            total: qty * hargaNominal,
            catatan: produk.catatanItem || '',
          };
          barisBaru = [...prev, newItem];
          setLastEditedIndex(barisBaru.length - 1);
        }

        SecureStore.setItemAsync('retur_saved_cart', JSON.stringify(barisBaru));
        return barisBaru;
      });
    },
    [statusViewRetur]
  );

  const handleUpdateItemKeranjang = useCallback(
    (targetIndex: number, qtyBaru: number, hargaBaru: number, catatanBaru: string) => {
      if (statusViewRetur) return;
      setLastEditedIndex(targetIndex);
      setKeranjangRetur((prev) => {
        const listTerbaru = prev.map((item, idx) => {
          if (idx === targetIndex) {
            return {
              ...item,
              jml: qtyBaru,
              harga: hargaBaru,
              total: qtyBaru * hargaBaru,
              catatan: catatanBaru,
            };
          }
          return item;
        });
        SecureStore.setItemAsync('retur_saved_cart', JSON.stringify(listTerbaru));
        return listTerbaru;
      });
    },
    [statusViewRetur]
  );

  const handleBukaEditItem = useCallback(
    (itemObj: ItemKeranjangRetur, index: number) => {
      if (statusViewRetur) return;
      setModalAksiItemVisible(false);
      setEditingCartIndex(index);
      setProdukEditQty({
        id: itemObj.id_produk,
        code: '',
        name: itemObj.keterangan,
        unit: 'Pcs',
        selling_price: String(itemObj.harga),
        stock: 999,
        initialQty: itemObj.jml,
        catatanItem: itemObj.catatan,
        hargaKustom: itemObj.harga,
      });
      setModalEditQtyVisible(true);
    },
    [statusViewRetur]
  );

  const handleHapusItem = useCallback(
    (targetIndex: number) => {
      if (statusViewRetur) return;
      setKeranjangRetur((prev) => {
        const terfilter = prev.filter((_, idx) => idx !== targetIndex);
        const reIndexed = terfilter.map((item, idx) => ({ ...item, no: idx + 1 }));
        SecureStore.setItemAsync('retur_saved_cart', JSON.stringify(reIndexed));
        return reIndexed;
      });
      setModalAksiItemVisible(false);
      setSelectedCartItem(null);
      setLastEditedIndex(null);
    },
    [statusViewRetur]
  );

  const handlePilihTransaksiPenjualanAsal = useCallback((master: any, dataKeranjang: any[]) => {
    const listReturFormated: ItemKeranjangRetur[] = dataKeranjang.map((item, idx) => ({
      no: idx + 1,
      id_produk: item.id_produk || 0,
      keterangan: item.keterangan || 'Produk Tanpa Nama',
      jml: item.jml || 1,
      harga: item.harga || 0,
      total: (item.jml || 1) * (item.harga || 0),
      catatan: item.catatan || '',
    }));

    setKeranjangRetur(listReturFormated);
    setIsFromTrxAsal(true);
    setStatusViewRetur(false);
    setLastEditedIndex(null);

    setMeta((prev) => ({
      ...prev,
      ref_transaction_id: master.id || null,
      ref_invoice: master.invoice_number || '',
      customer_id: master.customer_id || null,
      customer: master.customer_name || 'Umum',
    }));

    SecureStore.setItemAsync('retur_saved_cart', JSON.stringify(listReturFormated));
    if (master.id) SecureStore.setItemAsync('retur_saved_ref_trx_id', String(master.id));
    if (master.invoice_number) {
      SecureStore.setItemAsync('retur_saved_ref_invoice', master.invoice_number);
    }
    if (master.customer_name) {
      SecureStore.setItemAsync('retur_saved_customer', master.customer_name);
    }
    if (master.customer_id) {
      SecureStore.setItemAsync('retur_saved_customer_id', String(master.customer_id));
    }
  }, []);

  const handleMuatReturDariServer = useCallback(
    async (master: any, dataKeranjang: any[], isViewMode: boolean) => {
      try {
        const formatted: ItemKeranjangRetur[] = dataKeranjang.map((item, idx) => ({
          no: idx + 1,
          id_produk: Number(item.id_produk) || 0,
          keterangan: item.keterangan || 'Item Retur',
          jml: Number(item.jml) || 1,
          harga: Number(item.harga) || 0,
          total: (Number(item.jml) || 1) * (Number(item.harga) || 0),
          catatan: item.catatan || '',
        }));

        setKeranjangRetur(formatted);
        setStatusViewRetur(isViewMode);
        setIsFromTrxAsal(Boolean(master.reference_transaction_id));
        setLastEditedIndex(null);

        const custId = master.customer_id ? Number(master.customer_id) : null;
        const custName = custId ? master.customer_name || '' : '';

        setMeta((prev) => ({
          ...prev,
          no_retur: master.return_number || prev.no_retur,
          ref_transaction_id: master.reference_transaction_id
            ? Number(master.reference_transaction_id)
            : null,
          ref_invoice: master.reference_invoice || '',
          tanggal: master.tanggal || prev.tanggal,
          customer_id: custId,
          customer: custName,
          antrian_name: master.antrian_name || '',
          catatanNota: master.note || '',
        }));

        if (!isViewMode) {
          await SecureStore.setItemAsync('retur_saved_cart', JSON.stringify(formatted));
          await SecureStore.setItemAsync('retur_saved_no_retur', master.return_number || '');
          await SecureStore.setItemAsync('retur_saved_note', master.note || '');
          if (master.reference_invoice) {
            await SecureStore.setItemAsync('retur_saved_ref_invoice', master.reference_invoice);
          }
          if (custName) {
            await SecureStore.setItemAsync('retur_saved_customer', custName);
          }
        }
      } catch (e) {
        console.error('Gagal memuat data retur dari server:', e);
      }
    },
    []
  );

  const aksiMenu = useCallback(
    (actionValue: string) => {
      setMenuTerbuka(null);
      if (actionValue === 'Pilih Transaksi Asal') {
        setModalPilihTrxReturVisible(true);
      } else if (actionValue === 'Pilih Produk') {
        setModalProdukVisible(true);
      } else if (actionValue === 'Pilih Customer') {
        if (isFromTrxAsal) {
          Alert.alert(
            'Customer Terkunci',
            'Data customer diambil otomatis dari invoice transaksi asal dan tidak dapat diubah.'
          );
          return;
        }
        setModalPilihCustVisible(true);
      } else if (actionValue === 'Edit Catatan') {
        setModalEditCatatanVisible(true);
      } else if (actionValue === 'Hapus Customer') {
        if (isFromTrxAsal) {
          Alert.alert(
            'Customer Terkunci',
            'Data customer diambil otomatis dari invoice transaksi asal dan tidak dapat dihapus.'
          );
          return;
        }
        updateSavedCustomer(null, '');
      } else if (actionValue === 'Simpan Antrian') {
        if (keranjangRetur.length === 0) {
          Alert.alert('Keranjang Kosong', 'Tambahkan minimal 1 item retur sebelum menyimpan ke antrian.');
          return;
        }
        setModalSimpanAntrianVisible(true);
      } else if (actionValue === 'Data Antrian') {
        setModalDataAntrianVisible(true);
      } else if (actionValue === 'Data Transaksi') {
        setModalDataTransaksiVisible(true);
      } else {
        setActiveModalTitle(actionValue);
      }
    },
    [isFromTrxAsal, keranjangRetur.length, updateSavedCustomer]
  );

  const warnaLatarBlok = isDark ? '#f63b3b' : '#1a4298';
  const warnaIkonTeksBlok = '#ffffff';

  const totalNominalRetur = useMemo(() => {
    return keranjangRetur.reduce((acc, curr) => acc + curr.total, 0);
  }, [keranjangRetur]);

  const metaHeaderData = useMemo(() => {
    const rows = [
      { label: 'Kasir', val: meta.kasir, color: colors.textMain },
      { label: 'No. Retur', val: meta.no_retur, color: colors.textMain },
      {
        label: 'Ref. Invoice Asal',
        val: meta.ref_invoice || '(Belum Dipilih)',
        color: meta.ref_invoice ? colors.primary : colors.textMuted,
      },
      { label: 'Tanggal', val: meta.tanggal, color: colors.textMain },
      {
        label: 'Customer',
        val: meta.customer || 'Umum',
        color: meta.customer ? colors.primary : colors.textMain,
      },
    ];

    if (statusViewRetur) {
      rows.push({
        label: 'Status',
        val: 'RIWAYAT RETUR TERSIMPAN (READ-ONLY)',
        color: '#ef4444',
      });
    }

    if (meta.catatanNota) {
      rows.push({ label: 'Catatan', val: meta.catatanNota, color: colors.textMuted });
    }
    return rows;
  }, [
    meta.kasir,
    meta.no_retur,
    meta.ref_invoice,
    meta.tanggal,
    meta.customer,
    meta.catatanNota,
    statusViewRetur,
    colors,
  ]);

  const renderItemKeranjang = useCallback(
    ({ item, index }: { item: ItemKeranjangRetur; index: number }) => {
      const isRecentlyEdited = index === lastEditedIndex;

      return (
        <TouchableOpacity
          activeOpacity={statusViewRetur ? 1 : 0.6}
          onPress={() => {
            if (!statusViewRetur) {
              setSelectedCartItem({ item, index });
              setModalAksiItemVisible(true);
            }
          }}
          style={[
            styles.tableRow,
            { borderBottomColor: colors.border },
            isRecentlyEdited && { backgroundColor: isDark ? '#1e3a8a55' : '#fef08a64' },
          ]}
        >
          <View style={[styles.colNo, { borderRightColor: colors.border }]}>
            <Text style={{ color: colors.textMuted, textAlign: 'center', fontSize: 11 }}>
              {item.no}
            </Text>
          </View>

          <View style={[styles.colKeterangan, { borderRightColor: colors.border }]}>
            <Text
              style={{
                fontSize: isRecentlyEdited ? 14 : 13,
                color: colors.textMain,
                fontWeight: isRecentlyEdited ? '800' : '600',
              }}
            >
              {toTitleCase(item.keterangan)}
              {item.catatan ? (
                <Text style={{ color: '#ef4444', fontWeight: '700' }}> ({item.catatan})</Text>
              ) : null}
            </Text>
            <Text style={styles.txtHargaUnitKecKecil}>
              @Rp {item.harga.toLocaleString('id-ID')}
            </Text>
          </View>

          <View style={[styles.colJml, { borderRightColor: colors.border }]}>
            <Text
              style={{
                color: colors.textMain,
                textAlign: 'center',
                fontSize: isRecentlyEdited ? 14 : 12,
                fontWeight: isRecentlyEdited ? '900' : '700',
              }}
            >
              {item.jml}
            </Text>
          </View>

          <View style={styles.colTotal}>
            <Text
              style={{
                color: colors.textMain,
                textAlign: 'right',
                fontSize: 13,
                fontWeight: '800',
              }}
            >
              {item.total.toLocaleString('id-ID')}
            </Text>
          </View>
        </TouchableOpacity>
      );
    },
    [colors, lastEditedIndex, isDark, statusViewRetur]
  );

  return (
    <TouchableWithoutFeedback onPress={() => setMenuTerbuka(null)}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <StatusBar
          barStyle={isDark ? 'light-content' : 'dark-content'}
          backgroundColor={colors.background}
        />

        {/* ACTION BAR ATAS */}
        <View
          style={[
            styles.topActionBar,
            { backgroundColor: warnaLatarBlok, borderBottomColor: colors.border },
          ]}
        >
          <View style={styles.actionRow}>
            {menuDataRetur.map((menu) => (
              <ActionDropdown
                key={menu.id}
                menu={menu}
                menuTerbuka={menuTerbuka}
                toggleMenu={(id: string) => setMenuTerbuka(menuTerbuka === id ? null : id)}
                onAction={aksiMenu}
                colors={colors}
                warnaIkonTeksBlok={warnaIkonTeksBlok}
                isDisabled={isMenuDisabled(menu.id)}
              />
            ))}
          </View>
        </View>

        {/* META HEADER */}
        <View style={{ backgroundColor: colors.card }}>
          {metaHeaderData.map((item, idx, arr) => (
            <View
              key={idx}
              style={[
                styles.metaRow,
                {
                  borderBottomColor: colors.border,
                  borderBottomWidth: idx === arr.length - 1 ? 1 : StyleSheet.hairlineWidth,
                },
              ]}
            >
              <Text style={styles.metaLabelTxt}>{item.label}</Text>
              <Text style={[styles.metaValTxt, { color: item.color }]}>{item.val}</Text>
            </View>
          ))}
        </View>

        {/* HEADER TABEL */}
        <View
          style={[
            styles.tableHeader,
            { backgroundColor: warnaLatarBlok, borderBottomColor: colors.border },
          ]}
        >
          <View style={[styles.colNo, { borderRightColor: colors.border }]}>
            <Text
              style={[
                styles.tableHeaderTxt,
                {
                  color: warnaIkonTeksBlok,
                  fontSize: fonts.sizeLabel,
                  fontWeight: fonts.weightBold,
                },
              ]}
            >
              NO
            </Text>
          </View>
          <View style={[styles.colKeterangan, { borderRightColor: colors.border }]}>
            <Text
              style={[
                styles.tableHeaderTxt,
                {
                  color: warnaIkonTeksBlok,
                  fontSize: fonts.sizeLabel,
                  fontWeight: fonts.weightBold,
                  textAlign: 'left',
                },
              ]}
            >
              ITEM RETUR
            </Text>
          </View>
          <View style={[styles.colJml, { borderRightColor: colors.border }]}>
            <Text
              style={[
                styles.tableHeaderTxt,
                {
                  color: warnaIkonTeksBlok,
                  fontSize: fonts.sizeLabel,
                  fontWeight: fonts.weightBold,
                },
              ]}
            >
              JML
            </Text>
          </View>
          <View style={styles.colTotal}>
            <Text
              style={[
                styles.tableHeaderTxt,
                {
                  color: warnaIkonTeksBlok,
                  fontSize: fonts.sizeLabel,
                  fontWeight: fonts.weightBold,
                  textAlign: 'right',
                },
              ]}
            >
              SUBTOTAL
            </Text>
          </View>
        </View>

        {/* LIST DAFTAR RETUR */}
        {keranjangRetur.length === 0 ? (
          <View style={styles.emptyContainer}>
            <RotateCcw size={42} color="#ef4444" style={{ marginBottom: 12, opacity: 0.6 }} />
            <Text
              style={{
                color: colors.textMuted,
                fontSize: fonts.sizeContent,
                textAlign: 'center',
                lineHeight: 20,
              }}
            >
              Belum ada item barang yang di-retur.{'\n'}Tekan{' '}
              <Text style={{ fontWeight: '700', color: '#ef4444' }}>Ikon Paling Kiri</Text> untuk
              memilih transaksi asal.
            </Text>
          </View>
        ) : (
          <FlatList
            data={keranjangRetur}
            keyExtractor={(item, index) => `${item.id_produk}-${index}`}
            renderItem={renderItemKeranjang}
            style={styles.scrollContainer}
            showsVerticalScrollIndicator={true}
          />
        )}

        {/* BOTTOM STICKY PANEL */}
        <View
          style={[
            styles.bottomStickyPanel,
            { backgroundColor: warnaLatarBlok, borderTopColor: colors.border },
          ]}
        >
          <View style={styles.grandTotalRow}>
            <Text
              style={[
                styles.txtGrandTotalLabel,
                { color: warnaIkonTeksBlok, fontWeight: '700' },
              ]}
            >
              TOTAL REFUND RETUR
            </Text>
            <Text
              style={[
                styles.txtGrandTotalValue,
                { color: warnaIkonTeksBlok, fontWeight: '900', fontSize: 18 },
              ]}
            >
              Rp {totalNominalRetur.toLocaleString('id-ID')}
            </Text>
          </View>

          {keranjangRetur.length === 0 || statusViewRetur ? (
            <TouchableOpacity
              style={[styles.btnResetFull, { backgroundColor: 'rgba(255,255,255,0.2)' }]}
              activeOpacity={0.8}
              onPress={eksekusiResetStateRetur}
            >
              <Text style={[styles.txtBtnPiutang, { color: warnaIkonTeksBlok }]}>
                {statusViewRetur ? 'TUTUP RIWAYAT RETUR' : 'RESET RETUR'}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                style={[styles.btnPiutangBatal, { backgroundColor: 'rgba(255,255,255,0.2)' }]}
                activeOpacity={0.8}
                onPress={eksekusiResetStateRetur}
                disabled={isProcessingRetur}
              >
                <Text style={[styles.txtBtnPiutang, { color: warnaIkonTeksBlok }]}>RESET</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.btnPiutangBayar,
                  { backgroundColor: '#ef4444', opacity: isProcessingRetur ? 0.65 : 1 },
                ]}
                activeOpacity={0.8}
                onPress={handleProsesRetur}
                disabled={isProcessingRetur}
              >
                {isProcessingRetur ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={[styles.txtBtnPiutang, { color: '#ffffff', fontWeight: '900' }]}>
                    PROSES RETUR
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* MODAL AKSI ITEM KERANJANG: 2 TOMBOL (EDIT & HAPUS) */}
        <ModalUniversal
          visible={modalAksiItemVisible}
          onClose={() => setModalAksiItemVisible(false)}
          position="bottom"
          scrollable={false}
          headerContent={
            <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textMain }} numberOfLines={1}>
              {selectedCartItem?.item.keterangan}
            </Text>
          }
        >
          <View style={styles.aksiItemRow}>
            <TouchableOpacity
              style={[styles.btnActionPop, { backgroundColor: colors.primary }]}
              onPress={() =>
                selectedCartItem && handleBukaEditItem(selectedCartItem.item, selectedCartItem.index)
              }
              activeOpacity={0.8}
            >
              <Edit3 size={16} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.txtBtnPop}>EDIT</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btnActionPop, { backgroundColor: '#ef4444' }]}
              onPress={() => selectedCartItem && handleHapusItem(selectedCartItem.index)}
              activeOpacity={0.8}
            >
              <Trash2 size={16} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.txtBtnPop}>HAPUS</Text>
            </TouchableOpacity>
          </View>
        </ModalUniversal>

        {/* MODAL EDIT ITEM KERANJANG (QTY, HARGA, CATATAN) */}
        <ModalQty
          visible={modalEditQtyVisible}
          onClose={() => {
            setModalEditQtyVisible(false);
            setEditingCartIndex(null);
          }}
          produk={produkEditQty}
          customerId={meta.customer_id}
          colors={colors}
          onSimpan={(qtyHasil, hargaKustom, catatanHasil) => {
            if (produkEditQty && editingCartIndex !== null) {
              const hargaFinal =
                hargaKustom !== undefined ? hargaKustom : parseFloat(produkEditQty.selling_price);
              handleUpdateItemKeranjang(editingCartIndex, qtyHasil, hargaFinal, catatanHasil || '');
              setEditingCartIndex(null);
            }
          }}
        />

        <PilihProdukModal
          visible={modalProdukVisible}
          onClose={() => setModalProdukVisible(false)}
          colors={colors}
          customerId={meta.customer_id}
          onPilihProduk={(produk, qty) => {
            handleTambahProdukManual(produk, qty);
          }}
        />

        <PilihCustomerModal
          visible={modalPilihCustVisible}
          onClose={() => setModalPilihCustVisible(false)}
          colors={colors}
          currentCustomerId={meta.customer_id}
          onPilihCustomer={(id: number, name: string) => updateSavedCustomer(id, name)}
        />

        <PilihTransaksiReturModal
          visible={modalPilihTrxReturVisible}
          onClose={() => setModalPilihTrxReturVisible(false)}
          colors={colors}
          onPilihTransaksi={handlePilihTransaksiPenjualanAsal}
        />

        <EditCatatanReturModal
          visible={modalEditCatatanVisible}
          onClose={() => setModalEditCatatanVisible(false)}
          currentNote={meta.catatanNota}
          colors={colors}
          onSimpan={updateSavedNote}
        />

        <SimpanAntrianReturModal
          visible={modalSimpanAntrianVisible}
          onClose={() => setModalSimpanAntrianVisible(false)}
          colors={colors}
          dataRetur={{
            no_retur: meta.no_retur,
            ref_transaction_id: meta.ref_transaction_id,
            ref_invoice: meta.ref_invoice,
            customer_id: meta.customer_id,
            customer: meta.customer,
            antrian_name: meta.antrian_name,
            catatanNota: meta.catatanNota,
            totalRefund: totalNominalRetur,
            keranjang: keranjangRetur,
          }}
          onSukses={bersihkanStateSetelahSelesai}
        />

        <DataAntrianReturModal
          visible={modalDataAntrianVisible}
          onClose={() => setModalDataAntrianVisible(false)}
          colors={colors}
          onPilihAntrian={(m, k) => handleMuatReturDariServer(m, k, false)}
        />

        <DataTransaksiReturModal
          visible={modalDataTransaksiVisible}
          onClose={() => setModalDataTransaksiVisible(false)}
          colors={colors}
          onPilihTransaksiRetur={(m, k) => handleMuatReturDariServer(m, k, true)}
        />

        {activeModalTitle && (
          <DummyModal
            visible={!!activeModalTitle}
            onClose={() => setActiveModalTitle(null)}
            title={activeModalTitle}
            colors={colors}
          />
        )}
      </View>
    </TouchableWithoutFeedback>
  );
}

const baseArrow: any = {
  position: 'absolute',
  top: -8,
  width: 0,
  height: 0,
  borderStyle: 'solid',
  borderLeftWidth: 8,
  borderRightWidth: 8,
  borderBottomWidth: 8,
  borderLeftColor: 'transparent',
  borderRightColor: 'transparent',
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  topActionBar: {
    paddingVertical: 0,
    paddingHorizontal: 0,
    borderBottomWidth: StyleSheet.hairlineWidth,
    zIndex: 999,
  },
  actionRow: { flexDirection: 'row', alignItems: 'center', width: '100%' },
  actionButtonTouch: {
    width: '100%',
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuWrapperKiri: { flex: 1, position: 'relative', alignItems: 'center' },
  menuWrapperTengah: { flex: 1, position: 'relative', alignItems: 'center' },
  menuWrapperKanan: { flex: 1, position: 'relative', alignItems: 'center' },
  dropdownBox: {
    position: 'absolute',
    top: 40,
    width: 210,
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 6,
    zIndex: 1000,
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#e5e7eb',
  },
  arrowKiri: { ...baseArrow, left: 10 },
  arrowKiriAltered: { ...baseArrow, left: 28 },
  arrowTengah: { ...baseArrow, left: 82 },
  arrowKananAltered: { ...baseArrow, right: 28 },
  arrowKanan: { ...baseArrow, right: 10 },

  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  metaLabelTxt: { fontSize: 11, fontWeight: '400', color: '#6b7280' },
  metaValTxt: { fontSize: 11, fontWeight: '600' },

  tableHeader: { flexDirection: 'row', width: '100%', borderTopWidth: 1.5, borderBottomWidth: 1.5 },
  tableHeaderTxt: { textAlign: 'center' },

  colNo: { width: 32, paddingVertical: 4, justifyContent: 'center', borderRightWidth: 1.5 },
  colKeterangan: {
    flex: 3,
    paddingVertical: 4,
    paddingHorizontal: 8,
    justifyContent: 'center',
    borderRightWidth: 1.5,
  },
  txtHargaUnitKecKecil: { fontSize: 10, marginTop: 2, fontWeight: '400', color: '#ef4444' },
  colJml: { width: 48, paddingVertical: 4, justifyContent: 'center', borderRightWidth: 1.5 },
  colTotal: { flex: 1.2, paddingVertical: 4, paddingRight: 6, justifyContent: 'center' },

  tableRow: { flexDirection: 'row', width: '100%', borderBottomWidth: 1.5 },
  scrollContainer: { flex: 1 },
  emptyContainer: {
    flex: 1,
    paddingVertical: 60,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomStickyPanel: {
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 14,
    borderTopWidth: 1,
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    paddingHorizontal: 4,
  },
  txtGrandTotalLabel: { fontSize: 13, letterSpacing: 0.2 },
  txtGrandTotalValue: { fontSize: 16 },

  btnResetFull: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPiutangBatal: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPiutangBayar: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txtBtnPiutang: { fontSize: 13, fontWeight: '700', letterSpacing: 0.3 },

  aksiItemRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    paddingVertical: 10,
  },
  btnActionPop: {
    flex: 1,
    flexDirection: 'row',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txtBtnPop: { color: '#ffffff', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
});