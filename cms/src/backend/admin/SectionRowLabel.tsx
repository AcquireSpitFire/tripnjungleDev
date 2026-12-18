'use client'

import { useRowLabel } from '@payloadcms/ui'

// Site settings → Sections: the row shows the section and whether it is shown
// ("Events – hidden") instead of "Section 01"
export function SectionRowLabel() {
  const { data, rowNumber } = useRowLabel<{ section?: string; shown?: boolean }>()
  const key = data?.section || ''
  const name = key ? key.charAt(0).toUpperCase() + key.slice(1) : `Section ${(rowNumber ?? 0) + 1}`

  return (
    <span>
      {name}
      {data?.shown === false ? ' – hidden' : ''}
    </span>
  )
}
