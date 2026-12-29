import { useState } from 'react';
import { STORE_INFO } from '../lib/storeInfo.js';
import { formatRupiah, formatWibBreakdown, getPaymentMethodLabel, getUnitLabel } from '../lib/format.js';
import { CheckIcon, ExternalLinkIcon, ReceiptIcon } from './Icons.jsx';
import './ReceiptTicket.css';

function buildReceiptText(receipt, isReprint) {
  const dt = formatWibBreakdown(receipt.createdAt);
  const items = receipt.items ?? [];
  const totalQty = items.reduce((sum, item) => sum + Number(item.qty || 0), 0);
  const isQris = receipt.paymentMethod === 'qris';
  const methodLabel = getPaymentMethodLabel(receipt.paymentMethod);

  const lines = [
    `*${STORE_INFO.name.toUpperCase()}*`,
    STORE_INFO.tagline,
    STORE_INFO.address,
    STORE_INFO.phone,
    '----------------------------',
    `No. Nota : ${receipt.receiptCode}`,
    `Hari     : ${dt.dayName}`,
    `Tanggal  : ${dt.dateLong}`,
    `Jam      : ${dt.timeShort}`,
    `Kasir    : ${receipt.cashierName}`,
  ];

  if (receipt.customerName) {
    lines.push(`Customer : ${receipt.customerName}`);
  }

  lines.push(`Bayar    : ${methodLabel} (LUNAS)`);
  lines.push('----------------------------');

  for (const item of items) {
    const unit = getUnitLabel(item.unit);
    lines.push(`${item.name}`);
    lines.push(
      `  ${item.qty} ${unit} x ${formatRupiah(item.price)} = ${formatRupiah(item.subtotal)}`,
    );
  }

  lines.push('----------------------------');
  lines.push(`Total Item : ${totalQty} item`);
  lines.push(`*TOTAL     : ${formatRupiah(receipt.totalAmount)}*`);
  if (isQris) {
    lines.push(`Dibayar    : QRIS (${formatRupiah(receipt.totalAmount)})`);
  } else {
    lines.push(`Tunai      : ${formatRupiah(receipt.cashReceived)}`);
    lines.push(`Kembalian  : ${formatRupiah(receipt.changeAmount)}`);
  }
  lines.push('----------------------------');
  lines.push(STORE_INFO.receiptFooter);
  lines.push(STORE_INFO.receiptNote);

  if (isReprint) {
    const nowDt = formatWibBreakdown(new Date().toISOString());
    lines.push(`(Salinan cetak: ${nowDt.dateShort} ${nowDt.timeShort})`);
  }

  return lines.join('\n');
}

export default function ReceiptTicket({ receipt, isReprint = false }) {
  const [paperSize, setPaperSize] = useState('80mm');
  const [copied, setCopied] = useState(false);

  if (!receipt) return null;

  const dt = formatWibBreakdown(receipt.createdAt);
  const items = receipt.items ?? [];
  const totalQty = items.reduce((sum, item) => sum + Number(item.qty || 0), 0);
  const isQris = receipt.paymentMethod === 'qris';
  const printTime = isReprint ? formatWibBreakdown(new Date().toISOString()) : null;

  const handlePrint = () => {
    window.print();
  };

  const handleCopy = async () => {
    const text = buildReceiptText(receipt, isReprint);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  return (
    <div className="receipt-widget">
      {/* Kontrol ukuran & tombol aksi (disembunyikan saat cetak) */}
      <div className="receipt-toolbar no-print">
        <div className="receipt-size-switch" role="group" aria-label="Ukuran kertas cetak">
          <button
            type="button"
            className={`size-pill${paperSize === '58mm' ? ' size-pill-active' : ''}`}
            onClick={() => setPaperSize('58mm')}
          >
            58mm
          </button>
          <button
            type="button"
            className={`size-pill${paperSize === '80mm' ? ' size-pill-active' : ''}`}
            onClick={() => setPaperSize('80mm')}
          >
            80mm
          </button>
        </div>

        <div className="receipt-action-btns">
          <button type="button" className="btn btn-quiet btn-sm" onClick={handleCopy}>
            {copied ? <CheckIcon size={14} /> : <ExternalLinkIcon size={14} />}
            <span>{copied ? 'Tersalin' : 'Salin Teks'}</span>
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handlePrint}>
            <ReceiptIcon size={14} />
            <span>Cetak / PDF</span>
          </button>
        </div>
      </div>

      {/* Area Nota / Karcis yang dicetak */}
      <div
        className={`receipt-paper receipt-paper-${paperSize} receipt-print-target`}
        aria-label={`Nota penjualan ${receipt.receiptCode}`}
      >
        <div className="ticket-brand">
          <div className="ticket-logo" aria-hidden="true">
            CB
          </div>
          <h3 className="ticket-store-name">{STORE_INFO.name}</h3>
          <p className="ticket-store-meta">{STORE_INFO.tagline}</p>
          <p className="ticket-store-meta">{STORE_INFO.address}</p>
          <p className="ticket-store-meta">{STORE_INFO.phone}</p>
        </div>

        <div className="ticket-status-strip">
          <span className={`ticket-badge-paid${isQris ? ' ticket-badge-qris' : ''}`}>
            {isQris ? 'LUNAS • QRIS' : 'LUNAS • TUNAI'}
          </span>
          {isReprint && <span className="ticket-badge-copy">Salinan</span>}
        </div>

        <div className="ticket-divider" aria-hidden="true" />

        <dl className="ticket-info-grid">
          <div className="ticket-info-row">
            <dt>No. Nota</dt>
            <dd className="tabular ticket-strong">{receipt.receiptCode}</dd>
          </div>
          <div className="ticket-info-row">
            <dt>Hari</dt>
            <dd>{dt.dayName}</dd>
          </div>
          <div className="ticket-info-row">
            <dt>Tanggal</dt>
            <dd>{dt.dateLong}</dd>
          </div>
          <div className="ticket-info-row">
            <dt>Jam</dt>
            <dd className="tabular">{dt.timeShort}</dd>
          </div>
          <div className="ticket-info-row">
            <dt>Kasir</dt>
            <dd>{receipt.cashierName}</dd>
          </div>
          {receipt.customerName && (
            <div className="ticket-info-row">
              <dt>Customer</dt>
              <dd className="ticket-strong">{receipt.customerName}</dd>
            </div>
          )}
          <div className="ticket-info-row">
            <dt>Metode</dt>
            <dd>{isQris ? 'QRIS (Non-Tunai)' : 'Tunai (Cash)'}</dd>
          </div>
        </dl>

        <div className="ticket-divider" aria-hidden="true" />

        <div className="ticket-items-head" aria-hidden="true">
          <span>Pesanan</span>
          <span>Subtotal</span>
        </div>

        <ul className="ticket-items-list">
          {items.map((item, idx) => (
            <li key={`${item.productId || item.name}-${idx}`} className="ticket-item">
              <div className="ticket-item-left">
                <span className="ticket-item-name">{item.name}</span>
                <span className="ticket-item-detail tabular">
                  {item.qty} {getUnitLabel(item.unit)} × {formatRupiah(item.price)}
                </span>
              </div>
              <span className="ticket-item-subtotal tabular">
                {formatRupiah(item.subtotal)}
              </span>
            </li>
          ))}
        </ul>

        <div className="ticket-divider" aria-hidden="true" />

        <div className="ticket-totals">
          <div className="ticket-total-row ticket-total-muted">
            <span>Total Item</span>
            <span className="tabular">{totalQty} item</span>
          </div>
          <div className="ticket-total-row ticket-grand-total">
            <span>TOTAL</span>
            <span className="tabular">{formatRupiah(receipt.totalAmount)}</span>
          </div>
          {isQris ? (
            <div className="ticket-total-row ticket-change-row">
              <span>Dibayar via QRIS</span>
              <span className="tabular">{formatRupiah(receipt.totalAmount)}</span>
            </div>
          ) : (
            <>
              <div className="ticket-total-row">
                <span>Tunai Diterima</span>
                <span className="tabular">{formatRupiah(receipt.cashReceived)}</span>
              </div>
              <div className="ticket-total-row ticket-change-row">
                <span>Kembalian</span>
                <span className="tabular">{formatRupiah(receipt.changeAmount)}</span>
              </div>
            </>
          )}
        </div>

        <div className="ticket-divider" aria-hidden="true" />

        <footer className="ticket-footer">
          <p className="ticket-footer-thanks">{STORE_INFO.receiptFooter}</p>
          <p className="ticket-footer-note">{STORE_INFO.receiptNote}</p>
          {isReprint && printTime && (
            <p className="ticket-footer-note tabular">
              Dicetak ulang: {printTime.dateShort} {printTime.timeShort}
            </p>
          )}
        </footer>
      </div>
    </div>
  );
}
