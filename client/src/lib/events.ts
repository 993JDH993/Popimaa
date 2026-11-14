type EventContent = {
  title?: string;
  date?: string;
  description?: string;
  imageUrl?: string | null;
  imageUrls?: readonly (string | null | undefined)[] | null;
};

export function filterPlaceholderEvents<T extends EventContent>(events: readonly T[]): T[] {
  return events.filter(event => {
    const hasImage = Boolean(event.imageUrl?.trim() || event.imageUrls?.some(image => image?.trim()));
    const hasPlaceholderTitle = /^tadbir\s+\d+$/i.test(event.title?.trim() ?? "");
    const hasPlaceholderDate = /^sana(?:\s+keyin)?\s+kiritiladi$/i.test(event.date?.trim() ?? "");
    const hasPlaceholderDescription = /tadbir haqidagi ma’lumotni keyin kiriting|tadbir tafsilotlari tez orada kiritiladi/i.test(event.description ?? "");
    return !(hasPlaceholderTitle && hasPlaceholderDate && hasPlaceholderDescription && !hasImage);
  });
}

export function getFeaturedEvents<T extends EventContent & { id: string }>(events: readonly T[], limit = 3): T[] {
  if (!Number.isInteger(limit) || limit <= 0) return [];
  return filterPlaceholderEvents(events).slice(-limit);
}
