// Rules of the watermark on photos for sale that need no files (src/services/watermark.ts makes
// the watermarked copies): which image, the settings, the names of the files.
import type { Exhibition, Site } from '../payload-types'
import { IMAGE_SIZES, type ImageSize } from './media-sizes'
import { isOffered } from './shop/offers'
import { toId, type Ref } from './visibility'

export const WATERMARK_SIZES = IMAGE_SIZES
export type WatermarkSize = ImageSize

export type WatermarkSettings = {
  opacity: number
  size: number
  position: 'center' | 'bottomRight' | 'tiled'
}

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback
}

export function watermarkSettings(
  site: Pick<Site, 'watermarkOpacity' | 'watermarkSize' | 'watermarkPosition'>,
): WatermarkSettings {
  const position =
    site.watermarkPosition === 'bottomRight' || site.watermarkPosition === 'tiled'
      ? site.watermarkPosition
      : 'center'

  return {
    opacity: clamp(site.watermarkOpacity, 5, 60, 18),
    size: clamp(site.watermarkSize, 10, 90, 35),
    position,
  }
}

type Id = number | string

// Which watermark image a photo for sale gets: the image of the exhibition with the lowest id that
// OFFERS a print of the photo and has an image of its own, otherwise the image of the Site settings;
// null = the built-in lettering. The key (src/backend/media-lock/sale.ts) and the file
// (src/app/media-wm/[file]/route.ts) both use this, so they always agree.
export function watermarkSourceId(
  mediumId: Id,
  exhibitions: Pick<Exhibition, 'id' | 'gallery' | 'watermark'>[],
  siteWatermark: Ref,
): Id | null {
  const sellers = exhibitions
    .filter((exhibition) =>
      (exhibition.gallery || []).some(
        (row) => String(toId(row.file)) === String(mediumId) && (row.prints || []).some(isOffered),
      ),
    )
    .sort((a, b) => Number(a.id) - Number(b.id))

  for (const exhibition of sellers) {
    const own = toId(exhibition.watermark)

    if (own !== null) {
      return own
    }
  }

  return toId(siteWatermark)
}

export function watermarkFileName(id: number | string, key: string, size: WatermarkSize): string {
  return `${id}-${key}-${size}.webp`
}

// "/media-wm/<file>" → its parts (null if it is not a valid name)
export function parseWatermarkFileName(
  name: string,
): { id: number; key: string; size: WatermarkSize } | null {
  const match = /^(\d{1,10})-([a-f0-9]{12})-(thumb|medium|large)\.webp$/.exec(name)

  return match ? { id: Number(match[1]), key: match[2], size: match[3] as WatermarkSize } : null
}
