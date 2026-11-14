import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  Award, BookOpen, CalendarDays, Check, ChevronLeft, FileImage, FlaskConical, Globe2,
  Image, LayoutDashboard, LogOut, Mail, MapPin, Monitor, Phone, Plus,
  Save, Send, ShieldCheck, Trash2, Upload, Users, Video,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { COOKIE_NAME } from "@/const";
import { useTheme } from "@/contexts/ThemeContext";
import { useEffects } from "@/hooks/useEffects";
import { trpc } from "@/lib/trpc";
import defaultData from "@shared/data.json";
import { CERTIFICATE_SUBJECTS, siteDataSchema, type SiteData } from "@shared/site-data";

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  hint?: string;
  wide?: boolean;
  placeholder?: string;
  id?: string;
  required?: boolean;
  insertTab?: boolean;
};

function formatValidationIssue(issue: { path: PropertyKey[]; code?: string }) {
  const path = issue.path;
  const root = String(path[0] ?? "");
  const field = typeof path[2] === "string" ? path[2] : typeof path[1] === "string" ? path[1] : "";
  const labels: Record<string, string> = {
    "certificates.student": "O‘quvchi ismi",
    "certificates.title": "Sertifikat nomi",
    "teachers.name": "Ustoz ism-familiyasi",
    "facilities.title": "Sharoit nomi",
    "events.title": "Tadbir nomi",
    schoolName: "Maktab nomi",
    heroTitle: "Hero sarlavhasi",
  };
  const label = labels[`${root}.${field}`] ?? labels[root];
  if (!label) return "Majburiy maydonlarni tekshirib, qayta saqlang.";
  const position = root === "certificates" && typeof path[1] === "number" ? `${path[1] + 1}-sertifikat uchun ` : "";
  const action = issue.code === "too_small" ? "to‘ldiring" : issue.code === "too_big" ? "qisqartiring" : "tekshiring";
  return `${position}${label} maydonini ${action}.`;
}

function readableSaveError(message: string) {
  try {
    const parsed: unknown = JSON.parse(message);
    if (Array.isArray(parsed) && parsed[0] && typeof parsed[0] === "object") {
      const issue = parsed[0] as { path?: unknown; code?: unknown };
      if (Array.isArray(issue.path) && issue.path.every(part => typeof part === "string" || typeof part === "number")) {
        return formatValidationIssue({ path: issue.path, code: typeof issue.code === "string" ? issue.code : undefined });
      }
    }
  } catch {}
  return message || "Saqlash amalga oshmadi. Ma’lumotlarni tekshirib, qayta urinib ko‘ring.";
}

function TextField({ label, value, onChange, multiline = false, hint, wide = false, placeholder, id, required = false, insertTab = false }: TextFieldProps) {
  return (
    <label className={`admin-field ${wide ? "admin-field--wide" : ""}`}>
      <span>{label}{required && <span aria-hidden="true"> *</span>}</span>
      {multiline ? <textarea id={id} required={required} aria-required={required || undefined} value={value ?? ""} placeholder={placeholder} onChange={event => onChange(event.target.value)} onKeyDown={event => {
        if (!insertTab || event.key !== "Tab" || event.shiftKey) return;
        event.preventDefault();
        const textarea = event.currentTarget;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        onChange(`${textarea.value.slice(0, start)}\t${textarea.value.slice(end)}`);
        requestAnimationFrame(() => textarea.setSelectionRange(start + 1, start + 1));
      }} /> : <input id={id} required={required} aria-required={required || undefined} value={value ?? ""} placeholder={placeholder} onChange={event => onChange(event.target.value)} />}
      {hint && <small className="admin-hint">{hint}</small>}
    </label>
  );
}

const imageMimeTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const maxImagesPerSlot = 40;

async function uploadMediaFile(file: File, kind: "image" | "video" = "image") {
  const allowedTypes = kind === "video" ? ["video/mp4", "video/webm"] : imageMimeTypes;
  const maxSize = kind === "video" ? 80 * 1024 * 1024 : 15 * 1024 * 1024;
  if (!allowedTypes.includes(file.type)) throw new Error(kind === "video" ? "Faqat MP4 yoki WebM video yuklang." : "Faqat JPG, PNG, WebP yoki GIF rasm yuklang.");
  if (file.size > maxSize) throw new Error(kind === "video" ? "Video hajmi 80 MB dan oshmasin." : "Rasm hajmi 15 MB dan oshmasin.");

  const headers: Record<string, string> = {
    "Content-Type": "application/octet-stream",
    "X-Upload-Content-Type": file.type,
  };
  try {
    const storedCookie = sessionStorage.getItem("manus-cookie");
    const prefix = `${COOKIE_NAME}=`;
    const token = storedCookie?.split(";").find(part => part.trim().startsWith(prefix))?.trim().slice(prefix.length);
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {}

  const response = await fetch("/api/media/upload", {
    method: "PUT",
    credentials: "include",
    headers,
    body: file,
  });
  const result = await response.json().catch(() => null) as { url?: unknown; error?: unknown } | null;
  if (!response.ok) {
    const message = result && typeof result.error === "string" ? result.error : `Yuklash amalga oshmadi (${response.status}).`;
    throw new Error(message);
  }
  const uploadedUrl = result && typeof result.url === "string" ? result.url : "";
  if (!uploadedUrl) throw new Error("Server media manzilini qaytarmadi. Qayta urinib ko‘ring.");
  return uploadedUrl;
}

function getEditableImageUrls(item: { imageUrl?: string | null; imageUrls?: readonly string[] | null }) {
  return item.imageUrls?.length ? [...item.imageUrls] : item.imageUrl ? [item.imageUrl] : [];
}

function uploadErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "Yuklashda xatolik yuz berdi";
  return message === "Failed to fetch" ? "Yuklash serveriga ulanib bo‘lmadi. Internet aloqasini tekshirib, qayta urinib ko‘ring." : message;
}

function MediaField({
  label,
  value,
  onChange,
  kind = "image",
  onUploadingChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  kind?: "image" | "video";
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const handleFile = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    onUploadingChange?.(true);
    try {
      onChange(await uploadMediaFile(file, kind));
      toast.success(kind === "video" ? "Video yuklandi" : "Rasm yuklandi");
    } catch (error) {
      toast.error(uploadErrorMessage(error));
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
    }
  };
  return (
    <div className="admin-field admin-field--wide">
      <span>{label}</span>
      <div className="media-upload-row">
        <input aria-label={`${label} URL manzili`} value={value ?? ""} placeholder="https://… yoki /manus-storage/..." onChange={event => onChange(event.target.value)} />
        <label className="media-upload-label">
          {kind === "video" ? <Video size={15} /> : <Upload size={15} />}
          {uploading ? "Yuklanmoqda…" : "Fayl tanlash"}
          <input type="file" aria-label={`${label} faylini tanlash`} accept={kind === "video" ? "video/mp4,video/webm" : imageMimeTypes.join(",")} disabled={uploading} onChange={event => { void handleFile(event.target.files?.[0]); event.target.value = ""; }} />
        </label>
      </div>
      <small className="admin-hint">{kind === "video" ? "MP4 yoki WebM, 80 MB gacha. Fayl himoyalangan omborga xavfsiz yuboriladi." : "JPG, PNG, WebP yoki GIF, 15 MB gacha. URL kiritish ham mumkin."}</small>
    </div>
  );
}

function ImageCollectionField({ label, values, onChange, onUploadingChange }: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const [progress, setProgress] = useState("");
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (selectedFiles: File[]) => {
    if (!selectedFiles.length) return;
    const remaining = maxImagesPerSlot - values.length;
    if (remaining <= 0) {
      toast.error(`Bu joyga ko‘pi bilan ${maxImagesPerSlot} ta rasm qo‘shish mumkin.`);
      return;
    }
    const files = selectedFiles.slice(0, remaining);
    setUploading(true);
    onUploadingChange?.(true);
    let uploaded = [...values];
    const failures: string[] = [];
    try {
      for (const [index, file] of files.entries()) {
        setProgress(`Yuklanmoqda ${index + 1}/${files.length}…`);
        try {
          uploaded = [...uploaded, await uploadMediaFile(file)];
          onChange(uploaded);
        } catch {
          failures.push(file.name);
        }
      }
      const addedCount = uploaded.length - values.length;
      if (addedCount) toast.success(`${addedCount} ta rasm qo‘shildi`);
      if (failures.length) toast.error(`${failures.length} ta rasm yuklanmadi. Fayl turi yoki hajmini tekshirib, qayta urinib ko‘ring.`);
      if (selectedFiles.length > files.length) toast.info(`Bir maydonda ${maxImagesPerSlot} tagacha rasm saqlanadi.`);
    } finally {
      setUploading(false);
      onUploadingChange?.(false);
      setProgress("");
    }
  };

  return (
    <div className="admin-field admin-field--wide media-collection-field">
      <span>{label}</span>
      {values.length > 0 && <div className="media-collection-list">
        {values.map((value, index) => <div className="media-upload-row media-collection-item" key={`${label}-${index}`}>
          <input aria-label={`${label}, ${index + 1}-rasm URL manzili`} value={value} disabled={uploading} placeholder="https://… yoki /manus-storage/..." onChange={event => onChange(values.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} />
          <button type="button" aria-label={`${index + 1}-rasmni olib tashlash`} title="Rasmni olib tashlash" disabled={uploading} onClick={() => onChange(values.filter((_, itemIndex) => itemIndex !== index))}><Trash2 size={15} /></button>
        </div>)}
      </div>}
      <div className="media-upload-row media-collection-actions">
        <label className="media-upload-label">
          <Image size={15} />{progress || "Bir nechta rasm tanlash"}
          <input type="file" aria-label={`${label}: bir nechta rasm tanlash`} multiple accept={imageMimeTypes.join(",")} disabled={uploading || values.length >= maxImagesPerSlot} onChange={event => { void handleFiles(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
        </label>
        <button className="media-add-url" type="button" disabled={uploading || values.length >= maxImagesPerSlot} onClick={() => onChange([...values, ""])}><Plus size={14} /> URL qo‘shish</button>
      </div>
      <small className="admin-hint">Bir martada ko‘p fayl tanlang yoki URL kiriting. Har bir rasm 15 MB gacha; rasmlar saytda sekin almashinadi. Rasmni ro‘yxatdan olib tashlash uchun o‘ngdagi tugmani bosing.</small>
    </div>
  );
}

const sections = [
  { id: "general", label: "Asosiy ma’lumot", icon: LayoutDashboard },
  { id: "about", label: "Maktab haqida", icon: BookOpen },
  { id: "facilities", label: "Infratuzilma", icon: FlaskConical },
  { id: "teachers", label: "O‘qituvchilar", icon: Users },
  { id: "certificates", label: "Sertifikatlar", icon: Award },
  { id: "events", label: "Tadbirlar", icon: CalendarDays },
  { id: "gallery", label: "Fotogalereya", icon: Image },
  { id: "contact", label: "Aloqa va manzil", icon: MapPin },
] as const;
type SectionId = (typeof sections)[number]["id"];

function Admin() {
  const { user, loading: authLoading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { effectsEnabled, toggleEffects } = useEffects();
  const [section, setSection] = useState<SectionId>("general");
  const [draft, setDraft] = useState<SiteData>(defaultData as SiteData);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [galleryProgress, setGalleryProgress] = useState("");
  const [activeImageUploads, setActiveImageUploads] = useState(0);
  const [loginPassword, setLoginPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginUsername, setLoginUsername] = useState("");
  const content = trpc.content.read.useQuery(undefined, { retry: 1, refetchOnWindowFocus: false });
  const utils = trpc.useUtils();
  const save = trpc.content.save.useMutation({
    onSuccess: async () => {
      await utils.content.read.invalidate();
      toast.success("O‘zgarishlar saqlandi");
    },
    onError: error => toast.error(readableSaveError(error.message)),
  });
  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginBusy(true);
    try {
      const response = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ username: loginUsername, password: loginPassword }) });
      if (!response.ok) throw new Error((await response.json()).error || "Kirish amalga oshmadi.");
      setLoginPassword("");
      await utils.auth.me.invalidate();
      toast.success("Admin panelga kirdingiz");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Kirish amalga oshmadi.");
    } finally { setLoginBusy(false); }
  };
  const contentIsReady = Boolean(content.data) && !content.isLoading && !content.error;
  const hasUnsavedChanges = contentIsReady && JSON.stringify(draft) !== JSON.stringify(content.data);

  useEffect(() => {
    if (content.data) setDraft(content.data as SiteData);
  }, [content.data]);
  useEffect(() => { document.title = "Admin panel | Pop tumani ixtisoslashtirilgan maktabi"; }, []);

  const setRoot = <K extends keyof SiteData>(key: K, value: SiteData[K]) => setDraft(current => ({ ...current, [key]: value }));
  const setAbout = (key: keyof SiteData["about"], value: SiteData["about"][keyof SiteData["about"]]) => setDraft(current => ({ ...current, about: { ...current.about, [key]: value } } as SiteData));
  const updateAboutImages = (images: string[]) => setDraft(current => ({ ...current, about: { ...current.about, imageUrls: images, imageUrl: images.find(image => image.trim()) ?? "" } }));
  const updateFacility = (id: string, key: string, value: string) => setDraft(current => ({ ...current, facilities: current.facilities.map(item => item.id === id ? { ...item, [key]: value } : item) }));
  const updateFacilityImages = (id: string, images: string[]) => setDraft(current => ({ ...current, facilities: current.facilities.map(item => item.id === id ? { ...item, imageUrls: images, imageUrl: images.find(image => image.trim()) ?? "" } : item) }));
  const updateTeacher = (id: string, key: string, value: string) => setDraft(current => ({ ...current, teachers: current.teachers.map(item => item.id === id ? { ...item, [key]: value } : item) }));
  const updateTeacherImages = (id: string, images: string[]) => setDraft(current => ({ ...current, teachers: current.teachers.map(item => item.id === id ? { ...item, imageUrls: images, imageUrl: images.find(image => image.trim()) ?? "" } : item) }));
  const updateCertificate = (id: string, values: Partial<SiteData["certificates"][number]>) => setDraft(current => ({ ...current, certificates: current.certificates.map(item => item.id === id ? { ...item, ...values } : item) }));
  const updateCertificateImages = (id: string, images: string[]) => updateCertificate(id, { imageUrls: images, imageUrl: images.find(image => image.trim()) ?? "" });
  const updateEvent = (id: string, key: string, value: string) => setDraft(current => ({ ...current, events: current.events.map(item => item.id === id ? { ...item, [key]: value } : item) }));
  const updateEventImages = (id: string, images: string[]) => setDraft(current => ({ ...current, events: current.events.map(item => item.id === id ? { ...item, imageUrls: images, imageUrl: images.find(image => image.trim()) ?? "" } : item) }));
  const updateGallery = (id: string, key: string, value: string) => setDraft(current => ({ ...current, gallery: current.gallery.map(item => item.id === id ? { ...item, [key]: value } : item) }));
  const addId = () => crypto.randomUUID();
  const handleGalleryBatchUpload = async (selectedFiles: File[]) => {
    if (!selectedFiles.length) return;
    const remaining = 200 - draft.gallery.length;
    if (remaining <= 0) {
      toast.error("Fotogalereyada ko‘pi bilan 200 ta surat saqlanadi.");
      return;
    }
    const files = selectedFiles.slice(0, remaining);
    setGalleryUploading(true);
    const added: Array<{ id: string; title: string; imageUrl: string }> = [];
    const failures: string[] = [];
    try {
      for (const [index, file] of files.entries()) {
        setGalleryProgress(`Yuklanmoqda ${index + 1}/${files.length}…`);
        try {
          added.push({ id: addId(), title: "", imageUrl: await uploadMediaFile(file) });
        } catch {
          failures.push(file.name);
        }
      }
      if (added.length) {
        setDraft(current => ({ ...current, gallery: [...current.gallery, ...added.map((item, index) => ({ ...item, title: `Surat ${current.gallery.length + index + 1}` }))] }));
        toast.success(`${added.length} ta surat fotogalereyaga qo‘shildi`);
      }
      if (failures.length) toast.error(`${failures.length} ta surat yuklanmadi. Fayl turi yoki hajmini tekshirib, qayta urinib ko‘ring.`);
      if (selectedFiles.length > files.length) toast.info("Fotogalereyada 200 tagacha surat saqlanadi; qolgan fayllar tanlanmadi.");
    } finally {
      setGalleryUploading(false);
      setGalleryProgress("");
    }
  };

  if (authLoading) return <div className="admin-shell"><div className="admin-login-card"><SchoolBrand /><p>Admin panel yuklanmoqda…</p></div></div>;
  if (!user) return (
    <div className="admin-shell">
      <header className="admin-topbar"><SchoolBrand /><div className="admin-top-actions"><Link href="/"><ChevronLeft size={15} /> Saytga qaytish</Link><button type="button" onClick={toggleTheme}>{theme === "light" ? "Tungi rejim" : "Kunduzgi rejim"}</button></div></header>
      <main className="admin-login-card"><SchoolMarkAdmin /><span className="eyebrow"><span className="eyebrow-line" />Himoyalangan bo‘lim</span><h1>Admin panelga kirish</h1><p>Admin login va parolingizni kiriting.</p><form onSubmit={event => void login(event)}><label className="admin-field"><span>Login</span><input autoComplete="username" required value={loginUsername} onChange={event => setLoginUsername(event.target.value)} /></label><label className="admin-field"><span>Parol</span><input type="password" autoComplete="current-password" required value={loginPassword} onChange={event => setLoginPassword(event.target.value)} /></label><button className="button button-primary" type="submit" disabled={loginBusy}>{loginBusy ? "Tekshirilmoqda…" : "Kirish"} <ShieldCheck size={17} /></button></form></main>
    </div>
  );
  if (user.role !== "admin") return (
    <div className="admin-shell">
      <header className="admin-topbar"><SchoolBrand /><div className="admin-top-actions"><Link href="/"><ChevronLeft size={15} /> Saytga qaytish</Link><button type="button" onClick={() => void logout()}><LogOut size={14} /> Chiqish</button></div></header>
      <main className="admin-login-card"><SchoolMarkAdmin /><span className="eyebrow"><span className="eyebrow-line" />Ruxsat yo‘q</span><h1>Admin huquqi talab qilinadi</h1><p>Bu hisob sayt administratori sifatida belgilanmagan. Faqat serverdagi ruxsat ro‘yxatiga kiritilgan hisob o‘zgarishlarni saqlashi mumkin.</p><button className="button button-primary" type="button" onClick={() => void logout()}>Boshqa hisob bilan kirish <LogOut size={16} /></button></main>
    </div>
  );

  if (content.isLoading) return <AdminDataStatus loading />;
  if (content.error || !content.data) return <AdminDataStatus loading={false} onRetry={() => void content.refetch()} />;

  const activeSection = sections.find(item => item.id === section)!;
  const saveChanges = () => {
    if (!contentIsReady || !hasUnsavedChanges) return;
    const validation = siteDataSchema.safeParse(draft);
    if (!validation.success) {
      const issue = validation.error.issues[0];
      if (issue) {
        toast.error(formatValidationIssue(issue));
        const [root, index, field] = issue.path;
        if (root === "certificates" && typeof index === "number" && typeof field === "string") {
          const certificateId = draft.certificates[index]?.id;
          if (certificateId) {
            setSection("certificates");
            window.requestAnimationFrame(() => document.getElementById(`certificate-${certificateId}-${field}`)?.focus());
          }
        }
      }
      return;
    }
    save.mutate(validation.data);
  };

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <SchoolBrand />
        <div className="admin-top-actions">
          <span className="admin-user-pill">{user.name || user.email || "Administrator"}</span>
          <button type="button" onClick={toggleTheme} title="Rang rejimini almashtirish">{theme === "light" ? "Tungi" : "Kunduzgi"}</button>
          <button type="button" onClick={toggleEffects} title={effectsEnabled ? "Animatsiyalarni o‘chirish" : "Animatsiyalarni yoqish"}>{effectsEnabled ? "FX yoqilgan" : "FX o‘chirilgan"}</button>
          <Link href="/"><Globe2 size={15} /> Saytni ko‘rish</Link>
          <button className="save-button" type="button" disabled={save.isPending || galleryUploading || activeImageUploads > 0 || !hasUnsavedChanges} onClick={saveChanges}><Save size={15} />{save.isPending ? "Saqlanmoqda…" : galleryUploading || activeImageUploads > 0 ? "Rasmlar yuklanmoqda…" : hasUnsavedChanges ? "Saqlash" : "Saqlangan"}</button>
          <button type="button" aria-label="Chiqish" title="Chiqish" onClick={() => void logout()}><LogOut size={15} /></button>
        </div>
      </header>
      <div className="admin-layout">
        <aside className="admin-sidebar" aria-label="Admin bo‘limlari">
          <div className="admin-sidebar-label">Sayt tarkibi</div>
          {sections.map(item => { const Icon = item.icon; return <button key={item.id} type="button" className={`admin-tab ${section === item.id ? "active" : ""}`} disabled={galleryUploading || activeImageUploads > 0} onClick={() => setSection(item.id)}><Icon size={16} />{item.label}</button>; })}
        </aside>
        <main className="admin-main">
          <div className="admin-page-title"><div><span className="eyebrow"><span className="eyebrow-line" />Boshqaruv paneli</span><h1>{activeSection.label}</h1><p>Bu yerdagi o‘zgarishlar ommaviy saytga saqlanadi.</p></div></div>
          <div className={`admin-notice ${hasUnsavedChanges ? "admin-notice--dirty" : "admin-notice--saved"}`} role="status"><ShieldCheck size={15} style={{ verticalAlign: "-3px", marginRight: 7 }} />{galleryUploading || activeImageUploads > 0 ? "Rasmlar ketma-ket yuklanmoqda. Yuklash yakunlangach saqlash tugmasi yana faollashadi." : hasUnsavedChanges ? "Saqlanmagan o‘zgarishlar bor. Yuqoridagi yoki pastdagi tugmani bosing." : "Barcha o‘zgarishlar saqlangan. Kontent bazada saqlanadi; media manzillari saytda avtomatik yangilanadi."}</div>
          {save.error && <div className="admin-error" role="alert">Saqlash amalga oshmadi. Ma’lumotlarni tekshirib, qayta urinib ko‘ring.</div>}

          <fieldset className="admin-editor-fieldset" disabled={save.isPending || galleryUploading || activeImageUploads > 0}>
          {section === "general" && <>
            <div className="admin-content-card"><CardHeading title="Maktab va hero" description="Bosh sahifaning asosiy nomi, shiori va banner matnlarini o‘zgartiring." />
              <div className="admin-field-grid">
                <TextField label="Maktab nomi" value={draft.schoolName} onChange={value => setRoot("schoolName", value)} wide />
                <TextField label="Shior" value={draft.tagline} onChange={value => setRoot("tagline", value)} wide />
                <TextField label="Hero sarlavhasi" value={draft.heroTitle} onChange={value => setRoot("heroTitle", value)} wide />
                <TextField label="Hero izohi" value={draft.heroDescription} multiline wide onChange={value => setRoot("heroDescription", value)} />
                <MediaField label="Hero orqa fon videosi" kind="video" value={draft.heroVideoUrl} onChange={value => setRoot("heroVideoUrl", value)} onUploadingChange={uploading => setActiveImageUploads(count => Math.max(0, count + (uploading ? 1 : -1)))} />
                <MediaField label="Maktab emblemasi" value={draft.logoUrl} onChange={value => setRoot("logoUrl", value)} onUploadingChange={uploading => setActiveImageUploads(count => Math.max(0, count + (uploading ? 1 : -1)))} />
              </div>
            </div>
            <div className="admin-content-card"><CardHeading title="Tezkor ko‘rsatmalar" description="Media va ma’lumotlarni keyin shu panelda tahrirlashingiz mumkin." /><p className="body-copy">Hero videosi MP4 yoki WebM bo‘lishi, 80 MB dan oshmasligi kerak. Rasm va video URL’larini ham qo‘lda kiritish mumkin. Videoda autoplay, loop va muted holati saytda avtomatik qo‘llanadi.</p></div>
          </>}

          {section === "about" && <div className="admin-content-card"><CardHeading title="Maktab haqida" description="Tarix, ta’lim yo‘nalishi va ustunliklar." /><div className="admin-field-grid">
            <TextField label="Kichik sarlavha" value={draft.about.eyebrow} onChange={value => setAbout("eyebrow", value)} />
            <TextField label="Bo‘lim sarlavhasi" value={draft.about.title} onChange={value => setAbout("title", value)} />
            <TextField label="Maktab tarixi" value={draft.about.history} multiline wide insertTab onChange={value => setAbout("history", value)} />
            <TextField label="Ta’lim yo‘nalishi" value={draft.about.direction} multiline wide onChange={value => setAbout("direction", value)} />
            <ImageCollectionField label="Maktab haqida bo‘limi rasmlari" values={getEditableImageUrls(draft.about)} onChange={updateAboutImages} onUploadingChange={uploading => setActiveImageUploads(count => Math.max(0, count + (uploading ? 1 : -1)))} />
            <TextField label="Ustunliklar (har birini alohida qatorda yozing)" value={draft.about.advantages.join("\n")} multiline wide onChange={value => setAbout("advantages", value.split("\n").map(item => item.trim()).filter(Boolean))} />
          </div></div>}

          {section === "facilities" && <CollectionCard title="Sharoitlar va infratuzilma" description="Laboratoriya, kompyuter xonasi, kutubxona, sport zali va boshqa imkoniyatlar." count={draft.facilities.length} onAdd={() => setRoot("facilities", [...draft.facilities, { id: addId(), title: "Yangi sharoit", description: "", icon: "book-open", imageUrl: "", imageUrls: [] }])}>
            {draft.facilities.map((item, index) => <div className="admin-item" key={item.id}><ItemHead title={item.title || `Yangi bo‘lim ${index + 1}`} onDelete={() => setRoot("facilities", draft.facilities.filter(row => row.id !== item.id))} /><div className="admin-field-grid">
              <TextField label="Nomi" value={item.title} onChange={value => updateFacility(item.id, "title", value)} />
              <label className="admin-field"><span>Belgisi</span><select value={item.icon} onChange={event => updateFacility(item.id, "icon", event.target.value)}><option value="flask-conical">Laboratoriya</option><option value="monitor">Kompyuter</option><option value="book-open">Kutubxona</option><option value="trophy">Sport / yutuq</option></select></label>
              <TextField label="Tavsif" value={item.description} multiline wide onChange={value => updateFacility(item.id, "description", value)} />
              <ImageCollectionField label="Rasmlar" values={getEditableImageUrls(item)} onChange={images => updateFacilityImages(item.id, images)} onUploadingChange={uploading => setActiveImageUploads(count => Math.max(0, count + (uploading ? 1 : -1)))} />
            </div></div>)}
          </CollectionCard>}

          {section === "teachers" && <CollectionCard title="Rahbariyat va o‘qituvchilar" description="Ustozlarni zarur bo‘lgancha qo‘shing — alohida son cheklovi yo‘q. Har bir karta uchun ism, fan, malaka va bir yoki bir nechta rasm kiriting." count={draft.teachers.length} onAdd={() => setRoot("teachers", [...draft.teachers, { id: addId(), name: "Ism Familiya", subject: "", certificates: "", achievement: "", imageUrl: "", imageUrls: [] }])}>
            {draft.teachers.map((item, index) => <div className="admin-item" key={item.id}><ItemHead title={item.name || `Yangi ustoz ${index + 1}`} onDelete={() => setRoot("teachers", draft.teachers.filter(row => row.id !== item.id))} /><div className="admin-field-grid">
              <TextField label="Ism-familiya" value={item.name} onChange={value => updateTeacher(item.id, "name", value)} />
              <TextField label="Fani / lavozimi" value={item.subject} onChange={value => updateTeacher(item.id, "subject", value)} />
              <TextField label="Sertifikatlari" value={item.certificates} multiline onChange={value => updateTeacher(item.id, "certificates", value)} />
              <TextField label="Yutuqlari" value={item.achievement} multiline onChange={value => updateTeacher(item.id, "achievement", value)} />
              <ImageCollectionField label="Portret rasmlari" values={getEditableImageUrls(item)} onChange={images => updateTeacherImages(item.id, images)} onUploadingChange={uploading => setActiveImageUploads(count => Math.max(0, count + (uploading ? 1 : -1)))} />
            </div></div>)}
          </CollectionCard>}

          {section === "certificates" && <CollectionCard title="O‘quvchi sertifikatlari" description="Istalgancha sertifikat qo‘shing; har birini fan, o‘quvchi, natija va bir yoki bir nechta rasm bilan to‘ldiring. Saytda ular qo‘lda suriladigan cheksiz karuselda ko‘rinadi." count={draft.certificates.length} onAdd={() => setRoot("certificates", [...draft.certificates, { id: addId(), subject: CERTIFICATE_SUBJECTS[0], student: "O‘quvchi ismi", title: "Yangi sertifikat", result: "", year: "20XX", imageUrl: "", imageUrls: [] }])}>
            {draft.certificates.map((item, index) => <div className="admin-item" key={item.id}><ItemHead title={`${item.student || `O‘quvchi ${index + 1}`} · ${item.subject}`} onDelete={() => setRoot("certificates", draft.certificates.filter(row => row.id !== item.id))} /><div className="admin-field-grid">
              <label className="admin-field"><span>Fan bo‘limi</span><select value={item.subject} onChange={event => updateCertificate(item.id, { subject: event.target.value as SiteData["certificates"][number]["subject"] })}>{CERTIFICATE_SUBJECTS.map(subject => <option key={subject} value={subject}>{subject}</option>)}</select></label>
              <TextField id={`certificate-${item.id}-student`} label="O‘quvchi ismi" required value={item.student} onChange={value => updateCertificate(item.id, { student: value })} />
              <TextField id={`certificate-${item.id}-title`} label="Sertifikat nomi" required value={item.title} onChange={value => updateCertificate(item.id, { title: value })} />
              <TextField label="Natija / daraja / ball" value={item.result} multiline onChange={value => updateCertificate(item.id, { result: value })} />
              <TextField label="Yil" value={item.year} onChange={value => updateCertificate(item.id, { year: value })} />
              <ImageCollectionField label="Sertifikat rasmlari" values={getEditableImageUrls(item)} onChange={images => updateCertificateImages(item.id, images)} onUploadingChange={uploading => setActiveImageUploads(count => Math.max(0, count + (uploading ? 1 : -1)))} />
            </div></div>)}
          </CollectionCard>}

          {section === "events" && <CollectionCard title="Tadbirlar" description="Tadbir nomi, sanasi, qisqa izohi va bir yoki bir nechta surati; ma’lumotlar Fotogalereyadan alohida saqlanadi." count={draft.events.length} onAdd={() => setRoot("events", [...draft.events, { id: addId(), title: `Tadbir ${String(draft.events.length + 1).padStart(2, "0")}`, date: "", description: "", imageUrl: "", imageUrls: [] }])}>
            {draft.events.map((item, index) => <div className="admin-item" key={item.id}><ItemHead title={item.title || `Yangi tadbir ${index + 1}`} onDelete={() => setRoot("events", draft.events.filter(row => row.id !== item.id))} /><div className="admin-field-grid">
              <TextField label="Tadbir nomi" value={item.title} onChange={value => updateEvent(item.id, "title", value)} />
              <TextField label="Sana" value={item.date} placeholder="Masalan: 15-sentabr 2026" onChange={value => updateEvent(item.id, "date", value)} />
              <TextField label="Qisqa izoh" value={item.description} multiline wide onChange={value => updateEvent(item.id, "description", value)} />
              <ImageCollectionField label="Tadbir rasmlari" values={getEditableImageUrls(item)} onChange={images => updateEventImages(item.id, images)} onUploadingChange={uploading => setActiveImageUploads(count => Math.max(0, count + (uploading ? 1 : -1)))} />
            </div></div>)}
          </CollectionCard>}

          {section === "gallery" && <CollectionCard title="Fotogalereya" description="Faqat surat yuklang yoki URL kiriting. Bir martada bir nechta fayl tanlasangiz, har biri alohida lavha sifatida qo‘shiladi. Ommaviy saytda rasm ustiga sarlavha yoki yozuv qo‘yilmaydi." count={draft.gallery.length} onAdd={() => setRoot("gallery", [...draft.gallery, { id: addId(), title: `Surat ${draft.gallery.length + 1}`, imageUrl: "" }])}>
            <div className="gallery-batch-upload">
              <div><strong>Ko‘p suratni birdan qo‘shish</strong><small>Bir tanlash oynasida bir nechta rasm belgilang. Har biri galereyaga alohida lavha bo‘lib qo‘shiladi.</small></div>
              <label className="media-upload-label"><Image size={15} />{galleryProgress || "Rasmlar tanlash"}<input type="file" aria-label="Fotogalereyaga bir nechta rasm qo‘shish" multiple accept={imageMimeTypes.join(",")} disabled={galleryUploading || draft.gallery.length >= 200} onChange={event => { void handleGalleryBatchUpload(Array.from(event.target.files ?? [])); event.target.value = ""; }} /></label>
            </div>
            {draft.gallery.map((item, index) => <div className="admin-item" key={item.id}><ItemHead title={`Rasm ${String(index + 1).padStart(2, "0")}`} onDelete={() => setRoot("gallery", draft.gallery.filter(row => row.id !== item.id))} /><div className="admin-field-grid">
              <MediaField label="Foto" value={item.imageUrl} onChange={value => updateGallery(item.id, "imageUrl", value)} onUploadingChange={uploading => setActiveImageUploads(count => Math.max(0, count + (uploading ? 1 : -1)))} />
            </div></div>)}
          </CollectionCard>}

          {section === "contact" && <div className="admin-content-card"><CardHeading title="Aloqa va manzil" description="Haqiqiy telefon, Telegram, manzil va xarita havolasini kiriting." /><div className="admin-field-grid">
            <TextField label="Telefon" value={draft.contact.phone} onChange={value => setDraft(current => ({ ...current, contact: { ...current.contact, phone: value } }))} />
            <TextField label="Elektron pochta" value={draft.contact.email} onChange={value => setDraft(current => ({ ...current, contact: { ...current.contact, email: value } }))} />
            <TextField label="Telegram havolasi" value={draft.contact.telegram} onChange={value => setDraft(current => ({ ...current, contact: { ...current.contact, telegram: value } }))} />
            <TextField label="Facebook sahifasi havolasi" value={draft.contact.facebook} placeholder="https://facebook.com/..." hint="Havola kiritilmaguncha ikonka yashiriladi." onChange={value => setDraft(current => ({ ...current, contact: { ...current.contact, facebook: value } }))} />
            <TextField label="Instagram sahifasi havolasi" value={draft.contact.instagram} placeholder="https://instagram.com/..." hint="Havola kiritilmaguncha ikonka yashiriladi." onChange={value => setDraft(current => ({ ...current, contact: { ...current.contact, instagram: value } }))} />
            <TextField label="Manzil" value={draft.contact.address} multiline onChange={value => setDraft(current => ({ ...current, contact: { ...current.contact, address: value } }))} />
            <TextField label="Xaritaning embed havolasi" value={draft.contact.mapUrl} multiline wide hint="Google Maps → Share → Embed a map ichidagi src havolasini qo‘ying." onChange={value => setDraft(current => ({ ...current, contact: { ...current.contact, mapUrl: value } }))} />
          </div></div>}
          </fieldset>

          <div className="admin-footer-save"><button className="button button-primary" type="button" disabled={save.isPending || galleryUploading || activeImageUploads > 0 || !hasUnsavedChanges} onClick={saveChanges}><Save size={16} />{save.isPending ? "Saqlanmoqda…" : galleryUploading || activeImageUploads > 0 ? "Rasmlar yuklanmoqda…" : hasUnsavedChanges ? "O‘zgarishlarni saqlash" : "Saqlangan"}</button><span>{galleryUploading || activeImageUploads > 0 ? "Yuklash tugagach saqlang." : hasUnsavedChanges ? "O‘zgarishlaringiz hali saytga saqlanmagan." : "Saqlangan o‘zgarishlar ommaviy saytda ko‘rinadi."}</span></div>
        </main>
      </div>
    </div>
  );
}

function SchoolMarkAdmin() {
  return <span className="school-mark"><span className="school-mark__inner"><ShieldCheck size={28} /><b>PM</b></span></span>;
}
function AdminDataStatus({ loading, onRetry }: { loading: boolean; onRetry?: () => void }) {
  return (
    <div className="admin-shell">
      <header className="admin-topbar"><SchoolBrand /><div className="admin-top-actions"><Link href="/"><ChevronLeft size={15} /> Saytga qaytish</Link></div></header>
      <main className="admin-login-card" role={loading ? "status" : "alert"} aria-live="polite">
        <SchoolMarkAdmin />
        <span className="eyebrow"><span className="eyebrow-line" />{loading ? "Ma’lumot yuklanmoqda" : "Ulanish xatosi"}</span>
        <h1>{loading ? "Sayt kontenti yuklanmoqda" : "Ma’lumotlarni yuklab bo‘lmadi"}</h1>
        <p>{loading ? "Maktab ma’lumotlari xavfsiz bazadan olinmoqda." : "Kontent olinmadi, shuning uchun standart ma’lumotlar tasodifan saqlanishining oldini olish uchun tahrirlash vaqtincha bloklandi."}</p>
        {!loading && <button className="button button-primary" type="button" onClick={onRetry}>Qayta urinish</button>}
      </main>
    </div>
  );
}
function SchoolBrand() {
  return <a className="admin-brand" href="/"><SchoolMarkAdmin /><span><strong>Pop tumani ixtisoslashtirilgan maktabi</strong><small>Kontent boshqaruv paneli</small></span></a>;
}
function CardHeading({ title, description }: { title: string; description: string }) {
  return <div className="admin-card-heading"><div><h2>{title}</h2><p>{description}</p></div></div>;
}
function ItemHead({ title, onDelete }: { title: string; onDelete: () => void }) {
  return <div className="admin-item-head"><strong>{title}</strong><div className="admin-item-actions"><button type="button" className="delete-button" onClick={onDelete}><Trash2 size={14} /> O‘chirish</button></div></div>;
}
function CollectionCard({ title, description, count, onAdd, children }: { title: string; description: string; count: number; onAdd: () => void; children: ReactNode }) {
  return <div className="admin-content-card"><CardHeading title={`${title} (${count})`} description={description} /><div className="admin-list">{children}</div><button type="button" className="add-item-button" onClick={onAdd}><Plus size={15} /> Yangi yozuv qo‘shish</button></div>;
}

export default Admin;
