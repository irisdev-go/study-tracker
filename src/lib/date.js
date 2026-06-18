export function dateKey(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function addDays(key, days) {
  const date = new Date(key + 'T00:00:00');
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

export function formatDate(key) {
  return new Intl.DateTimeFormat('zh-CN', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date(key + 'T00:00:00'));
}

export function formatShortDay(key) {
  return new Intl.DateTimeFormat('zh-CN', {
    weekday: 'short',
    month: 'numeric',
    day: 'numeric',
  }).format(new Date(key + 'T00:00:00'));
}

export function startOfWeek(key) {
  const date = new Date(key + 'T00:00:00');
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  return dateKey(date);
}
