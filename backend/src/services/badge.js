// Draws a small status badge as SVG text. No image library is needed.

const STATUSES = {
  operational: ['operational', '#2ef2c0'],
  degraded: ['degraded', '#ffb938'],
  down: ['down', '#ff7285'],
  maintenance: ['maintenance', '#38c8ff'],
  paused: ['paused', '#9db0cc'],
  pending: ['no data', '#9db0cc'],
};
const MAX_LABEL = 30;

// The label is typed by a user. Without escaping, a name like "<script>..."
// would become part of the image and could run code (XSS).
export function escapeXml(text) {
  return text
    .toWellFormed()
    .replace(/[\u0000-\u001f\u007f-\u009f\ufffe\uffff]/g, ' ') // not allowed in XML
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function shorten(text) {
  const characters = [...text]; // counts an emoji as one character
  return characters.length > MAX_LABEL ? `${characters.slice(0, MAX_LABEL - 1).join('')}…` : text;
}

// The server cannot measure text, so this estimates it from the letter shapes of
// Verdana at 11 px. `textLength` in the SVG then makes the browser fit the text
// into exactly this width, also when it uses another font.
function letterWidth(letter) {
  if (/[ijl.,:;'|!]/.test(letter)) return 3.3;
  if (/[ftrI()\- ]/.test(letter)) return 4.4;
  if (/[mwMW@%…]/.test(letter)) return 9.8;
  if (/[A-Z&]/.test(letter)) return 7.7;
  return letter > '\u2e7f' ? 12 : 6.6; // Chinese, Japanese and emoji are wide
}

const widthOf = (text) =>
  Math.round([...text].reduce((sum, letter) => sum + letterWidth(letter), 0));

function draw(label, text, colour) {
  const [labelWidth, textWidth] = [widthOf(label), widthOf(text)];
  const left = labelWidth + 16; // 8 px of space on both sides
  const width = left + textWidth + 16;
  const [safeLabel, safeText] = [escapeXml(label), escapeXml(text)];

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="22" role="img" aria-label="${safeLabel}: ${safeText}">
  <title>${safeLabel}: ${safeText}</title>
  <clipPath id="round"><rect width="${width}" height="22" rx="5"/></clipPath>
  <g clip-path="url(#round)">
    <rect width="${left}" height="22" fill="#24365c"/>
    <rect x="${left}" width="${width - left}" height="22" fill="${colour}"/>
  </g>
  <g font-family="Verdana,DejaVu Sans,sans-serif" font-size="11">
    <text x="8" y="15" fill="#e8f0fb" textLength="${labelWidth}">${safeLabel}</text>
    <text x="${left + 8}" y="15" fill="#04141a" textLength="${textWidth}">${safeText}</text>
  </g>
</svg>`;
}

export function statusBadge(label, status) {
  const [text, colour] = STATUSES[status] ?? STATUSES.pending;
  return draw(shorten(label), text, colour);
}

export const errorBadge = (text) => draw('status', text, '#9db0cc');
