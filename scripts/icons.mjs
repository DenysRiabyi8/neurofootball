// Draws all raster icons and iOS launch screens from one SVG mark.
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const out = new URL('../public/', import.meta.url).pathname.replace(/%20/g, ' ');
const dir = decodeURIComponent(out);

/** A football seam pattern drawn as a small neural network. */
const mark = (color) => {
  const p = (r, i, turn = 0) => {
    const a = ((i * 72 - 90 + turn) * Math.PI) / 180;
    return [r * Math.cos(a), r * Math.sin(a)];
  };
  const n = (v) => v.toFixed(2);
  const inner = [0, 1, 2, 3, 4].map((i) => p(15, i));
  const outer = [0, 1, 2, 3, 4].map((i) => p(34, i));
  const line = ([x1, y1], [x2, y2]) => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"/>`;
  return `<g fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round">
    ${inner.map((a, i) => line(a, inner[(i + 1) % 5])).join('')}${inner.map((a, i) => line(a, outer[i])).join('')}
    <circle r="34" stroke-opacity=".55"/></g>
    <g fill="${color}">${inner.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="4.6"/>`).join('')}${outer.map(([x, y]) => `<circle cx="${n(x)}" cy="${n(y)}" r="6.2"/>`).join('')}</g>`;
};
const gradient = '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#7856FF"/><stop offset="1" stop-color="#397BFF"/></linearGradient></defs>';
const icon = (scale, radius) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100">${gradient}<rect x="-50" y="-50" width="100" height="100" rx="${radius}" fill="url(#g)"/><g transform="scale(${scale})">${mark('#fff')}</g></svg>`;

const png = (svg, size, file) => sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toFile(dir + file);

await mkdir(`${dir}splash`, { recursive: true });
await writeFile(`${dir}favicon.svg`, icon(1, 24));
await Promise.all([
  png(icon(1, 24), 192, 'pwa-192.png'),
  png(icon(1, 24), 512, 'pwa-512.png'),
  png(icon(0.82, 0), 512, 'pwa-maskable-512.png'),
  png(icon(0.95, 0), 180, 'apple-touch-icon.png'),
]);

// Portrait launch screens: CSS width, CSS height, pixel ratio
export const SCREENS = [[375, 667, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 2], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3], [768, 1024, 2], [820, 1180, 2], [834, 1194, 2], [1024, 1366, 2]];
const tags = [];
for (const [w, h, r] of SCREENS) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * r}" height="${h * r}" viewBox="0 0 ${w} ${h}">${gradient}<rect width="${w}" height="${h}" fill="#fff"/><svg x="${w / 2 - 56}" y="${h / 2 - 56}" width="112" height="112" viewBox="-50 -50 100 100"><rect x="-50" y="-50" width="100" height="100" rx="24" fill="url(#g)"/>${mark('#fff')}</svg></svg>`;
  await sharp(Buffer.from(svg)).png({ palette: true, compressionLevel: 9 }).toFile(`${dir}splash/${w}x${h}@${r}.png`);
  tags.push(`    <link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)" href="/splash/${w}x${h}@${r}.png" />`);
}
console.log(tags.join('\n'));
