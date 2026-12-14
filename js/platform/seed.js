// Browser only: the seed comes from the page address, for example ?seed=1234.

// Accepts 0-65535 in decimal. Anything else gives the fallback.
export function seedFromQuery(query, fallback) {
  const text = new URLSearchParams(query).get('seed');
  if (text === null || !/^\d{1,5}$/.test(text)) return fallback;
  const value = Number(text);
  return value <= 0xffff ? value : fallback;
}
