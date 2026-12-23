/** Inline SVG pictures, so that the garage can be used without reading. */
const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;

export const FLAG_ICON = svg(
  '<path d="M4 2h2v20H4z"/><path d="M7 3h14v11H7z" fill="#fff" stroke="currentColor"/>' +
    '<path d="M7 3h4.7v3.7H7zM16.3 3H21v3.7h-4.7zM11.7 6.7h4.6v3.6h-4.6zM7 10.3h4.7V14H7zM16.3 10.3H21V14h-4.7z"/>',
);

/** Two chain links pulled apart. */
export const LOOSE_ICON = svg(
  '<g fill="none" stroke="#b3001b" stroke-width="2.5" stroke-linecap="round">' +
    '<path d="M10 6.5 12 4.5a4.2 4.2 0 0 1 6 6l-2 2M14 17.5 12 19.5a4.2 4.2 0 0 1-6-6l2-2"/>' +
    '<path d="M4 7H2M7 4V2M20 17h2M17 20v2"/></g>',
);

export const BACK_ICON = svg(
  '<path d="M11 4 3 12l8 8v-5h10V9H11z" />',
);
