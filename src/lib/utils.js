export function clamp(value, min, max) { return Math.min(max, Math.max(min, value)); }
export function formatDate(value, options = { month: 'short', day: 'numeric', year: 'numeric' }) { return value ? new Intl.DateTimeFormat(undefined, options).format(new Date(value)) : ''; }
export function inputDate(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
export function monthLabel(date) { return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }); }
export function makeSvgDataUri(svg) { return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; }
