import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  // No "X-Powered-By: Next.js" (tells attackers what to try)
  poweredByHeader: false,
  // `next dev` would otherwise write Next.js rules for AI assistants into cms/AGENTS.md; all
  // instructions for assistants live in .claude/ at the repository root (.claude/rules/nextjs.md)
  agentRules: false,
  // No image optimizer (/_next/image): the site does not use next/image (the media sizes are
  // generated on upload), and an optimizer would keep its own copies of files whose delivery
  // depends on the login (locked media, originals).
  images: {
    unoptimized: true,
  },
  // The pages live as templates in src/web/templates and are served with meta data by
  // route handlers (src/app/**/route.ts); public/ only contains CSS, JS and images.
  async redirects() {
    return [
      // Redirect old links (/exhibition.html?id=… is handled by src/app/exhibition.html/route.ts)
      { source: '/events.html', destination: '/events', permanent: true },
      { source: '/exhibitions.html', destination: '/exhibitions', permanent: true },
      { source: '/archive.html', destination: '/archive', permanent: true },
      { source: '/about.html', destination: '/about', permanent: true },
      { source: '/index.html', destination: '/', permanent: true },
    ]
  },
  // /css/v-<deploy>/base.css and /js/v-<deploy>/data.js are the files in public/css and public/js
  // (the version only makes the address new with every deploy, src/web/render-template.ts)
  async rewrites() {
    return [{ source: '/:path(css|js)/v-:version/:file*', destination: '/:path/:file*' }]
  },
  async headers() {
    return [
      {
        // Security headers for all responses
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          // Other windows (e.g. a page that opened ours) get no handle on our pages
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        ],
      },
      {
        // "sandbox": even if a file contained scripts, it could not run anything.
        // Caching is set per response in src/backend/collections/Media.ts (private: delivery depends
        // on the login, so no shared cache may keep a copy).
        source: '/api/media/file/:path*',
        headers: [{ key: 'Content-Security-Policy', value: "sandbox; default-src 'none'" }],
      },
      {
        // The exhibition data is open to search engines (robots.txt) so they can render the pages,
        // but the JSON itself is no page for the search results
        source: '/api/exhibitions/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
      {
        source: '/api/exhibitions',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
      {
        // The data of the pages in page format (src/app/api/public/): open, but no search result
        source: '/api/public/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
      {
        // Watermarked copies of photos for sale (src/app/media-wm/[file]/route.ts): same sandbox
        source: '/media-wm/:path*',
        headers: [{ key: 'Content-Security-Policy', value: "sandbox; default-src 'none'" }],
      },
      {
        // Without the version (e.g. opened by hand): short, so a change shows up soon
        source: '/:path(css|js)/:file*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' },
        ],
      },
      {
        // The pages link CSS and JS as /js/v-<deploy>/… (src/web/render-template.ts): a new
        // deploy gives new addresses, so these files may be kept for a year (this rule comes
        // last, so it wins over the one above)
        source: '/:path(css|js)/v-:version/:file*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
