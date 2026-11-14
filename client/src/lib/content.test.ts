import { describe, expect, it } from "vitest";
import { cleanSiteCopy, isPlaceholderContent } from "./content";

describe("cleanSiteCopy", () => {
  it("removes common lorem ipsum placeholder prefixes", () => {
    expect(cleanSiteCopy("Lorem ipsum dolor sit amet. Laboratoriya haqida.")).toBe("Laboratoriya haqida.");
    expect(cleanSiteCopy("Lorem ipsum dolor sit amet, consectetur adipiscing elit. Tadbir haqida.")).toBe("Tadbir haqida.");
  });

  it("preserves ordinary site copy", () => {
    expect(cleanSiteCopy("Maktab hayoti haqida ma’lumot.")).toBe("Maktab hayoti haqida ma’lumot.");
  });
});

describe("isPlaceholderContent", () => {
  it("recognizes sample names and missing contact values", () => {
    expect(isPlaceholderContent("Ism Familiya")).toBe(true);
    expect(isPlaceholderContent("O‘quvchi ismi 02")).toBe(true);
    expect(isPlaceholderContent("Telefon raqamini kiriting")).toBe(true);
    expect(isPlaceholderContent("user@example.com")).toBe(false);
  });
});
