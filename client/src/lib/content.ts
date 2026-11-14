const loremIpsumPrefix = /^lorem ipsum dolor sit amet(?:, consectetur adipiscing elit)?\.\s*/i;
const placeholderValues = new Set([
  "ism familiya",
  "telefon raqamini kiriting",
  "elektron pochtani kiriting",
  "sertifikat ma'lumotini kiriting",
  "yutuqlar haqida qisqa ma'lumot",
  "tadbir tafsilotlari tez orada kiritiladi",
  "sana keyin kiritiladi",
  "sana kiritiladi",
  "20xx",
]);

export function cleanSiteCopy(value: string): string {
  return value.replace(loremIpsumPrefix, "").trim();
}

export function isPlaceholderContent(value: string): boolean {
  const normalized = value
    .trim()
    .toLocaleLowerCase("uz")
    .replace(/[‘’ʻ]/g, "'")
    .replace(/[—–]/g, "-");

  return placeholderValues.has(normalized)
    || /^o'quvchi ismi(?:\s+\d+)?$/.test(normalized)
    || /^tadbir\s+\d+$/.test(normalized)
    || /^pop tumani, namangan viloyati\s*-\s*aniq manzilni kiriting$/.test(normalized);
}
