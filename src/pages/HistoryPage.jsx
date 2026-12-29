import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';
import {
  formatRupiah,
  formatWibTimeOnly,
  getJakartaDayBounds,
  getPaymentMethodLabel,
} from '../lib/format.js';
import ReceiptTicket from '../components/ReceiptTicket.jsx';
import {
  AlertCircleIcon,
  CloseIcon,
  ReceiptIcon,
  RefreshIcon,
} from '../components/Icons.jsx';
import './HistoryPage.css';

export default function HistoryPage() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'admin';

  const [transactions, setTransactions] = useState([]);
  const [dateLabel, setDateLabel] = useState(() => getJakartaDayBounds().dateLabel);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTx, setSelectedTx] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');

    const { startIso, endIso, dateLabel: todayLabel } = getJakartaDayBounds();
    setDateLabel(todayLabel);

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
      setError('Gagal memuat riwayat transaksi. Periksa koneksi lalu coba lagi.');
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
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (!selectedTx) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedTx(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedTx]);

  const dailySummary = useMemo(() => {
    const count = transactions.length;
    const revenue = transactions.reduce((sum, tx) => sum + Number(tx.total_amount || 0), 0);
    return { count, revenue };
  }, [transactions]);

  return (
    <section className="history-page" aria-labelledby="history-title">
      <header className="history-header">
        <div className="history-header-copy">
          <h1 id="history-title" className="history-title">
            Riwayat Hari Ini
          </h1>
          <p className="history-subtitle">
            {isAdmin
              ? `Semua transaksi kasir pada ${dateLabel} (WIB). Ketuk baris untuk melihat detail nota.`
              : `Transaksi yang kamu layani pada ${dateLabel} (WIB). Ketuk baris untuk melihat detail nota.`}
          </p>
        </div>

        <button
          type="button"
          className="btn btn-quiet"
          disabled={loading}
          onClick={loadHistory}
        >
          <RefreshIcon size={16} />
          <span>Muat ulang</span>
        </button>
      </header>

      {/* Ringkasan Laporan Hari Ini — khusus Admin saja */}
      {isAdmin && (
        <div className="history-report-strip" aria-label="Laporan hari ini">
          <div className="report-tile">
            <span className="report-tile-label">Jumlah Transaksi Hari Ini</span>
            <span className="report-tile-value tabular">
              {loading ? '—' : error ? '—' : dailySummary.count}
            </span>
          </div>
          <div className="report-tile report-tile-accent">
            <span className="report-tile-label">Total Penjualan Hari Ini</span>
            <span className="report-tile-value tabular">
              {loading ? '—' : error ? '—' : formatRupiah(dailySummary.revenue)}
            </span>
          </div>
        </div>
      )}

      {/* Daftar Riwayat Transaksi */}
      <div className="history-surface">
        {loading ? (
          <div className="history-state" role="status">
            <p className="history-state-title">Memuat…</p>
          </div>
        ) : error ? (
          <div className="history-state">
            <div className="alert-banner alert-error" role="alert">
              <AlertCircleIcon size={20} className="alert-banner-icon" />
              <div>
                <p className="alert-banner-title">Gagal memuat riwayat</p>
                <p>{error}</p>
              </div>
            </div>
            <button type="button" className="btn btn-secondary" onClick={loadHistory}>
              Coba Lagi
            </button>
          </div>
        ) : transactions.length === 0 ? (
          <div className="history-state">
            <ReceiptIcon size={24} className="history-empty-icon" />
            <p className="history-state-title">Belum ada transaksi hari ini</p>
            <p className="history-state-desc">
              {isAdmin
                ? 'Transaksi yang berhasil disimpan di halaman Kasir akan langsung muncul di sini.'
                : 'Transaksi yang kamu simpan di halaman Kasir hari ini akan tampil di sini.'}
            </p>
          </div>
        ) : (
          <>
            {/* Tabel Desktop & Tablet (>= 768px) */}
            <div className="history-table-wrap">
              <table className="history-table">
                <thead>
                  <tr>
                    <th scope="col">Nomor Nota</th>
                    <th scope="col">Waktu</th>
                    <th scope="col">Customer</th>
                    <th scope="col">Metode</th>
                    {isAdmin && <th scope="col">Kasir</th>}
                    <th scope="col" className="col-num">
                      Jumlah Item
                    </th>
                    <th scope="col" className="col-num">
                      Total
                    </th>
                    <th scope="col" className="col-actions">
                      Detail
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => {
                    const isQris = tx.payment_method === 'qris';
                    return (
                    <tr
                      key={tx.id}
                      className="history-row"
                      tabIndex={0}
                      onClick={() => setSelectedTx(tx)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedTx(tx);
                        }
                      }}
                    >
                      <td>
                        <span className="history-code tabular">{tx.receipt_code}</span>
                      </td>
                      <td className="tabular">{formatWibTimeOnly(tx.created_at)}</td>
                      <td>{tx.customer_name || '-'}</td>
                      <td>
                        <span className={`pill-tag ${isQris ? 'pill-tag-indigo' : 'pill-tag-success'}`}>
                          {getPaymentMethodLabel(tx.payment_method)}
                        </span>
                      </td>
                      {isAdmin && <td>{tx.cashier_name_snapshot}</td>}
                      <td className="col-num tabular">{tx.totalItemQty}</td>
                      <td className="col-num tabular history-total">
                        {formatRupiah(tx.total_amount)}
                      </td>
                      <td className="col-actions">
                        <button
                          type="button"
                          className="btn btn-quiet btn-sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTx(tx);
                          }}
                        >
                          Lihat Detail
                        </button>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Kartu HP (< 768px) */}
            <div className="history-mobile-list">
              {transactions.map((tx) => (
                <button
                  key={tx.id}
                  type="button"
                  className="history-card-mobile"
                  onClick={() => setSelectedTx(tx)}
                >
                  <div className="history-mobile-top">
                    <span className="history-code tabular">{tx.receipt_code}</span>
                    <span className="history-mobile-time tabular">
                      {formatWibTimeOnly(tx.created_at)}
                    </span>
                  </div>

                  {(tx.customer_name || isAdmin) && (
                    <div className="history-mobile-cashier">
                      {tx.customer_name ? `Customer: ${tx.customer_name}` : ''}
                      {tx.customer_name && isAdmin ? ' • ' : ''}
                      {isAdmin ? `Kasir: ${tx.cashier_name_snapshot}` : ''}
                    </div>
                  )}

                  <div className="history-mobile-bottom">
                    <div className="history-mobile-badges">
                      <span
                        className={`pill-tag ${
                          tx.payment_method === 'qris' ? 'pill-tag-indigo' : 'pill-tag-success'
                        }`}
                      >
                        {getPaymentMethodLabel(tx.payment_method)}
                      </span>
                      <span className="pill-tag pill-tag-neutral tabular">
                        {tx.totalItemQty} item
                      </span>
                    </div>
                    <span className="history-mobile-total tabular">
                      {formatRupiah(tx.total_amount)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Modal Detail Transaksi */}
      {selectedTx && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-detail-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedTx(null);
            }
          }}
        >
          <div className="modal-panel history-detail-modal">
            <div className="modal-header no-print">
              <div className="history-detail-title-group">
                <h2 id="history-detail-title" className="modal-title">
                  Detail Nota Penjualan
                </h2>
                <p className="history-detail-code tabular">{selectedTx.receipt_code}</p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Tutup detail transaksi"
                onClick={() => setSelectedTx(null)}
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <ReceiptTicket
              isReprint
              receipt={{
                receiptCode: selectedTx.receipt_code,
                cashierName: selectedTx.cashier_name_snapshot,
                customerName: selectedTx.customer_name || null,
                paymentMethod: selectedTx.payment_method || 'cash',
                totalAmount: selectedTx.total_amount,
                cashReceived: selectedTx.cash_received,
                changeAmount: selectedTx.change_amount,
                createdAt: selectedTx.created_at,
                items: selectedTx.items.map((item) => ({
                  productId: item.id,
                  name: item.product_name_snapshot,
                  unit: item.unit_snapshot,
                  price: item.unit_price_snapshot,
                  qty: item.qty,
                  subtotal: item.subtotal,
                })),
              }}
            />

            <div className="modal-footer no-print">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setSelectedTx(null)}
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
