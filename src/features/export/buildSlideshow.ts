import bodyFont from '@fontsource-variable/nunito-sans/files/nunito-sans-latin-wght-normal.woff2?url';
import titleFont from '@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2?url';
import i18n from '@/lib/i18n';
import { formatDateTime, formatDay } from '@/utils/dates';
import type { JarExport, Progress } from './collectJar';
import { blobToDataUrl, PAPER_HEX, toJpeg } from './imageTools';
import slideshowScript from './slideshow.client.js?raw';
import slideshowStyle from './slideshow.css?raw';

/** Au-delà, les photos sont réduites pour que le fichier reste lisible par un navigateur. */
const COMFORTABLE_BYTES = 60_000_000;

export const escapeHtml = (text: string): string =>
  text.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char,
  );

const fontFace = async (family: string, url: string) => {
  const data = await blobToDataUrl(await (await fetch(url)).blob());
  return `@font-face{font-family:"${family}";src:url(${data.replace(/^data:[^;]*/, 'data:font/woff2')}) format("woff2");font-weight:200 900}`;
};

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}

/**
 * Page web autonome : un album qui défile, et un diaporama plein écran par-dessus.
 * Elle s'ouvre hors connexion, n'appelle aucun serveur et reste lisible sans JavaScript.
 *
 * photoSource « embed » intègre les photos au fichier ; « files » pointe vers le dossier photos/.
 */
export async function buildSlideshow(
  { jar, memories }: JarExport,
  photoSource: 'embed' | 'files',
  onProgress: Progress = () => {},
): Promise<Blob> {
  const t = i18n.t.bind(i18n);
  const name = escapeHtml(jar.name);
  const photos = memories.flatMap((memory) => memory.photos);
  const reduce = photos.reduce((sum, photo) => sum + photo.blob.size, 0) > COMFORTABLE_BYTES;
  const fonts = await Promise.all([
    fontFace('Fraunces', titleFont),
    fontFace('Nunito Sans', bodyFont),
  ]);
  // Seul ce script précis peut s'exécuter : un souvenir contenant du code resterait du texte.
  const policy = `default-src 'none'; img-src data: file: 'self'; font-src data:; style-src 'unsafe-inline'; script-src 'sha256-${await sha256(slideshowScript)}'`;

  const parts: string[] = [
    `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${name}</title>
<style>${fonts.join('')}${slideshowStyle}</style>
</head>
<body>
<header>
<h1>${name}</h1>
${jar.description ? `<p class="description">${escapeHtml(jar.description)}</p>` : ''}
<p>${escapeHtml(t('jars.memories', { count: memories.length }))}</p>
<p>${escapeHtml(t('jars.openedOn', { date: formatDateTime(jar.opening_at, jar.timezone) }))}</p>
<button id="start" type="button" hidden>${escapeHtml(t('export.file.start'))}</button>
</header>
<main>
`,
  ];
  let done = 0;
  onProgress(0, photos.length);
  for (const memory of memories) {
    const date = escapeHtml(formatDay(memory.date));
    parts.push(
      `<article style="--papier:${PAPER_HEX[memory.color] ?? PAPER_HEX.creme}"${memory.photos.length ? ' class="avec-photos"' : ''}>\n`,
    );
    if (memory.content) parts.push(`<p class="texte">${escapeHtml(memory.content)}</p>\n`);
    if (memory.photos.length > 0) {
      parts.push(`<div class="photos n${memory.photos.length}">`);
      for (const photo of memory.photos) {
        const source =
          photoSource === 'files'
            ? `photos/${photo.fileName}`
            : await blobToDataUrl(reduce ? await toJpeg(photo, 1200) : photo.blob);
        const alt = escapeHtml(t('export.file.photoAlt', { date: formatDay(memory.date) }));
        parts.push(
          `<img src="${source}" width="${photo.width}" height="${photo.height}" alt="${alt}" loading="lazy">`,
        );
        onProgress(++done, photos.length);
      }
      parts.push('</div>\n');
    }
    parts.push(
      `<footer><time datetime="${memory.date}">${date}</time><span>${escapeHtml(memory.author)}</span></footer>\n</article>\n`,
    );
  }
  const label = (key: string) => escapeHtml(t(`export.file.${key}`));
  parts.push(`</main>
<p class="fin">${label('madeWith')}</p>
<div id="scene" hidden role="dialog" aria-modal="true" aria-label="${label('slideshow')}">
<div id="diapo" aria-live="polite"></div>
<nav>
<button type="button" id="precedent" aria-label="${label('previous')}">&#8592;</button>
<button type="button" id="lecture" data-pause="${label('pause')}" data-lire="${label('play')}">${label('pause')}</button>
<span id="position"></span>
<button type="button" id="suivant" aria-label="${label('next')}">&#8594;</button>
<button type="button" id="quitter">${label('close')}</button>
</nav>
</div>
<script>${slideshowScript}</script>
</body>
</html>
`);
  return new Blob(parts, { type: 'text/html;charset=utf-8' });
}
