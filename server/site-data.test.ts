import { describe, expect, it } from "vitest";
import defaultData from "../shared/data.json";
import { resolveMediaImageUrls, siteDataSchema } from "../shared/site-data";

describe("site media image compatibility", () => {
  it("adds empty image arrays when parsing legacy content", () => {
    const parsed = siteDataSchema.parse(defaultData);
    expect(parsed.about.imageUrls).toEqual([]);
    expect(parsed.facilities.every(item => Array.isArray(item.imageUrls))).toBe(true);
    expect(parsed.teachers.every(item => Array.isArray(item.imageUrls))).toBe(true);
    expect(parsed.certificates.every(item => Array.isArray(item.imageUrls))).toBe(true);
    expect(parsed.events.every(item => Array.isArray(item.imageUrls))).toBe(true);
  });

  it("keeps legacy imageUrl values visible when no image array exists", () => {
    expect(resolveMediaImageUrls({ imageUrl: "/manus-storage/legacy-photo.jpg" })).toEqual([
      "/manus-storage/legacy-photo.jpg",
    ]);
    expect(resolveMediaImageUrls({ imageUrl: "/legacy.jpg", imageUrls: [] })).toEqual([
      "/legacy.jpg",
    ]);
  });

  it("prefers the ordered multiple-image collection and removes duplicates or empty values", () => {
    expect(resolveMediaImageUrls({
      imageUrl: "/legacy.jpg",
      imageUrls: ["/first.jpg", "", "/second.jpg", "/first.jpg", "  "],
    })).toEqual(["/first.jpg", "/second.jpg"]);
  });
});
