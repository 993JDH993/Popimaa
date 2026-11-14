import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, GraduationCap } from "lucide-react";
import { useEffects } from "@/hooks/useEffects";

type PhotoRotatorProps = {
  images: readonly string[];
  label: string;
  onOpen: (src: string, alt: string) => void;
  className?: string;
  fit?: "cover" | "contain";
  autoPlay?: boolean;
  onImageDimensions?: (width: number, height: number) => void;
};

export default function PhotoRotator({
  images,
  label,
  onOpen,
  className = "",
  fit = "cover",
  autoPlay = true,
  onImageDimensions,
}: PhotoRotatorProps) {
  const { effectsEnabled } = useEffects();
  const imageSignature = images.join("\u0000");
  const uniqueImages = [...new Set(images.map(image => image.trim()).filter(Boolean))];
  const [activeIndex, setActiveIndex] = useState(0);
  const [pointerInside, setPointerInside] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const currentIndex = uniqueImages.length ? activeIndex % uniqueImages.length : 0;
  const currentImage = uniqueImages[currentIndex] ?? "";

  useEffect(() => {
    setActiveIndex(0);
  }, [imageSignature]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setPrefersReducedMotion(preference.matches);
    updatePreference();
    preference.addEventListener?.("change", updatePreference);
    return () => preference.removeEventListener?.("change", updatePreference);
  }, []);

  useEffect(() => {
    if (!autoPlay || !effectsEnabled || prefersReducedMotion || pointerInside || focusInside || uniqueImages.length < 2) return;
    const timer = window.setTimeout(() => setActiveIndex(index => (index + 1) % uniqueImages.length), 6_000);
    return () => window.clearTimeout(timer);
  }, [activeIndex, autoPlay, effectsEnabled, focusInside, imageSignature, pointerInside, prefersReducedMotion, uniqueImages.length]);

  return (
    <div
      className={`photo-rotator photo-rotator--${fit} ${className}`.trim()}
      role="group"
      aria-label={uniqueImages.length > 1 ? `${label}, ${uniqueImages.length} ta rasm` : label}
      onMouseEnter={() => setPointerInside(true)}
      onMouseLeave={() => setPointerInside(false)}
      onFocusCapture={() => setFocusInside(true)}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocusInside(false);
      }}
    >
      {currentImage ? (
        <button
          type="button"
          className="photo-rotator-trigger"
          aria-haspopup="dialog"
          aria-label={`${label}. Rasmni kattalashtirib ko‘rish`}
          onClick={event => {
            event.currentTarget.focus({ preventScroll: true });
            onOpen(currentImage, label);
          }}
        >
          <img key={currentImage} className="photo-rotator-image" src={currentImage} alt={label} loading="lazy" draggable={false} onLoad={event => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            if (naturalWidth > 0 && naturalHeight > 0) onImageDimensions?.(naturalWidth, naturalHeight);
          }} />
        </button>
      ) : (
        <div className="media-placeholder photo-rotator-placeholder" role="img" aria-label={`${label}: rasm keyin qo‘shiladi`}>
          <span className="placeholder-monogram"><GraduationCap size={25} strokeWidth={1.4} /></span>
          <span>{label}</span>
          <small>Rasm keyin qo‘shiladi</small>
        </div>
      )}
      {uniqueImages.length > 1 && (
        <div className="photo-rotator-controls" role="group" aria-label={`${label} rasmlarini almashtirish`} onPointerDown={event => event.stopPropagation()}>
          <button type="button" aria-label={`${label}: oldingi rasm`} onClick={() => setActiveIndex(index => (index - 1 + uniqueImages.length) % uniqueImages.length)}><ChevronLeft size={13} aria-hidden="true" /></button>
          <span aria-live="polite">{currentIndex + 1}<span aria-hidden="true"> / </span>{uniqueImages.length}</span>
          <button type="button" aria-label={`${label}: keyingi rasm`} onClick={() => setActiveIndex(index => (index + 1) % uniqueImages.length)}><ChevronRight size={13} aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}
