// The XML of /sitemap.xml from its entries (src/services/sitemap.ts)
import type { SitemapEntry } from '../services/sitemap'
import { escapeHtml } from '../shared/html'

export function sitemapXml(entries: SitemapEntry[]): string {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
    entries
      .map(
        (entry) =>
          `  <url><loc>${escapeHtml(entry.loc)}</loc>` +
          (entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : '') +
          `<priority>${entry.priority}</priority>` +
          (entry.image
            ? `<image:image><image:loc>${escapeHtml(entry.image)}</image:loc></image:image>`
            : '') +
          '</url>',
      )
      .join('\n') +
    '\n</urlset>\n'
  )
}
