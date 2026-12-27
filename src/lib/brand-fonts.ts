import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  resolveThemeFontIds,
  type FontPreset,
  type SiteFontChoice,
  type SiteFontId,
} from '@/lib/site-content-shared';

type OgWeight = 400 | 600;
type OgFont = { name: string; data: ArrayBuffer; weight: OgWeight; style: 'normal' };

/** Satori cannot read woff2, so generated images use these woff copies of the site families. */
const OG_FONT_FILES: Record<SiteFontId, { name: string; files: { 400: string; 600: string } }> = {
  inter: { name: 'Inter', files: { 400: 'inter-latin-400-normal.woff', 600: 'inter-latin-600-normal.woff' } },
  'source-serif': { name: 'Source Serif 4', files: { 400: 'source-serif-4-latin-400-normal.woff', 600: 'source-serif-4-latin-600-normal.woff' } },
  fraunces: { name: 'Fraunces', files: { 400: 'fraunces-latin-600-normal.woff', 600: 'fraunces-latin-600-normal.woff' } },
  'dm-sans': { name: 'DM Sans', files: { 400: 'dm-sans-latin-400-normal.woff', 600: 'dm-sans-latin-600-normal.woff' } },
  playfair: { name: 'Playfair Display', files: { 400: 'playfair-display-latin-600-normal.woff', 600: 'playfair-display-latin-600-normal.woff' } },
  'space-grotesk': { name: 'Space Grotesk', files: { 400: 'space-grotesk-latin-600-normal.woff', 600: 'space-grotesk-latin-600-normal.woff' } },
};

const cache = new Map<string, Promise<ArrayBuffer>>();

function loadFile(file: string): Promise<ArrayBuffer> {
  let pending = cache.get(file);
  if (!pending) {
    pending = readFile(path.join(process.cwd(), 'src/app/fonts/og', file))
      .then((buffer) => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer);
    pending.catch(() => cache.delete(file));
    cache.set(file, pending);
  }
  return pending;
}

/** Headings render at 600 in the heading family; body text has 400 and 600 in the body family. */
export async function brandImageFonts(
  presetOrTheme: FontPreset | { fontPreset: FontPreset; headingFont?: SiteFontChoice; bodyFont?: SiteFontChoice },
): Promise<{ heading: string; body: string; fonts: OgFont[] }> {
  const { headingId, bodyId } = resolveThemeFontIds(
    typeof presetOrTheme === 'string' ? { fontPreset: presetOrTheme } : presetOrTheme,
  );
  const headingFamily = OG_FONT_FILES[headingId];
  const bodyFamily = OG_FONT_FILES[bodyId];
  const faces = new Map<string, { name: string; file: string; weight: OgWeight }>();
  for (const face of [
    { name: headingFamily.name, file: headingFamily.files[600], weight: 600 as const },
    { name: bodyFamily.name, file: bodyFamily.files[400], weight: 400 as const },
    { name: bodyFamily.name, file: bodyFamily.files[600], weight: 600 as const },
  ]) {
    faces.set(`${face.name}:${face.weight}`, face);
  }
  const fonts = await Promise.all(
    Array.from(faces.values(), async ({ name, file, weight }) => ({ name, data: await loadFile(file), weight, style: 'normal' as const })),
  );
  return { heading: headingFamily.name, body: bodyFamily.name, fonts };
}
