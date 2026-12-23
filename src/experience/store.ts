/** The JV mark as an SVG path, on a 96-unit square (see design/logo-2026-12-23). */
export const MARK_PATH =
  'M20.54 16H35.54L61.14 80H27.22A22.96 22.96 0 0 1 4.26 57.04V53.04H18.19V57.04A9.04 9.04 0 1 0 35.61 53.68ZM76.74 16H91.74L66.33 79.52L58.83 60.77Z';

/** Where a section sits in the middle of the screen. The first one is the top of the page. */
export function restOf(section: Element) {
  const { top, height } = section.getBoundingClientRect();
  const start = top + window.scrollY;
  return start <= 0 ? 0 : start + height / 2 - window.innerHeight / 2;
}

/** The page scrolls by itself until the desk has loaded; then the camera goes with it. */
export const stage = {
  travel: (y: number) => window.scrollTo(0, y),
};
