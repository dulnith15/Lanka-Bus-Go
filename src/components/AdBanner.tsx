import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, PanInfo } from 'framer-motion';
import { ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { Language } from '../types/bus';
import { AdvertisementBannerSlide, AdvertisementRecord } from '../types/advertisement';
import { buildAdvertisementSlides } from '../utils/adScheduler';

interface AdBannerProps {
  advertisements: AdvertisementRecord[];
  language: Language;
  previewSlides?: AdvertisementBannerSlide[];
  autoPlayIntervalMs?: number;
}

const slideVariants = {
  enter: (direction: number) => ({
    x: direction >= 0 ? '100%' : '-100%',
    opacity: 0.45
  }),
  center: {
    x: 0,
    opacity: 1
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? '-100%' : '100%',
    opacity: 0.45
  })
};

const SWIPE_DISTANCE_THRESHOLD = 45;
const SWIPE_VELOCITY_THRESHOLD = 350;

export const AdBanner: React.FC<AdBannerProps> = ({
  advertisements,
  language,
  previewSlides,
  autoPlayIntervalMs = 5500
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [[page, direction], setPage] = useState<[number, number]>([0, 1]);
  const [isPaused, setIsPaused] = useState(false);

  // Re-evaluate scheduled start/end dates every 60s so expired ads hide automatically
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);

  const slides: AdvertisementBannerSlide[] = useMemo(() => {
    if (previewSlides) return previewSlides;
    return buildAdvertisementSlides(advertisements, nowMs);
  }, [advertisements, nowMs, previewSlides]);

  const activeIndex = slides.length > 0 ? ((page % slides.length) + slides.length) % slides.length : 0;

  useEffect(() => {
    if (slides.length === 0) {
      setPage([0, 1]);
    }
  }, [slides.length]);

  const paginate = useCallback(
    (delta: number) => {
      if (slides.length <= 1) return;
      setPage(([prevPage]) => [prevPage + delta, delta >= 0 ? 1 : -1]);
    },
    [slides.length]
  );

  const goToSlide = (targetIdx: number, e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (slides.length <= 1 || targetIdx === activeIndex) return;
    const dir = targetIdx > activeIndex ? 1 : -1;
    setPage([targetIdx, dir]);
  };

  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    const interval = window.setInterval(() => {
      paginate(1);
    }, autoPlayIntervalMs);
    return () => window.clearInterval(interval);
  }, [slides.length, isPaused, autoPlayIntervalMs, paginate]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setIsPaused(false);
    if (slides.length <= 1) return;
    if (info.offset.x < -SWIPE_DISTANCE_THRESHOLD || info.velocity.x < -SWIPE_VELOCITY_THRESHOLD) {
      paginate(1);
    } else if (
      info.offset.x > SWIPE_DISTANCE_THRESHOLD ||
      info.velocity.x > SWIPE_VELOCITY_THRESHOLD
    ) {
      paginate(-1);
    }
  };

  // Fallback hero banner slot when no active/in-schedule ads are present (zero hardcoded ad images)
  if (slides.length === 0) {
    return (
      <div className="relative rounded-3xl overflow-hidden border border-white/15 bg-[#042A27]/32 backdrop-blur-md shadow-2xl min-h-[190px] sm:min-h-[230px] flex items-end p-5 sm:p-7">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(4,34,31,0.12) 0%, rgba(4,36,33,0.18) 45%, rgba(3,26,24,0.52) 100%)'
          }}
        />
        <div className="relative z-10 w-full flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-white">
          <div className="space-y-1 max-w-xl">
            <p className="text-xs font-bold text-[#2EE59D] tracking-wide drop-shadow-sm">
              {language === 'si' ? 'ඔබේ බස් ගමන සැලසුම් කරන්න' : 'Your Journey. Our Information.'}
            </p>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)]">
              {language === 'si' ? 'කොතැනටද අද යන්නේ?' : 'Where are you travelling today?'}
            </h1>
            <p className="text-xs sm:text-sm text-white/90 drop-shadow-sm">
              {language === 'si'
                ? 'සෘජු හා අතරමැදි සියලු බස් මාර්ග කාලසටහන් පිළිවෙළට සොයයි'
                : 'Automatically finds direct, passing-through & connecting buses in chronological order'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const currentSlide = slides[activeIndex];

  return (
    <div
      className="relative rounded-3xl overflow-hidden border border-white/15 shadow-2xl min-h-[205px] sm:min-h-[245px] lg:min-h-[270px] flex items-end p-5 sm:p-7 select-none group bg-[#042422]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      role="region"
      aria-roledescription="carousel"
      aria-label={language === 'si' ? 'විශේෂ දැන්වීම් පුවරුව' : 'Featured Advertisements'}
    >
      {/* Framer Motion Sliding Carousel */}
      <AnimatePresence initial={false} custom={direction} mode="sync">
        <motion.div
          key={currentSlide.slideId}
          custom={direction}
          variants={slideVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{
            x: { type: 'spring', stiffness: 260, damping: 28 },
            opacity: { duration: 0.35 }
          }}
          drag={slides.length > 1 ? 'x' : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.2}
          onDragStart={() => setIsPaused(true)}
          onDragEnd={handleDragEnd}
          className={`absolute inset-0 touch-pan-y ${slides.length > 1 ? 'cursor-grab active:cursor-grabbing' : ''}`}
        >
          <picture className="w-full h-full block pointer-events-none">
            {currentSlide.mobileImageUrl && (
              <source media="(max-width: 768px)" srcSet={currentSlide.mobileImageUrl} />
            )}
            <img
              src={currentSlide.imageUrl}
              alt={currentSlide.title || 'LankaBus Go Advertisement'}
              loading="eager"
              decoding="async"
              draggable={false}
              className="w-full h-full object-cover object-center"
            />
          </picture>
        </motion.div>
      </AnimatePresence>

      {/* Subtle Dark Readability Gradient Overlay */}
      <div
        className="absolute inset-0 pointer-events-none z-[1]"
        style={{
          background:
            'linear-gradient(180deg, rgba(4,34,31,0.14) 0%, rgba(4,36,33,0.16) 42%, rgba(3,24,22,0.78) 100%)'
        }}
      />

      {/* Manual Prev / Next Arrow Controls */}
      {slides.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              paginate(-1);
            }}
            aria-label={language === 'si' ? 'පෙර දැන්වීම' : 'Previous advertisement'}
            className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[#031F1D]/65 hover:bg-[#042E2A]/90 border border-white/25 text-white flex items-center justify-center backdrop-blur-sm opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 text-[#2EE59D]" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              paginate(1);
            }}
            aria-label={language === 'si' ? 'ඊළඟ දැන්වීම' : 'Next advertisement'}
            className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-[#031F1D]/65 hover:bg-[#042E2A]/90 border border-white/25 text-white flex items-center justify-center backdrop-blur-sm opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronRight className="w-4 h-4 text-[#2EE59D]" />
          </button>
        </>
      )}

      {/* White Typography Overlay, Clickable Destination Link & Slide Indicators */}
      <div className="relative z-10 w-full flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-white pointer-events-none">
        <div className="space-y-1 max-w-2xl pr-2">
          <span className="inline-block text-[11px] font-bold text-[#2EE59D] tracking-wide uppercase drop-shadow-sm">
            {language === 'si' ? 'විශේෂ ප්‍රචාරණය · Sponsored' : 'Featured Partner · Sponsored'}
          </span>

          <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
            {currentSlide.title}
          </h2>

          {currentSlide.description && (
            <p className="text-xs sm:text-sm text-white/90 line-clamp-2 drop-shadow-[0_1px_6px_rgba(0,0,0,0.85)]">
              {currentSlide.description}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pointer-events-auto">
          {currentSlide.destinationUrl && (
            <a
              href={currentSlide.destinationUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="min-h-[40px] px-4 py-2 rounded-2xl bg-[#2EE59D] hover:bg-[#49EEA8] text-[#042422] font-extrabold text-xs flex items-center gap-1.5 shadow-lg shadow-black/30 transition-colors"
            >
              <span>{language === 'si' ? 'තවත් විස්තර' : 'Learn More'}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          {slides.length > 1 && (
            <div className="flex items-center gap-1.5 bg-[#031F1D]/65 backdrop-blur-sm px-2.5 py-1.5 rounded-full border border-white/15">
              {slides.map((slide, idx) => (
                <button
                  key={slide.slideId}
                  type="button"
                  onClick={(e) => goToSlide(idx, e)}
                  aria-label={`Slide ${idx + 1} of ${slides.length}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === activeIndex
                      ? 'w-5 bg-[#2EE59D]'
                      : 'w-1.5 bg-white/45 hover:bg-white/75'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
