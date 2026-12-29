import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { supabase } from '../lib/supabase.js';
import {
  formatRupiah,
  getCategoryLabel,
  getUnitLabel,
  parseNonNegativeInt,
} from '../lib/format.js';
import ReceiptTicket from '../components/ReceiptTicket.jsx';
import ProductThumb from '../components/ProductThumb.jsx';
import {
  AlertCircleIcon,
  CashIcon,
  CheckCircleIcon,
  CloseIcon,
  CreditCardIcon,
  LayersIcon,
  QrCodeIcon,
  ReceiptIcon,
  RefreshIcon,
  SlidersIcon,
  UserIcon,
} from '../components/Icons.jsx';
import './PosPage.css';

const CATEGORY_FILTERS = [
  { value: 'all', label: 'Semua', icon: SlidersIcon },
  { value: 'makanan', label: 'Makanan', icon: LayersIcon },
  { value: 'minuman', label: 'Minuman', icon: CreditCardIcon },
];

const QUICK_AMOUNTS = [
  { value: 10000, label: '10rb' },
  { value: 20000, label: '20rb' },
  { value: 50000, label: '50rb' },
  { value: 100000, label: '100rb' },
];

function createRequestId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function formatWibTime(isoString) {
  if (!isoString) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export default function PosPage() {
  const { profile } = useAuth();
  const greetingName = profile?.full_name?.trim().split(/\s+/)[0] || 'Kasir';

  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Keranjang: array { productId, name, price, unit, stock, imageUrl, qty }
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [customerName, setCustomerName] = useState('');
  const [cashInput, setCashInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  // Kunci idempotensi agar retry jaringan tidak mencatat transaksi ganda
  const clientRequestIdRef = useRef(createRequestId());

  const loadProducts = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoadingProducts(true);
    }
    setLoadError('');

    const { data, error } = await supabase
      .from('products')
      .select('id, name, category, price, stock, unit, is_active, image_url')
      .eq('is_active', true)
      .order('category', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      setLoadError('Gagal memuat menu. Periksa koneksi lalu coba lagi.');
      setLoadingProducts(false);
      return null;
    }

    const rows = data ?? [];
    setProducts(rows);
    setLoadingProducts(false);
    return rows;
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Tutup drawer mobile / modal konfirmasi dengan tombol Escape
  useEffect(() => {
    if (!mobileCartOpen && !receipt) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (receipt) {
          setReceipt(null);
        } else if (mobileCartOpen && !saving) {
          setMobileCartOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileCartOpen, receipt, saving]);

  const productMap = useMemo(() => {
    const map = new Map();
    for (const p of products) {
      map.set(p.id, p);
    }
    return map;
  }, [products]);

  const cartQtyMap = useMemo(() => {
    const map = new Map();
    for (const item of cart) {
      map.set(item.productId, item.qty);
    }
    return map;
  }, [cart]);

  const filteredProducts = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (keyword && !p.name.toLowerCase().includes(keyword)) return false;
      return true;
    });
  }, [products, search, categoryFilter]);

  // Sinkronkan status produk aktif/stok terkini untuk setiap baris keranjang
  const enrichedCart = useMemo(
    () =>
      cart.map((item) => {
        const live = productMap.get(item.productId);
        const isUnavailable = !live;
        const liveStock = live ? live.stock : 0;
        const livePrice = live ? live.price : item.price;
        const liveName = live ? live.name : item.name;
        const liveUnit = live ? live.unit : item.unit;
        const liveImageUrl = live ? live.image_url : item.imageUrl;
        const exceedsStock = !isUnavailable && item.qty > liveStock;
        return {
          ...item,
          name: liveName,
          price: livePrice,
          unit: liveUnit,
          imageUrl: liveImageUrl,
          stock: liveStock,
          subtotal: livePrice * item.qty,
          isUnavailable,
          exceedsStock,
        };
      }),
    [cart, productMap],
  );

  const totalItems = useMemo(
    () => enrichedCart.reduce((sum, item) => sum + item.qty, 0),
    [enrichedCart],
  );

  const totalAmount = useMemo(
    () => enrichedCart.reduce((sum, item) => sum + item.subtotal, 0),
    [enrichedCart],
  );

  const hasCartIssue = useMemo(
    () => enrichedCart.some((item) => item.isUnavailable || item.exceedsStock),
    [enrichedCart],
  );

  const isQris = paymentMethod === 'qris';
  const cashTrimmed = cashInput.trim();
  const cashParsed = cashTrimmed === '' ? null : parseNonNegativeInt(cashTrimmed);
  const cashInvalidFormat = !isQris && cashTrimmed !== '' && cashParsed === null;
  const shortageAmount =
    !isQris && enrichedCart.length > 0 && cashParsed !== null && cashParsed < totalAmount
      ? totalAmount - cashParsed
      : 0;
  const changeAmount =
    !isQris && enrichedCart.length > 0 && cashParsed !== null && cashParsed >= totalAmount
      ? cashParsed - totalAmount
      : null;

  const canSave =
    enrichedCart.length > 0 &&
    !hasCartIssue &&
    (isQris || (cashParsed !== null && cashParsed >= totalAmount)) &&
    !saving;

  const handleAddToCart = (product) => {
    if (saving || product.stock <= 0) return;
    setSaveError('');

    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        if (existing.qty >= product.stock) return prev;
        return prev.map((item) =>
          item.productId === product.id
            ? {
                ...item,
                name: product.name,
                price: product.price,
                unit: product.unit,
                stock: product.stock,
                imageUrl: product.image_url,
                qty: item.qty + 1,
              }
            : item,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          unit: product.unit,
          stock: product.stock,
          imageUrl: product.image_url,
          qty: 1,
        },
      ];
    });
  };

  const handleChangeQty = (productId, delta) => {
    if (saving) return;
    setSaveError('');
    const live = productMap.get(productId);

    setCart((prev) => {
      const next = [];
      for (const item of prev) {
        if (item.productId !== productId) {
          next.push(item);
          continue;
        }
        const maxStock = live ? live.stock : 0;
        const targetQty = item.qty + delta;
        if (targetQty <= 0) continue;
        if (delta > 0 && targetQty > maxStock) {
          next.push(item);
          continue;
        }
        next.push({ ...item, qty: targetQty });
      }
      return next;
    });
  };

  const handleRemoveItem = (productId) => {
    if (saving) return;
    setSaveError('');
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const handleSaveTransaction = async () => {
    if (!canSave) return;

    setSaving(true);
    setSaveError('');

    const snapshotItems = enrichedCart.map((item) => ({
      productId: item.productId,
      name: item.name,
      unit: item.unit,
      price: item.price,
      qty: item.qty,
      subtotal: item.subtotal,
    }));

    const payloadItems = snapshotItems.map((item) => ({
      product_id: item.productId,
      qty: item.qty,
    }));

    const trimmedCustomer = customerName.trim();

    const { data, error } = await supabase.rpc('create_pos_transaction', {
      p_items: payloadItems,
      p_cash_received: isQris ? totalAmount : cashParsed,
      p_client_request_id: clientRequestIdRef.current,
      p_payment_method: paymentMethod,
      p_customer_name: trimmedCustomer || null,
    });

    if (error) {
      const rawMessage = error.message || '';
      const isBusinessError =
        rawMessage.toLowerCase().includes('stok') ||
        rawMessage.toLowerCase().includes('dinonaktifkan') ||
        rawMessage.toLowerCase().includes('tidak tersedia') ||
        rawMessage.toLowerCase().includes('tidak ditemukan') ||
        rawMessage.toLowerCase().includes('uang tunai kurang') ||
        rawMessage.toLowerCase().includes('metode pembayaran') ||
        rawMessage.toLowerCase().includes('nama customer') ||
        rawMessage.toLowerCase().includes('keranjang') ||
        rawMessage.toLowerCase().includes('format item') ||
        (error.code && error.code.startsWith('P0'));

      if (isBusinessError) {
        setSaveError(rawMessage || 'Transaksi ditolak karena perubahan stok atau status produk.');
        // Database melakukan ROLLBACK, jadi transaksi berikutnya aman memakai request id baru
        clientRequestIdRef.current = createRequestId();
        await loadProducts({ silent: true });
      } else {
        // Error jaringan / timeout: pertahankan clientRequestIdRef agar retry aman (idempoten)
        setSaveError(
          'Gagal menyimpan karena koneksi terputus atau server sedang sibuk. Isi keranjang tetap aman, silakan coba tekan Simpan lagi.',
        );
      }

      setSaving(false);
      return;
    }

    // Sukses: tampilkan modal konfirmasi, kosongkan keranjang, buat request ID baru, segarkan stok
    setReceipt({
      receiptCode: data.receipt_code,
      cashierName: data.cashier_name_snapshot,
      customerName: data.customer_name || null,
      paymentMethod: data.payment_method || paymentMethod,
      totalAmount: data.total_amount,
      cashReceived: data.cash_received,
      changeAmount: data.change_amount,
      createdAt: data.created_at,
      items: snapshotItems,
    });

    setCart([]);
    setCashInput('');
    setCustomerName('');
    setPaymentMethod('cash');
    setSaveError('');
    setMobileCartOpen(false);
    clientRequestIdRef.current = createRequestId();
    setSaving(false);
    await loadProducts({ silent: true });
  };

  const renderCartPanelContent = (isDrawer = false) => (
    <div className="cart-panel-inner">
      {/* Kartu ringkasan atas mengambang ala kartu Balance referensi FoodMeal */}
      <div className="pos-balance-card">
        <div className="pos-balance-top">
          <span className="pos-balance-label">Total Belanja</span>
          <span className="pos-balance-pill tabular">{totalItems} item</span>
        </div>
        <div className="pos-balance-amount tabular">{formatRupiah(totalAmount)}</div>
        <div className="pos-balance-meta">
          {isQris
            ? 'Pembayaran QRIS • Nominal pas'
            : changeAmount !== null
              ? `Tunai • Kembalian ${formatRupiah(changeAmount)}`
              : shortageAmount > 0
                ? `Tunai • Uang kurang ${formatRupiah(shortageAmount)}`
                : 'Pembayaran tunai (Cash)'}
        </div>
        {customerName.trim() && (
          <div className="pos-balance-customer">
            Customer: {customerName.trim()}
          </div>
        )}
      </div>

      <div className="cart-body-card">
        <div className="cart-header">
          <div className="cart-header-title-group">
            <h2 className="cart-title">Order Menu</h2>
          </div>
          {isDrawer && (
            <button
              type="button"
              className="modal-close-btn"
              aria-label="Tutup keranjang"
              disabled={saving}
              onClick={() => setMobileCartOpen(false)}
            >
              <CloseIcon size={20} />
            </button>
          )}
        </div>

      {saveError && (
        <div className="alert-banner alert-error" role="alert">
          <AlertCircleIcon size={20} className="alert-banner-icon" />
          <div>
            <p className="alert-banner-title">Transaksi belum tersimpan</p>
            <p>{saveError}</p>
          </div>
        </div>
      )}

      {/* Daftar item di keranjang */}
      <div className="cart-items-area">
        {enrichedCart.length === 0 ? (
          <div className="cart-empty">
            <ReceiptIcon size={24} className="cart-empty-icon" />
            <p className="cart-empty-title">Keranjang masih kosong</p>
            <p className="cart-empty-desc">
              Pilih menu makanan atau minuman untuk memulai transaksi.
            </p>
          </div>
        ) : (
          <ul className="cart-list">
            {enrichedCart.map((item) => {
              const hasIssue = item.isUnavailable || item.exceedsStock;
              const atMaxStock = !item.isUnavailable && item.qty >= item.stock;
              return (
                <li
                  key={item.productId}
                  className={`cart-item${hasIssue ? ' cart-item-error' : ''}`}
                >
                  <div className="cart-item-top">
                    <div className="cart-item-lead">
                      <div className="cart-item-thumb">
                        <ProductThumb
                          src={item.imageUrl}
                          name={item.name}
                          className="cart-item-img"
                          fallbackClassName="cart-item-monogram"
                        />
                      </div>
                      <div className="cart-item-info">
                        <span className="cart-item-name">{item.name}</span>
                        <span className="cart-item-price tabular">
                          {formatRupiah(item.price)} / {getUnitLabel(item.unit)}
                        </span>
                      </div>
                    </div>
                    <span className="cart-item-subtotal tabular">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </div>

                  {item.isUnavailable && (
                    <p className="cart-item-warning" role="alert">
                      Produk sudah dinonaktifkan. Hapus item ini untuk lanjut.
                    </p>
                  )}
                  {item.exceedsStock && (
                    <p className="cart-item-warning" role="alert">
                      Stok terkini tersisa {item.stock} {getUnitLabel(item.unit)}. Kurangi jumlah item.
                    </p>
                  )}

                  <div className="cart-item-controls">
                    <div className="cart-stepper">
                      <button
                        type="button"
                        className="cart-stepper-btn"
                        aria-label={`Kurangi jumlah ${item.name}`}
                        disabled={saving}
                        onClick={() => handleChangeQty(item.productId, -1)}
                      >
                        −
                      </button>
                      <span className="cart-stepper-qty tabular" aria-live="polite">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        className="cart-stepper-btn"
                        aria-label={`Tambah jumlah ${item.name}`}
                        disabled={saving || item.isUnavailable || atMaxStock}
                        onClick={() => handleChangeQty(item.productId, 1)}
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      className="cart-remove-btn"
                      aria-label={`Hapus ${item.name} dari keranjang`}
                      disabled={saving}
                      onClick={() => handleRemoveItem(item.productId)}
                    >
                      <CloseIcon size={18} />
                      <span>Hapus</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Ringkasan, Nama Customer & Pembayaran */}
      <div className="cart-checkout">
        <div className="cart-total-row">
          <span className="cart-total-label">Total belanja</span>
          <span className="cart-total-value tabular">{formatRupiah(totalAmount)}</span>
        </div>

        {/* Nama Customer (opsional) */}
        <div className="field-group">
          <label
            htmlFor={isDrawer ? 'customer-input-drawer' : 'customer-input'}
            className="field-label field-label-inline"
          >
            <UserIcon size={15} />
            <span>Nama Customer (opsional)</span>
          </label>
          <input
            id={isDrawer ? 'customer-input-drawer' : 'customer-input'}
            type="text"
            maxLength={80}
            placeholder="Contoh: Budi / Meja 3"
            value={customerName}
            disabled={saving}
            onChange={(e) => {
              setCustomerName(e.target.value);
              if (saveError) setSaveError('');
            }}
            className="text-input customer-input"
          />
        </div>

        {/* Pilihan Metode Pembayaran: Tunai (Cash) vs QRIS */}
        <div className="field-group">
          <span className="field-label">Metode pembayaran</span>
          <div
            className="payment-method-grid"
            role="group"
            aria-label="Pilih metode pembayaran"
          >
            <button
              type="button"
              disabled={saving}
              aria-pressed={!isQris}
              className={`payment-method-btn${!isQris ? ' payment-method-btn-active' : ''}`}
              onClick={() => {
                setPaymentMethod('cash');
                if (saveError) setSaveError('');
              }}
            >
              <CashIcon size={18} />
              <span>Tunai / Cash</span>
            </button>
            <button
              type="button"
              disabled={saving}
              aria-pressed={isQris}
              className={`payment-method-btn${isQris ? ' payment-method-btn-active payment-method-btn-qris' : ''}`}
              onClick={() => {
                setPaymentMethod('qris');
                if (saveError) setSaveError('');
              }}
            >
              <QrCodeIcon size={18} />
              <span>QRIS</span>
            </button>
          </div>
        </div>

        {isQris ? (
          <div className="qris-payment-box" role="status">
            <div className="qris-payment-head">
              <QrCodeIcon size={18} />
              <span>Pembayaran QRIS (Non-Tunai)</span>
            </div>
            <p className="qris-payment-desc">
              Pastikan pelanggan sudah scan QRIS dan pembayaran{' '}
              <strong className="tabular">{formatRupiah(totalAmount)}</strong>{' '}
              berhasil masuk sebelum menekan Simpan.
            </p>
          </div>
        ) : (
          <>
            <div className="field-group">
              <label htmlFor={isDrawer ? 'cash-input-drawer' : 'cash-input'} className="field-label">
                Uang diterima (Rp bulat)
              </label>
              <input
                id={isDrawer ? 'cash-input-drawer' : 'cash-input'}
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={cashInput}
                disabled={saving || enrichedCart.length === 0}
                onChange={(e) => {
                  setCashInput(e.target.value);
                  if (saveError) setSaveError('');
                }}
                aria-invalid={cashInvalidFormat || shortageAmount > 0}
                className={`text-input cash-input tabular${
                  cashInvalidFormat || shortageAmount > 0 ? ' text-input-error' : ''
                }`}
              />
            </div>

            {/* Tombol nominal cepat (menimpa input) */}
            <div className="quick-cash-grid" role="group" aria-label="Nominal uang cepat">
              <button
                type="button"
                className="quick-cash-btn"
                disabled={saving || enrichedCart.length === 0}
                onClick={() => setCashInput(String(totalAmount))}
              >
                Uang pas
              </button>
              {QUICK_AMOUNTS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  className="quick-cash-btn tabular"
                  disabled={saving || enrichedCart.length === 0}
                  onClick={() => setCashInput(String(value))}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Status kembalian / uang kurang */}
            {cashInvalidFormat && (
              <p className="field-error" role="alert">
                <AlertCircleIcon size={14} />
                <span>Masukkan angka rupiah bulat tanpa desimal.</span>
              </p>
            )}

            {!cashInvalidFormat && shortageAmount > 0 && (
              <div className="payment-status payment-status-error" role="alert">
                <span>Uang kurang {formatRupiah(shortageAmount)}</span>
              </div>
            )}

            {!cashInvalidFormat && changeAmount !== null && (
              <div className="payment-status payment-status-success" role="status">
                <span>Kembalian</span>
                <strong className="tabular">{formatRupiah(changeAmount)}</strong>
              </div>
            )}
          </>
        )}

        <button
          type="button"
          className="btn btn-primary btn-full pos-save-btn"
          disabled={!canSave}
          onClick={handleSaveTransaction}
        >
          {saving
            ? 'Menyimpan…'
            : isQris
              ? 'Simpan Transaksi QRIS'
              : 'Simpan Transaksi Tunai'}
        </button>
      </div>
      </div>
    </div>
  );

  return (
    <section className="pos-page" aria-labelledby="pos-title">
      <div className="pos-layout">
        {/* Kolom Katalog Produk Aktif */}
        <div className="pos-catalog-col">
          <header className="pos-header">
            <div className="pos-greeting-wrap">
              <h1 id="pos-title" className="pos-title">
                Halo, {greetingName}
              </h1>
              <p className="pos-subtitle">
                Pilih menu aktif, isi nama customer jika perlu, lalu pilih Tunai atau QRIS.
              </p>
            </div>
            <div className="pos-header-controls">
              <div className="pos-search">
                <label htmlFor="pos-search-input" className="sr-only">
                  Cari menu aktif
                </label>
                <input
                  id="pos-search-input"
                  type="search"
                  placeholder="Cari menu hari ini..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="text-input"
                />
              </div>
              <button
                type="button"
                className="btn btn-quiet pos-refresh-btn"
                disabled={loadingProducts || saving}
                onClick={() => loadProducts()}
                aria-label="Muat ulang daftar menu"
              >
                <RefreshIcon size={16} />
                <span>Muat ulang</span>
              </button>
            </div>
          </header>

          {/* Kartu kategori kotak-bulat ala FoodMeal */}
          <div className="pos-category-section">
            <span className="pos-section-label">Kategori</span>
            <div className="pos-category-grid" role="group" aria-label="Filter kategori menu">
              {CATEGORY_FILTERS.map((tab) => {
                const TabIcon = tab.icon;
                const isActive = categoryFilter === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    className={`category-tile${isActive ? ' category-tile-active' : ''}`}
                    onClick={() => setCategoryFilter(tab.value)}
                  >
                    <span className="category-tile-icon" aria-hidden="true">
                      <TabIcon size={20} />
                    </span>
                    <span className="category-tile-label">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pos-section-head">
            <span className="pos-section-label">Daftar Menu</span>
            <span className="pill-tag pill-tag-indigo tabular">
              {filteredProducts.length} menu
            </span>
          </div>

          {loadingProducts ? (
            <div className="pos-state" role="status">
              <p className="pos-state-title">Memuat…</p>
            </div>
          ) : loadError ? (
            <div className="pos-state">
              <div className="alert-banner alert-error" role="alert">
                <AlertCircleIcon size={20} className="alert-banner-icon" />
                <div>
                  <p className="alert-banner-title">Gagal memuat menu</p>
                  <p>{loadError}</p>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => loadProducts()}
              >
                Coba Lagi
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="pos-state">
              <p className="pos-state-title">Belum ada produk aktif</p>
              <p className="pos-state-desc">
                Minta Admin menambahkan atau mengaktifkan menu terlebih dahulu di halaman Produk &amp; Stok.
              </p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="pos-state">
              <p className="pos-state-title">Menu tidak ditemukan</p>
              <p className="pos-state-desc">
                Ubah kata kunci pencarian atau pilih kategori Semua.
              </p>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('all');
                }}
              >
                Reset Pencarian
              </button>
            </div>
          ) : (
            <div className="pos-grid">
              {filteredProducts.map((product) => {
                const inCartQty = cartQtyMap.get(product.id) ?? 0;
                const outOfStock = product.stock === 0;
                const reachedMax = !outOfStock && inCartQty >= product.stock;

                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={outOfStock || reachedMax || saving}
                    onClick={() => handleAddToCart(product)}
                    className={`pos-card${outOfStock ? ' pos-card-disabled' : ''}${
                      inCartQty > 0 ? ' pos-card-selected' : ''
                    }`}
                  >
                    <div
                      className={`pos-card-thumb${
                        product.category === 'minuman' ? ' pos-card-thumb-drink' : ''
                      }`}
                    >
                      <ProductThumb
                        src={product.image_url}
                        name={product.name}
                        className="pos-card-img"
                        fallbackClassName="pos-card-monogram"
                      />
                      <span className="pos-card-cat-badge">
                        {getCategoryLabel(product.category)}
                      </span>
                      {outOfStock ? (
                        <span className="pill-tag pill-tag-error pos-card-status-tag">
                          Habis
                        </span>
                      ) : inCartQty > 0 ? (
                        <span className="pill-tag pill-tag-indigo tabular pos-card-status-tag">
                          ×{inCartQty}
                        </span>
                      ) : null}
                    </div>

                    <span className="pos-card-name">{product.name}</span>

                    <div className="pos-card-bottom">
                      <div className="pos-card-price-stack">
                        <span className="pos-card-price tabular">
                          {formatRupiah(product.price)}
                        </span>
                        <span className="pos-card-stock tabular">
                          {reachedMax
                            ? 'Maks stok'
                            : `Stok ${product.stock} ${getUnitLabel(product.unit)}`}
                        </span>
                      </div>
                      <span className="pos-card-add-btn" aria-hidden="true">
                        +
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Panel Keranjang Desktop & Tablet (>= 768px) */}
        <aside className="pos-cart-col" aria-label="Keranjang dan pembayaran">
          {renderCartPanelContent(false)}
        </aside>
      </div>

      {/* Bar Keranjang Sticky di HP (< 768px) */}
      <div className="mobile-cart-bar">
        <div className="mobile-cart-summary">
          <span className="mobile-cart-count tabular">{totalItems} item</span>
          <span className="mobile-cart-total tabular">{formatRupiah(totalAmount)}</span>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setMobileCartOpen(true)}
        >
          Keranjang
        </button>
      </div>

      {/* Drawer Keranjang di HP (< 768px) */}
      {mobileCartOpen && (
        <div
          className="drawer-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Keranjang dan pembayaran"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              setMobileCartOpen(false);
            }
          }}
        >
          <div className="drawer-sheet">{renderCartPanelContent(true)}</div>
        </div>
      )}

      {/* Modal Konfirmasi Transaksi Berhasil */}
      {receipt && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="receipt-modal-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setReceipt(null);
            }
          }}
        >
          <div className="modal-panel receipt-modal">
            <div className="receipt-header no-print">
              <div className="receipt-icon-badge" aria-hidden="true">
                <CheckCircleIcon size={24} />
              </div>
              <div className="receipt-title-group">
                <h2 id="receipt-modal-title" className="modal-title">
                  Transaksi Tersimpan
                </h2>
                <p className="receipt-code tabular">{receipt.receiptCode}</p>
              </div>
            </div>

            <ReceiptTicket receipt={receipt} />

            <button
              type="button"
              className="btn btn-primary btn-full no-print"
              onClick={() => setReceipt(null)}
            >
              Transaksi Baru
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
