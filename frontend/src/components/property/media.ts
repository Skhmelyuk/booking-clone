// Only the seeded demo photos have this filename. User uploads and interactive renders use the API URL.
const covers = [
  'lviv',
  'kyiv',
  'odesa',
  'bukovel',
  'warsaw',
  'barcelona',
  'podil',
  'levo',
  'arcadia',
  'cottage',
  'oldtown',
  'villa',
];
export function photo(url?: string | null) {
  const match = url?.match(/\/properties\/photos\/prop_(\d+)_(0|2)\.webp$/);
  if (!match) return url;
  const index = Number(match[1]);
  const name = covers[index - 1];
  return name && Number(match[2]) === (index % 2 === 0 ? 2 : 0) ? '/homiq/' + name + '.webp' : url;
}
