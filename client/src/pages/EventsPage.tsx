import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarDays, X } from "lucide-react";
import PhotoRotator from "@/components/PhotoRotator";
import { cleanSiteCopy } from "@/lib/content";
import { filterPlaceholderEvents } from "@/lib/events";
import { trpc } from "@/lib/trpc";
import defaultData from "@shared/data.json";
import { resolveMediaImageUrls, type SiteData } from "@shared/site-data";

function EventDetailCard({ item, onOpenImage }: { item: SiteData["events"][number]; onOpenImage: (src: string, alt: string) => void }) {
  return (
    <article className="event-page-card">
      <div className="event-page-card-photo">
        <PhotoRotator images={resolveMediaImageUrls(item)} label={item.title} onOpen={onOpenImage} autoPlay={false} />
      </div>
      <div className="event-page-card-body">
        <span className="event-card-date"><CalendarDays size={14} aria-hidden="true" />{item.date || "Sana kiritiladi"}</span>
        <h3>{item.title}</h3>
        <p>{cleanSiteCopy(item.description)}</p>
      </div>
    </article>
  );
}

export default function EventsPage() {
  const contentQuery = trpc.content.read.useQuery(undefined, { retry: 1, staleTime: 30_000 });
  const site = (contentQuery.data ?? defaultData) as SiteData;
  const events = filterPlaceholderEvents(site.events);
  const [activeImage, setActiveImage] = useState<{ src: string; alt: string } | null>(null);
  const lightboxRef = useRef<HTMLDivElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const openImage = (src: string, alt: string) => {
    const focusedElement = document.activeElement;
    triggerRef.current = focusedElement instanceof HTMLElement ? focusedElement : null;
    setActiveImage({ src, alt });
  };

  useEffect(() => {
    if (!activeImage) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusFrame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setActiveImage(null);
        return;
      }
      if (event.key !== "Tab") return;
      const dialog = lightboxRef.current;
      if (!dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex=\"-1\"])") );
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
      const trigger = triggerRef.current;
      triggerRef.current = null;
      if (trigger?.isConnected) window.requestAnimationFrame(() => trigger.focus());
    };
  }, [activeImage]);

  return (
    <div className="events-page">
      <header className="events-page-header">
        <div className="container events-page-shell">
          <a className="button button-secondary button-back" href="/">
            <ArrowLeft size={16} /> Asosiy sahifa
          </a>
        </div>
      </header>

      <main className="events-page-main">
        <div className="container">
          <div className="events-page-heading">
            <span className="eyebrow"><span className="eyebrow-line" />Tadbirlar</span>
            <h1>Maktabdagi tadbirlar</h1>
            <p>Maktabda bo‘lib o‘tgan va quyida davom etayotgan faoliyatlar, tanlovlar, sport va ta’lim tadbirlari hammasi shu sahifada jamlangan.</p>
          </div>

          {events.length ? (
            <div className="events-page-grid">
              {events.map(item => (
                <EventDetailCard key={item.id} item={item} onOpenImage={openImage} />
              ))}
            </div>
          ) : (
            <div className="events-empty">Tadbirlar haqidagi ma’lumot admin panelda qo‘shilganda shu yerda ko‘rinadi.</div>
          )}
        </div>
      </main>

      {activeImage && (
        <div ref={lightboxRef} className="lightbox" role="dialog" aria-modal="true" aria-label={`Kattalashtirilgan rasm: ${activeImage.alt}`} tabIndex={-1} onClick={() => setActiveImage(null)}>
          <button ref={closeButtonRef} type="button" aria-label="Yopish" onClick={() => setActiveImage(null)}><X size={22} /></button>
          <img src={activeImage.src} alt={activeImage.alt} onClick={event => event.stopPropagation()} />
        </div>
      )}
    </div>
  );
}
