// Site settings → Sections: which sections are shown (menu, start page, sitemap), their order
// and the teaser of each one for the start page. The sections themselves are defined in code
// (src/domain/sections.ts).
import type { ArrayField, Tab } from 'payload'

import { SECTIONS } from '../../domain/sections'

const alwaysShown = new Set<string>(
  SECTIONS.filter((section) => section.alwaysShown).map((section) => section.key),
)

const sectionsField: ArrayField = {
  name: 'sections',
  type: 'array',
  label: 'Sections',
  labels: { singular: 'Section', plural: 'Sections' },
  admin: {
    description:
      'Drag to change the order in the menu and on the start page. A section not listed here keeps its default: Exhibitions, Events and About are shown, new sections stay hidden until you add them here and tick “Shown”.',
    initCollapsed: true,
    components: {
      RowLabel: '/components/SectionRowLabel#SectionRowLabel',
    },
  },
  validate: (rows: unknown) => {
    const keys = (Array.isArray(rows) ? rows : [])
      .map((row) => (row as { section?: string })?.section)
      .filter(Boolean)

    return new Set(keys).size === keys.length || 'Every section can only be listed once.'
  },
  fields: [
    {
      name: 'section',
      type: 'select',
      required: true,
      options: SECTIONS.map((section) => ({ label: section.label, value: section.key })),
    },
    {
      name: 'shown',
      type: 'checkbox',
      label: 'Shown on the website',
      defaultValue: true,
      admin: {
        description: 'Off = not in the menu, not on the start page, its pages answer “not found”.',
        condition: (_, sibling) => !alwaysShown.has(sibling?.section),
      },
    },
    {
      name: 'teaserText',
      type: 'textarea',
      label: 'Teaser text (start page)',
      maxLength: 300,
    },
    {
      name: 'teaserImage',
      type: 'upload',
      relationTo: 'media',
      label: 'Teaser image (start page)',
      admin: { description: 'Becomes public as soon as the section is shown.' },
    },
  ],
}

export const sectionsTab: Tab = {
  label: 'Sections',
  fields: [sectionsField],
}
