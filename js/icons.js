import { raw } from "./html.js";

const svg = (size, body, { fill = "none", stroke = "currentColor", width = 2.2 } = {}) =>
  raw(`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`);

export const ICON = {
  ext: svg(13, '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>'),
  star: svg(13, '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>', { fill: "currentColor", stroke: "none" }),
  ref: svg(13, '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
  chevron: svg(14, '<path d="m6 9 6 6 6-6"/>', { width: 2.4 }),
  back: svg(15, '<path d="m15 18-6-6 6-6"/>', { width: 2.4 }),
};
