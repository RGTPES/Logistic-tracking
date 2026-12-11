import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface ShowcaseSlide {
  id: string;
  src: string;
  alt: string;
  stepLabel: string;
  title: string;
  caption: string;
}

const SLIDES: ShowcaseSlide[] = [
  {
    id: 'receive',
    src: '/images/login-slide-1.svg',
    alt: 'Điều phối viên quét mã vạch kiện hàng tại kho phân loại',
    stepLabel: 'Tiếp nhận',
    title: 'Tiếp nhận và phân tuyến nhanh',
    caption: 'Tự động chuẩn hóa địa chỉ người nhận và phân công tài xế theo khu vực.',
  },
  {
    id: 'transit',
    src: '/images/login-slide-2.svg',
    alt: 'Tài xế sắp xếp kiện hàng lên xe giao nhận trong thành phố',
    stepLabel: 'Đang giao',
    title: 'Theo dõi chặng cuối rõ ràng',
    caption: 'Cập nhật từng mốc lấy hàng, đang giao và báo cáo sự cố ngay trên tuyến.',
  },
  {
    id: 'handover',
    src: '/images/login-slide-3.svg',
    alt: 'Tài xế bàn giao kiện hàng tận tay khách hàng và xác nhận trên điện thoại',
    stepLabel: 'Hoàn tất',
    title: 'Bàn giao đúng hẹn và minh bạch',
    caption: 'Lưu đầy đủ lịch sử trạng thái để khách hàng tra cứu nhanh theo mã vận đơn.',
  },
];

const AUTO_ADVANCE_MS = 4500;

export function LoginShowcaseCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);
    const handleChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const goToNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % SLIDES.length);
  }, []);

  const goToPrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  }, []);

  useEffect(() => {
    if (isPaused || prefersReducedMotion) return;
    const timer = window.setInterval(goToNext, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, prefersReducedMotion, activeIndex, goToNext]);

  const currentSlide = SLIDES[activeIndex];

  return (
    <div
      className="mt-7 w-full max-w-xl"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocusCapture={() => setIsPaused(true)}
      onBlurCapture={() => setIsPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          goToPrev();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          goToNext();
        }
      }}
    >
      {/* Image stage */}
      <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden border border-slate-800/90 bg-slate-900">
        {SLIDES.map((slide, index) => {
          const isActive = index === activeIndex;
          return (
            <img
              key={slide.id}
              src={slide.src}
              alt={slide.alt}
              aria-hidden={!isActive}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-500 ease-out ${
                isActive ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            />
          );
        })}

        {/* Scrim only behind bottom caption for crisp WCAG AA contrast */}
        <div className="absolute inset-x-0 bottom-0 pt-14 pb-4 px-5 bg-gradient-to-t from-[#07111F]/95 via-[#07111F]/70 to-transparent">
          <p className="type-body font-semibold text-white">{currentSlide.title}</p>
          <p className="type-sm text-slate-200 mt-0.5 max-w-[52ch]">
            {currentSlide.caption}
          </p>
        </div>

        {/* Overlay prev / next buttons */}
        <div className="absolute top-3 right-3 flex items-center gap-2">
          <button
            type="button"
            onClick={goToPrev}
            aria-label="Ảnh trước"
            className="w-9 h-9 rounded-full bg-[#07111F]/75 hover:bg-[#07111F]/95 border border-white/15 text-white flex items-center justify-center ui-transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goToNext}
            aria-label="Ảnh tiếp theo"
            className="w-9 h-9 rounded-full bg-[#07111F]/75 hover:bg-[#07111F]/95 border border-white/15 text-white flex items-center justify-center ui-transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Connected 3-step clickable selector rail */}
      <div
        role="tablist"
        aria-label="Chọn giai đoạn giao hàng"
        className="mt-3 grid grid-cols-3 gap-3"
      >
        {SLIDES.map((slide, index) => {
          const isActive = index === activeIndex;
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveIndex(index)}
              className="text-left pt-2.5 group cursor-pointer focus:outline-none"
            >
              <span
                className={`block h-0.5 w-full rounded-full ui-transition ${
                  isActive
                    ? 'bg-blue-500'
                    : 'bg-slate-700 group-hover:bg-slate-500'
                }`}
              />
              <span
                className={`block mt-2 type-sm font-medium ui-transition ${
                  isActive ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'
                }`}
              >
                {slide.stepLabel}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
