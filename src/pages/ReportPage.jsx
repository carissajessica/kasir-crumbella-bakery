import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import {
  formatDateKeyLabel,
  formatRupiah,
  formatWibBreakdown,
  getJakartaDateKey,
  getJakartaRangeBounds,
  getPaymentMethodLabel,
  getUnitLabel,
  shiftDateKey,
} from '../lib/format.js';
import { exportReportCsv, exportReportExcel } from '../lib/exportReport.js';
import ReceiptTicket from '../components/ReceiptTicket.jsx';
import {
  AlertCircleIcon,
  BarChartIcon,
  CloseIcon,
  ReceiptIcon,
  RefreshIcon,
} from '../components/Icons.jsx';
import './ReportPage.css';

const PERIOD_PRESETS = [
  { value: 'today', label: 'Hari Ini' },
  { value: 'yesterday', label: 'Kemarin' },
  { value: '7d', label: '7 Hari Terakhir' },
  { value: 'custom', label: 'Kustom' },
];

const PAYMENT_FILTERS = [
  { value: 'all', label: 'Semua Metode' },
  { value: 'cash', label: 'Tunai' },
  { value: 'qris', label: 'QRIS' },
];

export default function ReportPage() {
  const todayKey = useMemo(() => getJakartaDateKey(), []);
  const [preset, setPreset] = useState('today');
  const [paymentFilter, setPaymentFilter] = useState('all');
  const [startDateKey, setStartDateKey] = useState(todayKey);
  const [endDateKey, setEndDateKey] = useState(todayKey);

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exportMessage, setExportMessage] = useState('');
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const rangeInvalid =
    !startDateKey || !endDateKey || startDateKey > endDateKey;

  const periodLabel = useMemo(() => {
    if (rangeInvalid) return 'Rentang tanggal tidak valid';
    if (startDateKey === endDateKey) {
      return formatDateKeyLabel(startDateKey);
    }
    return `${formatDateKeyLabel(startDateKey)} – ${formatDateKeyLabel(endDateKey)}`;
  }, [startDateKey, endDateKey, rangeInvalid]);

  const applyPreset = (nextPreset) => {
    setPreset(nextPreset);
    setExportMessage('');
    const currentToday = getJakartaDateKey();

    if (nextPreset === 'today') {
      setStartDateKey(currentToday);
      setEndDateKey(currentToday);
    } else if (nextPreset === 'yesterday') {
      const y = shiftDateKey(currentToday, -1);
      setStartDateKey(y);
      setEndDateKey(y);
    } else if (nextPreset === '7d') {
      setStartDateKey(shiftDateKey(currentToday, -6));
      setEndDateKey(currentToday);
    }
  };

  const loadReport = useCallback(async () => {
    if (rangeInvalid) {
      setTransactions([]);
      setLoading(false);
      setError('Tanggal mulai tidak boleh lebih besar dari tanggal selesai.');
      return;
    }

    setLoading(true);
    setError('');
    setExportMessage('');

    const { startIso, endIso } = getJakartaRangeBounds(startDateKey, endDateKey);

    const { data, error: queryError } = await supabase
      .from('transactions')
      .select(
        `
        id,
        receipt_code,
        cashier_id,
        cashier_name_snapshot,
        customer_name,
        payment_method,
        total_amount,
        cash_received,
        change_amount,
        created_at,
        transaction_items (
          id,
          product_id,
          product_name_snapshot,
          unit_snapshot,
          unit_price_snapshot,
          qty,
          subtotal
        )
      `,
      )
      .gte('created_at', startIso)
      .lt('created_at', endIso)
      .order('created_at', { ascending: false });

    if (queryError) {
      setError('Gagal memuat data laporan. Periksa koneksi lalu coba lagi.');
      setLoading(false);
      return;
    }

    const rows = (data ?? []).map((tx) => {
      const items = tx.transaction_items ?? [];
      const totalItemQty = items.reduce((sum, item) => sum + Number(item.qty || 0), 0);
      return {
        ...tx,
        items,
        totalItemQty,
      };
    });

    setTransactions(rows);
    setLoading(false);
  }, [startDateKey, endDateKey, rangeInvalid]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  useEffect(() => {
    if (!selectedReceipt) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedReceipt(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedReceipt]);

  const filteredTransactions = useMemo(() => {
    if (paymentFilter === 'all') return transactions;
    return transactions.filter((tx) => (tx.payment_method || 'cash') === paymentFilter);
  }, [transactions, paymentFilter]);

  const paymentSplit = useMemo(() => {
    let cashCount = 0;
    let cashRevenue = 0;
    let qrisCount = 0;
    let qrisRevenue = 0;

    for (const tx of transactions) {
      const amount = Number(tx.total_amount || 0);
      if (tx.payment_method === 'qris') {
        qrisCount += 1;
        qrisRevenue += amount;
      } else {
        cashCount += 1;
        cashRevenue += amount;
      }
    }

    return { cashCount, cashRevenue, qrisCount, qrisRevenue };
  }, [transactions]);

  const summary = useMemo(() => {
    const transactionCount = filteredTransactions.length;
    let totalRevenue = 0;
    let totalItemsSold = 0;
    let cashCount = 0;
    let cashRevenue = 0;
    let qrisCount = 0;
    let qrisRevenue = 0;

    for (const tx of filteredTransactions) {
      const amount = Number(tx.total_amount || 0);
      totalRevenue += amount;
      totalItemsSold += Number(tx.totalItemQty || 0);
      if (tx.payment_method === 'qris') {
        qrisCount += 1;
        qrisRevenue += amount;
      } else {
        cashCount += 1;
        cashRevenue += amount;
      }
    }

    const averageOrder =
      transactionCount > 0 ? Math.round(totalRevenue / transactionCount) : 0;

    return {
      transactionCount,
      totalRevenue,
      totalItemsSold,
      averageOrder,
      cashCount,
      cashRevenue,
      qrisCount,
      qrisRevenue,
    };
  }, [filteredTransactions]);

  const productRecap = useMemo(() => {
    const map = new Map();
    for (const tx of filteredTransactions) {
      for (const item of tx.items) {
        const key = `${item.product_name_snapshot}||${item.unit_snapshot}`;
        const prev = map.get(key) ?? {
          key,
          name: item.product_name_snapshot,
          unit: item.unit_snapshot,
          qty: 0,
          revenue: 0,
        };
        prev.qty += Number(item.qty || 0);
        prev.revenue += Number(item.subtotal || 0);
        map.set(key, prev);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue || b.qty - a.qty);
  }, [filteredTransactions]);

  const cashierRecap = useMemo(() => {
    const map = new Map();
    for (const tx of filteredTransactions) {
      const key = tx.cashier_id || tx.cashier_name_snapshot;
      const prev = map.get(key) ?? {
        key,
        cashierName: tx.cashier_name_snapshot,
        transactionCount: 0,
        totalItems: 0,
        revenue: 0,
      };
      prev.transactionCount += 1;
      prev.totalItems += Number(tx.totalItemQty || 0);
      prev.revenue += Number(tx.total_amount || 0);
      map.set(key, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredTransactions]);

  const canExport = !loading && !error && !rangeInvalid && filteredTransactions.length > 0;

  const handleExportCsv = () => {
    if (!canExport) return;
    exportReportCsv({
      transactions: filteredTransactions,
      summary,
      productRecap,
      cashierRecap,
      periodLabel,
      startDateKey,
      endDateKey,
    });
    setExportMessage('File CSV berhasil diunduh.');
  };

  const handleExportExcel = () => {
    if (!canExport) return;
    exportReportExcel({
      transactions: filteredTransactions,
      summary,
      productRecap,
      cashierRecap,
      periodLabel,
      startDateKey,
      endDateKey,
    });
    setExportMessage('File Excel (.xlsx multi-sheet) berhasil diunduh.');
  };

  const openReceipt = (tx) => {
    setSelectedReceipt({
      receiptCode: tx.receipt_code,
      cashierName: tx.cashier_name_snapshot,
      customerName: tx.customer_name || null,
      paymentMethod: tx.payment_method || 'cash',
      totalAmount: tx.total_amount,
      cashReceived: tx.cash_received,
      changeAmount: tx.change_amount,
      createdAt: tx.created_at,
      items: tx.items.map((item) => ({
        productId: item.product_id || item.id,
        name: item.product_name_snapshot,
        unit: item.unit_snapshot,
        price: item.unit_price_snapshot,
        qty: item.qty,
        subtotal: item.subtotal,
      })),
    });
  };

  return (
    <section className="report-page" aria-labelledby="report-title">
      <header className="report-header">
        <div className="report-header-copy">
          <h1 id="report-title" className="report-title">
            Laporan Penjualan
          </h1>
          <p className="report-subtitle">
            Periode aktif (WIB): {periodLabel}
          </p>
        </div>

        <div className="report-header-actions">
          <button
            type="button"
            className="btn btn-quiet"
            disabled={loading}
            onClick={loadReport}
          >
            <RefreshIcon size={16} />
            <span>Muat ulang</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!canExport}
            onClick={handleExportCsv}
          >
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!canExport}
            onClick={handleExportExcel}
          >
            <span>Export Excel</span>
          </button>
        </div>
      </header>

      {/* Filter Periode & Metode Pembayaran */}
      <div className="report-filter-bar">
        <div className="report-filter-row">
          <div className="filter-group" role="group" aria-label="Pilih periode laporan">
            {PERIOD_PRESETS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`filter-pill${preset === item.value ? ' filter-pill-active' : ''}`}
                onClick={() => applyPreset(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="filter-group" role="group" aria-label="Filter metode pembayaran">
            {PAYMENT_FILTERS.map((item) => (
              <button
                key={item.value}
                type="button"
                className={`filter-pill${paymentFilter === item.value ? ' filter-pill-active' : ''}`}
                onClick={() => {
                  setPaymentFilter(item.value);
                  setExportMessage('');
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {preset === 'custom' && (
          <div className="report-date-range">
            <div className="report-date-field">
              <label htmlFor="report-start-date" className="report-date-label">
                Dari
              </label>
              <input
                id="report-start-date"
                type="date"
                value={startDateKey}
                max={todayKey}
                onChange={(e) => setStartDateKey(e.target.value)}
                className="text-input tabular"
              />
            </div>
            <div className="report-date-field">
              <label htmlFor="report-end-date" className="report-date-label">
                Sampai
              </label>
              <input
                id="report-end-date"
                type="date"
                value={endDateKey}
                max={todayKey}
                onChange={(e) => setEndDateKey(e.target.value)}
                className="text-input tabular"
              />
            </div>
          </div>
        )}
      </div>

      {exportMessage && (
        <div className="alert-banner alert-success" role="status">
          <div className="report-feedback-text">{exportMessage}</div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Tutup pesan"
            onClick={() => setExportMessage('')}
          >
            <CloseIcon size={16} />
          </button>
        </div>
      )}

      {/* 4 Kartu Ringkasan Utama */}
      <div className="report-kpi-grid">
        <div className="report-kpi report-kpi-dark">
          <span className="report-kpi-label">Total Omzet</span>
          <span className="report-kpi-value tabular">
            {loading || error ? '—' : formatRupiah(summary.totalRevenue)}
          </span>
        </div>
        <div className="report-kpi">
          <span className="report-kpi-label">Jumlah Transaksi</span>
          <span className="report-kpi-value tabular">
            {loading || error ? '—' : summary.transactionCount}
          </span>
        </div>
        <div className="report-kpi">
          <span className="report-kpi-label">Total Item Terjual</span>
          <span className="report-kpi-value tabular">
            {loading || error ? '—' : summary.totalItemsSold}
          </span>
        </div>
        <div className="report-kpi">
          <span className="report-kpi-label">Rata-rata / Transaksi</span>
          <span className="report-kpi-value tabular">
            {loading || error ? '—' : formatRupiah(summary.averageOrder)}
          </span>
        </div>
      </div>

      {/* Split Omzet Tunai vs QRIS */}
      <div className="report-payment-split" aria-label="Ringkasan per metode pembayaran">
        <div className="report-split-card">
          <div className="report-split-head">
            <span className="pill-tag pill-tag-success">Tunai / Cash</span>
            <span className="report-split-count tabular">
              {loading || error ? '—' : `${paymentSplit.cashCount} transaksi`}
            </span>
          </div>
          <span className="report-split-value tabular">
            {loading || error ? '—' : formatRupiah(paymentSplit.cashRevenue)}
          </span>
        </div>
        <div className="report-split-card">
          <div className="report-split-head">
            <span className="pill-tag pill-tag-indigo">QRIS (Non-Tunai)</span>
            <span className="report-split-count tabular">
              {loading || error ? '—' : `${paymentSplit.qrisCount} transaksi`}
            </span>
          </div>
          <span className="report-split-value tabular">
            {loading || error ? '—' : formatRupiah(paymentSplit.qrisRevenue)}
          </span>
        </div>
      </div>

      {/* Status Loading / Error / Empty / Data Lengkap */}
      {loading ? (
        <div className="report-surface report-state" role="status">
          <p className="report-state-title">Memuat…</p>
        </div>
      ) : error ? (
        <div className="report-surface report-state">
          <div className="alert-banner alert-error" role="alert">
            <AlertCircleIcon size={20} className="alert-banner-icon" />
            <div>
              <p className="alert-banner-title">Gagal memuat laporan</p>
              <p>{error}</p>
            </div>
          </div>
          {!rangeInvalid && (
            <button type="button" className="btn btn-secondary" onClick={loadReport}>
              Coba Lagi
            </button>
          )}
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="report-surface report-state">
          <BarChartIcon size={24} className="report-empty-icon" />
          <p className="report-state-title">Belum ada transaksi pada periode ini</p>
          <p className="report-state-desc">
            Coba pilih rentang tanggal lain atau catat transaksi baru melalui halaman Kasir.
          </p>
        </div>
      ) : (
        <>
          {/* Rekap Produk & Rekap Kasir */}
          <div className="report-recap-grid">
            <div className="report-surface">
              <div className="report-section-head">
                <h2 className="report-section-title">Rekap per Produk</h2>
                <span className="pill-tag pill-tag-neutral tabular">
                  {productRecap.length} produk
                </span>
              </div>
              <div className="report-table-wrap">
                <table className="report-table">
                  <thead>
                    <tr>
                      <th scope="col">Produk</th>
                      <th scope="col" className="col-num">
                        Qty
                      </th>
                      <th scope="col" className="col-num">
                        Omzet
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {productRecap.map((row) => (
                      <tr key={row.key}>
                        <td>
                          <span className="report-cell-strong">{row.name}</span>
                        </td>
                        <td className="col-num tabular">
                          {row.qty} {getUnitLabel(row.unit)}
                        </td>
                        <td className="col-num tabular report-cell-strong">
                          {formatRupiah(row.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="report-surface">
              <div className="report-section-head">
                <h2 className="report-section-title">Rekap per Kasir</h2>
                <span className="pill-tag pill-tag-neutral tabular">
                  {cashierRecap.length} kasir
                </span>
              </div>
              <div className="report-table-wrap">
                <table className="report-table">
                  <thead>
                    <tr>
                      <th scope="col">Kasir</th>
                      <th scope="col" className="col-num">
                        Transaksi
                      </th>
                      <th scope="col" className="col-num">
                        Item
                      </th>
                      <th scope="col" className="col-num">
                        Omzet
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {cashierRecap.map((row) => (
                      <tr key={row.key}>
                        <td>
                          <span className="report-cell-strong">{row.cashierName}</span>
                        </td>
                        <td className="col-num tabular">{row.transactionCount}</td>
                        <td className="col-num tabular">{row.totalItems}</td>
                        <td className="col-num tabular report-cell-strong">
                          {formatRupiah(row.revenue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Rincian Semua Transaksi */}
          <div className="report-surface">
            <div className="report-section-head">
              <h2 className="report-section-title">Rincian Transaksi</h2>
              <span className="pill-tag pill-tag-indigo tabular">
                {filteredTransactions.length} nota
              </span>
            </div>

            <div className="report-table-wrap report-table-desktop">
              <table className="report-table">
                <thead>
                  <tr>
                    <th scope="col">No. Nota</th>
                    <th scope="col">Hari / Tanggal / Jam</th>
                    <th scope="col">Customer</th>
                    <th scope="col">Metode</th>
                    <th scope="col">Kasir</th>
                    <th scope="col" className="col-num">
                      Item
                    </th>
                    <th scope="col" className="col-num">
                      Total
                    </th>
                    <th scope="col" className="col-num">
                      Diterima
                    </th>
                    <th scope="col" className="col-num">
                      Kembalian
                    </th>
                    <th scope="col" className="col-actions">
                      Nota
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTransactions.map((tx) => {
                    const dt = formatWibBreakdown(tx.created_at);
                    const isQris = tx.payment_method === 'qris';
                    return (
                      <tr key={tx.id}>
                        <td className="tabular report-cell-strong">{tx.receipt_code}</td>
                        <td className="report-cell-nowrap">
                          {dt.dayName}, {dt.dateShort} • {dt.timeShort}
                        </td>
                        <td>{tx.customer_name || '-'}</td>
                        <td>
                          <span className={`pill-tag ${isQris ? 'pill-tag-indigo' : 'pill-tag-success'}`}>
                            {getPaymentMethodLabel(tx.payment_method)}
                          </span>
                        </td>
                        <td>{tx.cashier_name_snapshot}</td>
                        <td className="col-num tabular">{tx.totalItemQty}</td>
                        <td className="col-num tabular report-cell-strong">
                          {formatRupiah(tx.total_amount)}
                        </td>
                        <td className="col-num tabular">{formatRupiah(tx.cash_received)}</td>
                        <td className="col-num tabular">{formatRupiah(tx.change_amount)}</td>
                        <td className="col-actions">
                          <button
                            type="button"
                            className="btn btn-quiet btn-sm"
                            onClick={() => openReceipt(tx)}
                          >
                            <ReceiptIcon size={14} />
                            <span>Nota</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Kartu Rincian di HP (< 768px) */}
            <div className="report-mobile-list">
              {filteredTransactions.map((tx) => {
                const dt = formatWibBreakdown(tx.created_at);
                const isQris = tx.payment_method === 'qris';
                return (
                  <article key={tx.id} className="report-mobile-card">
                    <div className="report-mobile-top">
                      <span className="report-cell-strong tabular">{tx.receipt_code}</span>
                      <span className="report-mobile-total tabular">
                        {formatRupiah(tx.total_amount)}
                      </span>
                    </div>
                    <p className="report-mobile-meta">
                      {dt.dayName}, {dt.dateShort} • {dt.timeShort}
                    </p>
                    <p className="report-mobile-meta">
                      Customer: {tx.customer_name || '-'} • Kasir: {tx.cashier_name_snapshot}
                    </p>
                    <div className="report-mobile-bottom">
                      <div className="report-mobile-badges">
                        <span className={`pill-tag ${isQris ? 'pill-tag-indigo' : 'pill-tag-success'}`}>
                          {getPaymentMethodLabel(tx.payment_method)}
                        </span>
                        <span className="pill-tag pill-tag-neutral tabular">
                          {tx.totalItemQty} item
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-quiet btn-sm"
                        onClick={() => openReceipt(tx)}
                      >
                        <ReceiptIcon size={14} />
                        <span>Lihat Nota</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Modal Nota / Karcis */}
      {selectedReceipt && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-receipt-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedReceipt(null);
            }
          }}
        >
          <div className="modal-panel report-receipt-modal">
            <div className="modal-header no-print">
              <h2 id="report-receipt-title" className="modal-title">
                Nota Penjualan
              </h2>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Tutup nota"
                onClick={() => setSelectedReceipt(null)}
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <ReceiptTicket receipt={selectedReceipt} isReprint />

            <div className="modal-footer no-print">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setSelectedReceipt(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
