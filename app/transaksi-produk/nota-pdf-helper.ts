import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import { tembakAPI } from '../../src/services/api';

export interface ItemKeranjangPdf {
  no: number;
  id_produk: number;
  keterangan: string;
  jml: number;
  harga: number;
  total: number;
  catatan?: string;
  unit?: string;
}

export interface RekeningBankItem {
  id: number;
  bank_name: string;
  account_number: string;
  account_holder: string;
  is_active?: boolean;
}

export interface DataNotaPdfInput {
  meta: {
    kasir?: string;
    invoice: string;
    tanggal: string;
    customer?: string;
    catatanNota?: string;
    statusLabel?: string;
  };
  keranjang: ItemKeranjangPdf[];
  totalBelanja: number;
  pembayaran?: {
    cashReceived?: number;
    changeReturned?: number;
    kuranganKredit?: number;
    dueDate?: string;
    isKredit?: boolean;
  };
}

export interface HasilNotaPdf {
  berhasil: boolean;
  pesan: string;
  uri?: string;
}

const CACHE_REKENING_KEY = 'rekening_bank_cache_v1';

const escapeHtml = (teks: any): string => {
  return String(teks ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const formatAngkaId = (nilai: any): string => {
  const num = Number(nilai);
  const aman = Number.isFinite(num) ? num : 0;
  return Math.round(aman).toLocaleString('id-ID');
};

const ambilInfoToko = async () => {
  const defaultToko = {
    store_name: 'TOKO SAERAH POS',
    store_address: '',
    store_phone: '',
    store_email: '',
    header_description: '',
    footer_message: '',
    footer_note: '',
  };

  try {
    const raw = await SecureStore.getItemAsync('store_settings_cache');
    if (!raw) return defaultToko;
    const parsed = JSON.parse(raw);
    return {
      store_name: parsed.store_name || defaultToko.store_name,
      store_address: parsed.store_address ?? '',
      store_phone: parsed.store_phone ?? '',
      store_email: parsed.store_email ?? '',
      header_description: parsed.header_description ?? '',
      footer_message: parsed.footer_message ?? '',
      footer_note: parsed.footer_note ?? '',
    };
  } catch (e) {
    console.error('Gagal membaca store_settings_cache untuk Nota PDF:', e);
    return defaultToko;
  }
};

const ambilDaftarRekeningBank = async (): Promise<RekeningBankItem[]> => {
  try {
    const respon = await tembakAPI('/api/pengaturan/rekening-bank.php', {
      action: 'get_active',
    });

    if (respon && respon.status === true && Array.isArray(respon.data)) {
      const bersih: RekeningBankItem[] = respon.data
        .filter((r: any) => r && r.bank_name && r.account_number)
        .map((r: any) => ({
          id: Number(r.id) || 0,
          bank_name: String(r.bank_name).trim(),
          account_number: String(r.account_number).trim(),
          account_holder: String(r.account_holder || '').trim(),
          is_active: r.is_active !== false,
        }));

      await SecureStore.setItemAsync(CACHE_REKENING_KEY, JSON.stringify(bersih)).catch(() => {});
      return bersih;
    }
  } catch (e) {
    console.warn('Gagal mengambil rekening_bank dari API, mencoba cache lokal:', e);
  }

  try {
    const cached = await SecureStore.getItemAsync(CACHE_REKENING_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Gagal membaca cache rekening_bank:', e);
  }

  return [];
};

const bangunHtmlInvoice = (
  input: DataNotaPdfInput,
  toko: Awaited<ReturnType<typeof ambilInfoToko>>,
  rekeningList: RekeningBankItem[]
): string => {
  const { meta, keranjang, totalBelanja, pembayaran } = input;

  const statusText =
    meta.statusLabel ||
    (pembayaran?.isKredit ? 'CREDIT' : 'PAID');

  const customerText =
    meta.customer && meta.customer.trim() !== '' && meta.customer.trim() !== '-'
      ? meta.customer.trim()
      : 'Umum';

  const barisItemHtml = keranjang
    .map((item, idx) => {
      const nomor = item.no || idx + 1;
      const satuan = item.unit && item.unit.trim() !== '' ? ` ${item.unit.trim()}` : '';
      const catatanKecil =
        item.catatan && item.catatan.trim() !== ''
          ? `<div class="item-note">${escapeHtml(item.catatan.trim())}</div>`
          : '';

      return `
        <tr>
          <td class="col-no">${nomor}.</td>
          <td class="col-ket">
            <div class="item-name">${escapeHtml(item.keterangan)}</div>
            ${catatanKecil}
          </td>
          <td class="col-jml">${escapeHtml(`${formatAngkaId(item.jml)}${satuan}`)}</td>
          <td class="col-harga">${formatAngkaId(item.harga)}</td>
          <td class="col-total">${formatAngkaId(item.total)}</td>
        </tr>
      `;
    })
    .join('');

  const barisRekeningHtml = rekeningList
    .map((rek) => {
      const an = rek.account_holder ? `, ${escapeHtml(rek.account_holder)}` : '';
      return `<div class="rek-line">${escapeHtml(rek.bank_name)}: ${escapeHtml(rek.account_number)}${an}</div>`;
    })
    .join('');

  const catatanGlobalHtml =
    meta.catatanNota && meta.catatanNota.trim() !== ''
      ? `<div class="catatan-tambahan">${escapeHtml(meta.catatanNota.trim())}</div>`
      : '';

  const blokCatatanRekeningHtml = `
    <div class="catatan-section">
      <div class="catatan-title">Catatan:</div>
      ${catatanGlobalHtml}
      ${
        rekeningList.length > 0
          ? `<div class="rek-header">Rekening Pembayaran</div>${barisRekeningHtml}`
          : ''
      }
      ${
        toko.footer_note
          ? `<div class="footer-note">* ${escapeHtml(toko.footer_note)}</div>`
          : ''
      }
    </div>
  `;

  const penutupHtml = `
    <div class="sign-section">
      <div class="sign-label">Hormat Kami,</div>
      <div class="sign-name">${escapeHtml(meta.kasir || toko.store_name)}</div>
      ${
        toko.footer_message
          ? `<div class="footer-msg">${escapeHtml(toko.footer_message)}</div>`
          : ''
      }
    </div>
  `;

  return `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8" />
      <style>
        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }
        body {
          font-family: Arial, Helvetica, sans-serif;
          font-size: 14px;
          color: #111827;
          background: #ffffff;
          padding: 20px 22px;
          line-height: 1.45;
        }
        .kop-toko {
          text-align: center;
          margin-bottom: 18px;
          padding-bottom: 14px;
          border-bottom: 2px solid #1f2937;
        }
        .toko-nama {
          font-size: 24px;
          font-weight: 900;
          letter-spacing: 0.6px;
          color: #111827;
          text-transform: uppercase;
          text-align: center;
        }
        .toko-sub {
          font-size: 12.5px;
          color: #374151;
          margin-top: 4px;
          text-align: center;
        }
        .top-grid {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 18px;
          margin-bottom: 18px;
        }
        .kepada-box {
          flex: 1;
        }
        .kepada-label {
          font-size: 12.5px;
          font-weight: 700;
          color: #374151;
          margin-bottom: 4px;
        }
        .kepada-nama {
          font-size: 15px;
          font-weight: 800;
          color: #111827;
        }
        .invoice-box {
          width: 265px;
        }
        .invoice-title {
          font-size: 16px;
          font-weight: 900;
          letter-spacing: 0.5px;
          color: #111827;
          margin-bottom: 6px;
          text-transform: uppercase;
        }
        .meta-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12.5px;
        }
        .meta-table td {
          padding: 3px 5px;
          vertical-align: top;
        }
        .meta-key {
          color: #4b5563;
          width: 78px;
          font-weight: 700;
        }
        .meta-val {
          color: #111827;
          font-weight: 800;
          border-left: 1.5px solid #d1d5db;
          padding-left: 8px;
        }
        .items-table {
          width: 100%;
          border-collapse: collapse;
          margin-top: 6px;
          margin-bottom: 18px;
          font-size: 14.5px;
        }
        .items-table th {
          background: #f3f4f6;
          color: #111827;
          font-size: 13.5px;
          font-weight: 900;
          padding: 9px 7px;
          border-top: 1.5px solid #6b7280;
          border-bottom: 1.5px solid #6b7280;
        }
        .items-table td {
          padding: 9px 7px;
          border-bottom: 1px solid #d1d5db;
          vertical-align: top;
          font-size: 14.5px;
          font-weight: 700;
          color: #111827;
        }
        .col-no {
          width: 42px;
          text-align: left;
          font-size: 14.5px;
          font-weight: 800;
          color: #111827;
        }
        .col-ket {
          text-align: left;
        }
        .col-jml {
          width: 92px;
          text-align: center;
          white-space: nowrap;
          font-size: 14.5px;
          font-weight: 800;
        }
        .col-harga {
          width: 108px;
          text-align: right;
          white-space: nowrap;
          font-size: 14.5px;
          font-weight: 800;
        }
        .col-total {
          width: 118px;
          text-align: right;
          white-space: nowrap;
          font-size: 14.5px;
          font-weight: 900;
        }
        .item-name {
          font-size: 14.5px;
          font-weight: 800;
          color: #111827;
          text-transform: uppercase;
        }
        .item-note {
          font-size: 12.5px;
          font-weight: 600;
          color: #374151;
          margin-top: 3px;
        }
        .grand-total-row td {
          border-top: 2px solid #111827;
          border-bottom: 2px solid #111827;
          padding-top: 10px;
          padding-bottom: 10px;
          font-weight: 900;
          font-size: 15.5px;
          background: #f9fafb;
        }
        .grand-label {
          text-align: right;
          padding-right: 12px !important;
          letter-spacing: 0.3px;
          font-size: 15px;
        }
        .grand-val {
          text-align: right;
          font-size: 16px;
        }
        .bottom-grid {
          display: flex;
          flex-direction: row;
          justify-content: space-between;
          align-items: flex-start;
          gap: 20px;
          margin-top: 16px;
          width: 100%;
        }
        .catatan-section {
          flex: 1.4;
          min-width: 0;
          font-size: 14.5px;
          color: #111827;
        }
        .catatan-title {
          font-size: 15px;
          font-weight: 900;
          margin-bottom: 6px;
        }
        .catatan-tambahan {
          font-size: 14px;
          font-weight: 700;
          margin-bottom: 8px;
          color: #1f2937;
        }
        .rek-header {
          font-size: 14.5px;
          font-weight: 900;
          margin-top: 6px;
          margin-bottom: 5px;
        }
        .rek-line {
          font-size: 14.5px;
          font-weight: 800;
          color: #111827;
          margin-bottom: 4px;
        }
        .footer-note {
          font-size: 13px;
          font-weight: 600;
          color: #374151;
          margin-top: 8px;
          font-style: italic;
        }
        .sign-section {
          width: 200px;
          flex-shrink: 0;
          text-align: center;
          font-size: 14.5px;
          color: #111827;
        }
        .sign-label {
          font-size: 14.5px;
          font-weight: 700;
          text-align: center;
          margin-bottom: 36px;
        }
        .sign-name {
          font-size: 15px;
          font-weight: 900;
          text-align: center;
          text-transform: uppercase;
        }
        .footer-msg {
          margin-top: 10px;
          font-size: 13px;
          font-weight: 600;
          text-align: center;
          color: #374151;
        }
      </style>
    </head>
    <body>
      <div class="kop-toko">
  <div class="toko-nama">${escapeHtml(toko.store_name)}</div>
  ${toko.header_description ? `<div class="toko-sub">${escapeHtml(toko.header_description)}</div>` : ''}
  ${toko.store_address ? `<div class="toko-sub">${escapeHtml(toko.store_address)}</div>` : ''}
  ${
    toko.store_phone || toko.store_email
      ? `<div class="toko-sub">${escapeHtml(
          [
            toko.store_phone ? `WA: ${toko.store_phone}` : '',
            toko.store_email || '',
          ]
            .filter(Boolean)
            .join(' • ')
        )}</div>`
      : ''
  }
</div>

      <div class="top-grid">
        <div class="kepada-box">
          <div class="kepada-label">Kepada :</div>
          <div class="kepada-nama">${escapeHtml(customerText)}</div>
        </div>

        <div class="invoice-box">
          <div class="invoice-title">INVOICE</div>
          <table class="meta-table">
            <tr>
              <td class="meta-key">Nomor:</td>
              <td class="meta-val">${escapeHtml(meta.invoice || '-')}</td>
            </tr>
            <tr>
              <td class="meta-key">Tanggal :</td>
              <td class="meta-val">${escapeHtml(meta.tanggal || '-')}</td>
            </tr>
            <tr>
              <td class="meta-key">Status:</td>
              <td class="meta-val">${escapeHtml(statusText)}</td>
            </tr>
          </table>
        </div>
      </div>

      <table class="items-table">
        <thead>
          <tr>
            <th class="col-no">NO</th>
            <th class="col-ket">KETERANGAN</th>
            <th class="col-jml">JML</th>
            <th class="col-harga">HARGA</th>
            <th class="col-total">TOTAL</th>
          </tr>
        </thead>
        <tbody>
          ${barisItemHtml}
          <tr class="grand-total-row">
            <td colspan="3"></td>
            <td class="grand-label">GRAND TOTAL</td>
            <td class="grand-val">${formatAngkaId(totalBelanja)}</td>
          </tr>
        </tbody>
      </table>

      <div class="bottom-grid">
        ${blokCatatanRekeningHtml}
        ${penutupHtml}
      </div>
    </body>
    </html>
  `;
};

export const buatDanBagikanNotaPdf = async (input: DataNotaPdfInput): Promise<HasilNotaPdf> => {
  try {
    if (!input.keranjang || input.keranjang.length === 0) {
      return {
        berhasil: false,
        pesan: 'Tambahkan produk dulu sebelum membuat Nota PDF.',
      };
    }

    const [toko, rekeningList] = await Promise.all([
      ambilInfoToko(),
      ambilDaftarRekeningBank(),
    ]);

    const html = bangunHtmlInvoice(input, toko, rekeningList);
    const { uri: tempUri } = await Print.printToFileAsync({
      html,
      base64: false,
    });

    const nomorBersih = String(input.meta.invoice || 'TRANSAKSI')
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, '-');
    const namaFilePdf = `INVOICE-${nomorBersih}.pdf`;
    const baseDir = FileSystem.cacheDirectory || FileSystem.documentDirectory || '';
    let finalUri = tempUri;

    if (baseDir) {
      const targetUri = `${baseDir}${namaFilePdf}`;
      try {
        await FileSystem.deleteAsync(targetUri, { idempotent: true });
        await FileSystem.copyAsync({
          from: tempUri,
          to: targetUri,
        });
        finalUri = targetUri;
      } catch (renameErr) {
        console.warn('Gagal menyalin ke nama file kustom, memakai file sementara:', renameErr);
        finalUri = tempUri;
      }
    }

    const bisaShare = await Sharing.isAvailableAsync();
    if (!bisaShare) {
      return {
        berhasil: false,
        pesan: 'Fitur berbagi file PDF tidak tersedia di perangkat ini.',
        uri: finalUri,
      };
    }

    await Sharing.shareAsync(finalUri, {
      mimeType: 'application/pdf',
      dialogTitle: namaFilePdf,
      UTI: 'com.adobe.pdf',
    });

    return {
      berhasil: true,
      pesan: 'Nota PDF berhasil dibuat dan siap dibagikan.',
      uri: finalUri,
    };
  } catch (e: any) {
    console.error('Gagal membuat Nota PDF:', e);
    return {
      berhasil: false,
      pesan: e?.message || 'Gagal menyusun atau membagikan Nota PDF.',
    };
  }
};