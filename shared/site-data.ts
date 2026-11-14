import { z } from "zod";

const text = z.string().max(12_000);
const url = z.string().max(2_048);
const imageList = z.array(url).max(40).default(() => []);
export const CERTIFICATE_SUBJECTS = ["Matematika", "Ingliz tili", "Tarix", "Ona tili"] as const;

const certificatePlaceholders = [
  { id: "certificate-math-1", subject: "Matematika", student: "O‘quvchi ismi 01", title: "Matematika sertifikati", result: "Sertifikat darajasi yoki ball", year: "20XX", imageUrl: "", imageUrls: [] },
  { id: "certificate-math-2", subject: "Matematika", student: "O‘quvchi ismi 02", title: "Matematika sertifikati", result: "Sertifikat darajasi yoki ball", year: "20XX", imageUrl: "", imageUrls: [] },
  { id: "certificate-english-1", subject: "Ingliz tili", student: "O‘quvchi ismi 01", title: "Ingliz tili sertifikati", result: "Sertifikat darajasi yoki ball", year: "20XX", imageUrl: "", imageUrls: [] },
  { id: "certificate-english-2", subject: "Ingliz tili", student: "O‘quvchi ismi 02", title: "Ingliz tili sertifikati", result: "Sertifikat darajasi yoki ball", year: "20XX", imageUrl: "", imageUrls: [] },
  { id: "certificate-history-1", subject: "Tarix", student: "O‘quvchi ismi 01", title: "Tarix fanidan sertifikat", result: "Sertifikat darajasi yoki ball", year: "20XX", imageUrl: "", imageUrls: [] },
  { id: "certificate-history-2", subject: "Tarix", student: "O‘quvchi ismi 02", title: "Tarix fanidan sertifikat", result: "Sertifikat darajasi yoki ball", year: "20XX", imageUrl: "", imageUrls: [] },
  { id: "certificate-language-1", subject: "Ona tili", student: "O‘quvchi ismi 01", title: "Ona tili sertifikati", result: "Sertifikat darajasi yoki ball", year: "20XX", imageUrl: "", imageUrls: [] },
  { id: "certificate-language-2", subject: "Ona tili", student: "O‘quvchi ismi 02", title: "Ona tili sertifikati", result: "Sertifikat darajasi yoki ball", year: "20XX", imageUrl: "", imageUrls: [] },
] as const;

export const siteDataSchema = z.object({
  schoolName: z.string().min(1).max(200),
  tagline: z.string().max(500),
  heroTitle: z.string().min(1).max(400),
  heroDescription: text,
  heroVideoUrl: url,
  logoUrl: url,
  about: z.object({
    eyebrow: z.string().max(120),
    title: z.string().max(300),
    history: text,
    direction: text,
    imageUrl: url.default(""),
    imageUrls: imageList,
    advantages: z.array(z.string().max(500)).max(30),
  }),
  facilities: z.array(z.object({
    id: z.string().min(1).max(80),
    title: z.string().min(1).max(200),
    description: text,
    icon: z.string().max(80),
    imageUrl: url,
    imageUrls: imageList,
  })).max(80),
  teachers: z.array(z.object({
    id: z.string().min(1).max(80),
    name: z.string().min(1).max(200),
    subject: z.string().max(200),
    certificates: text,
    achievement: text,
    imageUrl: url,
    imageUrls: imageList,
  })),
  achievements: z.array(z.object({
    id: z.string().min(1).max(80),
    student: z.string().max(200),
    category: z.string().max(200),
    award: text,
    year: z.string().max(40),
    imageUrl: url,
  })).max(200),
  certificates: z.array(z.object({
    id: z.string().min(1).max(80),
    subject: z.enum(CERTIFICATE_SUBJECTS),
    student: z.string().min(1).max(200),
    title: z.string().min(1).max(200),
    result: text,
    year: z.string().max(40),
    imageUrl: url,
    imageUrls: imageList,
  })).default(() => certificatePlaceholders.map(item => ({ ...item, imageUrls: [...item.imageUrls] }))),
  events: z.array(z.object({
    id: z.string().min(1).max(80),
    title: z.string().min(1).max(200),
    date: z.string().max(120),
    description: text,
    imageUrl: url,
    imageUrls: imageList,
  })).max(200).default([]),
  gallery: z.array(z.object({
    id: z.string().min(1).max(80),
    title: z.string().max(200),
    imageUrl: url,
  })).max(200),
  contact: z.object({
    phone: z.string().max(100),
    email: z.string().max(320),
    telegram: url,
    facebook: url.default(""),
    instagram: url.default(""),
    address: text,
    mapUrl: url,
  }),
}).strict();

export type SiteData = z.infer<typeof siteDataSchema>;

export function resolveMediaImageUrls(media: { imageUrl?: string | null; imageUrls?: readonly string[] | null }): string[] {
  const currentImages = Array.isArray(media.imageUrls)
    ? [...new Set(media.imageUrls.map(value => value.trim()).filter(Boolean))]
    : [];
  if (currentImages.length) return currentImages;
  const legacyImage = media.imageUrl?.trim();
  return legacyImage ? [legacyImage] : [];
}
