import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import {
  formatRupiah,
  getCategoryLabel,
  getUnitLabel,
  parseNonNegativeInt,
} from '../lib/format.js';
import ProductFormModal from '../components/ProductFormModal.jsx';
import ProductThumb from '../components/ProductThumb.jsx';
import {
  removeOldProductImage,
  uploadProductImage,
} from '../lib/productImages.js';
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  CheckIcon,
  CloseIcon,
  RefreshIcon,
  SlidersIcon,
} from '../components/Icons.jsx';
import './ProductsPage.css';

const CATEGORY_FILTERS = [
  { value: 'all', label: 'Semua' },
  { value: 'makanan', label: 'Makanan' },
  { value: 'minuman', label: 'Minuman' },
];

const STATUS_FILTERS = [
  { value: 'all', label: 'Semua Status' },
  { value: 'active', label: 'Aktif' },
  { value: 'inactive', label: 'Nonaktif' },
];

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Draft angka stok cepat per id produk
  const [stockDrafts, setStockDrafts] = useState({});
  const [savingStockId, setSavingStockId] = useState(null);

  // Modal tambah / edit produk
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState('create');
  const [editingProduct, setEditingProduct] = useState(null);
  const [formSaving, setFormSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Modal konfirmasi aktif / nonaktif
  const [toggleTarget, setToggleTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  const loadProducts = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }
    setError('');

    const { data, error: queryError } = await supabase
      .from('products')
      .select('id, name, category, price, stock, unit, is_active, image_url, updated_at')
      .order('is_active', { ascending: false })
      .order('name', { ascending: true });

    if (queryError) {
      setError('Gagal memuat daftar produk. Periksa koneksi lalu coba lagi.');
      setLoading(false);
      return;
    }

    const rows = data ?? [];
    setProducts(rows);
    setStockDrafts((prev) => {
      const next = {};
      for (const item of rows) {
        next[item.id] = prev[item.id] !== undefined ? prev[item.id] : String(item.stock);
      }
      return next;
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const syncDraftFromDb = (productId, stockValue) => {
    setStockDrafts((prev) => ({ ...prev, [productId]: String(stockValue) }));
  };

  const counts = useMemo(() => {
    let activeCount = 0;
    let outOfStockCount = 0;
    for (const p of products) {
      if (p.is_active) {
        activeCount += 1;
        if (p.stock === 0) outOfStockCount += 1;
      }
    }
    return {
      total: products.length,
      active: activeCount,
      outOfStock: outOfStockCount,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (statusFilter === 'active' && !p.is_active) return false;
      if (statusFilter === 'inactive' && p.is_active) return false;
      if (keyword && !p.name.toLowerCase().includes(keyword)) return false;
      return true;
    });
  }, [products, search, categoryFilter, statusFilter]);

  const openCreateModal = () => {
    setFormMode('create');
    setEditingProduct(null);
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (product) => {
    setFormMode('edit');
    setEditingProduct(product);
    setFormError('');
    setFormOpen(true);
  };

  const handleFormSubmit = async (payload) => {
    setFormSaving(true);
    setFormError('');
    setFeedback(null);

    const { imageFile, removeImage, ...fields } = payload;
    const previousImageUrl = formMode === 'edit' ? editingProduct?.image_url || null : null;
    let nextImageUrl = removeImage ? null : previousImageUrl;
    let uploadedNewUrl = null;

    if (imageFile) {
      try {
        uploadedNewUrl = await uploadProductImage(imageFile);
        nextImageUrl = uploadedNewUrl;
      } catch (uploadErr) {
        setFormError(uploadErr?.message || 'Gagal mengunggah foto produk.');
        setFormSaving(false);
        return;
      }
    }

    const dbPayload = {
      ...fields,
      image_url: nextImageUrl,
    };

    if (formMode === 'create') {
      const { data, error: insertError } = await supabase
        .from('products')
        .insert(dbPayload)
        .select('id, name, category, price, stock, unit, is_active, image_url, updated_at')
        .single();

      if (insertError) {
        if (uploadedNewUrl) await removeOldProductImage(uploadedNewUrl);
        setFormError('Tidak dapat menambah produk. Pastikan akunmu memiliki peran Admin.');
        setFormSaving(false);
        return;
      }

      setProducts((prev) =>
        [...prev, data].sort((a, b) => {
          if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
          return a.name.localeCompare(b.name, 'id');
        }),
      );
      syncDraftFromDb(data.id, data.stock);
      setFeedback({ tone: 'success', text: `Produk "${data.name}" berhasil ditambahkan.` });
    } else if (editingProduct) {
      const { data, error: updateError } = await supabase
        .from('products')
        .update(dbPayload)
        .eq('id', editingProduct.id)
        .select('id, name, category, price, stock, unit, is_active, image_url, updated_at')
        .single();

      if (updateError) {
        if (uploadedNewUrl) await removeOldProductImage(uploadedNewUrl);
        setFormError('Tidak dapat memperbarui produk. Pastikan akunmu memiliki peran Admin.');
        setFormSaving(false);
        return;
      }

      if (previousImageUrl && previousImageUrl !== nextImageUrl) {
        await removeOldProductImage(previousImageUrl);
      }

      setProducts((prev) =>
        prev
          .map((item) => (item.id === data.id ? data : item))
          .sort((a, b) => {
            if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
            return a.name.localeCompare(b.name, 'id');
          }),
      );
      syncDraftFromDb(data.id, data.stock);
      setFeedback({ tone: 'success', text: `Perubahan pada "${data.name}" berhasil disimpan.` });
    }

    setFormSaving(false);
    setFormOpen(false);
  };

  const adjustDraft = (product, delta) => {
    const currentRaw = stockDrafts[product.id] ?? String(product.stock);
    const currentParsed = parseNonNegativeInt(currentRaw);
    const baseValue = currentParsed !== null ? currentParsed : product.stock;
    const nextValue = Math.max(0, baseValue + delta);
    setStockDrafts((prev) => ({ ...prev, [product.id]: String(nextValue) }));
  };

  const handleSaveQuickStock = async (product) => {
    const raw = stockDrafts[product.id] ?? String(product.stock);
    const parsedStock = parseNonNegativeInt(raw);

    if (parsedStock === null) {
      setFeedback({
        tone: 'error',
        text: `Stok "${product.name}" harus berupa bilangan bulat 0 atau lebih.`,
      });
      return;
    }

    if (parsedStock === product.stock) return;

    setSavingStockId(product.id);
    setFeedback(null);

    const { data, error: updateError } = await supabase
      .from('products')
      .update({ stock: parsedStock })
      .eq('id', product.id)
      .select('id, name, category, price, stock, unit, is_active, image_url, updated_at')
      .single();

    if (updateError) {
      setFeedback({
        tone: 'error',
        text: `Gagal menyimpan stok "${product.name}". Periksa koneksi lalu coba lagi.`,
      });
      setSavingStockId(null);
      return;
    }

    setProducts((prev) => prev.map((item) => (item.id === data.id ? data : item)));
    syncDraftFromDb(data.id, data.stock);
    setFeedback({
      tone: 'success',
      text: `Stok "${data.name}" diperbarui menjadi ${data.stock} ${getUnitLabel(data.unit)}.`,
    });
    setSavingStockId(null);
  };

  const handleConfirmToggleActive = async () => {
    if (!toggleTarget || toggling) return;
    setToggling(true);
    setFeedback(null);

    const nextActive = !toggleTarget.is_active;
    const { data, error: updateError } = await supabase
      .from('products')
      .update({ is_active: nextActive })
      .eq('id', toggleTarget.id)
      .select('id, name, category, price, stock, unit, is_active, image_url, updated_at')
      .single();

    if (updateError) {
      setFeedback({
        tone: 'error',
        text: `Gagal mengubah status "${toggleTarget.name}".`,
      });
      setToggling(false);
      setToggleTarget(null);
      return;
    }

    setProducts((prev) =>
      prev
        .map((item) => (item.id === data.id ? data : item))
        .sort((a, b) => {
          if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
          return a.name.localeCompare(b.name, 'id');
        }),
    );
    setFeedback({
      tone: 'success',
      text: nextActive
        ? `Produk "${data.name}" diaktifkan kembali.`
        : `Produk "${data.name}" dinonaktifkan dari layar Kasir.`,
    });
    setToggling(false);
    setToggleTarget(null);
  };

  const renderStockControl = (product) => {
    const draft = stockDrafts[product.id] ?? String(product.stock);
    const parsedDraft = parseNonNegativeInt(draft);
    const isDirty = parsedDraft !== null && parsedDraft !== product.stock;
    const isInvalid = draft.trim() !== '' && parsedDraft === null;
    const isSaving = savingStockId === product.id;

    return (
      <div className="quick-stock">
        <div className="quick-stock-stepper">
          <button
            type="button"
            className="stepper-btn"
            aria-label={`Kurangi stok ${product.name}`}
            disabled={isSaving || (parsedDraft !== null && parsedDraft <= 0)}
            onClick={() => adjustDraft(product, -1)}
          >
            -
          </button>
          <input
            type="text"
            inputMode="numeric"
            aria-label={`Stok ${product.name}`}
            value={draft}
            disabled={isSaving}
            onChange={(e) =>
              setStockDrafts((prev) => ({ ...prev, [product.id]: e.target.value }))
            }
            onKeyDown={(e) => {
              if (e.key === 'Enter' && isDirty) {
                e.preventDefault();
                handleSaveQuickStock(product);
              }
            }}
            className={`quick-stock-input tabular${isInvalid ? ' text-input-error' : ''}`}
          />
          <button
            type="button"
            className="stepper-btn"
            aria-label={`Tambah stok ${product.name}`}
            disabled={isSaving}
            onClick={() => adjustDraft(product, 1)}
          >
            +
          </button>
        </div>
        <span className="quick-stock-unit">{getUnitLabel(product.unit)}</span>
        <button
          type="button"
          className={`btn btn-sm${isDirty ? ' btn-secondary' : ' btn-quiet'}`}
          disabled={isSaving || !isDirty || isInvalid}
          onClick={() => handleSaveQuickStock(product)}
          aria-label={`Simpan stok ${product.name}`}
        >
          <CheckIcon size={14} />
          <span>{isSaving ? 'Menyimpan...' : 'Simpan'}</span>
        </button>
      </div>
    );
  };

  return (
    <section className="products-page" aria-labelledby="products-title">
      <header className="products-header">
        <div className="products-header-copy">
          <h1 id="products-title" className="products-title">
            Produk &amp; Stok
          </h1>
          <p className="products-subtitle">
            Kelola menu makanan dan minuman, edit stok cepat kapan pun, atau nonaktifkan produk tanpa menghapus riwayat.
          </p>
        </div>

        <div className="products-header-actions">
          <button
            type="button"
            className="btn btn-quiet"
            disabled={loading}
            onClick={() => {
              setStockDrafts({});
              loadProducts();
            }}
          >
            <RefreshIcon size={16} />
            <span>Muat ulang</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            <span>Tambah Produk</span>
          </button>
        </div>
      </header>

      {/* Ringkasan angka cepat */}
      <div className="products-summary">
        <div className="summary-tile">
          <span className="summary-label">Total Produk</span>
          <span className="summary-value tabular">{counts.total}</span>
        </div>
        <div className="summary-tile">
          <span className="summary-label">Produk Aktif</span>
          <span className="summary-value tabular">{counts.active}</span>
        </div>
        <div className="summary-tile">
          <span className="summary-label">Stok Habis (Aktif)</span>
          <span
            className={`summary-value tabular${counts.outOfStock > 0 ? ' summary-value-warn' : ''}`}
          >
            {counts.outOfStock}
          </span>
        </div>
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div
          className={`alert-banner ${feedback.tone === 'error' ? 'alert-error' : 'alert-success'}`}
          role={feedback.tone === 'error' ? 'alert' : 'status'}
        >
          {feedback.tone === 'error' ? (
            <AlertCircleIcon size={20} className="alert-banner-icon" />
          ) : (
            <CheckCircleIcon size={20} className="alert-banner-icon" />
          )}
          <div className="feedback-text">{feedback.text}</div>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Tutup pesan"
            onClick={() => setFeedback(null)}
          >
            <CloseIcon size={16} />
          </button>
        </div>
      )}

      {/* Panel utama: filter + tabel/kartu */}
      <div className="products-surface">
        <div className="products-toolbar">
          <div className="search-field">
            <label htmlFor="product-search" className="sr-only">
              Cari produk
            </label>
            <input
              id="product-search"
              type="search"
              placeholder="Cari nama makanan atau minuman..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="text-input"
            />
          </div>

          <div className="filter-group" role="group" aria-label="Filter kategori">
            <SlidersIcon size={16} className="filter-icon" />
            {CATEGORY_FILTERS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                className={`filter-pill${categoryFilter === tab.value ? ' filter-pill-active' : ''}`}
                onClick={() => setCategoryFilter(tab.value)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="filter-group">
            <label htmlFor="status-filter" className="sr-only">
              Filter status produk
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-input status-select"
            >
              {STATUS_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Status loading / error / empty / data */}
        {loading ? (
          <div className="products-state" role="status">
            <p className="products-state-title">Memuat…</p>
          </div>
        ) : error ? (
          <div className="products-state">
            <div className="alert-banner alert-error" role="alert">
              <AlertCircleIcon size={20} className="alert-banner-icon" />
              <div>
                <p className="alert-banner-title">Gagal memuat data</p>
                <p>{error}</p>
              </div>
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => loadProducts()}>
              Coba Lagi
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="products-state">
            <p className="products-state-title">Belum ada produk</p>
            <p className="products-state-desc">
              Tambahkan menu makanan atau minuman pertama agar bisa digunakan di halaman Kasir.
            </p>
            <button type="button" className="btn btn-primary" onClick={openCreateModal}>
              Tambah Produk Pertama
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="products-state">
            <p className="products-state-title">Tidak ada produk yang cocok</p>
            <p className="products-state-desc">
              Ubah kata kunci pencarian atau filter kategori/status untuk melihat produk lainnya.
            </p>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => {
                setSearch('');
                setCategoryFilter('all');
                setStatusFilter('all');
              }}
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <>
            {/* Tabel Desktop & Tablet (>= 768px) */}
            <div className="products-table-wrap">
              <table className="products-table">
                <thead>
                  <tr>
                    <th scope="col">Produk</th>
                    <th scope="col">Kategori</th>
                    <th scope="col" className="col-num">
                      Harga
                    </th>
                    <th scope="col">Edit Stok Cepat</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="col-actions">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product) => (
                    <tr
                      key={product.id}
                      className={!product.is_active ? 'product-row-inactive' : undefined}
                    >
                      <td>
                        <div className="product-cell">
                          <div className="product-mini-thumb">
                            <ProductThumb
                              src={product.image_url}
                              name={product.name}
                              className="product-mini-img"
                              fallbackClassName="product-mini-fallback"
                            />
                          </div>
                          <span className="product-name-text">{product.name}</span>
                        </div>
                      </td>
                      <td>
                        <span className="pill-tag pill-tag-neutral">
                          {getCategoryLabel(product.category)}
                        </span>
                      </td>
                      <td className="col-num tabular">{formatRupiah(product.price)}</td>
                      <td>{renderStockControl(product)}</td>
                      <td>
                        <div className="status-pills">
                          {product.is_active ? (
                            <span className="pill-tag pill-tag-success">Aktif</span>
                          ) : (
                            <span className="pill-tag pill-tag-neutral">Nonaktif</span>
                          )}
                          {product.is_active && product.stock === 0 && (
                            <span className="pill-tag pill-tag-error">Habis</span>
                          )}
                        </div>
                      </td>
                      <td className="col-actions">
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-quiet btn-sm"
                            onClick={() => openEditModal(product)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className={`btn btn-sm${product.is_active ? ' btn-danger-quiet' : ' btn-secondary'}`}
                            onClick={() => setToggleTarget(product)}
                          >
                            {product.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Kartu HP (< 768px) */}
            <div className="products-mobile-list">
              {filteredProducts.map((product) => (
                <article
                  key={product.id}
                  className={`product-card-mobile${!product.is_active ? ' product-card-inactive' : ''}`}
                >
                  <div className="mobile-card-top">
                    <div className="product-cell">
                      <div className="product-mini-thumb">
                        <ProductThumb
                          src={product.image_url}
                          name={product.name}
                          className="product-mini-img"
                          fallbackClassName="product-mini-fallback"
                        />
                      </div>
                      <div className="mobile-card-title-wrap">
                        <h3 className="mobile-card-name">{product.name}</h3>
                        <span className="mobile-card-meta">
                          {getCategoryLabel(product.category)}
                        </span>
                      </div>
                    </div>
                    <div className="status-pills">
                      {product.is_active ? (
                        <span className="pill-tag pill-tag-success">Aktif</span>
                      ) : (
                        <span className="pill-tag pill-tag-neutral">Nonaktif</span>
                      )}
                      {product.is_active && product.stock === 0 && (
                        <span className="pill-tag pill-tag-error">Habis</span>
                      )}
                    </div>
                  </div>

                  <div className="mobile-card-price-row">
                    <span className="mobile-price-label">Harga jual</span>
                    <span className="mobile-price-value tabular">
                      {formatRupiah(product.price)}
                    </span>
                  </div>

                  <div className="mobile-card-stock">
                    <span className="mobile-price-label">Edit stok cepat</span>
                    {renderStockControl(product)}
                  </div>

                  <div className="mobile-card-actions">
                    <button
                      type="button"
                      className="btn btn-quiet"
                      onClick={() => openEditModal(product)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className={`btn${product.is_active ? ' btn-danger-quiet' : ' btn-secondary'}`}
                      onClick={() => setToggleTarget(product)}
                    >
                      {product.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Modal Tambah / Edit Produk */}
      <ProductFormModal
        open={formOpen}
        mode={formMode}
        initialProduct={editingProduct}
        saving={formSaving}
        submitError={formError}
        onClose={() => {
          if (!formSaving) setFormOpen(false);
        }}
        onSubmit={handleFormSubmit}
      />

      {/* Modal Konfirmasi Nonaktifkan / Aktifkan */}
      {toggleTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="toggle-modal-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !toggling) {
              setToggleTarget(null);
            }
          }}
        >
          <div className="modal-panel">
            <div className="modal-header">
              <h2 id="toggle-modal-title" className="modal-title">
                {toggleTarget.is_active ? 'Nonaktifkan Produk?' : 'Aktifkan Kembali Produk?'}
              </h2>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Tutup dialog"
                disabled={toggling}
                onClick={() => setToggleTarget(null)}
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <div className="alert-banner alert-warning">
              <AlertTriangleIcon size={20} className="alert-banner-icon" />
              <div>
                <p className="alert-banner-title">{toggleTarget.name}</p>
                <p>
                  {toggleTarget.is_active
                    ? 'Produk akan disembunyikan dari layar Kasir, tetapi seluruh riwayat transaksi lama tetap tersimpan aman.'
                    : 'Produk akan kembali tampil di layar Kasir selama stok lebih dari 0.'}
                </p>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-quiet"
                disabled={toggling}
                onClick={() => setToggleTarget(null)}
              >
                Batal
              </button>
              <button
                type="button"
                className={`btn${toggleTarget.is_active ? ' btn-danger-quiet' : ' btn-primary'}`}
                disabled={toggling}
                onClick={handleConfirmToggleActive}
              >
                {toggling
                  ? 'Memproses...'
                  : toggleTarget.is_active
                    ? 'Ya, Nonaktifkan'
                    : 'Ya, Aktifkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
