import * as XLSX from 'xlsx';
import { formatWibBreakdown, formatWibDateTime, getPaymentMethodLabel, getUnitLabel } from './format.js';
import { STORE_INFO } from './storeInfo.js';

// Cegah formula injection saat file dibuka di Excel / Google Sheets
function safeText(value) {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvCell(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  const str = safeText(value);
  if (/[",\r\n;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildExportFilename(startDateKey, endDateKey, extension) {
  const rangePart =
    startDateKey === endDateKey ? startDateKey : `${startDateKey}_sd_${endDateKey}`;
  return `Laporan-Crumbella-Bakery-${rangePart}.${extension}`;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildReportDatasets({ transactions, summary, productRecap, cashierRecap, periodLabel }) {
  const exportedAt = formatWibDateTime(new Date().toISOString());

  const summaryRows = [
    { Keterangan: 'Nama Toko', Nilai: safeText(STORE_INFO.name) },
    { Keterangan: 'Periode Laporan (WIB)', Nilai: safeText(periodLabel) },
    { Keterangan: 'Waktu Export', Nilai: safeText(exportedAt) },
    { Keterangan: 'Jumlah Transaksi', Nilai: summary.transactionCount },
    { Keterangan: 'Total Item Terjual', Nilai: summary.totalItemsSold },
    { Keterangan: 'Total Omzet (Rp)', Nilai: summary.totalRevenue },
    { Keterangan: 'Omzet Tunai / Cash (Rp)', Nilai: summary.cashRevenue ?? 0 },
    { Keterangan: 'Jumlah Transaksi Tunai', Nilai: summary.cashCount ?? 0 },
    { Keterangan: 'Omzet QRIS (Rp)', Nilai: summary.qrisRevenue ?? 0 },
    { Keterangan: 'Jumlah Transaksi QRIS', Nilai: summary.qrisCount ?? 0 },
    { Keterangan: 'Rata-rata per Transaksi (Rp)', Nilai: summary.averageOrder },
  ];

  const transactionRows = transactions.map((tx) => {
    const dt = formatWibBreakdown(tx.created_at);
    return {
      'Nomor Nota': safeText(tx.receipt_code),
      Hari: dt.dayName,
      Tanggal: dt.dateShort,
      'Jam (WIB)': dt.timeShort,
      Kasir: safeText(tx.cashier_name_snapshot),
      Customer: safeText(tx.customer_name || '-'),
      'Metode Pembayaran': getPaymentMethodLabel(tx.payment_method),
      'Jumlah Item': tx.totalItemQty,
      'Total Belanja (Rp)': Number(tx.total_amount || 0),
      'Uang Diterima (Rp)': Number(tx.cash_received || 0),
      'Kembalian (Rp)': Number(tx.change_amount || 0),
      Status: 'Lunas',
    };
  });

  const itemRows = [];
  for (const tx of transactions) {
    const dt = formatWibBreakdown(tx.created_at);
    for (const item of tx.items) {
      itemRows.push({
        'Nomor Nota': safeText(tx.receipt_code),
        Hari: dt.dayName,
        Tanggal: dt.dateShort,
        'Jam (WIB)': dt.timeShort,
        Kasir: safeText(tx.cashier_name_snapshot),
        Customer: safeText(tx.customer_name || '-'),
        'Metode Pembayaran': getPaymentMethodLabel(tx.payment_method),
        'Nama Produk': safeText(item.product_name_snapshot),
        Qty: Number(item.qty || 0),
        Satuan: getUnitLabel(item.unit_snapshot),
        'Harga Satuan (Rp)': Number(item.unit_price_snapshot || 0),
        'Subtotal (Rp)': Number(item.subtotal || 0),
      });
    }
  }

  const productRows = productRecap.map((row) => ({
    'Nama Produk': safeText(row.name),
    Satuan: getUnitLabel(row.unit),
    'Total Qty Terjual': row.qty,
    'Total Omzet (Rp)': row.revenue,
  }));

  const cashierRows = cashierRecap.map((row) => ({
    'Nama Kasir': safeText(row.cashierName),
    'Jumlah Transaksi': row.transactionCount,
    'Total Item Terjual': row.totalItems,
    'Total Omzet (Rp)': row.revenue,
  }));

  return {
    summaryRows,
    transactionRows,
    itemRows,
    productRows,
    cashierRows,
    exportedAt,
  };
}

export function exportReportCsv({
  transactions,
  summary,
  productRecap,
  cashierRecap,
  periodLabel,
  startDateKey,
  endDateKey,
}) {
  const { itemRows } = buildReportDatasets({
    transactions,
    summary,
    productRecap,
    cashierRecap,
    periodLabel,
  });

  const lines = [];
  lines.push(`"Laporan Penjualan ${escapeCsvCell(STORE_INFO.name).replace(/^"|"$/g, '')}"`);
  lines.push(`"Periode (WIB)",${escapeCsvCell(periodLabel)}`);
  lines.push(`"Total Omzet (Rp)",${summary.totalRevenue}`);
  lines.push(`"Omzet Tunai (Rp)",${summary.cashRevenue ?? 0}`);
  lines.push(`"Omzet QRIS (Rp)",${summary.qrisRevenue ?? 0}`);
  lines.push(`"Jumlah Transaksi",${summary.transactionCount}`);
  lines.push(`"Total Item Terjual",${summary.totalItemsSold}`);
  lines.push(`"Rata-rata per Transaksi (Rp)",${summary.averageOrder}`);
  lines.push('');

  const headers = [
    'Nomor Nota',
    'Hari',
    'Tanggal',
    'Jam (WIB)',
    'Kasir',
    'Customer',
    'Nama Produk',
    'Qty',
    'Satuan',
    'Harga Satuan (Rp)',
    'Subtotal (Rp)',
    'Total Transaksi (Rp)',
    'Uang Diterima (Rp)',
    'Kembalian (Rp)',
    'Metode Bayar',
  ];
  lines.push(headers.map(escapeCsvCell).join(','));

  const txLookup = new Map(transactions.map((t) => [t.receipt_code, t]));
  for (const row of itemRows) {
    const parent = txLookup.get(row['Nomor Nota']);
    const values = [
      row['Nomor Nota'],
      row.Hari,
      row.Tanggal,
      row['Jam (WIB)'],
      row.Kasir,
      row.Customer,
      row['Nama Produk'],
      row.Qty,
      row.Satuan,
      row['Harga Satuan (Rp)'],
      row['Subtotal (Rp)'],
      parent ? Number(parent.total_amount || 0) : '',
      parent ? Number(parent.cash_received || 0) : '',
      parent ? Number(parent.change_amount || 0) : '',
      row['Metode Pembayaran'],
    ];
    lines.push(values.map(escapeCsvCell).join(','));
  }

  // Tambah BOM UTF-8 agar huruf & angka langsung rapi di Excel Windows
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, buildExportFilename(startDateKey, endDateKey, 'csv'));
}

function setAutoColWidths(sheet, rows, minWidth = 12) {
  if (!rows || rows.length === 0) return;
  const keys = Object.keys(rows[0]);
  sheet['!cols'] = keys.map((key) => {
    let maxLen = key.length;
    for (const row of rows) {
      const len = String(row[key] ?? '').length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(40, Math.max(minWidth, maxLen + 2)) };
  });
}

export function exportReportExcel({
  transactions,
  summary,
  productRecap,
  cashierRecap,
  periodLabel,
  startDateKey,
  endDateKey,
}) {
  const { summaryRows, transactionRows, itemRows, productRows, cashierRows } =
    buildReportDatasets({
      transactions,
      summary,
      productRecap,
      cashierRecap,
      periodLabel,
    });

  const workbook = XLSX.utils.book_new();

  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  setAutoColWidths(summarySheet, summaryRows, 22);
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Ringkasan');

  const txSheet = XLSX.utils.json_to_sheet(
    transactionRows.length > 0
      ? transactionRows
      : [{ 'Nomor Nota': 'Belum ada transaksi pada periode ini' }],
  );
  setAutoColWidths(txSheet, transactionRows, 14);
  XLSX.utils.book_append_sheet(workbook, txSheet, 'Transaksi');

  const itemSheet = XLSX.utils.json_to_sheet(
    itemRows.length > 0 ? itemRows : [{ 'Nomor Nota': 'Belum ada item terjual' }],
  );
  setAutoColWidths(itemSheet, itemRows, 14);
  XLSX.utils.book_append_sheet(workbook, itemSheet, 'Detail Item');

  const prodSheet = XLSX.utils.json_to_sheet(
    productRows.length > 0 ? productRows : [{ 'Nama Produk': 'Belum ada data produk' }],
  );
  setAutoColWidths(prodSheet, productRows, 16);
  XLSX.utils.book_append_sheet(workbook, prodSheet, 'Rekap Produk');

  const cashierSheet = XLSX.utils.json_to_sheet(
    cashierRows.length > 0 ? cashierRows : [{ 'Nama Kasir': 'Belum ada data kasir' }],
  );
  setAutoColWidths(cashierSheet, cashierRows, 16);
  XLSX.utils.book_append_sheet(workbook, cashierSheet, 'Rekap Kasir');

  XLSX.writeFile(workbook, buildExportFilename(startDateKey, endDateKey, 'xlsx'));
}
