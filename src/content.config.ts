import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const generateId = ({ entry }: { entry: string }) => entry.split('/')[0]

const devices = defineCollection({
	loader: glob({ pattern: '*/*.toml', base: './devices', generateId }),
	schema: z.looseObject({ name: z.string(), vendor: z.string() }),
})

const guides = defineCollection({
	loader: glob({
		pattern: '*/installation.md',
		base: './devices',
		generateId,
	}),
})

export const collections = { devices, guides }
