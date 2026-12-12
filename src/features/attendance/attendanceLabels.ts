type Lang = 'ms' | 'en';

const CHECK_LABELS: Record<string, { ms: string; en: string }> = {
  LOCATION_UNAVAILABLE: { ms: 'lokasi GPS tidak tersedia', en: 'GPS location unavailable' },
  OUTSIDE_SUBUH_WINDOW: { ms: 'di luar waktu Subuh', en: 'outside the Subuh window' },
  OUTSIDE_GEOFENCE: { ms: 'jauh dari lokasi masjid', en: 'too far from the mosque' },
  WINDOW_NOT_PROVIDED: { ms: 'waktu Subuh tidak lengkap', en: 'Subuh window not provided' },
  EXACT_DUPLICATE_IMAGE: { ms: 'gambar sama pernah dihantar', en: 'duplicate image' },
  SIMILAR_IMAGE_DETECTED: { ms: 'gambar hampir sama dikesan', en: 'similar image detected' },
  MOSQUE_NOT_VERIFIED: { ms: 'lokasi masjid belum disahkan', en: 'mosque location not yet verified' },
  WINDOW_NOT_VERIFIED: { ms: 'waktu Subuh tidak dapat disahkan', en: 'Subuh window could not be verified' },
  EMPTY_FILE: { ms: 'fail kosong', en: 'empty file' },
  FILE_TOO_LARGE: { ms: 'fail terlalu besar', en: 'file too large' },
  INVALID_IMAGE: { ms: 'gambar tidak sah', en: 'invalid image' },
  BLANK_IMAGE: { ms: 'gambar kosong atau tiada butiran jelas', en: 'blank or unclear image' },
  UNSUPPORTED_FORMAT: { ms: 'format gambar tidak disokong', en: 'unsupported image format' },
};

export function statusLabel(status: string, lang: Lang): string {
  if (status === 'verified') return lang === 'ms' ? 'Disahkan' : 'Verified';
  if (status === 'pending_review') return lang === 'ms' ? 'Menunggu Semakan' : 'Pending Review';
  if (status === 'rejected') return lang === 'ms' ? 'Ditolak' : 'Rejected';
  return status;
}

export function attendanceReason(summary: string, lang: Lang): string {
  if (summary === 'Evidence checks passed') {
    return lang === 'ms' ? 'Semua semakan lulus' : 'All checks passed';
  }
  const pending = summary.match(/^Submitted for review \((.+)\)$/);
  const failed = summary.match(/^Checks did not pass: (.+)$/);
  const codes = pending?.[1] ?? failed?.[1];
  if (!codes) return summary;
  const text = codes
    .split(',')
    .map((code) => CHECK_LABELS[code.trim()]?.[lang] ?? code.trim())
    .join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
