import { useEffect, useRef, useState } from 'react';
import {
  AlertCircleIcon,
  CloseIcon,
  ImageIcon,
  UploadIcon,
} from './Icons.jsx';
import { formatRupiah, parseNonNegativeInt } from '../lib/format.js';
import { validateProductImage } from '../lib/productImages.js';
import './ProductFormModal.css';

const DEFAULT_VALUES = {
  name: '',
  category: 'makanan',
  price: '',
  stock: '0',
  unit: 'porsi',
  is_active: true,
};

export default function ProductFormModal({
  open,
  mode,
  initialProduct,
  saving,
  submitError,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(DEFAULT_VALUES);
  const [errors, setErrors] = useState({});
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState('');
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    if (mode === 'edit' && initialProduct) {
      setForm({
        name: initialProduct.name ?? '',
        category: initialProduct.category ?? 'makanan',
        price: String(initialProduct.price ?? 0),
        stock: String(initialProduct.stock ?? 0),
        unit: initialProduct.unit ?? 'porsi',
        is_active: Boolean(initialProduct.is_active),
      });
    } else {
      setForm(DEFAULT_VALUES);
    }
    setErrors({});
    setSelectedFile(null);
    setRemoveExistingImage(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [open, mode, initialProduct]);

  useEffect(() => {
    if (!selectedFile) {
      setFilePreviewUrl('');
      return undefined;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setFilePreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  useEffect(() => {
    if (!open) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const isEdit = mode === 'edit';
  const parsedPricePreview = parseNonNegativeInt(form.price);
  const existingImageUrl = !removeExistingImage ? initialProduct?.image_url || '' : '';
  const activePreviewUrl = filePreviewUrl || existingImageUrl;

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] || null;
    if (!file) return;

    const validationError = validateProductImage(file);
    if (validationError) {
      setErrors((prev) => ({ ...prev, image: validationError }));
      event.target.value = '';
      return;
    }

    setSelectedFile(file);
    setRemoveExistingImage(false);
    setErrors((prev) => ({ ...prev, image: undefined }));
  };

  const handleRemoveImage = () => {
    setSelectedFile(null);
    setRemoveExistingImage(true);
    setErrors((prev) => ({ ...prev, image: undefined }));
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors = {};
    const trimmedName = form.name.trim();

    if (!trimmedName) {
      nextErrors.name = 'Nama produk wajib diisi.';
    } else if (trimmedName.length < 2) {
      nextErrors.name = 'Nama produk minimal 2 karakter.';
    }

    if (!['makanan', 'minuman'].includes(form.category)) {
      nextErrors.category = 'Pilih kategori makanan atau minuman.';
    }

    const price = parseNonNegativeInt(form.price);
    if (price === null) {
      nextErrors.price = 'Harga wajib rupiah bulat (bilangan bulat 0 atau lebih, tanpa desimal).';
    }

    const stock = parseNonNegativeInt(form.stock);
    if (stock === null) {
      nextErrors.stock = 'Stok wajib bilangan bulat 0 atau lebih.';
    }

    if (!['pcs', 'porsi'].includes(form.unit)) {
      nextErrors.unit = 'Pilih satuan pcs atau porsi.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    onSubmit({
      name: trimmedName,
      category: form.category,
      price,
      stock,
      unit: form.unit,
      is_active: Boolean(form.is_active),
      imageFile: selectedFile,
      removeImage: removeExistingImage,
    });
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) {
          onClose();
        }
      }}
    >
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="product-modal-title" className="modal-title">
            {isEdit ? 'Edit Produk' : 'Tambah Produk'}
          </h2>
          <button
            type="button"
            className="modal-close-btn"
            aria-label="Tutup dialog"
            disabled={saving}
            onClick={onClose}
          >
            <CloseIcon size={20} />
          </button>
        </div>

        {submitError && (
          <div className="alert-banner alert-error" role="alert">
            <AlertCircleIcon size={20} className="alert-banner-icon" />
            <div>
              <p className="alert-banner-title">Gagal menyimpan produk</p>
              <p>{submitError}</p>
            </div>
          </div>
        )}

        <form className="product-form" onSubmit={handleSubmit} noValidate>
          {/* Area Upload Foto Produk */}
          <div className="field-group">
            <span className="field-label">Foto produk (opsional)</span>
            <div className="product-photo-field">
              <div className="product-photo-preview">
                {activePreviewUrl ? (
                  <img
                    src={activePreviewUrl}
                    alt={`Pratinjau foto ${form.name || 'produk'}`}
                    className="product-photo-img"
                  />
                ) : (
                  <div className="product-photo-placeholder" aria-hidden="true">
                    <ImageIcon size={28} />
                    <span>Belum ada foto</span>
                  </div>
                )}
              </div>

              <div className="product-photo-actions">
                <input
                  ref={fileInputRef}
                  id="product-image-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={saving}
                  onChange={handleFileChange}
                  className="sr-only"
                />
                <label
                  htmlFor="product-image-input"
                  className={`btn btn-secondary product-photo-btn${saving ? ' is-disabled' : ''}`}
                >
                  <UploadIcon size={16} />
                  <span>{activePreviewUrl ? 'Ganti Foto' : 'Pilih Foto'}</span>
                </label>

                {activePreviewUrl && (
                  <button
                    type="button"
                    className="btn btn-danger-quiet"
                    disabled={saving}
                    onClick={handleRemoveImage}
                  >
                    Hapus Foto
                  </button>
                )}

                <p className="field-helper">
                  Format JPG, PNG, atau WebP • Maksimal 5 MB.
                  {selectedFile ? ` File dipilih: ${selectedFile.name}` : ''}
                </p>
              </div>
            </div>
            {errors.image && (
              <p className="field-error" role="alert">
                <AlertCircleIcon size={14} />
                <span>{errors.image}</span>
              </p>
            )}
          </div>

          <div className="field-group">
            <label htmlFor="product-name" className="field-label">
              Nama produk
            </label>
            <input
              id="product-name"
              type="text"
              placeholder="Contoh: Nasi Goreng Spesial"
              value={form.name}
              disabled={saving}
              onChange={(e) => updateField('name', e.target.value)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'product-name-error' : undefined}
              className={`text-input${errors.name ? ' text-input-error' : ''}`}
            />
            {errors.name && (
              <p id="product-name-error" className="field-error" role="alert">
                <AlertCircleIcon size={14} />
                <span>{errors.name}</span>
              </p>
            )}
          </div>

          <div className="product-form-grid">
            <div className="field-group">
              <label htmlFor="product-category" className="field-label">
                Kategori
              </label>
              <select
                id="product-category"
                value={form.category}
                disabled={saving}
                onChange={(e) => updateField('category', e.target.value)}
                aria-invalid={Boolean(errors.category)}
                className={`text-input${errors.category ? ' text-input-error' : ''}`}
              >
                <option value="makanan">Makanan</option>
                <option value="minuman">Minuman</option>
              </select>
              {errors.category && (
                <p className="field-error" role="alert">
                  <AlertCircleIcon size={14} />
                  <span>{errors.category}</span>
                </p>
              )}
            </div>

            <div className="field-group">
              <label htmlFor="product-unit" className="field-label">
                Satuan
              </label>
              <select
                id="product-unit"
                value={form.unit}
                disabled={saving}
                onChange={(e) => updateField('unit', e.target.value)}
                aria-invalid={Boolean(errors.unit)}
                className={`text-input${errors.unit ? ' text-input-error' : ''}`}
              >
                <option value="porsi">porsi</option>
                <option value="pcs">pcs</option>
              </select>
              {errors.unit && (
                <p className="field-error" role="alert">
                  <AlertCircleIcon size={14} />
                  <span>{errors.unit}</span>
                </p>
              )}
            </div>
          </div>

          <div className="product-form-grid">
            <div className="field-group">
              <label htmlFor="product-price" className="field-label">
                Harga jual (Rp bulat)
              </label>
              <input
                id="product-price"
                type="text"
                inputMode="numeric"
                placeholder="15000"
                value={form.price}
                disabled={saving}
                onChange={(e) => updateField('price', e.target.value)}
                aria-invalid={Boolean(errors.price)}
                aria-describedby={errors.price ? 'product-price-error' : 'product-price-helper'}
                className={`text-input tabular${errors.price ? ' text-input-error' : ''}`}
              />
              {errors.price ? (
                <p id="product-price-error" className="field-error" role="alert">
                  <AlertCircleIcon size={14} />
                  <span>{errors.price}</span>
                </p>
              ) : (
                <p id="product-price-helper" className="field-helper tabular">
                  Tampilan: {parsedPricePreview !== null ? formatRupiah(parsedPricePreview) : 'Rp0'}
                </p>
              )}
            </div>

            <div className="field-group">
              <label htmlFor="product-stock" className="field-label">
                Stok awal ({form.unit})
              </label>
              <input
                id="product-stock"
                type="text"
                inputMode="numeric"
                placeholder="20"
                value={form.stock}
                disabled={saving}
                onChange={(e) => updateField('stock', e.target.value)}
                aria-invalid={Boolean(errors.stock)}
                aria-describedby={errors.stock ? 'product-stock-error' : undefined}
                className={`text-input tabular${errors.stock ? ' text-input-error' : ''}`}
              />
              {errors.stock && (
                <p id="product-stock-error" className="field-error" role="alert">
                  <AlertCircleIcon size={14} />
                  <span>{errors.stock}</span>
                </p>
              )}
            </div>
          </div>

          <div className="product-status-toggle">
            <label htmlFor="product-active" className="product-checkbox-label">
              <input
                id="product-active"
                type="checkbox"
                checked={form.is_active}
                disabled={saving}
                onChange={(e) => updateField('is_active', e.target.checked)}
                className="product-checkbox"
              />
              <span>Produk aktif (tampil di layar Kasir)</span>
            </label>
            <p className="field-helper">
              Produk yang dinonaktifkan tidak dihapus agar riwayat transaksi lama tetap aman.
            </p>
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-quiet"
              disabled={saving}
              onClick={onClose}
            >
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Produk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
