// Completion checks are frequent; write paths still parse their own mutable copies.
export function createProgressReader(readItem, parse = JSON.parse) {
  const cache = new Map();
  return (key) => {
    let raw;
    try {
      raw = readItem(key);
    } catch {
      return {};
    }
    const hit = cache.get(key);
    if (hit && hit.raw === raw) return hit.value;
    let value = {};
    try {
      value = raw ? (parse(raw) ?? {}) : {};
    } catch {}
    cache.set(key, { raw, value });
    return value;
  };
}
