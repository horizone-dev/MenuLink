import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const assets = new URL('../assets/', import.meta.url);
const outputDirectory = new URL('photos/', assets);
const photoWidths = {
  restaurant: [400, 800, 1400],
  bowl: [160, 400, 800],
  pasta: [160, 400, 800],
};
const formats = {
  avif: { quality: 52, effort: 6 },
  webp: { quality: 80, effort: 6 },
};

await mkdir(outputDirectory, { recursive: true });
for (const [name, targets] of Object.entries(photoWidths)) {
  const input = fileURLToPath(new URL(`${name}.jpg`, assets));
  const metadata = await sharp(input).metadata();
  const widths = new Set(targets.map(width => Math.min(width, metadata.width)));

  for (const width of widths) {
    for (const [format, options] of Object.entries(formats)) {
      const filename = `${name}-${width}.${format}`;
      const output = fileURLToPath(new URL(filename, outputDirectory));
      const { size } = await sharp(input)
        .resize({ width, withoutEnlargement: true })
        .toFormat(format, options)
        .toFile(output);
      console.log(`${filename} (${size} bytes)`);
    }
  }
}
