const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

export function formatRupiah(amount) {
  const numeric = Number.isFinite(Number(amount)) ? Math.trunc(Number(amount)) : 0;
  return `Rp${rupiahFormatter.format(numeric)}`;
}

// Mengembalikan bilangan bulat >= 0 atau null jika input kosong/desimal/negatif
export function parseNonNegativeInt(raw) {
  const cleaned = String(raw ?? '').trim();
  if (!/^\d+$/.test(cleaned)) {
    return null;
  }
  const value = Number(cleaned);
  if (!Number.isSafeInteger(value) || value < 0) {
    return null;
  }
  return value;
}

export function getCategoryLabel(category) {
  if (category === 'makanan') return 'Makanan';
  if (category === 'minuman') return 'Minuman';
  return category || '-';
}

export function getUnitLabel(unit) {
  if (unit === 'pcs') return 'pcs';
  if (unit === 'porsi') return 'porsi';
  return unit || '-';
}

export function getPaymentMethodLabel(method) {
  if (method === 'qris') return 'QRIS';
  return 'Tunai';
}

export function getPaymentMethodBadge(method) {
  if (method === 'qris') return 'QRIS';
  return 'Tunai / Cash';
}

// Rentang awal s.d. akhir hari ini zona waktu Asia/Jakarta (WIB, UTC+7)
export function getJakartaDayBounds(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = Number(parts.find((p) => p.type === 'year').value);
  const month = Number(parts.find((p) => p.type === 'month').value);
  const day = Number(parts.find((p) => p.type === 'day').value);

  const startUtcMs = Date.UTC(year, month - 1, day, -7, 0, 0, 0);
  const endUtcMs = startUtcMs + 24 * 60 * 60 * 1000;

  return {
    startIso: new Date(startUtcMs).toISOString(),
    endIso: new Date(endUtcMs).toISOString(),
    dateLabel: `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`,
  };
}

export function formatWibTimeOnly(isoString) {
  if (!isoString) return '-';
  try {
    return `${new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(isoString))} WIB`;
  } catch {
    return isoString;
  }
}

export function formatWibDateTime(isoString) {
  if (!isoString) return '-';
  try {
    return `${new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(isoString))} WIB`;
  } catch {
    return isoString;
  }
}

export function getJakartaDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  return {
    year: Number(parts.find((p) => p.type === 'year').value),
    month: Number(parts.find((p) => p.type === 'month').value),
    day: Number(parts.find((p) => p.type === 'day').value),
  };
}

export function getJakartaDateKey(date = new Date()) {
  const { year, month, day } = getJakartaDateParts(date);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function shiftDateKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return getJakartaDateKey(shifted);
}

// Konversi rentang tanggal YYYY-MM-DD (inklusif) di zona waktu WIB ke ISO UTC [startIso, endIso)
export function getJakartaRangeBounds(startDateKey, endDateKey) {
  const [sy, sm, sd] = startDateKey.split('-').map(Number);
  const [ey, em, ed] = endDateKey.split('-').map(Number);

  const startUtcMs = Date.UTC(sy, sm - 1, sd, -7, 0, 0, 0);
  const endUtcMs = Date.UTC(ey, em - 1, ed + 1, -7, 0, 0, 0);

  return {
    startIso: new Date(startUtcMs).toISOString(),
    endIso: new Date(endUtcMs).toISOString(),
  };
}

// Kembalikan hari, tanggal lengkap, dan jam terpisah dalam WIB
export function formatWibBreakdown(isoString) {
  if (!isoString) {
    return {
      dayName: '-',
      dateLong: '-',
      dateShort: '-',
      timeShort: '-',
      fullLabel: '-',
    };
  }

  try {
    const dt = new Date(isoString);
    const dayName = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
    }).format(dt);
    const dateLong = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(dt);
    const dateShort = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(dt);
    const timeShort = `${new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(dt)} WIB`;

    return {
      dayName,
      dateLong,
      dateShort,
      timeShort,
      fullLabel: `${dayName}, ${dateLong} • ${timeShort}`,
    };
  } catch {
    return {
      dayName: '-',
      dateLong: '-',
      dateShort: '-',
      timeShort: '-',
      fullLabel: String(isoString),
    };
  }
}

export function formatDateKeyLabel(dateKey) {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return '-';
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}
