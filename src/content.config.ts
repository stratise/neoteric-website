import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const devices = defineCollection({
  loader: glob({
    pattern: '*.toml',
    base: './src/data/devices',
    generateId: ({ entry }) => entry.replace(/\.toml$/, ''),
  }),
  schema: z.looseObject({
    name: z.string(),
    vendor: z.string(),
    image: z.string(),
  }),
})

export const collections = { devices }
