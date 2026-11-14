import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent, type ReactNode } from "react";
import {
  ArrowDown, ArrowRight, Award, BookOpen, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight,
  Facebook, FlaskConical, Globe2, GraduationCap, Instagram, Mail, MapPin,
  Menu, Monitor, Moon, Phone, Send, ShieldCheck, Sun, Trophy, Users, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { getFeaturedEvents } from "@/lib/events";
import { cleanSiteCopy, isPlaceholderContent } from "@/lib/content";
import { trpc } from "@/lib/trpc";
import { useTheme } from "@/contexts/ThemeContext";
import { useEffects } from "@/hooks/useEffects";
import PhotoRotator from "@/components/PhotoRotator";
import defaultData from "@shared/data.json";
import { CERTIFICATE_SUBJECTS, resolveMediaImageUrls, type SiteData } from "@shared/site-data";

const navItems = [
  { label: "Maktab haqida", href: "#about" },
  { label: "Infratuzilma", href: "#facilities" },
  { label: "O‘qituvchilar", href: "#teachers" },
  { label: "Sertifikatlar", href: "#certificates" },
  { label: "Tadbirlar", href: "#events" },
  { label: "Galereya", href: "#gallery" },
  { label: "Aloqa", href: "#contact" },
];

const facilityIcons: Record<string, LucideIcon> = {
  "flask-conical": FlaskConical,
  monitor: Monitor,
  "book-open": BookOpen,
  trophy: Trophy,
};

function safeExternalUrl(value?: string) {
  if (!value) return "";
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
  } catch {
    return "";
  }
}

function SchoolMark({ imageUrl, compact = false, onOpenImage }: { imageUrl?: string; compact?: boolean; onOpenImage?: (src: string, alt: string) => void }) {
  if (imageUrl) {
    const className = compact ? "school-mark school-mark--compact" : "school-mark";
    if (onOpenImage) return <button className={`${className} school-mark--button`} type="button" aria-label="Maktab emblemasini kattalashtirib ko‘rish" aria-haspopup="dialog" onClick={event => { event.currentTarget.focus({ preventScroll: true }); onOpenImage(imageUrl, "Maktab emblemasi"); }}><img className="school-mark-image" src={imageUrl} alt="" /></button>;
    return <img className={className} src={imageUrl} alt="Maktab emblemasi" />;
  }
  return (
    <span className={compact ? "school-mark school-mark--compact" : "school-mark"} aria-label="Maktab emblemasi">
      <span className="school-mark__inner"><GraduationCap aria-hidden="true" /><b>PM</b></span>
    </span>
  );
}

function ThemeEffectsControls() {
  const { theme, toggleTheme } = useTheme();
  const { effectsEnabled, toggleEffects } = useEffects();
  return (
    <div className="header-controls" aria-label="Ko‘rinish sozlamalari">
      <button className="utility-button" type="button" onClick={toggleTheme} aria-label={theme === "light" ? "Tungi rejimga o‘tish" : "Kunduzgi rejimga o‘tish"} title={theme === "light" ? "Tungi rejim" : "Kunduzgi rejim"}>
        {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
      </button>
      <button className={`utility-button effects-button ${effectsEnabled ? "" : "is-off"}`} type="button" onClick={toggleEffects} aria-pressed={!effectsEnabled} title={effectsEnabled ? "Animatsiyalarni o‘chirish" : "Animatsiyalarni yoqish"}>
        <span className="effects-indicator" />
        <span className="effects-label">FX {effectsEnabled ? "yoqilgan" : "o‘chirilgan"}</span>
      </button>
    </div>
  );
}

type GalleryEntry = { item: SiteData["gallery"][number]; index: number };

function makeGalleryRows(gallery: SiteData["gallery"]): GalleryEntry[][] {
  const entries = gallery.map((item, index) => ({ item, index }));
  if (!entries.length) return [[], []];
  // Keep each moving strip longer than the widest supported viewport so its
  // duplicated half always covers the screen while the marquee is in motion.
  const targetPerRow = Math.max(6, Math.ceil(entries.length / 2));

  return [0, 1].map(rowIndex => {
    const row = entries.filter(entry => entry.index % 2 === rowIndex);
    for (let offset = 0; row.length < targetPerRow; offset += 1) {
      const candidate = entries[(rowIndex + offset) % entries.length];
      if (candidate) row.push(candidate);
    }
    return row;
  });
}

function GalleryTile({ entry, duplicate = false, onOpen }: {
  entry: GalleryEntry;
  duplicate?: boolean;
  onOpen: (src: string, alt: string) => void;
}) {
  const className = "gallery-tile";
  const image = entry.item.imageUrl
    ? <img className="gallery-tile-image" src={entry.item.imageUrl} alt={entry.item.title} loading="lazy" />
    : <div className="gallery-tile-placeholder" role="img" aria-label={`${entry.item.title}: rasm keyin qo‘shiladi`} />;

  if (duplicate) return <div className={className} aria-hidden="true">{image}</div>;

  return (
    <button
      type="button"
      className={className}
      onClick={event => { if (!entry.item.imageUrl) return; event.currentTarget.focus({ preventScroll: true }); onOpen(entry.item.imageUrl, entry.item.title); }}
      aria-label={`${entry.item.title}. Bosilganda galereya pauza qiladi${entry.item.imageUrl ? " va rasm kattalashadi" : ". Rasm keyin qo‘shiladi"}`}
    >
      {image}
    </button>
  );
}

function GalleryMarqueeRow({ entries, rowIndex, paused, onOpen }: {
  entries: GalleryEntry[];
  rowIndex: number;
  paused: boolean;
  onOpen: (src: string, alt: string) => void;
}) {
  if (!entries.length) return null;

  return (
    <div className={`gallery-marquee-row gallery-marquee-row--${rowIndex}${paused ? " is-paused" : ""}`} role="group" aria-label={`Fotogalereyaning ${rowIndex + 1}-qatori`} aria-roledescription="carousel">
      <div className={`gallery-marquee-track${rowIndex === 1 ? " gallery-marquee-track--reverse" : ""}`}>
        {[0, 1].map(copy => (
          <div className="gallery-marquee-group" key={copy} aria-hidden={copy === 1}>
            {entries.map((entry, tileIndex) => <GalleryTile key={`${entry.item.id}-${entry.index}-${tileIndex}-${copy}`} entry={entry} duplicate={copy === 1} onOpen={onOpen} />)}
          </div>
        ))}
      </div>
    </div>
  );
}

function EventCard({ item, onOpenImage }: { item: SiteData["events"][number]; onOpenImage: (src: string, alt: string) => void }) {
  return (
    <article className="event-card">
      <div className="event-card-photo">
        <PhotoRotator images={resolveMediaImageUrls(item)} label={item.title} onOpen={onOpenImage} />
      </div>
      <div className="event-card-body">
        <span className="event-card-date"><CalendarDays size={14} aria-hidden="true" />{item.date || "Sana kiritiladi"}</span>
        <h3>{item.title}</h3>
        <p>{cleanSiteCopy(item.description)}</p>
      </div>
    </article>
  );
}

function CertificateDocument({ images, label, autoPlay, onOpen }: { images: string[]; label: string; autoPlay: boolean; onOpen: (src: string, alt: string) => void }) {
  const [aspectRatio, setAspectRatio] = useState(1.8);
  return (
    <div className="certificate-document" style={{ aspectRatio }}>
      <PhotoRotator images={images} label={label} className="certificate-photo-rotator" fit="contain" autoPlay={autoPlay} onOpen={onOpen} onImageDimensions={(width, height) => setAspectRatio(width / height)} />
    </div>
  );
}

function CertificateCarousel({ certificates, effectsEnabled, onOpenImage }: { certificates: SiteData["certificates"]; effectsEnabled: boolean; onOpenImage: (src: string, alt: string) => void }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [cardWidth, setCardWidth] = useState(286);
  const [visibleCards, setVisibleCards] = useState(() => typeof window !== "undefined" && window.innerWidth > 1200 ? 3 : 2);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const groupRefs = useRef<Array<HTMLDivElement | null>>([]);
  const dragRef = useRef<{ pointerId: number; lastX: number; startX: number; captureTarget: HTMLElement } | null>(null);
  const suppressClickRef = useRef(false);
  const loopResetTimer = useRef<number | null>(null);
  const subject = CERTIFICATE_SUBJECTS[activeIndex];
  const activeCertificates = certificates.filter(item => item.subject === subject);
  const isLooping = activeCertificates.length > visibleCards;
  const centerCopy = isLooping ? 1 : 0;
  const copyCount = isLooping ? 3 : 1;

  useLayoutEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport) return;
    const updateCardWidth = () => {
      const visibleCount = window.innerWidth > 1200 ? 3 : 2;
      setVisibleCards(visibleCount);
      setCardWidth((viewport.clientWidth - 14 * (visibleCount - 1)) / visibleCount);
    };
    updateCardWidth();
    const observer = new ResizeObserver(updateCardWidth);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [activeIndex, activeCertificates.length]);

  useEffect(() => {
    const viewport = scrollRef.current;
    const middle = groupRefs.current[centerCopy];
    if (!viewport || !middle) return;
    if (loopResetTimer.current !== null) window.clearTimeout(loopResetTimer.current);
    const frame = window.requestAnimationFrame(() => {
      viewport.scrollLeft += middle.getBoundingClientRect().left - viewport.getBoundingClientRect().left;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [activeIndex, activeCertificates.length, cardWidth, visibleCards, isLooping]);

  useEffect(() => () => {
    if (loopResetTimer.current !== null) window.clearTimeout(loopResetTimer.current);
  }, []);

  useEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport || !isLooping) return;
    const recenter = () => {
      if (loopResetTimer.current !== null) {
        window.clearTimeout(loopResetTimer.current);
        loopResetTimer.current = null;
      }
      const groupWidth = groupRefs.current[0]?.getBoundingClientRect().width ?? 0;
      if (groupWidth <= 0) return;
      const lowerEdge = groupWidth * 0.25;
      const upperEdge = groupWidth * 1.75;
      if (viewport.scrollLeft < lowerEdge) viewport.scrollLeft += groupWidth;
      else if (viewport.scrollLeft > upperEdge) viewport.scrollLeft -= groupWidth;
    };
    const supportsScrollEnd = "onscrollend" in viewport;
    const handleScroll = () => {
      if (supportsScrollEnd) return;
      if (loopResetTimer.current !== null) window.clearTimeout(loopResetTimer.current);
      loopResetTimer.current = window.setTimeout(recenter, 500);
    };
    viewport.addEventListener("scroll", handleScroll, { passive: true });
    if (supportsScrollEnd) viewport.addEventListener("scrollend", recenter);
    return () => {
      viewport.removeEventListener("scroll", handleScroll);
      if (supportsScrollEnd) viewport.removeEventListener("scrollend", recenter);
      if (loopResetTimer.current !== null) {
        window.clearTimeout(loopResetTimer.current);
        loopResetTimer.current = null;
      }
    };
  }, [activeIndex, activeCertificates.length, cardWidth, isLooping]);

  const moveOneCard = (direction: -1 | 1) => {
    const viewport = scrollRef.current;
    const group = groupRefs.current[centerCopy];
    const card = group?.querySelector<HTMLElement>(".certificate-card");
    if (!isLooping || !viewport || !group || !card) return;
    const gap = Number.parseFloat(window.getComputedStyle(group).columnGap) || 0;
    const reducedMotion = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    viewport.scrollBy({ left: direction * (card.getBoundingClientRect().width + gap), behavior: effectsEnabled && !reducedMotion ? "smooth" : "auto" });
  };

  const handleKeyboardNavigation = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    moveOneCard(event.key === "ArrowRight" ? 1 : -1);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const imageButton = (event.target as HTMLElement).closest(".photo-rotator-trigger") as HTMLElement | null;
    const captureTarget = imageButton ?? event.currentTarget;
    dragRef.current = { pointerId: event.pointerId, lastX: event.clientX, startX: event.clientX, captureTarget };
    captureTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const delta = event.clientX - drag.lastX;
    if (Math.abs(delta) < 1) return;
    if (Math.abs(event.clientX - drag.startX) > 6) suppressClickRef.current = true;
    event.currentTarget.classList.add("is-dragging");
    event.currentTarget.scrollLeft -= delta;
    drag.lastX = event.clientX;
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag?.pointerId !== event.pointerId) return;
    dragRef.current = null;
    event.currentTarget.classList.remove("is-dragging");
    if (drag.captureTarget.hasPointerCapture(event.pointerId)) drag.captureTarget.releasePointerCapture(event.pointerId);
    if (suppressClickRef.current) window.setTimeout(() => { suppressClickRef.current = false; }, 0);
  };

  return (
    <div className="certificate-rotator" role="region" aria-roledescription="carousel" aria-label="Fanlar bo‘yicha o‘quvchi sertifikatlari">
      <div className="certificate-subject-picker" role="group" aria-label="Sertifikat fanini tanlash">
        {CERTIFICATE_SUBJECTS.map((item, index) => <button key={item} type="button" className="certificate-subject-button" aria-pressed={index === activeIndex} aria-controls="certificate-panel" onClick={() => setActiveIndex(index)}>{item}</button>)}
      </div>
      <section className="certificate-panel" id="certificate-panel" key={subject} aria-label={`${subject} sertifikatlari`}>
        <div className="certificate-panel-heading"><div><span>Tanlangan fan</span><h3>{subject}</h3></div><span className="certificate-panel-count">{String(activeIndex + 1).padStart(2, "0")} / 04</span></div>
        {activeCertificates.length ? <>
          <div className="certificate-carousel-tools"><span aria-live="polite">{activeCertificates.length} ta sertifikat</span>{isLooping && <div>
            <button type="button" aria-label="Oldingi sertifikat" aria-controls="certificate-carousel" onClick={() => moveOneCard(-1)}><ChevronLeft size={17} aria-hidden="true" /></button>
            <button type="button" aria-label="Keyingi sertifikat" aria-controls="certificate-carousel" onClick={() => moveOneCard(1)}><ChevronRight size={17} aria-hidden="true" /></button>
          </div>}</div>
          <div ref={scrollRef} className={`certificate-carousel${isLooping ? "" : " is-static"}`} id="certificate-carousel" role="group" aria-label={isLooping ? `${subject} sertifikatlari; chapga yoki o‘ngga surish uchun strelka tugmalaridan foydalaning` : `${subject} sertifikatlari`} tabIndex={isLooping ? 0 : -1} onKeyDown={isLooping ? handleKeyboardNavigation : undefined} onPointerDown={isLooping ? handlePointerDown : undefined} onPointerMove={isLooping ? handlePointerMove : undefined} onPointerUp={isLooping ? handlePointerEnd : undefined} onPointerCancel={isLooping ? handlePointerEnd : undefined}>
            <div className="certificate-carousel-track">
              {Array.from({ length: copyCount }, (_, copy) => <div className="certificate-carousel-group" key={`copy-${copy}`} aria-hidden={copy !== centerCopy} inert={copy !== centerCopy} ref={element => { groupRefs.current[copy] = element; }}>
                {activeCertificates.map(item => <article className="certificate-card" style={{ flexBasis: `${cardWidth}px` }} key={`${copy}-${item.id}`}>
                  <CertificateDocument images={resolveMediaImageUrls(item)} label={`${item.student} — ${item.title}`} autoPlay={copy === centerCopy} onOpen={(src, alt) => {
                      if (suppressClickRef.current) { suppressClickRef.current = false; return; }
                      onOpenImage(src, alt);
                    }} />
                  <div className="certificate-info"><span className="certificate-title">{item.title}</span><h4>{item.student}</h4><p>{item.result}</p><span className="certificate-year">{item.year}</span></div>
                </article>)}
              </div>)}
            </div>
          </div>
        </> : <div className="certificate-empty">{subject} bo‘yicha sertifikatlar admin paneldan qo‘shilganda shu yerda ko‘rinadi.</div>}
      </section>
      <p className="certificate-swipe-note">{isLooping ? "Avtomatik aylanish o‘chirilgan. Sertifikatlarni chapga yoki o‘ngga suring; yangi sertifikatlarni admin paneldan qo‘shish mumkin." : "Mavjud sertifikatlarning barchasi ko‘rsatilmoqda. Yangi sertifikatlarni admin paneldan qo‘shish mumkin."}</p>
    </div>
  );
}

function CardCarousel<T>({ items, className, label, renderItem }: {
  items: readonly T[];
  className: string;
  label: string;
  renderItem: (item: T, index: number, duplicate: boolean) => ReactNode;
}) {
  const { effectsEnabled } = useEffects();
  const copyCount = items.length > 1 ? Math.min(5, Math.max(3, 2 * Math.ceil(3 / items.length) + 1)) : 1;
  const centerCopy = Math.floor(copyCount / 2);
  const centerPosition = centerCopy * items.length;
  const [positionIndex, setPositionIndex] = useState(centerPosition);
  const [stepSize, setStepSize] = useState(0);
  const [transitionEnabled, setTransitionEnabled] = useState(true);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [pointerInside, setPointerInside] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const trackRef = useRef<HTMLDivElement | null>(null);
  const isStatic = !effectsEnabled || prefersReducedMotion || items.length < 2;
  const isPaused = pointerInside || focusInside;
  const currentIndex = items.length
    ? ((positionIndex - centerPosition) % items.length + items.length) % items.length
    : 0;

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener?.("change", updatePreference);
    return () => preference.removeEventListener?.("change", updatePreference);
  }, []);

  useLayoutEffect(() => {
    setPositionIndex(centerPosition);
    setIsTransitioning(false);
    setTransitionEnabled(false);
  }, [centerPosition]);

  useLayoutEffect(() => {
    if (transitionEnabled) return;
    const frame = window.requestAnimationFrame(() => setTransitionEnabled(true));
    return () => window.cancelAnimationFrame(frame);
  }, [transitionEnabled]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (isStatic || !track) {
      setStepSize(0);
      return;
    }
    const measureStep = () => {
      const first = track.children[0] as HTMLElement | undefined;
      const second = track.children[1] as HTMLElement | undefined;
      if (first && second) setStepSize(second.offsetLeft - first.offsetLeft);
    };
    measureStep();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measureStep);
      return () => window.removeEventListener("resize", measureStep);
    }
    const observer = new ResizeObserver(measureStep);
    observer.observe(track);
    Array.from(track.children).slice(0, 2).forEach(child => observer.observe(child));
    return () => observer.disconnect();
  }, [className, copyCount, isStatic, items.length]);

  useEffect(() => {
    if (isStatic || isPaused || isTransitioning || items.length < 2) return;
    const timer = window.setTimeout(() => {
      setIsTransitioning(true);
      setPositionIndex(index => index + 1);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [isPaused, isStatic, isTransitioning, items.length, positionIndex]);

  const move = (direction: -1 | 1) => {
    if (isTransitioning) return;
    setIsTransitioning(true);
    setPositionIndex(index => index + direction);
  };

  return (
    <div
      className={`card-carousel ${className}${isStatic ? " is-static" : ""}`}
      role="region"
      aria-label={label}
      aria-roledescription="carousel"
      onMouseEnter={() => setPointerInside(true)}
      onMouseLeave={() => setPointerInside(false)}
      onFocusCapture={() => setFocusInside(true)}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusInside(false);
      }}
    >
      {!isStatic && items.length > 1 && (
        <div className="card-carousel-controls" aria-label="Karusel boshqaruvi">
          <button type="button" aria-label="Oldingi karta" title="Oldingi karta" disabled={isTransitioning} onClick={() => move(-1)}><ChevronLeft size={18} /></button>
          <span className="card-carousel-count" aria-live="off">{currentIndex + 1} / {items.length}</span>
          <button type="button" aria-label="Keyingi karta" title="Keyingi karta" disabled={isTransitioning} onClick={() => move(1)}><ChevronRight size={18} /></button>
        </div>
      )}
      <div className="card-carousel-viewport">
        <div
          ref={trackRef}
          className="card-carousel-track"
          style={{
            transform: isStatic || !stepSize ? "none" : `translate3d(${-positionIndex * stepSize}px, 0, 0)`,
            transition: isStatic || !transitionEnabled ? "none" : undefined,
          }}
          onTransitionEnd={event => {
            if (event.target !== event.currentTarget || event.propertyName !== "transform" || isStatic) return;
            if (positionIndex < centerPosition || positionIndex >= centerPosition + items.length) {
              const relativeIndex = ((positionIndex - centerPosition) % items.length + items.length) % items.length;
              setTransitionEnabled(false);
              setPositionIndex(centerPosition + relativeIndex);
            }
            setIsTransitioning(false);
          }}
        >
          {Array.from({ length: isStatic ? 1 : copyCount }, (_, copyOffset) => isStatic ? centerCopy : copyOffset).flatMap(copy =>
            items.map((item, index) => (
              <div className="card-carousel-item" key={`${copy}-${index}`} aria-hidden={copy !== centerCopy} inert={copy !== centerCopy}>
                {renderItem(item, index, copy !== centerCopy)}
              </div>
            )),
          )}
        </div>
      </div>
    </div>
  );
}

function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const { effectsEnabled } = useEffects();
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(!effectsEnabled);
  useEffect(() => {
    if (!effectsEnabled) {
      setVisible(true);
      return;
    }
    const node = ref.current;
    if (!node || !("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        observer.disconnect();
      }
    }, { threshold: 0.12 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [effectsEnabled, className]);
  return <div ref={ref} className={`reveal ${visible ? "reveal--visible" : ""} ${className}`}>{children}</div>;
}

function SectionHeading({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <div className="section-heading">
      <span className="eyebrow"><span className="eyebrow-line" />{eyebrow}</span>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  );
}

function Header({ site, onOpenImage }: { site: SiteData; onOpenImage: (src: string, alt: string) => void }) {
  const [open, setOpen] = useState(false);
  const [isAtTop, setIsAtTop] = useState(true);
  const close = () => setOpen(false);
  const telegramUrl = safeExternalUrl(site.contact.telegram);
  const facebookUrl = safeExternalUrl(site.contact.facebook);
  const instagramUrl = safeExternalUrl(site.contact.instagram);

  useEffect(() => {
    const handleScroll = () => {
      setIsAtTop(window.scrollY <= 2);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header className={`site-header ${isAtTop ? "site-header--top" : "site-header--scrolled"}`}>
      <div className="topbar">
        <div className="topbar-inner">
          <div className="topbar-contact">
            {!isPlaceholderContent(site.contact.phone) && <a className="topbar-link" href={site.contact.phone.startsWith("+") ? `tel:${site.contact.phone.replace(/[^+\d]/g, "")}` : "#contact"}><Phone size={16} /> <span>{site.contact.phone}</span></a>}
            {!isPlaceholderContent(site.contact.email) && <a className="topbar-link topbar-email" href={site.contact.email.includes("@") ? `mailto:${site.contact.email}` : "#contact"}><Mail size={16} /> <span>{site.contact.email}</span></a>}
          </div>
          <div className="topbar-right">
            {telegramUrl && <a className="social-link" href={telegramUrl} target="_blank" rel="noopener noreferrer" aria-label="Telegram"><Send size={17} /></a>}
            {facebookUrl && <a className="social-link" href={facebookUrl} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Facebook size={17} /></a>}
            {instagramUrl && <a className="social-link" href={instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><Instagram size={17} /></a>}
            <ThemeEffectsControls />
          </div>
        </div>
      </div>
      <nav className="main-nav" aria-label="Asosiy navigatsiya">
        <div className="nav-inner">
          <div className="nav-links nav-links--left">
            {navItems.slice(0, 3).map(item => <a key={item.href} href={item.href}>{item.label}<ChevronDown size={13} aria-hidden="true" /></a>)}
          </div>
          <div className="brand-lockup"><SchoolMark imageUrl={site.logoUrl} onOpenImage={onOpenImage} /></div>
          <div className="nav-links nav-links--right">
            {navItems.slice(3).map(item => <a key={item.href} href={item.href}>{item.label}<ChevronDown size={13} aria-hidden="true" /></a>)}
          </div>
          <button className="mobile-menu-toggle" type="button" aria-label={open ? "Menyuni yopish" : "Menyuni ochish"} aria-expanded={open} onClick={() => setOpen(value => !value)}>
            {open ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
        {open && <div className="mobile-menu">{navItems.map(item => <a key={item.href} href={item.href} onClick={close}>{item.label}<ArrowRight size={16} /></a>)}<a href="/admin" onClick={close}>Admin panel<ShieldCheck size={16} /></a></div>}
      </nav>
    </header>
  );
}

function Hero({ site, onOpenImage, isInert }: { site: SiteData; onOpenImage: (src: string, alt: string) => void; isInert: boolean }) {
  const { effectsEnabled } = useEffects();
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const motionPreference = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const syncPlayback = () => {
      if (effectsEnabled && !motionPreference?.matches) void video.play().catch(() => {});
      else video.pause();
    };
    syncPlayback();
    motionPreference?.addEventListener?.("change", syncPlayback);
    return () => motionPreference?.removeEventListener?.("change", syncPlayback);
  }, [effectsEnabled, site.heroVideoUrl]);

  return (
    <section className="hero" id="top" inert={isInert}>
      {site.heroVideoUrl && <video ref={videoRef} className="hero-video" src={site.heroVideoUrl} autoPlay={effectsEnabled} loop muted playsInline aria-hidden="true" />}
      <div className="hero-overlay" />
      <div className="hero-grain" />
      <Header site={site} onOpenImage={onOpenImage} />
      <div className="hero-content">
        <div className="hero-kicker"><span className="hero-kicker-mark" /><span>{site.tagline}</span></div>
        <h1>{site.heroTitle}</h1>
        <p>{site.heroDescription}</p>
        <div className="hero-actions">
          <a className="button button-primary" href="#about">Maktab haqida <ArrowRight size={19} /></a>
          <a className="button button-ghost" href="#contact">Biz bilan bog‘laning <ArrowDown size={17} /></a>
        </div>
      </div>
      <div className="hero-highlights" aria-label="Maktab qadriyatlari">
        <article className="highlight-card highlight-card--navy"><Globe2 /><div><span>01</span><strong>Bilim sari</strong><small>Imkoniyatlarni kashf eting</small></div></article>
        <article className="highlight-card highlight-card--blue"><BookOpen /><div><span>02</span><strong>Izlanish ruhi</strong><small>O‘rganish va kashfiyot</small></div></article>
        <article className="highlight-card highlight-card--slate"><ShieldCheck /><div><span>03</span><strong>Yuksak marralar</strong><small>Har bir qadamda rivojlanish</small></div></article>
      </div>
      <a className="scroll-cue" href="#about"><span>Pastga aylantiring</span><ArrowDown size={16} /></a>
    </section>
  );
}

function Home() {
  const contentQuery = trpc.content.read.useQuery(undefined, { retry: 1, staleTime: 30_000 });
  const { effectsEnabled } = useEffects();
  const site = (contentQuery.data ?? defaultData) as SiteData;
  const telegramUrl = safeExternalUrl(site.contact.telegram);
  const mapUrl = safeExternalUrl(site.contact.mapUrl);
  const certificates = site.certificates.filter(certificate => !isPlaceholderContent(certificate.student));
  const [activeImage, setActiveImage] = useState<{ src: string; alt: string } | null>(null);
  const lightboxDialogRef = useRef<HTMLDivElement | null>(null);
  const lightboxCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const lightboxTriggerRef = useRef<HTMLElement | null>(null);
  const galleryRows = makeGalleryRows(site.gallery);
  const featuredEvents = getFeaturedEvents(site.events, 3);

  const openImage = (src: string, alt: string) => {
    const focusedElement = document.activeElement;
    lightboxTriggerRef.current = focusedElement instanceof HTMLElement ? focusedElement : null;
    setActiveImage({ src, alt });
  };

  useEffect(() => {
    document.title = `${site.schoolName} | Rasmiy sayt`;
  }, [site.schoolName]);

  useEffect(() => {
    if (!activeImage) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusFrame = window.requestAnimationFrame(() => lightboxCloseButtonRef.current?.focus());
    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setActiveImage(null);
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = lightboxDialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ));
      if (!focusable.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!dialog.contains(document.activeElement) || (event.shiftKey && document.activeElement === first)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleDialogKeys);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener("keydown", handleDialogKeys);
      document.body.style.overflow = previousOverflow;
      const trigger = lightboxTriggerRef.current;
      lightboxTriggerRef.current = null;
      if (trigger?.isConnected) window.requestAnimationFrame(() => trigger.focus());
    };
  }, [activeImage]);

  return (
    <div className="school-site">
      <Hero site={site} onOpenImage={openImage} isInert={Boolean(activeImage)} />
      <main inert={Boolean(activeImage)}>
        <section className="section section-about" id="about">
          <div className="container">
            <Reveal className="about-grid reveal-about">
              <div className="about-copy">
                <SectionHeading eyebrow={site.about.eyebrow || "Maktab haqida"} title={site.about.title || "Bilim va imkoniyatlar maskani"} />
                <p className="body-copy">{site.about.history}</p>
                <p className="body-copy">{site.about.direction}</p>
                <ul className="advantage-list">{site.about.advantages.map((item, index) => <li key={`${item}-${index}`}><span><Check size={15} /></span>{item}</li>)}</ul>
                <a className="text-link" href="#facilities">Maktab imkoniyatlari <ArrowRight size={17} /></a>
              </div>
              <div className="about-visual">
                <div className="about-image-frame"><PhotoRotator images={resolveMediaImageUrls(site.about)} label="Maktab hayoti" onOpen={openImage} /></div>
                <div className="about-note"><span className="about-note-icon"><GraduationCap size={23} /></span><div><strong>Yagona vatan, yagona xalq bo'lib, yangi hayot va kelajak yaratamiz!</strong><small>{site.schoolName}</small></div></div>
                <span className="about-visual-stamp">POP IXTISOSLASHGAN MAKTABI</span>
              </div>
            </Reveal>
            <div className="value-row">
              <div><span className="value-number">01</span><div><strong>Mustahkam bilim</strong><p>Har bir fan bo‘yicha puxta asos</p></div></div>
              <div><span className="value-number">02</span><div><strong>Amaliy yondashuv</strong><p>Nazariya va tajriba uyg‘unligi</p></div></div>
              <div><span className="value-number">03</span><div><strong>Shaxsiy rivojlanish</strong><p>Iqtidor va qiziqishni qo‘llab-quvvatlash</p></div></div>
            </div>
          </div>
        </section>

        <section className="section section-facilities" id="facilities">
          <div className="container">
            <Reveal className="section-intro-row reveal-facilities">
              <SectionHeading eyebrow="Sharoitlar va infratuzilma" title="O‘rganish uchun qulay muhit" text="Maktabdagi o‘quv sharoitlari va infratuzilma bilan tanishing." />
              <a className="text-link intro-link" href="#contact">Savolingiz bormi? <ArrowRight size={17} /></a>
            </Reveal>
            {site.facilities.length ? <Reveal className="card-carousel-reveal">
              <CardCarousel className="facility-carousel" label="Maktab sharoitlari kartalari" items={site.facilities} renderItem={(item, index, duplicate) => {
                const Icon = facilityIcons[item.icon] || BookOpen;
                return <article key={`${item.id}-${index}`} className="facility-card">
                  <div className="facility-photo"><PhotoRotator images={resolveMediaImageUrls(item)} label={item.title} autoPlay={!duplicate} onOpen={openImage} /><span className="facility-index">{String(index + 1).padStart(2, "0")}</span></div>
                  <div className="facility-body"><span className="facility-icon"><Icon size={21} /></span><h3>{item.title}</h3><p>{cleanSiteCopy(item.description)}</p><a tabIndex={duplicate ? -1 : undefined} href="#contact" aria-label={`${item.title} haqida so‘rash`} className="card-arrow"><ArrowRight size={17} /></a></div>
                </article>;
              }} />
            </Reveal> : <div className="gallery-empty">Infratuzilma ma’lumotlari admin paneldan qo‘shilganda shu yerda ko‘rinadi.</div>}
          </div>
        </section>

        <section className="section section-teachers" id="teachers">
          <div className="container">
            <Reveal className="section-heading section-heading--center reveal-heading">
              <SectionHeading eyebrow="Rahbariyat va o‘qituvchilar" title="Bilim ulashuvchi ustozlar" text="Maktab jamoasi, fanlar va ustozlar haqidagi ma’lumotlar." />
            </Reveal>
            {site.teachers.length ? <Reveal className="card-carousel-reveal">
              <CardCarousel className="teacher-carousel" label="Rahbariyat va o‘qituvchilar kartalari" items={site.teachers} renderItem={(teacher, index, duplicate) => <article key={`${teacher.id}-${index}`} className="teacher-card" tabIndex={duplicate ? -1 : 0}>
                <div className="teacher-photo"><PhotoRotator images={resolveMediaImageUrls(teacher)} label={teacher.name} autoPlay={!duplicate} onOpen={openImage} /><span className="teacher-number">{String(index + 1).padStart(2, "0")}</span></div>
                <div className="teacher-info"><span className="teacher-subject">{teacher.subject}</span><h3>{teacher.name}</h3>{!isPlaceholderContent(teacher.certificates) && <p>{teacher.certificates}</p>}{!isPlaceholderContent(teacher.achievement) && <div className="teacher-achievement"><Award size={15} />{teacher.achievement}</div>}</div>
              </article>} />
            </Reveal> : <div className="gallery-empty">O‘qituvchilar admin paneldan qo‘shilganda shu yerda ko‘rinadi.</div>}
          </div>
        </section>

        <section className="certificate-band" id="certificates">
          <div className="container certificate-container">
            <div className="certificate-heading"><span className="eyebrow eyebrow-light"><span className="eyebrow-line" />O‘quvchi sertifikatlari</span><h2>Bilim va izlanishning yorqin natijalari</h2><p>Matematika, Ingliz tili, Tarix va Ona tili yo‘nalishlarida o‘quvchilar erishgan natijalar hamda sertifikatlar.</p><a href="#contact" className="button button-light">Maktab bilan bog‘lanish <ArrowRight size={18} /></a></div>
            <CertificateCarousel certificates={certificates} effectsEnabled={effectsEnabled} onOpenImage={openImage} />
          </div>
        </section>

        <section className="events-section" id="events">
          <div className="container">
            <Reveal className="section-heading section-heading--center reveal-heading">
              <SectionHeading eyebrow="Tadbirlar" title="Maktabdagi tadbirlar" text="Maktab hayotidagi tadbirlar va yangiliklar." />
            </Reveal>
            {featuredEvents.length ? (
              <>
                <div className="events-grid">
                  {featuredEvents.map(item => <Reveal key={item.id} className="event-card-reveal"><EventCard item={item} onOpenImage={openImage} /></Reveal>)}
                </div>
                <div className="events-more">
                  <a className="button button-secondary" href="/events">Batafsil...</a>
                </div>
              </>
            ) : <div className="events-empty">Tadbirlar haqidagi ma’lumot admin panelda qo‘shilganda shu yerda ko‘rinadi.</div>}
          </div>
        </section>

        <section className="section section-gallery" id="gallery">
          <div className="container">
            <Reveal className="section-intro-row reveal-gallery">
              <SectionHeading eyebrow="Fotogalereya" title="Maktab hayotidan lavhalar" text="Rasmni bossangiz kattalashtirib ko‘rasiz; oynani yopgach karusel davom etadi." />
              <div className="gallery-meta">
                <span className="gallery-count"><span>{String(site.gallery.length).padStart(2, "0")}</span> ta lavha</span>
              </div>
            </Reveal>
            {site.gallery.length ? (
              <div className="gallery-marquees" role="region" aria-label="Ikki qatorli fotogalereya">
                {galleryRows.map((entries, rowIndex) => <GalleryMarqueeRow key={`gallery-row-${rowIndex}`} entries={entries} rowIndex={rowIndex} paused={Boolean(activeImage)} onOpen={(src, alt) => openImage(src, alt)} />)}
              </div>
            ) : <div className="gallery-empty">Fotogalereya rasmlari admin paneldan qo‘shilganda shu yerda ko‘rinadi.</div>}
          </div>
        </section>

        <section className="contact-section" id="contact">
          <div className="container contact-layout">
            <div className="contact-copy">
              <span className="eyebrow"><span className="eyebrow-line" />Aloqa va manzil</span>
              <h2>Biz bilan bog‘laning</h2>
              <p>Savol va takliflaringiz bo‘lsa, maktab bilan bog‘laning.</p>
              <div className="contact-items">
                {!isPlaceholderContent(site.contact.phone) && <a href={site.contact.phone.startsWith("+") ? `tel:${site.contact.phone.replace(/[^+\d]/g, "")}` : "#contact"}><span className="contact-icon"><Phone size={19} /></span><span><small>Telefon</small><strong>{site.contact.phone}</strong></span><ArrowRight size={16} /></a>}
                {!isPlaceholderContent(site.contact.email) && <a href={site.contact.email.includes("@") ? `mailto:${site.contact.email}` : "#contact"}><span className="contact-icon"><Mail size={19} /></span><span><small>Elektron pochta</small><strong>{site.contact.email}</strong></span><ArrowRight size={16} /></a>}
                {telegramUrl ? <a href={telegramUrl} target="_blank" rel="noopener noreferrer"><span className="contact-icon"><Send size={19} /></span><span><small>Telegram</small><strong>{site.contact.telegram}</strong></span><ArrowRight size={16} /></a> : <div className="contact-address"><span className="contact-icon"><Send size={19} /></span><span><small>Telegram</small><strong>Havola keyin qo‘shiladi</strong></span></div>}
                {!isPlaceholderContent(site.contact.address) && <div className="contact-address"><span className="contact-icon"><MapPin size={19} /></span><span><small>Manzil</small><strong>{site.contact.address}</strong></span></div>}
              </div>
            </div>
            <div className="map-card">
              {mapUrl ? <iframe src={mapUrl} title="Maktab joylashuvi xaritasi" loading="lazy" referrerPolicy="no-referrer-when-downgrade" /> : <div className="map-placeholder"><div className="map-grid" /><span className="map-pin"><MapPin size={25} /></span><strong>Xarita shu yerda ko‘rsatiladi</strong><p>Aniq manzil yoki xarita havolasini admin panelda kiriting.</p><a href="/admin" className="text-link">Manzilni qo‘shish <ArrowRight size={16} /></a></div>}
              {!isPlaceholderContent(site.contact.address) && <div className="map-address"><MapPin size={16} /><span>{site.contact.address}</span></div>}
            </div>
          </div>
        </section>
      </main>
      <footer className="site-footer" inert={Boolean(activeImage)}>
          <div className="container footer-inner">
          <div className="footer-brand"><SchoolMark compact imageUrl={site.logoUrl} onOpenImage={openImage} /><a href="#top" className="footer-brand-copy"><strong>{site.schoolName}</strong><small>{site.tagline}</small></a></div>
          <span className="footer-copy"><span>© {new Date().getFullYear()} {site.schoolName}. Barcha huquqlar himoyalangan.</span><br /><span>Sayt JDH tomonidan yaratilgan, aloqa uchun: <a href="https://t.me/jdhsupra" target="_blank" rel="noopener noreferrer">@jdhsupra</a></span></span>
          <div className="footer-links"><a href="#about">Maktab haqida</a><a href="#contact">Aloqa</a><a href="/admin" aria-label="Admin panelga kirish"><ShieldCheck size={16} /><span>Admin</span></a></div>
        </div>
      </footer>
      {activeImage && (
        <div ref={lightboxDialogRef} className="lightbox" role="dialog" aria-modal="true" aria-label={`Kattalashtirilgan rasm: ${activeImage.alt}`} tabIndex={-1} onClick={() => setActiveImage(null)}>
          <button ref={lightboxCloseButtonRef} type="button" aria-label="Yopish" onClick={() => setActiveImage(null)}><X size={22} /></button>
          <img src={activeImage.src} alt={activeImage.alt} onClick={event => event.stopPropagation()} />
        </div>
      )}
    </div>
  );
}

export default Home;
