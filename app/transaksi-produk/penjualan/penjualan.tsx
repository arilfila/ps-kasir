// app/transaksi-produk/penjualan/penjualan.tsx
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
  ActivityIndicator 
} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useTokoTheme } from '../../../src/styles/theme';
import { UserSquare2, ShoppingCart, FileEdit, FolderOpen, Share2, Save, Trash2, Edit3, CheckSquare } from 'lucide-react-native';
import { tembakAPI } from '../../../src/services/api';
import Toast from 'react-native-toast-message';
import { buatDanBagikanNotaPdf } from '../nota-pdf-helper';
import { cetakStrukPenjualan } from '../printer-helper';
import PilihCustomerModal from './pilih-customer'; 
import TambahCustomerModal from './tambah-customer';
import PilihProdukModal from './pilih-produk';
import ModalFormProduk from './tambah-produk'; 
import ModalQty from './modal-qty'; 
import EditNomorTransaksiModal from './edit-nomor-transaksi';
import EditCatatanTransaksiModal from './edit-catatan-transaksi';
import NotaDigitalModal from './nota-digital';
import SimpanAntrianModal from './simpan-antrian';
import DataAntrianModal from './data-antrian';
import DataTransaksiModal from './data-transaksi';
import ModalPembayaran from './modal-pembayaran';
import BayarKreditModal from './bayar-kredit';
import ModalUniversal from '../../../src/components/ModalUniversal';
import { renderBarisTabelPiutang } from './bayar-piutang';
import { useKeepAwake } from 'expo-keep-awake'; // 👈 Tambahkan baris ini

interface Produk { 
  id: number; 
  code: string; 
  name: string; 
  unit: string; 
  selling_price: string; 
  stock: number; 
  initialQty?: number;
  catatanItem?: string;
}

interface ItemKeranjang { 
  no: number; 
  id_produk: number; 
  keterangan: string; 
  jml: number; 
  harga: number; 
  total: number; 
  catatan: string; 
}

const menuData = [
  { id: 'member', Icon: UserSquare2, wrapper: 'menuWrapperKiri', arrow: 'arrowKiri', pos: { left: 0 }, items: [{ label: 'Pilih Customer', actionValue: 'Pilih Customer' }, { label: 'Tambah Customer', actionValue: 'Tambah Customer' }, { label: 'Hapus Customer', actionValue: 'Hapus Customer', textColor: '#ef4444' }] },
  { id: 'cart', Icon: ShoppingCart, wrapper: 'menuWrapperKiri', arrow: 'arrowKiriAltered', pos: { left: -20 }, items: [{ label: 'Pilih Produk', actionValue: 'Pilih Produk' }, { label: 'Tambah Produk', actionValue: 'Tambah Produk' }] },
  { id: 'edit', Icon: FileEdit, wrapper: 'menuWrapperTengah', arrow: 'arrowTengah', pos: { left: -80 }, items: [{ label: 'Edit No Transaksi', actionValue: 'Edit No Transaksi' }, { label: 'Edit Catatan Transaksi', actionValue: 'Edit Catatan' }] },
  { id: 'folder', Icon: FolderOpen, wrapper: 'menuWrapperTengah', arrow: 'arrowTengah', pos: { left: -80 }, items: [{ label: 'Data Antrian', actionValue: 'Data Antrian' }, { label: 'Data Transaksi', actionValue: 'Data Transaksi' }, { label: 'Data Transaksi Customer', actionValue: 'Data Transaksi Cust' }] },
  { id: 'share', Icon: Share2, wrapper: 'menuWrapperKanan', arrow: 'arrowKananAltered', pos: { right: -20 }, items: [{ label: 'Print Struk', actionValue: 'Print Struk' }, { label: 'Nota Digital', actionValue: 'Nota Digital' }, { label: 'Nota PDF', actionValue: 'Nota PDF' }] },
  { id: 'save', Icon: Save, wrapper: 'menuWrapperKanan', arrow: 'arrowKanan', pos: { right: 0 }, items: [{ label: 'Simpan Ke Antrian', actionValue: 'Simpan Antrian' }, { label: 'Bayar Secara Kredit', actionValue: 'Bayar Kredit' }] },
];

const decodeJwtUsername = (token: string): string => {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return 'Kasir Aktif';
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload)?.data?.username || 'Kasir Aktif';
  } catch (e) {
    return 'Kasir Aktif';
  }
};


const toTitleCase = (text: string) => {
  if (!text) return '';
  return text
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

const ActionDropdown = React.memo(({ menu, menuTerbuka, toggleMenu, onAction, colors, warnaIkonTeksBlok, isDisabled, nominalPiutang, isModePiutang }: any) => {
  const renderItems = useMemo(() => {
    let items = [...menu.items];
    if (menu.id === 'cart' && nominalPiutang > 0) {
      items.push({ 
        label: `+ Bayar Piutang (Rp ${nominalPiutang.toLocaleString('id-ID')})`, 
        actionValue: 'Bayar Piutang', 
        textColor: '#ea580c' 
      });
    }

    if (menu.id === 'save' && isModePiutang) {
      items = items.map(it => {
        if (it.actionValue === 'Bayar Kredit') {
          return { ...it, isDisabled: true, textColor: '#9ca3af' };
        }
        return it;
      });
    }

    return items;
  }, [menu.items, menu.id, nominalPiutang, isModePiutang]);

  return (
    <View style={styles[menu.wrapper as keyof typeof styles]}>
      <TouchableOpacity 
        style={[
          styles.actionButtonTouch, 
          isDisabled && { opacity: 0.3 }, 
          menu.id === 'cart' && nominalPiutang > 0 && { backgroundColor: '#ffedd5', borderRadius: 4 }
        ]} 
        onPress={() => !isDisabled && toggleMenu(menu.id)}
        disabled={isDisabled}
        activeOpacity={0.6}
      >
        <menu.Icon size={22} color={menu.id === 'cart' && nominalPiutang > 0 ? '#ea580c' : warnaIkonTeksBlok} />
      </TouchableOpacity>
      
      {menuTerbuka === menu.id && !isDisabled && (
        <View style={[styles.dropdownBox, menu.pos, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles[menu.arrow as keyof typeof styles], { borderBottomColor: colors.card }]} />
          {renderItems.map((item: any, idx: number) => {
            const isSubDisabled = item.isDisabled === true;
            return (
              <TouchableOpacity 
                key={idx} 
                style={[
                  styles.dropdownItem, 
                  idx === renderItems.length - 1 && { borderBottomWidth: 0 },
                  isSubDisabled && { opacity: 0.5 }
                ]} 
                onPress={() => !isSubDisabled && onAction(item.actionValue)}
                disabled={isSubDisabled}
              >
                <Text 
                  style={{ 
                    color: item.textColor || colors.textMain, 
                    fontWeight: item.actionValue === 'Bayar Piutang' ? '700' : '500',
                    fontSize: 15,
                    letterSpacing: 0.1
                  }}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
});

export default function PenjualanScreen() {
  useKeepAwake(); // 👈 Cukup panggil ini saja secara otomatis!
  const { colors, fonts, isDark } = useTokoTheme();
  const [menuTerbuka, setMenuTerbuka] = useState<string | null>(null);
  const [keranjang, setKeranjang] = useState<ItemKeranjang[]>([]);
  
  const [currentAntrianId, setCurrentAntrianId] = useState<number | null>(null);
  const [lastEditedIndex, setLastEditedIndex] = useState<number | null>(null);
  const [statusViewTransaksi, setStatusViewTransaksi] = useState<boolean>(false);
  const [currentViewTransaksiId, setCurrentViewTransaksiId] = useState<number | null>(null);
  const [originalMeta, setOriginalMeta] = useState({ invoice: '', catatanNota: '' });
  const [loadingUpdate, setLoadingUpdate] = useState<boolean>(false);
  const [filterCustomerOnlyMode, setFilterCustomerOnlyMode] = useState<boolean>(false);
  const [customerPiutangNominal, setCustomerPiutangNominal] = useState<number>(0);
  const [statusModePelunasanPiutang, setStatusModePelunasanPiutang] = useState<boolean>(false);

  const [pembayaranInfo, setPembayaranInfo] = useState<{ 
    cashReceived?: number; 
    changeReturned?: number; 
    kuranganKredit?: number;
    dueDate?: string;
    isKredit?: boolean;
  }>({});

  const [isPaidSuccess, setIsPaidSuccess] = useState<boolean>(false);
  const [selectedCartItem, setSelectedCartItem] = useState<{ item: ItemKeranjang; index: number } | null>(null);
  const [editingCartIndex, setEditingCartIndex] = useState<number | null>(null);
  const [modalAksiItemVisible, setModalAksiItemVisible] = useState(false);

  const [meta, setMeta] = useState({ 
    kasir: '-', 
    invoice: '', 
    tanggal: '', 
    customer_id: null as number | null, 
    customer: '', 
    antrian_name: '',
    catatanNota: '' 
  });

  const [modalPilihVisible, setModalPilihVisible] = useState(false);
  const [modalTambahVisible, setModalTambahVisible] = useState(false);
  const [modalProdukVisible, setModalProdukVisible] = useState(false);
  const [modalFormProdukVisible, setModalFormProdukVisible] = useState(false);
  const [modalQtyIndukVisible, setModalQtyIndukVisible] = useState(false);
  const [produkTerpilihUntukQty, setProdukTerpilihUntukQty] = useState<Produk | null>(null);

  const [modalEditNomorVisible, setModalEditNomorVisible] = useState(false);
  const [modalEditCatatanVisible, setModalEditCatatanVisible] = useState(false);
  const [modalNotaDigitalVisible, setModalNotaDigitalVisible] = useState(false);
  const [modalSimpanAntrianVisible, setModalSimpanAntrianVisible] = useState(false);
  
  const [modalDataAntrianVisible, setModalDataAntrianVisible] = useState(false);
  const [modalDataTransaksiVisible, setModalDataTransaksiVisible] = useState(false);
  const [modalPembayaranVisible, setModalPembayaranVisible] = useState(false);
  const [modalBayarKreditVisible, setModalBayarKreditVisible] = useState(false);

  useEffect(() => {
    const initPOS = async () => {
      let username = 'Kasir Aktif', savedCustomer = '', savedCustomerId: number | null = null, savedInvoice = '', savedNote = '', savedAntrianId: number | null = null, savedViewTrxId: number | null = null, savedIsViewMode = 'false', savedPiutang = '0', savedPaidSuccess = 'false';

      try {
        const token = await SecureStore.getItemAsync('user_token');
        if (token) username = decodeJwtUsername(token);
        
        savedCustomer = await SecureStore.getItemAsync('pos_saved_customer') || '';
        const cid = await SecureStore.getItemAsync('pos_saved_customer_id'); if (cid) savedCustomerId = parseInt(cid, 10);
        savedInvoice = await SecureStore.getItemAsync('pos_saved_invoice') || '';
        savedNote = await SecureStore.getItemAsync('pos_saved_note') || '';
        
        const aid = await SecureStore.getItemAsync('pos_saved_antrian_id'); if (aid) savedAntrianId = parseInt(aid, 10);
        const vtd = await SecureStore.getItemAsync('pos_saved_view_trx_id'); if (vtd) savedViewTrxId = parseInt(vtd, 10);
        savedIsViewMode = await SecureStore.getItemAsync('pos_status_view_transaksi') || 'false';
        savedPiutang = await SecureStore.getItemAsync('pos_saved_customer_piutang') || '0';
        savedPaidSuccess = await SecureStore.getItemAsync('pos_is_paid_success') || 'false';

        const localCart = await SecureStore.getItemAsync('pos_saved_cart');
        if (localCart) {
          const parsedCart: ItemKeranjang[] = JSON.parse(localCart);
          setKeranjang(parsedCart);
          
          const adaNota = parsedCart.some(i => i.keterangan && (i.keterangan.startsWith('NOTA:') || i.keterangan.startsWith('PELUNASAN PIUTANG')));
          if (adaNota) setStatusModePelunasanPiutang(true);
        }

        const localPembayaran = await SecureStore.getItemAsync('pos_saved_pembayaran');
        if (localPembayaran) setPembayaranInfo(JSON.parse(localPembayaran));

        const localOrigInvoice = await SecureStore.getItemAsync('pos_orig_invoice');
        const localOrigNote = await SecureStore.getItemAsync('pos_orig_note');
        if (localOrigInvoice || localOrigNote) {
          setOriginalMeta({ invoice: localOrigInvoice || '', catatanNota: localOrigNote || '' });
        }

      } catch (e) { 
        console.error("Gagal inisialisasi POS:", e); 
      }

      const today = new Date();
      setCurrentAntrianId(savedAntrianId);
      setCurrentViewTransaksiId(savedViewTrxId);
      setStatusViewTransaksi(savedIsViewMode === 'true');
      setIsPaidSuccess(savedPaidSuccess === 'true');
      setCustomerPiutangNominal(parseFloat(savedPiutang) || 0);

      setMeta({
        kasir: String(username),
        invoice: savedInvoice || `INV-${Math.floor(100000 + Math.random() * 900000)}`,
        tanggal: `${today.getFullYear()}/${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getDate()).padStart(2, '0')}`,
        customer_id: savedCustomerId,
        customer: savedCustomer,
        antrian_name: '',
        catatanNota: savedNote
      });
    };
    initPOS();
  }, []);

  // 🌟 PENGUNCIAN TOMBOL MENU ATAS: Jika transaksi selesai (isPaidSuccess) atau view mode riwayat, kunci semua kecuali 'share' (Nota Digital)
  const isMenuDisabled = useCallback((menuId: string) => {
    if (isPaidSuccess) {
      return menuId !== 'share';
    }
    if (statusViewTransaksi) {
      return menuId === 'member' || menuId === 'cart' || menuId === 'save' || menuId === 'folder';
    }
    if (currentAntrianId !== null) {
      return menuId === 'folder';
    }
    if (statusModePelunasanPiutang) {
      return menuId === 'member' || menuId === 'folder';
    }
    return false;
  }, [isPaidSuccess, statusViewTransaksi, currentAntrianId, statusModePelunasanPiutang]);

  const updateSavedInvoice = useCallback(async (nomorInvoiceBaru: string) => {
    try {
      const cleanedInvoice = nomorInvoiceBaru.trim();
      setMeta(prev => ({ ...prev, invoice: cleanedInvoice }));
      await SecureStore.setItemAsync('pos_saved_invoice', cleanedInvoice);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const updateSavedNote = useCallback(async (catatanBaru: string) => {
    try {
      setMeta(prev => ({ ...prev, catatanNota: catatanBaru }));
      await SecureStore.setItemAsync('pos_saved_note', catatanBaru);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const handleTambahProdukKeKeranjang = useCallback((produk: Produk, qty: number, catatanKustom?: string) => {
    if (statusViewTransaksi || isPaidSuccess) return;

    const hargaSatuan = parseFloat(produk.selling_price) || 0;
    const stringCatatan = catatanKustom || '';
    
    setKeranjang(prevKeranjang => {
      const indeksItemSama = prevKeranjang.findIndex(
        item => item.id_produk === produk.id && item.catatan === stringCatatan
      );

      let listTerbaru: ItemKeranjang[] = [];

      if (indeksItemSama !== -1) {
        listTerbaru = prevKeranjang.map((item, idx) => {
          if (idx === indeksItemSama) {
            const kuantitasBaru = item.jml + qty;
            return { ...item, jml: kuantitasBaru, total: kuantitasBaru * item.harga };
          }
          return item;
        });
      } else {
        const itemBaru: ItemKeranjang = {
          no: prevKeranjang.length + 1,
          id_produk: produk.id,
          keterangan: produk.name,
          jml: qty,
          harga: hargaSatuan,
          total: hargaSatuan * qty,
          catatan: stringCatatan
        };
        listTerbaru = [...prevKeranjang, itemBaru].map((item, idx) => ({ ...item, no: idx + 1 }));
      }

      let indexTarget = indeksItemSama !== -1 ? indeksItemSama : listTerbaru.length - 1;
   setLastEditedIndex(indexTarget); // 👈 Tandai indeks item terakhir yang disentuh

   SecureStore.setItemAsync('pos_saved_cart', JSON.stringify(listTerbaru));
   return listTerbaru;
      SecureStore.setItemAsync('pos_saved_cart', JSON.stringify(listTerbaru));
      return listTerbaru;
    });
  }, [statusViewTransaksi, isPaidSuccess]);

  const handleUpdateItemKeranjang = useCallback((targetIndex: number, qtyBaru: number, hargaBaru: number, catatanBaru: string) => {
    if (isPaidSuccess) return;
    setLastEditedIndex(targetIndex);
    setKeranjang(prev => {
      const listTerbaru = prev.map((item, idx) => {
        if (idx === targetIndex) {
          return {
            ...item,
            jml: qtyBaru,
            harga: hargaBaru,
            total: qtyBaru * hargaBaru,
            catatan: catatanBaru
          };
        }
        return item;
      });
      SecureStore.setItemAsync('pos_saved_cart', JSON.stringify(listTerbaru));
      return listTerbaru;
    });
  }, [isPaidSuccess]);

  const handleHapusItemKeranjang = useCallback((targetIndex: number) => {
    if (isPaidSuccess) return;
    setKeranjang(prev => {
      const terfilter = prev.filter((_, idx) => idx !== targetIndex);
      const reIndexed = terfilter.map((item, idx) => ({ ...item, no: idx + 1 }));
      
      const sisaAdaNota = reIndexed.some(i => i.keterangan && (i.keterangan.startsWith('NOTA:') || i.keterangan.startsWith('PELUNASAN PIUTANG')));
      if (!sisaAdaNota) {
        setStatusModePelunasanPiutang(false);
        SecureStore.setItemAsync('pos_mode_pelunasan_piutang', 'false');
      }

      SecureStore.setItemAsync('pos_saved_cart', JSON.stringify(reIndexed));
      return reIndexed;
    });
    setModalAksiItemVisible(false);
    setSelectedCartItem(null);
  }, [isPaidSuccess]);

  const handleToggleCeklist = useCallback(() => {
    if (!selectedCartItem || isPaidSuccess) return;
    const { item, index } = selectedCartItem;
    let catatanBaru = item.catatan || '';

    if (catatanBaru.includes('✅')) {
      // Jika sudah ada centang, hapus centangnya
      catatanBaru = catatanBaru.replace(/✅/g, '').trim();
    } else {
      // Jika belum ada, tambahkan centang hijau di belakang
      catatanBaru = catatanBaru ? `${catatanBaru.trim()} ✅` : '✅';
    }

    handleUpdateItemKeranjang(index, item.jml, item.harga, catatanBaru);
    setModalAksiItemVisible(false);
    setSelectedCartItem(null);
  }, [selectedCartItem, isPaidSuccess, handleUpdateItemKeranjang]);

  const handleBukaEditItemKeranjang = useCallback((itemObj: ItemKeranjang, index: number) => {
    if (isPaidSuccess) return;
    setModalAksiItemVisible(false);
    setEditingCartIndex(index);
    setProdukTerpilihUntukQty({
      id: itemObj.id_produk,
      code: '',
      name: itemObj.keterangan,
      unit: 'Pcs',
      selling_price: itemObj.harga.toString(),
      stock: 999,
      initialQty: itemObj.jml,
      catatanItem: itemObj.catatan
    });
    setModalQtyIndukVisible(true);
  }, [isPaidSuccess]);

  const updateSavedCustomer = useCallback(async (idCust: number | null, namaCust: string, piutangNominal = 0) => {
    if (isPaidSuccess) return;
    try {
      const namaVal = namaCust || '';
      setMeta(prev => ({ ...prev, customer_id: idCust, customer: namaVal }));
      setCustomerPiutangNominal(piutangNominal);

      if (namaVal) {
        await SecureStore.setItemAsync('pos_saved_customer', namaVal);
        if (idCust !== null) {
          await SecureStore.setItemAsync('pos_saved_customer_id', String(idCust));
        } else {
          await SecureStore.deleteItemAsync('pos_saved_customer_id');
        }
        await SecureStore.setItemAsync('pos_saved_customer_piutang', String(piutangNominal));
      } else {
        setCustomerPiutangNominal(0);
        setStatusModePelunasanPiutang(false);
        await SecureStore.deleteItemAsync('pos_saved_customer');
        await SecureStore.deleteItemAsync('pos_saved_customer_id');
        await SecureStore.deleteItemAsync('pos_saved_customer_piutang');
        await SecureStore.deleteItemAsync('pos_mode_pelunasan_piutang');
      }
    } catch (e) {
      console.error(e);
    }
  }, [isPaidSuccess]);

  const eksekusiResetStateLokal = async () => {
    try {
      setKeranjang([]);
      setCurrentAntrianId(null);
      setCurrentViewTransaksiId(null);
      setStatusViewTransaksi(false); 
      setFilterCustomerOnlyMode(false);
      setCustomerPiutangNominal(0);
      setStatusModePelunasanPiutang(false);
      setOriginalMeta({ invoice: '', catatanNota: '' });
      setPembayaranInfo({});
      setIsPaidSuccess(false);
      
      await SecureStore.deleteItemAsync('pos_saved_cart');
      await SecureStore.deleteItemAsync('pos_saved_invoice');
      await SecureStore.deleteItemAsync('pos_saved_note');
      await SecureStore.deleteItemAsync('pos_saved_antrian_id');
      await SecureStore.deleteItemAsync('pos_saved_view_trx_id');
      await SecureStore.deleteItemAsync('pos_status_view_transaksi');
      await SecureStore.deleteItemAsync('pos_saved_cust_only_mode');
      await SecureStore.deleteItemAsync('pos_saved_customer_piutang');
      await SecureStore.deleteItemAsync('pos_mode_pelunasan_piutang');
      await SecureStore.deleteItemAsync('pos_orig_invoice');
      await SecureStore.deleteItemAsync('pos_orig_note');
      await SecureStore.deleteItemAsync('pos_saved_pembayaran');
      await SecureStore.deleteItemAsync('pos_saved_customer');
      await SecureStore.deleteItemAsync('pos_saved_customer_id');
      await SecureStore.deleteItemAsync('pos_is_paid_success');
      
      setMeta(prev => ({
        ...prev,
        invoice: `INV-${Math.floor(100000 + Math.random() * 900000)}`,
        customer_id: null,
        customer: '',
        antrian_name: '',
        catatanNota: ''
      }));
    } catch (e) {
      console.error(e);
    }
  };

  const handleBersihkanKeranjang = useCallback(() => {
    if (isPaidSuccess) {
      eksekusiResetStateLokal();
      return;
    }

    if (currentAntrianId) {
      Alert.alert(
        'Tutup Antrian',
        'Apakah Anda yakin ingin menutup antrian ini? Gembok antrian akan dibuka kembali sehingga dapat diakses ulang oleh kasir lain.',
        [
          { text: 'Batal', style: 'cancel' },
          { 
            text: 'Ya, Tutup Antrian', 
            onPress: async () => {
              try {
                await tembakAPI('/api/penjualan/get-antrian.php', {
                  action: 'unlock_antrian',
                  transaction_id: currentAntrianId
                });
              } catch (errUnlock) {
                console.error("Gagal membuka gembok antrian:", errUnlock);
              } finally {
                eksekusiResetStateLokal();
              }
            } 
          }
        ]
      );
    } else {
      if (keranjang.length > 0) {
        Alert.alert(
          'Konfirmasi Reset',
          'Bersihkan seluruh item belanjaan dari keranjang?',
          [
            { text: 'Batal', style: 'cancel' },
            { 
              text: 'Reset Keranjang', 
              style: 'destructive', 
              onPress: () => eksekusiResetStateLokal() 
            }
          ]
        );
      } else {
        eksekusiResetStateLokal();
      }
    }
  }, [currentAntrianId, keranjang.length, isPaidSuccess]);

  // 🌟 KETIKA PEMBAYARAN LUNAS SELESAI
  const handleSuksesPembayaran = useCallback((cashNum?: number, changeNum?: number, resetLayar = true) => {
    if (cashNum !== undefined) {
      const dataBayar = { 
        cashReceived: cashNum, 
        changeReturned: changeNum || 0,
        isKredit: false 
      };
      setPembayaranInfo(dataBayar);
      SecureStore.setItemAsync('pos_saved_pembayaran', JSON.stringify(dataBayar));
    }

    setCurrentAntrianId(null);
    SecureStore.deleteItemAsync('pos_saved_antrian_id');

    if (resetLayar) {
      eksekusiResetStateLokal();
    } else {
      setIsPaidSuccess(true);
      SecureStore.setItemAsync('pos_is_paid_success', 'true');
    }
  }, []);

  // 🌟 KETIKA PEMBAYARAN KREDIT SELESAI
  const handleSuksesKredit = useCallback((dpNum = 0, sisaNum = 0, dueDateStr = '', resetLayar = true) => {
    const dataBayarKredit = {
      cashReceived: dpNum,
      changeReturned: 0,
      kuranganKredit: sisaNum,
      dueDate: dueDateStr,
      isKredit: true
    };

    setPembayaranInfo(dataBayarKredit);
    SecureStore.setItemAsync('pos_saved_pembayaran', JSON.stringify(dataBayarKredit));

    setCurrentAntrianId(null);
    SecureStore.deleteItemAsync('pos_saved_antrian_id');

    if (resetLayar) {
      eksekusiResetStateLokal();
    } else {
      setIsPaidSuccess(true);
      SecureStore.setItemAsync('pos_is_paid_success', 'true');
    }
  }, []);

  const loadTransaksiKondisional = useCallback(async (master: any, dataKeranjang: any[], isViewMode: boolean) => {
    try {
      setKeranjang(dataKeranjang);
      setCurrentAntrianId(isViewMode ? null : master.id);
      setCurrentViewTransaksiId(isViewMode ? master.id : null);
      setStatusViewTransaksi(isViewMode);
      setIsPaidSuccess(false);
      await SecureStore.deleteItemAsync('pos_is_paid_success');

      const adaNotaPiutang = dataKeranjang.some(i => i.keterangan && (i.keterangan.startsWith('NOTA:') || i.keterangan.startsWith('PELUNASAN PIUTANG')));
      setStatusModePelunasanPiutang(adaNotaPiutang);

      await SecureStore.setItemAsync('pos_saved_cart', JSON.stringify(dataKeranjang));
      await SecureStore.setItemAsync('pos_saved_invoice', master.invoice_number);
      await SecureStore.setItemAsync('pos_saved_note', master.note || '');
      await SecureStore.setItemAsync('pos_mode_pelunasan_piutang', adaNotaPiutang ? 'true' : 'false');

      if (isViewMode) {
        setOriginalMeta({ invoice: master.invoice_number, catatanNota: master.note || '' });
        await SecureStore.setItemAsync('pos_status_view_transaksi', 'true');
        await SecureStore.setItemAsync('pos_saved_view_trx_id', String(master.id));

        if (master.payment_status === 'kredit') {
          const detailKreditLoad = {
            cashReceived: Number(master.cash_received) || 0,
            changeReturned: 0,
            kuranganKredit: Number(master.kurangan_kredit) || 0,
            dueDate: master.due_date || '',
            isKredit: true
          };
          setPembayaranInfo(detailKreditLoad);
          await SecureStore.setItemAsync('pos_saved_pembayaran', JSON.stringify(detailKreditLoad));
        } else {
          const detailCashLoad = {
            cashReceived: Number(master.cash_received) || 0,
            changeReturned: Number(master.change_returned) || 0,
            isKredit: false
          };
          setPembayaranInfo(detailCashLoad);
          await SecureStore.setItemAsync('pos_saved_pembayaran', JSON.stringify(detailCashLoad));
        }

      } else {
        await SecureStore.setItemAsync('pos_status_view_transaksi', 'false');
        await SecureStore.setItemAsync('pos_saved_antrian_id', String(master.id));
      }

      const namaCust = master.customer_name || ''; 
      const namaLabelAntrian = master.antrian_name || ''; 
      const custIdTarget = master.customer_id ? Number(master.customer_id) : null;

      let nominalPiutangDb = 0;
      if (custIdTarget && custIdTarget > 0) {
        try {
          const resPiutang = await tembakAPI('/api/penjualan/bayar-piutang.php', {
            action: 'get_piutang',
            customer_id: custIdTarget
          });
          if (resPiutang && resPiutang.status === true && Array.isArray(resPiutang.piutang)) {
            nominalPiutangDb = resPiutang.piutang.reduce((acc: number, curr: any) => acc + (Number(curr.sisa_piutang) || 0), 0);
          }
        } catch (errP) {
          console.error("Gagal auto-fetch piutang antrian:", errP);
        }
      }

      updateSavedCustomer(custIdTarget, namaCust, nominalPiutangDb);

      setMeta(p => ({
        ...p,
        invoice: master.invoice_number,
        customer_id: custIdTarget,
        customer: namaCust,
        antrian_name: namaLabelAntrian, 
        catatanNota: master.note || ''
      }));
    } catch (e) {
      console.error(e);
    }
  }, [updateSavedCustomer]);

  const handleLoadLangsungDaftarPiutang = useCallback(async () => {
    if (!meta.customer_id || isPaidSuccess) return;
    try {
      const res = await tembakAPI('/api/penjualan/bayar-piutang.php', {
        action: 'get_piutang',
        customer_id: meta.customer_id
      });

      if (res && res.status === true && Array.isArray(res.piutang) && res.piutang.length > 0) {
        const produkSudahAda = keranjang.filter(
          item => !item.keterangan.startsWith('PELUNASAN PIUTANG') && !item.keterangan.startsWith('NOTA:')
        );

        const totalPiutangGabungan = res.piutang.reduce(
          (acc: number, item: any) => acc + (parseFloat(item.sisa_piutang) || 0), 0
        );

        const daftarInvStr = res.piutang.map((n: any) => n.invoice_number).join(', ');

        const itemPiutangGabungan: ItemKeranjang = {
          no: 1,
          id_produk: 0,
          keterangan: `PELUNASAN PIUTANG (${res.piutang.length} NOTA)`,
          jml: 1,
          harga: totalPiutangGabungan,
          total: totalPiutangGabungan,
          catatan: `Nota: ${daftarInvStr}`
        };

        const gabunganKeranjang = [itemPiutangGabungan, ...produkSudahAda].map((item, idx) => ({
          ...item,
          no: idx + 1
        }));

        setKeranjang(gabunganKeranjang);
        setStatusModePelunasanPiutang(true);
        setCurrentViewTransaksiId(null);
        setStatusViewTransaksi(false);

        await SecureStore.setItemAsync('pos_saved_cart', JSON.stringify(gabunganKeranjang));
        await SecureStore.setItemAsync('pos_mode_pelunasan_piutang', 'true');
        await SecureStore.deleteItemAsync('pos_status_view_transaksi');
        await SecureStore.deleteItemAsync('pos_saved_view_trx_id');
      } else {
        Alert.alert('Info', 'Customer ini bersih dari tunggakan piutang aktif.');
      }
    } catch (err) {
      Alert.alert('Error', 'Gagal memuat daftar piutang dari server.');
    }
  }, [meta.customer_id, keranjang, isPaidSuccess]);

  const handleEksekusiPerbaruiTransaksiServer = useCallback(async () => {
    if (!currentViewTransaksiId) return;
    setLoadingUpdate(true);
    try {
      const respon = await tembakAPI('/api/penjualan/get-transaksi.php', {
        action: 'update_master',
        transaction_id: currentViewTransaksiId,
        invoice_number: meta.invoice,
        note: meta.catatanNota
      });

      if (respon && respon.status === true) {
        Alert.alert('Sukses', 'Data berkas transaksi berhasil diperbarui ke server.');
        setOriginalMeta({ invoice: meta.invoice, catatanNota: meta.catatanNota });
      }
    } catch (err: any) {
      Alert.alert('Error Hubungan', 'Server terputus.');
    } finally {
      setLoadingUpdate(false);
    }
  }, [currentViewTransaksiId, meta.invoice, meta.catatanNota]);

    // Cetak struk dari keranjang saat ini
  const handleCetakStruk = useCallback(async () => {
    if (keranjang.length === 0) {
      Toast.show({ type: 'info', text1: 'KERANJANG KOSONG', text2: 'Tambahkan produk dulu sebelum mencetak struk.' });
      return;
    }

    // Dihitung langsung di sini, karena totalAkumulasiKalkulasi didefinisikan setelah aksiMenu
    const totalSekarang = keranjang.reduce((acc, curr) => acc + curr.total, 0);

    const hasil = await cetakStrukPenjualan({
      meta: {
        invoice: meta.invoice,
        kasir: meta.kasir,
        tanggal: meta.tanggal,
        customer: meta.customer,
      },
      keranjang,
      totalBelanja: totalSekarang,
      pembayaran: pembayaranInfo,
    });

    Toast.show({
      type: hasil.berhasil ? 'success' : 'error',
      text1: hasil.berhasil ? 'STRUK TERCETAK' : 'CETAK GAGAL',
      text2: hasil.pesan,
    });
  }, [keranjang, meta, pembayaranInfo]);

  const handleBuatNotaPdf = useCallback(async () => {
    if (keranjang.length === 0) {
      Toast.show({ type: 'info', text1: 'KERANJANG KOSONG', text2: 'Tambahkan produk dulu sebelum membuat Nota PDF.' });
      return;
    }

    const totalSekarang = keranjang.reduce((acc, curr) => acc + curr.total, 0);

    const hasil = await buatDanBagikanNotaPdf({
      meta: {
        invoice: meta.invoice,
        kasir: meta.kasir,
        tanggal: meta.tanggal,
        customer: meta.customer,
        catatanNota: meta.catatanNota,
      },
      keranjang,
      totalBelanja: totalSekarang,
      pembayaran: pembayaranInfo,
    });

    Toast.show({
      type: hasil.berhasil ? 'success' : 'error',
      text1: hasil.berhasil ? 'NOTA PDF SIAP' : 'NOTA PDF GAGAL',
      text2: hasil.pesan,
    });
  }, [keranjang, meta, pembayaranInfo]);

  const aksiMenu = useCallback((actionValue: string) => {
    setMenuTerbuka(null);
    if (actionValue === 'Pilih Customer') setModalPilihVisible(true);
    else if (actionValue === 'Tambah Customer') setModalTambahVisible(true);
    else if (actionValue === 'Hapus Customer') updateSavedCustomer(null, ''); 
    else if (actionValue === 'Pilih Produk') setModalProdukVisible(true); 
    else if (actionValue === 'Tambah Produk') setModalFormProdukVisible(true);
    else if (actionValue === 'Edit No Transaksi') setModalEditNomorVisible(true);
    else if (actionValue === 'Edit Catatan') setModalEditCatatanVisible(true);
    else if (actionValue === 'Nota Digital') setModalNotaDigitalVisible(true);
    else if (actionValue === 'Nota PDF') handleBuatNotaPdf();
        else if (actionValue === 'Print Struk') handleCetakStruk();
    else if (actionValue === 'Data Antrian') setModalDataAntrianVisible(true);
    else if (actionValue === 'Data Transaksi') { setFilterCustomerOnlyMode(false); setModalDataTransaksiVisible(true); }
    else if (actionValue === 'Data Transaksi Cust') { setFilterCustomerOnlyMode(true); setModalDataTransaksiVisible(true); }
    else if (actionValue === 'Bayar Piutang') handleLoadLangsungDaftarPiutang(); 
    else if (actionValue === 'Bayar Kredit') {
      if (statusViewTransaksi || statusModePelunasanPiutang || isPaidSuccess) return;
      if (keranjang.length === 0) {
        Alert.alert('Perhatian', 'Keranjang belanja masih kosong.');
        return;
      }
      if (!meta.customer_id) {
        Alert.alert(
          'Customer Belum Dipiliih', 
          'Silakan pilih customer dulu untuk transaksi kredit.',
          [
            { text: 'Batal', style: 'cancel' },
            { text: 'Pilih Customer', onPress: () => setModalPilihVisible(true) }
          ]
        );
        return;
      }
      setModalBayarKreditVisible(true);
    } else if (actionValue === 'Simpan Antrian') {
      if (statusViewTransaksi || isPaidSuccess || keranjang.length === 0) return;
      setModalSimpanAntrianVisible(true);
    }
    }, [statusViewTransaksi, isPaidSuccess, statusModePelunasanPiutang, keranjang.length, meta.customer_id, handleLoadLangsungDaftarPiutang, updateSavedCustomer, handleCetakStruk]);
  const warnaLatarBlok = isDark ? '#60a5fa' : '#1e3a8a'; 
  const warnaIkonTeksBlok = isDark ? '#111827' : '#ffffff';

  const totalAkumulasiKalkulasi = useMemo(() => {
    return keranjang.reduce((acc, curr) => acc + curr.total, 0);
  }, [keranjang]);

  const apakahDataBerubah = useMemo(() => {
    return statusViewTransaksi && (
      meta.invoice !== originalMeta.invoice || 
      meta.catatanNota !== originalMeta.catatanNota
    );
  }, [statusViewTransaksi, meta.invoice, meta.catatanNota, originalMeta]);

  const metaHeaderData = useMemo(() => {
    const baseItems = [
      { label: 'Kasir', val: meta.kasir, color: colors.textMain }, 
      { label: 'Nomor', val: meta.invoice, color: colors.textMain }, 
      { label: 'Tanggal', val: meta.tanggal, color: colors.textMain }, 
      { label: 'Customer', val: meta.customer || 'Umum', color: meta.customer ? colors.primary : colors.textMain }
    ];

    if (isPaidSuccess) {
      baseItems.push({ label: 'Status POS', val: '🔒 TRANSAKSI TERSIMPAN (READ-ONLY)', color: '#16a34a' });
    } else if (currentAntrianId) {
      baseItems.push({ label: 'Status POS', val: '⚠️ ANTRIAN SERVING (LOCKED)', color: '#d97706' });
    } else if (statusViewTransaksi) {
      baseItems.push({ label: 'Status POS', val: '🔒 RIWAYAT TRANSAKSI (READ-ONLY)', color: '#ef4444' });
    } else if (statusModePelunasanPiutang) {
      baseItems.push({ label: 'Status POS', val: '💸 MODE PELUNASAN PIUTANG AKTIF', color: '#ea580c' });
    }

    if (meta.catatanNota) {
      baseItems.push({ label: 'Catatan Nota', val: meta.catatanNota, color: colors.textMuted });
    }

    return baseItems;
  }, [meta.kasir, meta.invoice, meta.tanggal, meta.customer, meta.catatanNota, isPaidSuccess, currentAntrianId, statusViewTransaksi, statusModePelunasanPiutang, colors]);

  const renderItemKeranjang = useCallback(({ item, index }: { item: ItemKeranjang; index: number }) => {
    const isNotaPiutang = item.keterangan.startsWith('NOTA:') || item.keterangan.startsWith('PELUNASAN PIUTANG');
    const isLocked = statusViewTransaksi || isPaidSuccess;
    const isRecentlyEdited = index === lastEditedIndex; // 👈 Cek apakah item ini baru saja diedit/ditambah

    if (isNotaPiutang) {
      return (
        <TouchableOpacity 
          key={`${item.id_produk}-${index}`}
          activeOpacity={isLocked ? 1 : 0.6}
          onPress={() => {
            if (!isLocked) {
              setSelectedCartItem({ item, index });
              setModalAksiItemVisible(true);
            }
          }}
        >
          {renderBarisTabelPiutang(item, index, colors)}
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity 
        activeOpacity={isLocked ? 1 : 0.6}
        onPress={() => {
          if (!isLocked) {
            setSelectedCartItem({ item, index });
            setModalAksiItemVisible(true);
          }
        }}
        style={[
          styles.tableRow, 
          { borderBottomColor: colors.border },
          // 🌟 BERIKAN BACKGROUND BERBEDA JIKA BARU SAJA DI-EDIT/DITAMBAH
          isRecentlyEdited && { backgroundColor: isDark ? '#1e3a8a55' : '#fef08a64' }
        ]}
      >
        <View style={[styles.colNo, { borderRightColor: colors.border }]}>
          <Text style={{ color: colors.textMuted, textAlign: 'center', fontSize: 11, fontWeight: isRecentlyEdited ? '700' : '400' }}>
            {item.no}
          </Text>
        </View>

        <View style={[styles.colKeterangan, { borderRightColor: colors.border }]}>
          {/* Nama produk sedikit lebih tebal jika disorot */}
          <Text style={{ fontSize: isRecentlyEdited ? 14 : 13, color: colors.textMain, fontWeight: isRecentlyEdited ? '800' : '400' }}>
            {toTitleCase(item.keterangan)}
            {item.catatan ? <Text style={{ color: '#de0b00', fontWeight: '700' }}> {item.catatan}</Text> : null}
          </Text>
          <Text style={styles.txtHargaUnitKecKecil}>
            @Rp {item.harga.toLocaleString('id-ID')}
          </Text>
        </View>

        <View style={[styles.colJml, { borderRightColor: colors.border }]}>
          {/* 🌟 QTY DI-BESARKAN DAN DI-TEBASKAN AGAR LEBIH MENONJOL */}
          <Text style={{ color: colors.textMain, textAlign: 'center', fontSize: isRecentlyEdited ? 15 : 12, fontWeight: isRecentlyEdited ? '900' : '500' }}>
            {item.jml}
          </Text>
        </View>

        <View style={styles.colTotal}>
          <Text style={{ color: colors.textMain, textAlign: 'right', fontSize: isRecentlyEdited ? 14 : 13, fontWeight: isRecentlyEdited ? '800' : '500' }}>
            {item.total.toLocaleString('id-ID')}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }, [statusViewTransaksi, isPaidSuccess, colors, fonts, lastEditedIndex, isDark]);

  return (
    <TouchableWithoutFeedback onPress={() => setMenuTerbuka(null)}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />

        {/* 🌟 ACTION BAR ATAS */}
        <View style={[styles.topActionBar, { backgroundColor: warnaLatarBlok, borderBottomColor: colors.border }]}>
          <View style={styles.actionRow}>
            {menuData.map((menu) => {
              const diBlokir = isMenuDisabled(menu.id);
              return (
                <ActionDropdown 
                  key={menu.id} 
                  menu={menu} 
                  menuTerbuka={menuTerbuka} 
                  toggleMenu={(id: string) => setMenuTerbuka(menuTerbuka === id ? null : id)} 
                  onAction={aksiMenu} 
                  colors={colors} 
                  warnaIkonTeksBlok={warnaIkonTeksBlok} 
                  isDisabled={diBlokir} 
                  nominalPiutang={customerPiutangNominal} 
                  isModePiutang={statusModePelunasanPiutang}
                />
              );
            })}
          </View>
        </View>

        {/* META HEADER */}
        <View style={{ backgroundColor: colors.card }}>
          {metaHeaderData.map((item, idx, arr) => (
            <View 
              key={idx} 
              style={[
                styles.metaRow, 
                { borderBottomColor: colors.border, borderBottomWidth: idx === arr.length - 1 ? 1 : StyleSheet.hairlineWidth }
              ]}
            >
              <Text style={styles.metaLabelTxt}>{item.label}</Text>
              <Text style={[styles.metaValTxt, { color: item.color }]}>{item.val}</Text>
            </View>
          ))}
        </View>

        {/* HEADER TABEL */}
        <View style={[styles.tableHeader, { backgroundColor: warnaLatarBlok, borderBottomColor: colors.border }]}>
          <View style={[styles.colNo, { borderRightColor: colors.border }]}>
            <Text style={[styles.tableHeaderTxt, { color: warnaIkonTeksBlok, fontSize: fonts.sizeLabel, fontWeight: fonts.weightBold }]}>
              NO
            </Text>
          </View>

          <View style={[styles.colKeterangan, { borderRightColor: colors.border }]}>
            <Text style={[styles.tableHeaderTxt, { color: warnaIkonTeksBlok, fontSize: fonts.sizeLabel, fontWeight: fonts.weightBold, textAlign: 'left' }]}>
              {statusModePelunasanPiutang ? 'KETERANGAN / NOTA' : 'KETERANGAN'}
            </Text>
          </View>

          <View style={[styles.colJml, { borderRightColor: colors.border }]}>
            <Text style={[styles.tableHeaderTxt, { color: warnaIkonTeksBlok, fontSize: fonts.sizeLabel, fontWeight: fonts.weightBold }]}>
              JML
            </Text>
          </View>

          <View style={styles.colTotal}>
            <Text style={[styles.tableHeaderTxt, { color: warnaIkonTeksBlok, fontSize: fonts.sizeLabel, fontWeight: fonts.weightBold, textAlign: 'right' }]}>
              TOTAL
            </Text>
          </View>
        </View>

        {/* LIST DAFTAR BELANJA */}
        {keranjang.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={{ color: colors.textMuted, fontSize: fonts.sizeContent, textAlign: 'center' }}>
              Belum ada item belanjaan terdaftar.{"\n"}Pilih produk lewat menu di atas untuk memulai.
            </Text>
          </View>
        ) : (
          <FlatList
            data={keranjang}
            keyExtractor={(item, index) => `${item.id_produk}-${index}`}
            renderItem={renderItemKeranjang}
            getItemLayout={(_, index) => ({ length: 48, offset: 48 * index, index })}
            style={styles.scrollContainer}
            showsVerticalScrollIndicator={true}
            initialNumToRender={12}
            maxToRenderPerBatch={10}
            windowSize={7}
            removeClippedSubviews={true}
          />
        )}

        {/* BOTTOM PANEL */}
        <View style={[styles.bottomStickyPanel, { backgroundColor: warnaLatarBlok, borderTopColor: colors.border }]}>
          <View style={styles.grandTotalRow}>
            <Text style={[styles.txtGrandTotalLabel, { color: warnaIkonTeksBlok, fontWeight: '700' }]}>
              {statusModePelunasanPiutang ? "TOTAL PEMBAYARAN" : "GRAND TOTAL"}
            </Text>
            <Text style={[styles.txtGrandTotalValue, { color: warnaIkonTeksBlok, fontWeight: '900', fontSize: 18 }]}>
              Rp {totalAkumulasiKalkulasi.toLocaleString('id-ID')}
            </Text>
          </View>
          
          {loadingUpdate ? (
            <View style={styles.btnRefreshBawah}><ActivityIndicator size="small" color="#fff" /></View>
          ) : (
            keranjang.length > 0 ? (
              (statusViewTransaksi || isPaidSuccess) ? (
                <TouchableOpacity 
                  style={[styles.btnRefreshBawah, { backgroundColor: 'rgba(255,255,255,0.2)' }]} 
                  activeOpacity={0.8} 
                  onPress={handleBersihkanKeranjang}
                >
                  <Text style={[styles.txtBtnRefresh, { color: warnaIkonTeksBlok, fontWeight: '700' }]}>
                    TUTUP
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.piutangActionRow}>
                  <TouchableOpacity style={[styles.btnPiutangBatal, { backgroundColor: 'rgba(255,255,255,0.2)' }]} activeOpacity={0.8} onPress={handleBersihkanKeranjang}>
                    <Text style={[styles.txtBtnPiutang, { color: warnaIkonTeksBlok }]}>TUTUP</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.btnPiutangBayar, { backgroundColor: '#16a34a' }]} activeOpacity={0.8} onPress={() => setModalPembayaranVisible(true)}>
                    <Text style={[styles.txtBtnPiutang, { color: '#ffffff' }]}>PROSES BAYAR</Text>
                  </TouchableOpacity>
                </View>
              )
            ) : (
              <TouchableOpacity style={[styles.btnRefreshBawah, { backgroundColor: apakahDataBerubah ? '#eab308' : (statusViewTransaksi ? '#ef4444' : 'rgba(255,255,255,0.2)') }]} activeOpacity={0.8} onPress={apakahDataBerubah ? handleEksekusiPerbaruiTransaksiServer : handleBersihkanKeranjang}>
                <Text style={[styles.txtBtnRefresh, { fontWeight: '700', color: warnaIkonTeksBlok }]}>
                  {apakahDataBerubah ? "PERBARUI TRANSAKSI" : "RESET TRANSAKSI"}
                </Text>
              </TouchableOpacity>
            )
          )}
        </View>

        {/* MODAL AKSI ITEM KERANJANG */}
        <ModalUniversal
          visible={modalAksiItemVisible}
          onClose={() => setModalAksiItemVisible(false)}
          position="bottom"
          scrollable={false}
          headerContent={
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textMain }} numberOfLines={1}>
                {selectedCartItem?.item.keterangan}
              </Text>
            </View>
          }
        >
          <View style={{ width: '100%', paddingVertical: 10, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 6 }}>
              {!(selectedCartItem?.item.keterangan.startsWith('NOTA:') || selectedCartItem?.item.keterangan.startsWith('PELUNASAN PIUTANG')) && (
                <TouchableOpacity 
                  style={[styles.btnActionPop, { backgroundColor: colors.primary }]} 
                  onPress={() => selectedCartItem && handleBukaEditItemKeranjang(selectedCartItem.item, selectedCartItem.index)}
                >
                  <Edit3 size={16} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.txtBtnPop}>EDIT</Text>
                </TouchableOpacity>
              )}

              {/* 🌟 TOMBOL CEKLIST BARU */}
              {!(selectedCartItem?.item.keterangan.startsWith('NOTA:') || selectedCartItem?.item.keterangan.startsWith('PELUNASAN PIUTANG')) && (
                <TouchableOpacity 
                  style={[styles.btnActionPop, { backgroundColor: '#16a34a' }]} 
                  onPress={handleToggleCeklist}
                >
                  <CheckSquare size={16} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.txtBtnPop}>
                    {selectedCartItem?.item.catatan?.includes('✅') ? 'BATAL CEK' : 'CEKLIST'}
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity 
                style={[styles.btnActionPop, { backgroundColor: '#ef4444' }]} 
                onPress={() => selectedCartItem && handleHapusItemKeranjang(selectedCartItem.index)}
              >
                <Trash2 size={16} color="#ffffff" style={{ marginRight: 6 }} />
                <Text style={styles.txtBtnPop}>HAPUS</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ModalUniversal>

        {/* MODALS */}
        <PilihCustomerModal visible={modalPilihVisible} onClose={() => setModalPilihVisible(false)} colors={colors} currentCustomerId={meta.customer_id} onPilihCustomer={(id, name, piutang) => updateSavedCustomer(id, name, piutang)} />
        <TambahCustomerModal visible={modalTambahVisible} onClose={() => setModalTambahVisible(false)} colors={colors} onCustomerDitambahkan={(id, name) => updateSavedCustomer(id, name, 0)} />
        <PilihProdukModal visible={modalProdukVisible} onClose={() => setModalProdukVisible(false)} colors={colors} customerId={meta.customer_id} onPilihProduk={(produk, qty) => handleTambahProdukKeKeranjang(produk, qty, produk.catatanItem)} />
        <ModalFormProduk visible={modalFormProdukVisible} onClose={() => setModalFormProdukVisible(false)} mode="add" produkTerpilih={null} colors={colors} onSukses={(p) => p && [setProdukTerpilihUntukQty(p), setEditingCartIndex(null), setModalQtyIndukVisible(true)]} />
        
        <ModalQty 
          visible={modalQtyIndukVisible} 
          onClose={() => {
            setModalQtyIndukVisible(false);
            setEditingCartIndex(null);
          }} 
          produk={produkTerpilihUntukQty} 
          customerId={meta.customer_id} 
          colors={colors} 
          onSimpan={(qtyHasil, hargaKustom, catatanHasil) => {
            if (produkTerpilihUntukQty) {
              const hargaFinal = hargaKustom !== undefined ? hargaKustom : parseFloat(produkTerpilihUntukQty.selling_price);
              
              if (editingCartIndex !== null) {
                handleUpdateItemKeranjang(editingCartIndex, qtyHasil, hargaFinal, catatanHasil || '');
              } else {
                handleTambahProdukKeKeranjang(
                  { ...produkTerpilihUntukQty, selling_price: hargaFinal.toString() }, 
                  qtyHasil, 
                  catatanHasil
                );
              }
              setEditingCartIndex(null);
            }
          }} 
        />
        
        <EditNomorTransaksiModal visible={modalEditNomorVisible} onClose={() => setModalEditNomorVisible(false)} currentInvoice={meta.invoice} colors={colors} onSimpan={updateSavedInvoice} />
        <EditCatatanTransaksiModal visible={modalEditCatatanVisible} onClose={() => setModalEditCatatanVisible(false)} currentNote={meta.catatanNota} colors={colors} onSimpan={updateSavedNote} />
        
        <NotaDigitalModal 
          visible={modalNotaDigitalVisible} 
          onClose={() => setModalNotaDigitalVisible(false)} 
          colors={colors} 
          meta={meta} 
          keranjang={keranjang} 
          totalBelanja={totalAkumulasiKalkulasi}
          pembayaran={pembayaranInfo}
        />

        <DataAntrianModal visible={modalDataAntrianVisible} onClose={() => setModalDataAntrianVisible(false)} colors={colors} onPilihAntrian={(m, k) => loadTransaksiKondisional(m, k, false)} />
        <DataTransaksiModal visible={modalDataTransaksiVisible} onClose={() => setModalDataTransaksiVisible(false)} colors={colors} onPilihTransaksi={(m, k) => loadTransaksiKondisional(m, k, true)} isCustomerOnly={filterCustomerOnlyMode} />
        
        <ModalPembayaran
          visible={modalPembayaranVisible}
          onClose={() => setModalPembayaranVisible(false)}
          colors={colors}
          isModePiutang={statusModePelunasanPiutang}
          dataTransaksi={{
            transaction_id: currentAntrianId,
            invoice: meta.invoice,
            catatanNota: meta.catatanNota,
            customer_id: meta.customer_id,
            customer: meta.customer,
            totalBelanja: totalAkumulasiKalkulasi,
            keranjang: keranjang
          }}
          onSukses={(cash, change, resetLayar) => {
            handleSuksesPembayaran(cash, change, resetLayar);
          }}
        />

        <BayarKreditModal
          visible={modalBayarKreditVisible}
          onClose={() => setModalBayarKreditVisible(false)}
          colors={colors}
          dataTransaksi={{
            transaction_id: currentAntrianId,
            invoice: meta.invoice,
            kasir: meta.kasir,
            catatanNota: meta.catatanNota,
            customer: meta.customer,
            customer_id: meta.customer_id,
            totalBelanja: totalAkumulasiKalkulasi,
            keranjang: keranjang
          }}
          onSukses={(dpNum, sisaNum, dueDateStr, resetLayar) => {
            handleSuksesKredit(dpNum, sisaNum, dueDateStr, resetLayar);
          }}
        />

        <SimpanAntrianModal
          visible={modalSimpanAntrianVisible}
          onClose={() => setModalSimpanAntrianVisible(false)}
          colors={colors}
          dataTransaksi={{
            transaction_id: currentAntrianId,
            invoice: meta.invoice,
            kasir: meta.kasir,
            catatanNota: meta.catatanNota,
            customer: meta.customer,
            antrian_name: meta.antrian_name, 
            customer_id: meta.customer_id,
            totalBelanja: totalAkumulasiKalkulasi,
            keranjang: keranjang
          }}
          onSukses={eksekusiResetStateLokal}
        />
      </View>
    </TouchableWithoutFeedback>
  );
}

const baseArrow: any = { position: 'absolute', top: -8, width: 0, height: 0, borderStyle: 'solid', borderLeftWidth: 8, borderRightWidth: 8, borderBottomWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent' };

const styles = StyleSheet.create({
  container: { flex: 1 },
  topActionBar: { 
    paddingVertical: 0, 
    paddingHorizontal: 0, 
    borderBottomWidth: StyleSheet.hairlineWidth, 
    zIndex: 999 
  },
  actionRow: { 
    flexDirection: 'row', 
    alignItems: 'center',
    width: '100%' 
  },
  actionButton: { padding: 6 },
  actionButtonTouch: { 
    width: '100%', 
    paddingVertical: 12, 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  menuWrapperKiri: { flex: 1, position: 'relative', alignItems: 'center' },
  menuWrapperTengah: { flex: 1, position: 'relative', alignItems: 'center' },
  menuWrapperKanan: { flex: 1, position: 'relative', alignItems: 'center' },
  dropdownBox: { position: 'absolute', top: 40, width: 200, borderRadius: 10, borderWidth: 1, paddingVertical: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 5, elevation: 6, zIndex: 1000 },
  dropdownItem: { paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#e5e7eb' },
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
    borderBottomWidth: StyleSheet.hairlineWidth 
  },
  metaLabelTxt: {
    fontSize: 11,
    fontWeight: '400',
    color: '#6b7280'
  },
  metaValTxt: {
    fontSize: 11,
    fontWeight: '600'
  },

  tableHeader: { 
    flexDirection: 'row', 
    width: '100%', 
    borderTopWidth: 1.5, 
    borderBottomWidth: 1.5 
  },
  tableHeaderTxt: { 
    textAlign: 'center' 
  },
  
  colNo: { 
    width: 32, 
    paddingVertical: 4,
    justifyContent: 'center', 
    borderRightWidth: 1.5 
  },

  colKeterangan: { 
    flex: 3, 
    paddingVertical: 4,
    paddingHorizontal: 8,
    justifyContent: 'center', 
    borderRightWidth: 1.5 
  },

  txtHargaUnitKecKecil: { 
    fontSize: 10, 
    marginTop: 2, 
    fontWeight: '400',
    color: '#1e40af'
  },

  colJml: { 
    width: 48, 
    paddingVertical: 4,
    justifyContent: 'center', 
    borderRightWidth: 1.5 
  },

  colTotal: { 
    flex: 1.2, 
    paddingVertical: 4,
    paddingRight: 6,
    justifyContent: 'center' 
  },

  tableRow: { 
    flexDirection: 'row', 
    width: '100%', 
    borderBottomWidth: 1.5 
  },

  scrollContainer: { flex: 1 },
  emptyContainer: { flex: 1, paddingVertical: 60, paddingHorizontal: 20, justifyContent: 'center', alignItems: 'center' },
  bottomStickyPanel: { paddingHorizontal: 12, paddingTop: 14, paddingBottom: 14, borderTopWidth: 1 },
  grandTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, paddingHorizontal: 4 },
  txtGrandTotalLabel: { fontSize: 13, letterSpacing: 0.2 },
  txtGrandTotalValue: { fontSize: 16 },
  btnRefreshBawah: { width: '100%', paddingVertical: 14, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  txtBtnRefresh: { color: '#ffffff', fontSize: 13, letterSpacing: 0.5 },
  
  piutangActionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 10 },
  btnPiutangBatal: { flex: 1, paddingVertical: 14, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  btnPiutangBayar: { flex: 1, paddingVertical: 14, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  txtBtnPiutang: { fontSize: 13, fontWeight: '700', letterSpacing: 0.3 },
  btnActionPop: { flex: 1, flexDirection: 'row', paddingVertical: 12, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  txtBtnPop: { color: '#ffffff', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 }
});