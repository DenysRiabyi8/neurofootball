// Draws all raster icons and iOS launch screens from one SVG mark.
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const out = new URL('../public/', import.meta.url).pathname.replace(/%20/g, ' ');
const dir = decodeURIComponent(out);

const at = (r, i) => [r * Math.cos(((i * 72 - 90) * Math.PI) / 180), r * Math.sin(((i * 72 - 90) * Math.PI) / 180)];
const xy = (p) => p.map((v) => v.toFixed(2)).join(' ');

/** Five blades around a pentagon: a panel of a football and an aperture that finds focus. */
const mark = () => {
  const q = [0, 1, 2, 3, 4].map((i) => at(10.5, i));
  const cuts = q.map((a, i) => {
    const b = q[(i + 1) % 5];
    return `M${xy(a)}L${xy([0, 1].map((k) => a[k] + (b[k] - a[k]) * 4))}`;
  });
  return `<mask id="cut" maskUnits="userSpaceOnUse" x="-50" y="-50" width="100" height="100"><circle r="29" fill="#fff"/><path d="M${q.map(xy).join('L')}Z" stroke="#000" stroke-width="3" stroke-linejoin="round"/><path d="${cuts.join('')}" stroke="#000" stroke-width="3"/></mask><circle r="29" fill="url(#mark)" mask="url(#cut)"/>`;
};
const gradient = '<defs><linearGradient id="back" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#22222B"/><stop offset="1" stop-color="#0D0D12"/></linearGradient><linearGradient id="mark" gradientUnits="userSpaceOnUse" x1="-20" y1="-30" x2="20" y2="30"><stop stop-color="#fff"/><stop offset="1" stop-color="#BDB1FF"/></linearGradient></defs>';
const icon = (scale, radius) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100">${gradient}<rect x="-50" y="-50" width="100" height="100" rx="${radius}" fill="url(#back)"/><g transform="scale(${scale})">${mark()}</g></svg>`;

const png = (svg, size, file) => sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toFile(dir + file);

await mkdir(`${dir}splash`, { recursive: true });
await writeFile(`${dir}favicon.svg`, icon(1.2, 24));
await Promise.all([
  png(icon(1, 24), 192, 'icon-192.png'),
  png(icon(1, 24), 512, 'icon-512.png'),
  png(icon(1, 0), 512, 'icon-maskable-512.png'),
  png(icon(1, 0), 180, 'apple-touch-icon.png'),
]);

// Portrait launch screens: CSS width, CSS height, pixel ratio
export const SCREENS = [[375, 667, 2], [375, 812, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [414, 896, 2], [414, 896, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3], [768, 1024, 2], [820, 1180, 2], [834, 1194, 2], [1024, 1366, 2]];
const tags = [];
for (const [w, h, r] of SCREENS) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * r}" height="${h * r}" viewBox="0 0 ${w} ${h}">${gradient}<rect width="${w}" height="${h}" fill="#fff"/><svg x="${w / 2 - 56}" y="${h / 2 - 56}" width="112" height="112" viewBox="-50 -50 100 100"><rect x="-50" y="-50" width="100" height="100" rx="24" fill="url(#back)"/>${mark()}</svg></svg>`;
  await sharp(Buffer.from(svg)).png({ palette: true, compressionLevel: 9 }).toFile(`${dir}splash/${w}x${h}@${r}.png`);
  tags.push(`    <link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)" href="/splash/${w}x${h}@${r}.png" />`);
}
console.log(tags.join('\n'));
