export const formatMoney = (cents, currency = 'SGD') =>
  new Intl.NumberFormat('en-SG', { style: 'currency', currency }).format((cents || 0) / 100);

export const formatDate = (yyyyMmDd) =>
  new Date(`${yyyyMmDd}T00:00:00`).toLocaleDateString('en-SG', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });

export const formatDateTime = (iso) =>
  new Date(iso).toLocaleString('en-SG', { dateStyle: 'medium', timeStyle: 'short' });

export const formatTime = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

export const formatBytes = (bytes) =>
  bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** Local date as YYYY-MM-DD, optionally shifted by N days. */
export const localDate = (addDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + addDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
