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
import { Truck, ShoppingBag, FileEdit, FolderOpen, Share2, Save, Trash2, Edit3, CheckSquare } from 'lucide-react-native';
import { tembakAPI } from '../../../src/services/api';

import PilihSupplierModal from './pilih-supplier'; 
import TambahSupplierModal from './tambah-supplier';
import PilihProdukModal from './pilih-produk';
import ModalFormProduk from './tambah-produk'; 
import ModalQty from './modal-qty'; 
import EditNomorTransaksiModal from './edit-nomor-transaksi';
import EditCatatanTransaksiModal from './edit-catatan-transaksi';
import SimpanAntrianModal from './simpan-antrian';
import BayarKreditPembelianModal from './bayar-kredit';
import ModalPembayaranPembelian from './modal-pembayaran';
import DataAntrianPembelianModal from './data-antrian';
import DataTransaksiPembelianModal from './data-transaksi';
import NotaDigitalPembelianModal from './nota-digital';
import ModalUniversal from '../../../src/components/ModalUniversal';

import { renderBarisTabelHutang } from './bayar-hutang';

interface Produk { 
  id: number; 
  code: string; 
  name: string; 
  unit: string; 
  base_price?: string | number;
  selling_price?: string | number; 
  stock?: number; 
  initialQty?: number;
  catatanItem?: string;
}

interface ItemKeranjang { 
  no: number; 
  id_produk: number; 
  keterangan: string; 
  jml: number; 
  harga: number; 
  harga_jual?: number;
  total: number; 
  catatan: string; 
}

const menuData = [
  { id: 'supplier', Icon: Truck, wrapper: 'menuWrapperKiri', arrow: 'arrowKiri', pos: { left: 0 }, items: [{ label: 'Pilih Supplier', actionValue: 'Pilih Supplier' }, { label: 'Tambah Supplier', actionValue: 'Tambah Supplier' }, { label: 'Hapus Supplier', actionValue: 'Hapus Supplier', textColor: '#ef4444' }] },
  { id: 'cart', Icon: ShoppingBag, wrapper: 'menuWrapperKiri', arrow: 'arrowKiriAltered', pos: { left: -20 }, items: [{ label: 'Pilih Produk', actionValue: 'Pilih Produk' }, { label: 'Tambah Produk', actionValue: 'Tambah Produk' }] },
  { id: 'edit', Icon: FileEdit, wrapper: 'menuWrapperTengah', arrow: 'arrowTengah', pos: { left: -80 }, items: [{ label: 'Edit No Transaksi', actionValue: 'Edit No Transaksi' }, { label: 'Edit Catatan Transaksi', actionValue: 'Edit Catatan' }] },
  { id: 'folder', Icon: FolderOpen, wrapper: 'menuWrapperTengah', arrow: 'arrowTengah', pos: { left: -80 }, items: [{ label: 'Data Antrian', actionValue: 'Data Antrian' }, { label: 'Data Pembelian', actionValue: 'Data Transaksi' }, { label: 'Data Transaksi Supplier', actionValue: 'Data Transaksi Supp' }] },
  { id: 'share', Icon: Share2, wrapper: 'menuWrapperKanan', arrow: 'arrowKananAltered', pos: { right: -20 }, items: [{ label: 'Print Struk', actionValue: 'Print Struk' }, { label: 'Print Email', actionValue: 'Print Email' }, { label: 'Nota Digital', actionValue: 'Nota Digital' }] },
  { id: 'save', Icon: Save, wrapper: 'menuWrapperKanan', arrow: 'arrowKanan', pos: { right: 0 }, items: [{ label: 'Simpan Ke Antrian', actionValue: 'Simpan Antrian' }, { label: 'Beli Secara Kredit', actionValue: 'Bayar Kredit' }] },
];

const decodeJwtData = (token: string): { id: number | null; username: string } => {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return { id: null, username: 'Kasir Aktif' };
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const parsed = JSON.parse(jsonPayload)?.data || JSON.parse(jsonPayload);
    
    const extractedId = parsed?.id || parsed?.user_id || parsed?.sub;

    return {
      id: extractedId ? Number(extractedId) : null,
      username: parsed?.username || 'Kasir Aktif'
    };
  } catch (e) {
    return { id: null, username: 'Kasir Aktif' };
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

const ActionDropdown = React.memo(({ menu, menuTerbuka, toggleMenu, onAction, colors, warnaIkonTeksBlok, isDisabled, nominalHutang, isModeHutang }: any) => {
  const renderItems = useMemo(() => {
    let items = [...menu.items];
    if (menu.id === 'cart' && nominalHutang > 0) {
      items.push({ 
        label: `+ Bayar Hutang (Rp ${nominalHutang.toLocaleString('id-ID')})`, 
        actionValue: 'Bayar Hutang', 
        textColor: '#dc2626' 
      });
    }

    if (menu.id === 'save' && isModeHutang) {
      items = items.map(it => {
        if (it.actionValue === 'Bayar Kredit') {
          return { ...it, isDisabled: true, textColor: '#9ca3af' };
        }
        return it;
      });
    }

    return items;
  }, [menu.items, menu.id, nominalHutang, isModeHutang]);

  return (
    <View style={styles[menu.wrapper as keyof typeof styles]}>
      <TouchableOpacity 
        style={[
          styles.actionButtonTouch, 
          isDisabled && { opacity: 0.3 }, 
          menu.id === 'cart' && nominalHutang > 0 && { backgroundColor: '#fee2e2', borderRadius: 4 }
        ]} 
        onPress={() => !isDisabled && toggleMenu(menu.id)}
        disabled={isDisabled}
        activeOpacity={0.6}
      >
        <menu.Icon size={22} color={menu.id === 'cart' && nominalHutang > 0 ? '#dc2626' : warnaIkonTeksBlok} />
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
                    fontWeight: item.actionValue === 'Bayar Hutang' ? '700' : '500',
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

export default function PembelianScreen() {
  const { colors, fonts, isDark } = useTokoTheme();
  const [menuTerbuka, setMenuTerbuka] = useState<string | null>(null);
  const [keranjang, setKeranjang] = useState<ItemKeranjang[]>([]);
  
  const [currentAntrianId, setCurrentAntrianId] = useState<number | null>(null);
  const [lastEditedIndex, setLastEditedIndex] = useState<number | null>(null);
  const [statusViewTransaksi, setStatusViewTransaksi] = useState<boolean>(false);
  const [currentViewTransaksiId, setCurrentViewTransaksiId] = useState<number | null>(null);
  const [originalMeta, setOriginalMeta] = useState({ invoice: '', catatanNota: '' });
  const [loadingUpdate, setLoadingUpdate] = useState<boolean>(false);
  const [filterSupplierOnlyMode, setFilterSupplierOnlyMode] = useState<boolean>(false);
  const [supplierHutangNominal, setSupplierHutangNominal] = useState<number>(0);
  const [statusModePelunasanHutang, setStatusModePelunasanHutang] = useState<boolean>(false);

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
    kasir_id: null as number | null,
    invoice: '', 
    tanggal: '', 
    supplier_id: null as number | null, 
    supplier: '', 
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
  const [modalBayarKreditVisible, setModalBayarKreditVisible] = useState(false);
  const [modalPembayaranVisible, setModalPembayaranVisible] = useState(false);
  const [modalDataAntrianVisible, setModalDataAntrianVisible] = useState(false);
  const [modalDataTransaksiVisible, setModalDataTransaksiVisible] = useState(false);

  useEffect(() => {
    const initPOS = async () => {
      let username = 'Kasir Aktif', cashierId: number | null = null, savedSupplier = '', savedSupplierId: number | null = null, savedInvoice = '', savedNote = '', savedAntrianId: number | null = null, savedViewTrxId: number | null = null, savedIsViewMode = 'false', savedHutang = '0', savedPaidSuccess = 'false';

      try {
        const token = await SecureStore.getItemAsync('user_token');
        if (token) {
          const decoded = decodeJwtData(token);
          username = decoded.username;
          cashierId = decoded.id;
        }
        
        savedSupplier = await SecureStore.getItemAsync('pembelian_saved_supplier') || '';
        const sid = await SecureStore.getItemAsync('pembelian_saved_supplier_id'); if (sid) savedSupplierId = parseInt(sid, 10);
        savedInvoice = await SecureStore.getItemAsync('pembelian_saved_invoice') || '';
        savedNote = await SecureStore.getItemAsync('pembelian_saved_note') || '';
        
        const aid = await SecureStore.getItemAsync('pembelian_saved_antrian_id'); if (aid) savedAntrianId = parseInt(aid, 10);
        const vtd = await SecureStore.getItemAsync('pembelian_saved_view_trx_id'); if (vtd) savedViewTrxId = parseInt(vtd, 10);
        savedIsViewMode = await SecureStore.getItemAsync('pembelian_status_view_transaksi') || 'false';
        savedHutang = await SecureStore.getItemAsync('pembelian_saved_supplier_hutang') || '0';
        savedPaidSuccess = await SecureStore.getItemAsync('pembelian_is_paid_success') || 'false';

        const localCart = await SecureStore.getItemAsync('pembelian_saved_cart');
        if (localCart) {
          const parsedCart: ItemKeranjang[] = JSON.parse(localCart);
          setKeranjang(parsedCart);

          const adaNotaHutang = parsedCart.some(i => i.keterangan && (i.keterangan.startsWith('NOTA:') || i.keterangan.startsWith('PELUNASAN HUTANG')));
          if (adaNotaHutang) setStatusModePelunasanHutang(true);
        }

        const localPembayaran = await SecureStore.getItemAsync('pembelian_saved_pembayaran');
        if (localPembayaran) setPembayaranInfo(JSON.parse(localPembayaran));

        const localOrigInvoice = await SecureStore.getItemAsync('pembelian_orig_invoice');
        const localOrigNote = await SecureStore.getItemAsync('pembelian_orig_note');
        if (localOrigInvoice || localOrigNote) {
          setOriginalMeta({ invoice: localOrigInvoice || '', catatanNota: localOrigNote || '' });
        }

      } catch (e) { 
        console.error("Gagal inisialisasi Pembelian:", e); 
      }

      const today = new Date();
      setCurrentAntrianId(savedAntrianId);
      setCurrentViewTransaksiId(savedViewTrxId);
      setStatusViewTransaksi(savedIsViewMode === 'true');
      setIsPaidSuccess(savedPaidSuccess === 'true');
      setSupplierHutangNominal(parseFloat(savedHutang) || 0);

      setMeta({
        kasir: String(username),
        kasir_id: cashierId,
        invoice: savedInvoice || `PO-${Math.floor(100000 + Math.random() * 900000)}`,
        tanggal: `${today.getFullYear()}/${String(today.getMonth() + 1).padStart(2, '0')}/${String(today.getDate()).padStart(2, '0')}`,
        supplier_id: savedSupplierId,
        supplier: savedSupplier,
        antrian_name: '',
        catatanNota: savedNote
      });
    };
    initPOS();
  }, []);

  // 🌟 REVISI 2: Blokir seluruh menu kecuali 'share' saat transaksi sukses atau saat membuka data riwayat transaksi PO
  const isMenuDisabled = useCallback((menuId: string) => {
    if (isPaidSuccess || statusViewTransaksi) {
      return menuId !== 'share';
    }
    if (currentAntrianId !== null) {
      return menuId === 'folder';
    }
    if (statusModePelunasanHutang) {
      return menuId === 'supplier' || menuId === 'folder';
    }
    return false;
  }, [isPaidSuccess, statusViewTransaksi, currentAntrianId, statusModePelunasanHutang]);

  const updateSavedInvoice = useCallback(async (nomorInvoiceBaru: string) => {
    try {
      const cleanedInvoice = nomorInvoiceBaru.trim();
      setMeta(prev => ({ ...prev, invoice: cleanedInvoice }));
      await SecureStore.setItemAsync('pembelian_saved_invoice', cleanedInvoice);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const updateSavedNote = useCallback(async (catatanBaru: string) => {
    try {
      setMeta(prev => ({ ...prev, catatanNota: catatanBaru }));
      await SecureStore.setItemAsync('pembelian_saved_note', catatanBaru);
    } catch (e) {
      console.error(e);
    }
  }, []);

  const updateSavedSupplier = useCallback(async (idSupp: number | null, namaSupp: string, hutangNominal = 0) => {
    if (isPaidSuccess) return;
    try {
      const namaVal = namaSupp || '';
      setMeta(prev => ({ ...prev, supplier_id: idSupp, supplier: namaVal }));
      setSupplierHutangNominal(hutangNominal);

      if (namaVal) {
        await SecureStore.setItemAsync('pembelian_saved_supplier', namaVal);
        if (idSupp !== null) {
          await SecureStore.setItemAsync('pembelian_saved_supplier_id', String(idSupp));
        } else {
          await SecureStore.deleteItemAsync('pembelian_saved_supplier_id');
        }
        await SecureStore.setItemAsync('pembelian_saved_supplier_hutang', String(hutangNominal));
      } else {
        setSupplierHutangNominal(0);
        setStatusModePelunasanHutang(false);
        await SecureStore.deleteItemAsync('pembelian_saved_supplier');
        await SecureStore.deleteItemAsync('pembelian_saved_supplier_id');
        await SecureStore.deleteItemAsync('pembelian_saved_supplier_hutang');
        await SecureStore.deleteItemAsync('pembelian_mode_pelunasan_hutang');
      }
    } catch (e) {
      console.error(e);
    }
  }, [isPaidSuccess]);

  const eksekusiResetTotalState = useCallback(async () => {
    try {
      setKeranjang([]);
      setCurrentAntrianId(null);
      setLastEditedIndex(null); // 👈 Tambahkan baris ini
      setCurrentViewTransaksiId(null);
      setStatusViewTransaksi(false); 
      setFilterSupplierOnlyMode(false);
      setSupplierHutangNominal(0);
      setStatusModePelunasanHutang(false);
      setOriginalMeta({ invoice: '', catatanNota: '' });
      setPembayaranInfo({});
      setIsPaidSuccess(false);
      
      await SecureStore.deleteItemAsync('pembelian_saved_cart');
      await SecureStore.deleteItemAsync('pembelian_saved_invoice');
      await SecureStore.deleteItemAsync('pembelian_saved_note');
      await SecureStore.deleteItemAsync('pembelian_saved_antrian_id');
      await SecureStore.deleteItemAsync('pembelian_saved_view_trx_id');
      await SecureStore.deleteItemAsync('pembelian_status_view_transaksi');
      await SecureStore.deleteItemAsync('pembelian_saved_supplier_hutang');
      await SecureStore.deleteItemAsync('pembelian_mode_pelunasan_hutang');
      await SecureStore.deleteItemAsync('pembelian_orig_invoice');
      await SecureStore.deleteItemAsync('pembelian_orig_note');
      await SecureStore.deleteItemAsync('pembelian_saved_pembayaran');
      await SecureStore.deleteItemAsync('pembelian_saved_supplier');
      await SecureStore.deleteItemAsync('pembelian_saved_supplier_id');
      await SecureStore.deleteItemAsync('pembelian_is_paid_success');

      setMeta(prev => ({
        ...prev,
        invoice: `PO-${Math.floor(100000 + Math.random() * 900000)}`,
        supplier_id: null,
        supplier: '',
        antrian_name: '',
        catatanNota: ''
      }));
    } catch (e) {
      console.error("Gagal reset total state pembelian:", e);
    }
  }, []);

  const handleTambahProdukKeKeranjang = useCallback((produk: Produk, qty: number, hargaBeliFix: number, hargaJualFix?: number, catatanKustom?: string) => {
    if (statusViewTransaksi || isPaidSuccess) return;

    const stringCatatan = catatanKustom || '';
    const hJual = hargaJualFix !== undefined ? hargaJualFix : (parseFloat(String(produk.selling_price || 0)) || 0);

    setKeranjang(prevKeranjang => {
      let listTerbaru: ItemKeranjang[] = [];
      let indexTarget = 0;

      if (editingCartIndex !== null) {
        indexTarget = editingCartIndex;
        listTerbaru = prevKeranjang.map((item, idx) => {
          if (idx === editingCartIndex) {
            return {
              ...item,
              jml: qty,
              harga: hargaBeliFix,
              harga_jual: hJual, // 👈 Simpan harga jual baru
              total: qty * hargaBeliFix,
              catatan: stringCatatan
            };
          }
          return item;
        });
      } else {
        const indeksItemSama = prevKeranjang.findIndex(
          item => item.id_produk === produk.id && item.catatan === stringCatatan
        );

        if (indeksItemSama !== -1) {
          indexTarget = indeksItemSama;
          listTerbaru = prevKeranjang.map((item, idx) => {
            if (idx === indeksItemSama) {
              const kuantitasBaru = item.jml + qty;
              return { 
                ...item, 
                jml: kuantitasBaru, 
                harga: hargaBeliFix, 
                harga_jual: hJual, // 👈 Update harga jual
                total: kuantitasBaru * hargaBeliFix 
              };
            }
            return item;
          });
        } else {
          const itemBaru: ItemKeranjang = {
            no: prevKeranjang.length + 1,
            id_produk: produk.id,
            keterangan: produk.name,
            jml: qty,
            harga: hargaBeliFix,
            harga_jual: hJual, // 👈 Simpan harga jual
            total: hargaBeliFix * qty,
            catatan: stringCatatan
          };
          listTerbaru = [...prevKeranjang, itemBaru].map((item, idx) => ({ ...item, no: idx + 1 }));
          indexTarget = listTerbaru.length - 1;
        }
      }

      setLastEditedIndex(indexTarget);
      SecureStore.setItemAsync('pembelian_saved_cart', JSON.stringify(listTerbaru));
      return listTerbaru;
    });
    setEditingCartIndex(null);
  }, [editingCartIndex, statusViewTransaksi, isPaidSuccess]);

  const handleHapusItemKeranjang = useCallback((targetIndex: number) => {
    if (isPaidSuccess) return;
    setKeranjang(prev => {
      const terfilter = prev.filter((_, idx) => idx !== targetIndex);
      const reIndexed = terfilter.map((item, idx) => ({ ...item, no: idx + 1 }));
      
      const sisaAdaNota = reIndexed.some(i => i.keterangan && (i.keterangan.startsWith('NOTA:') || i.keterangan.startsWith('PELUNASAN HUTANG')));
      if (!sisaAdaNota) {
        setStatusModePelunasanHutang(false);
        SecureStore.setItemAsync('pembelian_mode_pelunasan_hutang', 'false');
      }

      SecureStore.setItemAsync('pembelian_saved_cart', JSON.stringify(reIndexed));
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
      catatanBaru = catatanBaru.replace(/✅/g, '').trim();
    } else {
      catatanBaru = catatanBaru ? `${catatanBaru.trim()} ✅` : '✅';
    }

    setLastEditedIndex(index);
    setKeranjang(prev => {
      const listTerbaru = prev.map((it, idx) => 
        idx === index ? { ...it, catatan: catatanBaru } : it
      );
      SecureStore.setItemAsync('pembelian_saved_cart', JSON.stringify(listTerbaru));
      return listTerbaru;
    });

    setModalAksiItemVisible(false);
    setSelectedCartItem(null);
  }, [selectedCartItem, isPaidSuccess]);

  const handleBersihkanKeranjang = useCallback(() => {
    if (isPaidSuccess) {
      eksekusiResetTotalState();
      return;
    }

    if (currentAntrianId) {
      Alert.alert(
        'Tutup Antrian PO',
        'Apakah Anda yakin ingin menutup antrian ini? Gembok antrian PO akan dibuka kembali sehingga dapat diakses ulang oleh kasir lain.',
        [
          { text: 'Batal', style: 'cancel' },
          { 
            text: 'Ya, Tutup Antrian', 
            onPress: async () => {
              try {
                await tembakAPI('/api/pembelian/get-antrian.php', {
                  action: 'unlock_antrian',
                  transaction_id: currentAntrianId
                });
              } catch (errUnlock) {
                console.error("Gagal membuka gembok antrian PO:", errUnlock);
              } finally {
                eksekusiResetTotalState();
              }
            } 
          }
        ]
      );
    } else {
      const adaDraftAktif = keranjang.length > 0 || !!meta.supplier_id || !!meta.catatanNota;

      if (adaDraftAktif) {
        Alert.alert(
          'Konfirmasi Reset Transaksi',
          'Apakah Anda yakin ingin menutup transaksi dan mereset halaman pembelian ke tampilan awal?',
          [
            { text: 'Batal', style: 'cancel' },
            { 
              text: 'Ya, Reset', 
              style: 'destructive', 
              onPress: () => {
                eksekusiResetTotalState();
              } 
            }
          ]
        );
      } else {
        eksekusiResetTotalState();
      }
    }
  }, [currentAntrianId, keranjang.length, meta.supplier_id, meta.catatanNota, isPaidSuccess, eksekusiResetTotalState]);

  // 🌟 REVISI 1: Menangani data pembayaran kredit saat user menekan 'TUTUP' pada popup sukses
  const handleSuksesKredit = useCallback((dpNum = 0, sisaNum = 0, dueDateStr = '', resetLayar = true) => {
    const dataBayarKredit = {
      cashReceived: dpNum,
      changeReturned: 0,
      kuranganKredit: sisaNum,
      dueDate: dueDateStr,
      isKredit: true
    };

    setPembayaranInfo(dataBayarKredit);
    SecureStore.setItemAsync('pembelian_saved_pembayaran', JSON.stringify(dataBayarKredit));

    setCurrentAntrianId(null);
    SecureStore.deleteItemAsync('pembelian_saved_antrian_id');

    if (resetLayar) {
      eksekusiResetTotalState();
    } else {
      setIsPaidSuccess(true);
      SecureStore.setItemAsync('pembelian_is_paid_success', 'true');
    }
  }, [eksekusiResetTotalState]);

  // 🌟 REVISI 1: Menangani data pembayaran tunai/lunas saat user menekan 'TUTUP' pada popup sukses
  const handleSuksesPembayaran = useCallback((cashNum?: number, changeNum?: number, resetLayar = true) => {
    if (cashNum !== undefined) {
      const dataBayar = { 
        cashReceived: cashNum, 
        changeReturned: changeNum || 0,
        isKredit: false 
      };
      setPembayaranInfo(dataBayar);
      SecureStore.setItemAsync('pembelian_saved_pembayaran', JSON.stringify(dataBayar));
    }

    setCurrentAntrianId(null);
    SecureStore.deleteItemAsync('pembelian_saved_antrian_id');

    if (resetLayar) {
      eksekusiResetTotalState();
    } else {
      setIsPaidSuccess(true);
      SecureStore.setItemAsync('pembelian_is_paid_success', 'true');
    }
  }, [eksekusiResetTotalState]);

  const loadTransaksiKondisional = useCallback(async (master: any, dataKeranjang: any[], isViewMode: boolean) => {
    try {
      setKeranjang(dataKeranjang);
      setCurrentAntrianId(isViewMode ? null : master.id);
      setCurrentViewTransaksiId(isViewMode ? master.id : null);
      setStatusViewTransaksi(isViewMode);
      setIsPaidSuccess(false);
      await SecureStore.deleteItemAsync('pembelian_is_paid_success');

      const adaNotaHutang = dataKeranjang.some(i => i.keterangan && (i.keterangan.startsWith('NOTA:') || i.keterangan.startsWith('PELUNASAN HUTANG')));
      setStatusModePelunasanHutang(adaNotaHutang);

      await SecureStore.setItemAsync('pembelian_saved_cart', JSON.stringify(dataKeranjang));
      await SecureStore.setItemAsync('pembelian_saved_invoice', master.invoice_number);
      await SecureStore.setItemAsync('pembelian_saved_note', master.note || '');
      await SecureStore.setItemAsync('pembelian_mode_pelunasan_hutang', adaNotaHutang ? 'true' : 'false');

      if (isViewMode) {
        setOriginalMeta({ invoice: master.invoice_number, catatanNota: master.note || '' });
        await SecureStore.setItemAsync('pembelian_status_view_transaksi', 'true');
        await SecureStore.setItemAsync('pembelian_saved_view_trx_id', String(master.id));

        if (master.payment_status === 'kredit') {
          const detailKreditLoad = {
            cashReceived: Number(master.cash_received) || 0,
            changeReturned: 0,
            kuranganKredit: Number(master.kurangan_kredit) || 0,
            dueDate: master.due_date || '',
            isKredit: true
          };
          setPembayaranInfo(detailKreditLoad);
          await SecureStore.setItemAsync('pembelian_saved_pembayaran', JSON.stringify(detailKreditLoad));
        } else {
          const detailCashLoad = {
            cashReceived: Number(master.cash_received) || 0,
            changeReturned: Number(master.change_returned) || 0,
            isKredit: false
          };
          setPembayaranInfo(detailCashLoad);
          await SecureStore.setItemAsync('pembelian_saved_pembayaran', JSON.stringify(detailCashLoad));
        }

      } else {
        await SecureStore.setItemAsync('pembelian_status_view_transaksi', 'false');
        await SecureStore.setItemAsync('pembelian_saved_antrian_id', String(master.id));
      }

      const namaSupp = master.supplier_name || ''; 
      const namaLabelAntrian = master.antrian_name || ''; 
      const suppIdTarget = master.supplier_id ? Number(master.supplier_id) : null;

      let nominalHutangDb = 0;
      if (suppIdTarget && suppIdTarget > 0) {
        try {
          const resHutang = await tembakAPI('/api/pembelian/bayar-hutang.php', {
            action: 'get_hutang',
            supplier_id: suppIdTarget
          });
          if (resHutang && resHutang.status === true && Array.isArray(resHutang.hutang)) {
            nominalHutangDb = resHutang.hutang.reduce((acc: number, curr: any) => acc + (Number(curr.sisa_hutang) || 0), 0);
          }
        } catch (errP) {
          console.error("Gagal auto-fetch hutang antrian:", errP);
        }
      }

      updateSavedSupplier(suppIdTarget, namaSupp, nominalHutangDb);

      setMeta(p => ({
        ...p,
        invoice: master.invoice_number,
        supplier_id: suppIdTarget,
        supplier: namaSupp,
        antrian_name: namaLabelAntrian, 
        catatanNota: master.note || ''
      }));
    } catch (e) {
      console.error(e);
    }
  }, [updateSavedSupplier]);

  const handleLoadLangsungDaftarHutang = useCallback(async () => {
    if (!meta.supplier_id || isPaidSuccess) return;
    try {
      const res = await tembakAPI('/api/pembelian/bayar-hutang.php', {
        action: 'get_hutang',
        supplier_id: meta.supplier_id
      });

      if (res && res.status === true && Array.isArray(res.hutang) && res.hutang.length > 0) {
        const produkSudahAda = keranjang.filter(
          item => !item.keterangan.startsWith('PELUNASAN HUTANG') && !item.keterangan.startsWith('NOTA:')
        );

        const totalHutangGabungan = res.hutang.reduce(
          (acc: number, item: any) => acc + (parseFloat(item.sisa_hutang) || 0), 0
        );

        const daftarInvStr = res.hutang.map((n: any) => n.invoice_number).join(', ');

        const itemHutangGabungan: ItemKeranjang = {
          no: 1,
          id_produk: 0,
          keterangan: `PELUNASAN HUTANG (${res.hutang.length} NOTA)`,
          jml: 1,
          harga: totalHutangGabungan,
          total: totalHutangGabungan,
          catatan: `Nota: ${daftarInvStr}`
        };

        const gabunganKeranjang = [itemHutangGabungan, ...produkSudahAda].map((item, idx) => ({
          ...item,
          no: idx + 1
        }));

        setKeranjang(gabunganKeranjang);
        setStatusModePelunasanHutang(true);
        setCurrentViewTransaksiId(null);
        setStatusViewTransaksi(false);

        await SecureStore.setItemAsync('pembelian_saved_cart', JSON.stringify(gabunganKeranjang));
        await SecureStore.setItemAsync('pembelian_mode_pelunasan_hutang', 'true');
        await SecureStore.deleteItemAsync('pembelian_status_view_transaksi');
        await SecureStore.deleteItemAsync('pembelian_saved_view_trx_id');
      } else {
        Alert.alert('Info', 'Supplier ini tidak memiliki tunggakan hutang PO aktif.');
      }
    } catch (err) {
      Alert.alert('Error', 'Gagal memuat daftar hutang supplier dari server.');
    }
  }, [meta.supplier_id, keranjang, isPaidSuccess]);

  const handleEksekusiPerbaruiTransaksiServer = useCallback(async () => {
    if (!currentViewTransaksiId) return;
    setLoadingUpdate(true);
    try {
      const respon = await tembakAPI('/api/pembelian/get-transaksi.php', {
        action: 'update_master',
        transaction_id: currentViewTransaksiId,
        invoice_number: meta.invoice,
        note: meta.catatanNota
      });

      if (respon && respon.status === true) {
        Alert.alert('Sukses', 'Data berkas transaksi PO berhasil diperbarui ke server.');
        setOriginalMeta({ invoice: meta.invoice, catatanNota: meta.catatanNota });
      }
    } catch (err: any) {
      Alert.alert('Error', 'Gagal terhubung ke server.');
    } finally {
      setLoadingUpdate(false);
    }
  }, [currentViewTransaksiId, meta.invoice, meta.catatanNota]);

  const aksiMenu = useCallback((actionValue: string) => {
    setMenuTerbuka(null);
    if (actionValue === 'Pilih Supplier') setModalPilihVisible(true);
    else if (actionValue === 'Tambah Supplier') setModalTambahVisible(true);
    else if (actionValue === 'Hapus Supplier') updateSavedSupplier(null, ''); 
    else if (actionValue === 'Pilih Produk') setModalProdukVisible(true); 
    else if (actionValue === 'Tambah Produk') setModalFormProdukVisible(true);
    else if (actionValue === 'Edit No Transaksi') setModalEditNomorVisible(true);
    else if (actionValue === 'Edit Catatan') setModalEditCatatanVisible(true);
    // 🌟 REVISI 3: Validasi keranjang kosong saat klik Nota Digital
    else if (actionValue === 'Nota Digital') {
      if (keranjang.length === 0) {
        Alert.alert('Perhatian', 'Keranjang belanja pembelian masih kosong. Tidak ada nota yang dapat ditampilkan.');
        return;
      }
      setModalNotaDigitalVisible(true);
    }
    else if (actionValue === 'Data Antrian') setModalDataAntrianVisible(true);
    else if (actionValue === 'Data Pembelian' || actionValue === 'Data Transaksi') { setFilterSupplierOnlyMode(false); setModalDataTransaksiVisible(true); }
    else if (actionValue === 'Data Transaksi Supplier' || actionValue === 'Data Transaksi Supp') { setFilterSupplierOnlyMode(true); setModalDataTransaksiVisible(true); }
    else if (actionValue === 'Bayar Hutang') handleLoadLangsungDaftarHutang();
    else if (actionValue === 'Bayar Kredit') {
      if (statusViewTransaksi || statusModePelunasanHutang || isPaidSuccess) return;
      if (keranjang.length === 0) {
        Alert.alert('Perhatian', 'Keranjang belanja pembelian masih kosong.');
        return;
      }
      if (!meta.supplier_id) {
        Alert.alert(
          'Supplier Belum Dipilih', 
          'Silakan pilih supplier/distributor terlebih dahulu untuk transaksi kredit.',
          [
            { text: 'Batal', style: 'cancel' },
            { text: 'Pilih Supplier', onPress: () => setModalPilihVisible(true) }
          ]
        );
        return;
      }
      setModalBayarKreditVisible(true);
    } else if (actionValue === 'Simpan Antrian') {
      if (statusViewTransaksi || isPaidSuccess || keranjang.length === 0) return;
      setModalSimpanAntrianVisible(true);
    }
  }, [statusViewTransaksi, isPaidSuccess, statusModePelunasanHutang, keranjang.length, meta.supplier_id, handleLoadLangsungDaftarHutang, updateSavedSupplier]);

  const warnaLatarBlok = isDark ? '#1eb910' : '#075f06'; 
  const warnaIkonTeksBlok = '#ffffff';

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
      { label: 'Nomor PO', val: meta.invoice, color: colors.textMain }, 
      { label: 'Tanggal', val: meta.tanggal, color: colors.textMain }, 
      { label: 'Supplier', val: meta.supplier || 'Umum / Cash', color: meta.supplier ? colors.primary : colors.textMain }
    ];

    if (isPaidSuccess) {
      baseItems.push({ label: 'Status POS', val: '🔒 TRANSAKSI PO TERSIMPAN (READ-ONLY)', color: '#16a34a' });
    } else if (currentAntrianId) {
      baseItems.push({ label: 'Status POS', val: '⚠️ ANTRIAN SERVING (LOCKED)', color: '#d97706' });
    } else if (statusViewTransaksi) {
      baseItems.push({ label: 'Status POS', val: '🔒 RIWAYAT TRANSAKSI (READ-ONLY)', color: '#ef4444' });
    } else if (statusModePelunasanHutang) {
      baseItems.push({ label: 'Status POS', val: '💸 MODE PELUNASAN HUTANG AKTIF', color: '#dc2626' });
    }

    if (meta.catatanNota) {
      baseItems.push({ label: 'Catatan Nota', val: meta.catatanNota, color: colors.textMuted });
    }

    return baseItems;
  }, [meta.kasir, meta.invoice, meta.tanggal, meta.supplier, meta.catatanNota, isPaidSuccess, currentAntrianId, statusViewTransaksi, statusModePelunasanHutang, colors]);

  const renderItemKeranjang = useCallback(({ item, index }: { item: ItemKeranjang; index: number }) => {
    const isNotaHutang = item.keterangan.startsWith('NOTA:') || item.keterangan.startsWith('PELUNASAN HUTANG');
    const isLocked = statusViewTransaksi || isPaidSuccess;
    const isRecentlyEdited = index === lastEditedIndex; // 👈 Cek apakah item ini baru saja diedit/ditambah

    if (isNotaHutang) {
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
          {renderBarisTabelHutang(item, index, colors)}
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
          // 🌟 SOROT BACKGROUND BERBEDA JIKA BARU DITAMBAH/DIEDIT
          isRecentlyEdited && { backgroundColor: isDark ? '#064e3b55' : '#dcfce788' }
        ]}
      >
        <View style={[styles.colNo, { borderRightColor: colors.border }]}>
          <Text style={{ color: colors.textMuted, textAlign: 'center', fontSize: 11, fontWeight: isRecentlyEdited ? '700' : '400' }}>
            {item.no}
          </Text>
        </View>

        <View style={[styles.colKeterangan, { borderRightColor: colors.border }]}>
          <Text style={{ fontSize: isRecentlyEdited ? 14 : 13, color: colors.textMain, fontWeight: isRecentlyEdited ? '800' : '400' }}>
            {toTitleCase(item.keterangan)}
            {/* 🌟 WARNA MERAH UNTUK CATATAN (SESUAI PENJUALAN) */}
            {item.catatan ? <Text style={{ color: '#de0b00', fontWeight: '700' }}> {item.catatan}</Text> : null}
          </Text>
          {/* 🌟 HARGA SATUAN @Rp FORMATTING (SESUAI PENJUALAN) */}
          <Text style={styles.txtHargaUnitKecKecil}>
            @Rp {item.harga.toLocaleString('id-ID')}
          </Text>
        </View>

        <View style={[styles.colJml, { borderRightColor: colors.border }]}>
          {/* 🌟 QTY LEBIH BESAR & TEBAL SAAT DISOROT */}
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
  }, [statusViewTransaksi, isPaidSuccess, colors, lastEditedIndex, isDark]);

  return (
    <TouchableWithoutFeedback onPress={() => setMenuTerbuka(null)}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <StatusBar barStyle={isDark ? "light-content" : "dark-content"} backgroundColor={colors.background} />

        <View style={[styles.topActionBar, { backgroundColor: warnaLatarBlok, borderBottomColor: colors.border }]}>
          <View style={styles.actionRow}>
            {menuData.map((menu) => (
              <ActionDropdown 
                key={menu.id} 
                menu={menu} 
                menuTerbuka={menuTerbuka} 
                toggleMenu={(id: string) => setMenuTerbuka(menuTerbuka === id ? null : id)} 
                onAction={aksiMenu} 
                colors={colors} 
                warnaIkonTeksBlok={warnaIkonTeksBlok} 
                isDisabled={isMenuDisabled(menu.id)} 
                nominalHutang={supplierHutangNominal} 
                isModeHutang={statusModePelunasanHutang}
              />
            ))}
          </View>
        </View>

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

        <View style={[styles.tableHeader, { backgroundColor: warnaLatarBlok, borderBottomColor: colors.border }]}>
          <View style={[styles.colNo, { borderRightColor: colors.border }]}>
            <Text style={[styles.tableHeaderTxt, { color: warnaIkonTeksBlok, fontSize: fonts.sizeLabel, fontWeight: fonts.weightBold }]}>NO</Text>
          </View>
          <View style={[styles.colKeterangan, { borderRightColor: colors.border }]}>
            <Text style={[styles.tableHeaderTxt, { color: warnaIkonTeksBlok, fontSize: fonts.sizeLabel, fontWeight: fonts.weightBold, textAlign: 'left' }]}>
              {statusModePelunasanHutang ? 'KETERANGAN / NOTA HUTANG' : 'KETERANGAN BARANG'}
            </Text>
          </View>
          <View style={[styles.colJml, { borderRightColor: colors.border }]}>
            <Text style={[styles.tableHeaderTxt, { color: warnaIkonTeksBlok, fontSize: fonts.sizeLabel, fontWeight: fonts.weightBold }]}>JML</Text>
          </View>
          <View style={styles.colTotal}>
            <Text style={[styles.tableHeaderTxt, { color: warnaIkonTeksBlok, fontSize: fonts.sizeLabel, fontWeight: fonts.weightBold, textAlign: 'right' }]}>TOTAL</Text>
          </View>
        </View>

        {keranjang.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={{ color: colors.textMuted, fontSize: fonts.sizeContent, textAlign: 'center' }}>
              Belum ada item barang pembelian terdaftar.{"\n"}Pilih produk lewat menu di atas untuk memulai.
            </Text>
          </View>
        ) : (
          <FlatList
            data={keranjang}
            keyExtractor={(item, index) => `${item.id_produk}-${index}`}
            renderItem={renderItemKeranjang}
            style={styles.scrollContainer}
          />
        )}

        {/* BOTTOM PANEL DENGAN BACKGROUND HIJAU TEMA */}
        <View style={[styles.bottomStickyPanel, { backgroundColor: warnaLatarBlok, borderTopColor: colors.border }]}>
          <View style={styles.grandTotalRow}>
            <Text style={[styles.txtGrandTotalLabel, { color: warnaIkonTeksBlok, fontWeight: '700' }]}>
              {statusModePelunasanHutang ? "TOTAL PEMBAYARAN" : "TOTAL PEMBELIAN"}
            </Text>
            <Text style={[styles.txtGrandTotalValue, { color: warnaIkonTeksBlok, fontWeight: '900', fontSize: 18 }]}>
              Rp {totalAkumulasiKalkulasi.toLocaleString('id-ID')}
            </Text>
          </View>

          {loadingUpdate ? (
            <View style={styles.btnRefreshBawah}>
              <ActivityIndicator size="small" color="#ffffff" />
            </View>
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
                  <TouchableOpacity style={[styles.btnPiutangBayar, { backgroundColor: statusModePelunasanHutang ? '#dc2626' : '#16a34a' }]} activeOpacity={0.8} onPress={() => setModalPembayaranVisible(true)}>
                    <Text style={[styles.txtBtnPiutang, { color: '#ffffff' }]}>PROSES BAYAR</Text>
                  </TouchableOpacity>
                </View>
              )
            ) : (
              <TouchableOpacity 
                style={[styles.btnRefreshBawah, { backgroundColor: apakahDataBerubah ? '#eab308' : 'rgba(255,255,255,0.2)' }]} 
                activeOpacity={0.8} 
                onPress={apakahDataBerubah ? handleEksekusiPerbaruiTransaksiServer : handleBersihkanKeranjang}
              >
                <Text style={[styles.txtBtnRefresh, { color: warnaIkonTeksBlok, fontWeight: '700' }]}>
                  {apakahDataBerubah ? "PERBARUI TRANSAKSI" : "RESET KERANJANG"}
                </Text>
              </TouchableOpacity>
            )
          )}
        </View>

        {/* MODAL AKSI ITEM (EDIT / HAPUS) */}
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
          <View style={{ width: '100%', paddingVertical: 10, gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 6 }}>
              {!(selectedCartItem?.item.keterangan.startsWith('NOTA:') || selectedCartItem?.item.keterangan.startsWith('PELUNASAN HUTANG')) && (
                <TouchableOpacity 
                  style={[styles.btnActionPop, { backgroundColor: colors.primary }]} 
                  onPress={() => {
                    if (selectedCartItem) {
                      setModalAksiItemVisible(false);
                      setEditingCartIndex(selectedCartItem.index);
                      {/* Di dalam modalAksiItemVisible ketika tombol EDIT ditekan */}
  setProdukTerpilihUntukQty({
    id: selectedCartItem.item.id_produk,
    code: '',
    name: selectedCartItem.item.keterangan,
    unit: 'Pcs',
    base_price: selectedCartItem.item.harga,
    selling_price: selectedCartItem.item.harga_jual || '',
    initialQty: selectedCartItem.item.jml,
    catatanItem: selectedCartItem.item.catatan
  });
                      setModalQtyIndukVisible(true);
                    }
                  }}
                >
                  <Edit3 size={16} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.txtBtnPop}>EDIT</Text>
                </TouchableOpacity>
              )}

              {!(selectedCartItem?.item.keterangan.startsWith('NOTA:') || selectedCartItem?.item.keterangan.startsWith('PELUNASAN HUTANG')) && (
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

        {/* MODAL SUPPLIER */}
        <PilihSupplierModal 
          visible={modalPilihVisible} 
          onClose={() => setModalPilihVisible(false)} 
          colors={colors} 
          currentSupplierId={meta.supplier_id} 
          onPilihSupplier={(id, name, hutang) => updateSavedSupplier(id, name, hutang)} 
        />
        
        <TambahSupplierModal 
          visible={modalTambahVisible} 
          onClose={() => setModalTambahVisible(false)} 
          colors={colors} 
          onSupplierDitambahkan={(id, name) => updateSavedSupplier(id, name, 0)} 
        />
        
        {/* MODAL PILIH PRODUK */}
        <PilihProdukModal 
          visible={modalProdukVisible} 
          onClose={() => setModalProdukVisible(false)} 
          colors={colors} 
          supplierId={meta.supplier_id} 
          onPilihProduk={(produk) => {
            const hargaBeli = parseFloat(String(produk.base_price || 0));
            const hargaJual = parseFloat(String(produk.selling_price || 0));
            const qty = produk.initialQty || 1;
            
            // ✅ Urutan argumen: produk, qty, hargaBeli, hargaJual, catatan
            handleTambahProdukKeKeranjang(produk, qty, hargaBeli, hargaJual, produk.catatanItem);
          }} 
        />

        {/* MODAL FORM TAMBAH PRODUK BARU */}
        <ModalFormProduk 
          visible={modalFormProdukVisible} 
          onClose={() => setModalFormProdukVisible(false)} 
          mode="add" 
          produkTerpilih={null} 
          colors={colors} 
          onSukses={(p) => {
            if (p) {
              setProdukTerpilihUntukQty(p);
              setEditingCartIndex(null);
              setModalQtyIndukVisible(true);
            }
          }} 
        />

        {/* MODAL SET QTY & HARGA BELI PEMBELIAN */}
        <ModalQty 
          visible={modalQtyIndukVisible} 
          onClose={() => {
            setModalQtyIndukVisible(false);
            setEditingCartIndex(null);
          }} 
          produk={produkTerpilihUntukQty} 
          supplierId={meta.supplier_id} 
          colors={colors} 
          onSimpan={(qtyHasil, hargaBeliHasil, hargaJualHasil, catatanHasil) => {
            if (produkTerpilihUntukQty) {
              handleTambahProdukKeKeranjang(
                produkTerpilihUntukQty, 
                qtyHasil, 
                hargaBeliHasil,
                hargaJualHasil, // 👈 Masukkan parameter hargaJualHasil
                catatanHasil
              );
              setModalQtyIndukVisible(false);
            }
          }} 
        />

        {/* MODAL EDIT NOMOR TRANSAKSI PO */}
        <EditNomorTransaksiModal 
          visible={modalEditNomorVisible} 
          onClose={() => setModalEditNomorVisible(false)} 
          currentInvoice={meta.invoice} 
          colors={colors} 
          onSimpan={updateSavedInvoice} 
        />

        {/* MODAL EDIT CATATAN TRANSAKSI PO */}
        <EditCatatanTransaksiModal 
          visible={modalEditCatatanVisible} 
          onClose={() => setModalEditCatatanVisible(false)} 
          currentNote={meta.catatanNota} 
          colors={colors} 
          onSimpan={updateSavedNote} 
        />

        {/* MODAL NOTA DIGITAL PO */}
        <NotaDigitalPembelianModal 
          visible={modalNotaDigitalVisible} 
          onClose={() => setModalNotaDigitalVisible(false)} 
          colors={colors} 
          meta={meta} 
          keranjang={keranjang} 
          totalBelanja={totalAkumulasiKalkulasi}
          pembayaran={pembayaranInfo}
        />

        {/* MODAL SIMPAN KE ANTRIAN PO */}
        <SimpanAntrianModal
          visible={modalSimpanAntrianVisible}
          onClose={() => setModalSimpanAntrianVisible(false)}
          colors={colors}
          dataTransaksi={{
            transaction_id: currentAntrianId,
            invoice: meta.invoice,
            kasir: meta.kasir,
            kasir_id: meta.kasir_id,
            catatanNota: meta.catatanNota,
            supplier: meta.supplier,
            antrian_name: meta.antrian_name, 
            supplier_id: meta.supplier_id,
            totalBelanja: totalAkumulasiKalkulasi,
            keranjang: keranjang
          }}
          onSukses={eksekusiResetTotalState}
        />

        {/* MODAL BELI SECARA KREDIT PO */}
        <BayarKreditPembelianModal
          visible={modalBayarKreditVisible}
          onClose={() => setModalBayarKreditVisible(false)}
          colors={colors}
          dataTransaksi={{
            transaction_id: currentAntrianId,
            invoice: meta.invoice,
            kasir: meta.kasir,
            catatanNota: meta.catatanNota,
            supplier: meta.supplier,
            supplier_id: meta.supplier_id,
            totalBelanja: totalAkumulasiKalkulasi,
            keranjang: keranjang
          }}
          onSukses={handleSuksesKredit}
        />

        {/* MODAL PEMBAYARAN KASIR (TUNAI / PELUNASAN HUTANG) */}
        <ModalPembayaranPembelian
          visible={modalPembayaranVisible}
          onClose={() => setModalPembayaranVisible(false)}
          colors={colors}
          isModeHutang={statusModePelunasanHutang}
          dataTransaksi={{
            transaction_id: currentAntrianId,
            invoice: meta.invoice,
            catatanNota: meta.catatanNota,
            supplier_id: meta.supplier_id,
            supplier: meta.supplier,
            totalBelanja: totalAkumulasiKalkulasi,
            keranjang: keranjang
          }}
          onSukses={handleSuksesPembayaran}
        />

        {/* MODAL DATA ANTRIAN PO */}
        <DataAntrianPembelianModal 
          visible={modalDataAntrianVisible} 
          onClose={() => setModalDataAntrianVisible(false)} 
          colors={colors} 
          onPilihAntrian={(m, k) => loadTransaksiKondisional(m, k, false)} 
        />

        {/* MODAL DATA RIWAYAT TRANSAKSI PO */}
        <DataTransaksiPembelianModal 
          visible={modalDataTransaksiVisible} 
          onClose={() => setModalDataTransaksiVisible(false)} 
          colors={colors} 
          onPilihTransaksi={(m, k) => loadTransaksiKondisional(m, k, true)} 
          isSupplierOnly={filterSupplierOnlyMode} 
        />
      </View>
    </TouchableWithoutFeedback>
  );
}

const baseArrow: any = { position: 'absolute', top: -8, width: 0, height: 0, borderStyle: 'solid', borderLeftWidth: 8, borderRightWidth: 8, borderBottomWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent' };

const styles = StyleSheet.create({
  container: { flex: 1 },
  topActionBar: { paddingVertical: 0, paddingHorizontal: 0, borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 999 },
  actionRow: { flexDirection: 'row', alignItems: 'center', width: '100%' },
  actionButtonTouch: { width: '100%', paddingVertical: 12, alignItems: 'center', justifyContent: 'center' },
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
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  metaLabelTxt: { fontSize: 11, fontWeight: '400', color: '#6b7280' },
  metaValTxt: { fontSize: 11, fontWeight: '600' },
  tableHeader: { flexDirection: 'row', width: '100%', borderTopWidth: 1.5, borderBottomWidth: 1.5 },
  tableHeaderTxt: { textAlign: 'center' },
  colNo: { width: 32, paddingVertical: 4, justifyContent: 'center', borderRightWidth: 1.5 },
  colKeterangan: { flex: 3, paddingVertical: 4, paddingHorizontal: 8, justifyContent: 'center', borderRightWidth: 1.5 },
  txtHargaUnitKecKecil: { fontSize: 10, marginTop: 2, fontWeight: '400', color: '#1626a3' },
  colJml: { width: 48, paddingVertical: 4, justifyContent: 'center', borderRightWidth: 1.5 },
  colTotal: { flex: 1.2, paddingVertical: 4, paddingRight: 6, justifyContent: 'center' },
  tableRow: { flexDirection: 'row', width: '100%', borderBottomWidth: 1.5 },
  scrollContainer: { flex: 1 },
  emptyContainer: { flex: 1, paddingVertical: 60, paddingHorizontal: 20, justifyContent: 'center', alignItems: 'center' },
  bottomStickyPanel: { paddingHorizontal: 12, paddingTop: 14, paddingBottom: 14, borderTopWidth: 1 },
  grandTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, paddingHorizontal: 4 },
  txtGrandTotalLabel: { fontSize: 13, letterSpacing: 0.2 },
  txtGrandTotalValue: { fontSize: 18 },
  btnRefreshBawah: { paddingVertical: 14, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  piutangActionRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    width: '100%', 
    gap: 10 
  },
  btnPiutangBatal: { 
    flex: 1, 
    paddingVertical: 14, 
    borderRadius: 6, 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  btnPiutangBayar: { 
    flex: 1, 
    paddingVertical: 14, 
    borderRadius: 6, 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  txtBtnPiutang: { 
    fontSize: 13, 
    fontWeight: '700', 
    letterSpacing: 0.3 
  },
  txtBtnRefresh: { fontSize: 13, letterSpacing: 0.5 },
  btnActionPop: { flex: 1, flexDirection: 'row', paddingVertical: 12, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  txtBtnPop: { color: '#ffffff', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 }
});