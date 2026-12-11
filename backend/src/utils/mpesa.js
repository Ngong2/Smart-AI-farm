function normalizePhone(value) {
  if (typeof value !== 'string') return null;
  const match = value.trim().replace(/[\s()-]/g, '').match(/^(?:\+?254|0)?([17]\d{8})$/);
  return match ? '254' + match[1] : null;
}

module.exports = { normalizePhone };
