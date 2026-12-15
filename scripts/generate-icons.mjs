import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const svgSource = readFileSync(join(root, 'public', 'rustydisk-logo.svg'), 'utf8');
const iconsDir = join(root, 'src-tauri', 'icons');
const nsisDir = join(iconsDir, 'nsis');
const storeDir = join(iconsDir, 'store');

mkdirSync(iconsDir, { recursive: true });
mkdirSync(nsisDir, { recursive: true });
mkdirSync(storeDir, { recursive: true });

function renderPng(size, customSvg = svgSource) {
  const resvg = new Resvg(customSvg, {
    fitTo: { mode: 'width', value: size },
  });
  return resvg.render().asPng();
}

function renderRgba(width, height, customSvg) {
  const resvg = new Resvg(customSvg, {
    fitTo: { mode: 'width', value: width },
  });
  const image = resvg.render();
  if (image.width !== width || image.height !== height) {
    throw new Error(`Expected ${width}x${height}, received ${image.width}x${image.height}`);
  }
  return image.pixels;
}

// Encode PNG frames into standard multi-resolution Windows ICO container.
function encodeIco(pngEntries) {
  const count = pngEntries.length;
  const headerSize = 6 + count * 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Type: 1 = ICO
  header.writeUInt16LE(count, 4);

  let offset = headerSize;
  const bodies = [];
  pngEntries.forEach(({ size, data }, index) => {
    const entryOffset = 6 + index * 16;
    header.writeUInt8(size >= 256 ? 0 : size, entryOffset);
    header.writeUInt8(size >= 256 ? 0 : size, entryOffset + 1);
    header.writeUInt8(0, entryOffset + 2);
    header.writeUInt8(0, entryOffset + 3);
    header.writeUInt16LE(1, entryOffset + 4);
    header.writeUInt16LE(32, entryOffset + 6);
    header.writeUInt32LE(data.length, entryOffset + 8);
    header.writeUInt32LE(offset, entryOffset + 12);
    offset += data.length;
    bodies.push(data);
  });

  return Buffer.concat([header, ...bodies]);
}

// Minimal 24-bit uncompressed bottom-up BMP encoder for NSIS installer graphics.
function encodeBmp24(width, height, rgbaPixels) {
  const rowStride = (width * 3 + 3) & ~3;
  const pixelBytes = rowStride * height;
  const fileSize = 54 + pixelBytes;
  const bmp = Buffer.alloc(fileSize);
  bmp.write('BM', 0, 2, 'ascii');
  bmp.writeUInt32LE(fileSize, 2);
  bmp.writeUInt32LE(54, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(width, 18);
  bmp.writeInt32LE(height, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  bmp.writeUInt32LE(pixelBytes, 34);

  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    const dstRow = 54 + y * rowStride;
    for (let x = 0; x < width; x++) {
      const s = srcRow + x * 4;
      const d = dstRow + x * 3;
      bmp[d] = rgbaPixels[s + 2]; // B
      bmp[d + 1] = rgbaPixels[s + 1]; // G
      bmp[d + 2] = rgbaPixels[s]; // R
    }
  }
  return bmp;
}

const standardPngs = [
  ['32x32.png', 32],
  ['128x128.png', 128],
  ['128x128@2x.png', 256],
  ['icon.png', 512],
];

for (const [name, size] of standardPngs) {
  writeFileSync(join(iconsDir, name), renderPng(size));
}

const icoSizes = [16, 24, 32, 48, 64, 128, 256];
const icoData = encodeIco(icoSizes.map(size => ({ size, data: renderPng(size) })));
writeFileSync(join(iconsDir, 'icon.ico'), icoData);

// Monochrome Tray icon
const traySvg = svgSource
  .replace('stroke="#27272A" stroke-width="4"', 'stroke="#A1A1AA" stroke-opacity="0.45" stroke-width="4"')
  .replace('fill="#09090B"', 'fill="#09090B"');
writeFileSync(join(iconsDir, 'tray-icon.png'), renderPng(64, traySvg));

// Microsoft Store MSIX visual tile assets
const storeTiles = [
  ['StoreLogo.png', 50],
  ['Square44x44Logo.png', 44],
  ['Square71x71Logo.png', 71],
  ['Square150x150Logo.png', 150],
  ['Square310x310Logo.png', 310],
];

for (const [name, size] of storeTiles) {
  writeFileSync(join(storeDir, name), renderPng(size));
}

const wideSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 310 150" fill="none">
  <rect width="310" height="150" fill="#000000"/>
  <rect x="0" y="148" width="310" height="2" fill="#FAFAFA" fill-opacity="0.35"/>
  <svg x="108" y="28" width="94" height="94" viewBox="0 0 256 256">${svgSource.replace(/<\/?svg[^>]*>/g, '')}</svg>
</svg>`;
writeFileSync(join(storeDir, 'Wide310x150Logo.png'), renderPng(310, wideSvg));

const nsisHeaderSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 57" fill="none">
  <rect width="150" height="57" fill="#09090B"/>
  <rect x="0" y="56" width="150" height="1" fill="#27272A"/>
  <svg x="98" y="8" width="40" height="40" viewBox="0 0 256 256">${svgSource.replace(/<\/?svg[^>]*>/g, '')}</svg>
</svg>`;
writeFileSync(
  join(nsisDir, 'installer-header.bmp'),
  encodeBmp24(150, 57, renderRgba(150, 57, nsisHeaderSvg))
);

const nsisSidebarSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 314" fill="none">
  <rect width="164" height="314" fill="#000000"/>
  <rect x="163" y="0" width="1" height="314" fill="#27272A"/>
  <circle cx="82" cy="112" r="64" fill="#FAFAFA" fill-opacity="0.04"/>
  <svg x="34" y="64" width="96" height="96" viewBox="0 0 256 256">${svgSource.replace(/<\/?svg[^>]*>/g, '')}</svg>
</svg>`;
writeFileSync(
  join(nsisDir, 'installer-sidebar.bmp'),
  encodeBmp24(164, 314, renderRgba(164, 314, nsisSidebarSvg))
);

console.log('Generated monochrome RustyDisk PNG, ICO, tray, Microsoft Store MSIX, and NSIS assets cleanly.');
