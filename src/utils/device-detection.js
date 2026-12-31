/**
 * BIG TWO CLUB — Responsive Viewport & Device Detection Utility (device-detection.js)
 */

export function detectDeviceProfile(win = typeof window !== 'undefined' ? window : null) {
  if (!win) {
    return {
      viewportWidth: 1280,
      viewportHeight: 800,
      category: 'desktop',
      orientation: 'landscape',
      isTouch: false,
      prefersReducedMotion: false,
    };
  }

  const width = win.innerWidth || 1280;
  const height = win.innerHeight || 800;

  let category = 'desktop';
  if (width <= 480) {
    category = 'mobile';
  } else if (width <= 960) {
    category = 'tablet';
  } else if (width <= 1440) {
    category = 'laptop';
  }

  const orientation = width >= height ? 'landscape' : 'portrait';
  const isTouch = Boolean('ontouchstart' in win || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0));
  const prefersReducedMotion = Boolean(
    typeof win.matchMedia === 'function' && win.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  return {
    viewportWidth: width,
    viewportHeight: height,
    category,
    orientation,
    isTouch,
    prefersReducedMotion,
  };
}
