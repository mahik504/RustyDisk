import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const svgPath = join(rootDir, 'public', 'rustydisk-logo.svg');
const iconsDir = join(rootDir, 'src-tauri', 'icons');
const storeDir = join(iconsDir, 'store');
const nsisDir = join(iconsDir, 'nsis');

mkdirSync(iconsDir, { recursive: true });
mkdirSync(storeDir, { recursive: true });
mkdirSync(nsisDir, { recursive: true });

const svgSource = readFileSync(svgPath, 'utf8');

function renderPng(size, customSvg = svgSource) {
  const resvg = new Resvg(customSvg, {
    fitTo: { mode: 'width', value: size },
    background: 'rgba(0, 0, 0, 0)',
  });
  return resvg.render().asPng();
}

function renderRgba(width, height, customSvg) {
  const resvg = new Resvg(customSvg, {
    fitTo: { mode: 'width', value: width },
    background: 'rgba(0, 0, 0, 0)',
  });
  const rendered = resvg.render();
  if (rendered.width !== width || rendered.height !== height) {
    throw new Error(`Expected ${width}x${height}, got ${rendered.width}x${rendered.height}`);
  }
  return rendered.pixels;
}

function encodeBmp24(width, height, rgba) {
  const rowStride = Math.ceil((width * 3) / 4) * 4;
  const pixelArraySize = rowStride * height;
  const headerSize = 14 + 40;
  const buf = Buffer.alloc(headerSize + pixelArraySize);

  buf.write('BM', 0);
  buf.writeUInt32LE(buf.length, 2);
  buf.writeUInt32LE(headerSize, 10);

  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22);
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  buf.writeUInt32LE(pixelArraySize, 34);

  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    const dstRow = headerSize + y * rowStride;
    for (let x = 0; x < width; x++) {
      const s = srcRow + x * 4;
      const d = dstRow + x * 3;
      buf[d] = rgba[s + 2];
      buf[d + 1] = rgba[s + 1];
      buf[d + 2] = rgba[s];
    }
  }
  return buf;
}

function encodeIco(pngBuffers) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngBuffers.length, 4);

  const dirEntries = [];
  let offset = 6 + pngBuffers.length * 16;

  for (const { size, data } of pngBuffers) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    dirEntries.push(entry);
    offset += data.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffers.map((p) => p.data)]);
}

for (const [name, size] of [
  ['32x32.png', 32],
  ['128x128.png', 128],
  ['128x128@2x.png', 256],
  ['icon.png', 512],
]) {
  writeFileSync(join(iconsDir, name), renderPng(size));
}

const icoSizes = [16, 24, 32, 48, 64, 128, 256];
const icoData = encodeIco(icoSizes.map((size) => ({ size, data: renderPng(size) })));
writeFileSync(join(iconsDir, 'icon.ico'), icoData);

const traySvg = svgSource.replace('stroke="#283240"', 'stroke="#64748B" stroke-opacity="0.6"');
writeFileSync(join(iconsDir, 'tray-icon.png'), renderPng(64, traySvg));

for (const [name, size] of [
  ['StoreLogo.png', 50],
  ['Square44x44Logo.png', 44],
  ['Square71x71Logo.png', 71],
  ['Square150x150Logo.png', 150],
  ['Square310x310Logo.png', 310],
]) {
  writeFileSync(join(storeDir, name), renderPng(size));
}

const wideSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 310 150" fill="none">
  <rect width="310" height="150" fill="#101318"/>
  <rect x="0" y="148" width="310" height="2" fill="#E06D3B"/>
  <svg x="108" y="28" width="94" height="94" viewBox="0 0 256 256">${svgSource.replace(/<\/?svg[^>]*>/g, '')}</svg>
</svg>`;
writeFileSync(join(storeDir, 'Wide310x150Logo.png'), renderPng(310, wideSvg));

const nsisHeaderSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 57" fill="none">
  <rect width="150" height="57" fill="#101318"/>
  <rect x="0" y="55" width="150" height="2" fill="#E06D3B"/>
  <svg x="98" y="8" width="40" height="40" viewBox="0 0 256 256">${svgSource.replace(/<\/?svg[^>]*>/g, '')}</svg>
</svg>`;
writeFileSync(
  join(nsisDir, 'installer-header.bmp'),
  encodeBmp24(150, 57, renderRgba(150, 57, nsisHeaderSvg)),
);

const nsisSidebarSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 164 314" fill="none">
  <rect width="164" height="314" fill="#090B0E"/>
  <rect x="163" y="0" width="1" height="314" fill="#232A35"/>
  <circle cx="82" cy="112" r="64" fill="#E06D3B" fill-opacity="0.08"/>
  <svg x="34" y="64" width="96" height="96" viewBox="0 0 256 256">${svgSource.replace(/<\/?svg[^>]*>/g, '')}</svg>
</svg>`;
writeFileSync(
  join(nsisDir, 'installer-sidebar.bmp'),
  encodeBmp24(164, 314, renderRgba(164, 314, nsisSidebarSvg)),
);

console.log('Generated RustyDisk Silicon Metrology icons cleanly.');
