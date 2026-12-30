const REPO = 'Neoteric-OS/OTA'
const BRANCHES = ['5.0', '4.0']
const MIN_VERSION = 4

export type Changelog = { date: string; items: string[] }
export type Release = {
	version: string
	build: {
		date: string
		url: string
		filename: string
		filesize: string
		md5: string
	}
	latest?: Changelog
}

async function get(url: string) {
	const token = process.env.GITHUB_TOKEN
	const headers: Record<string, string> =
		token && url.startsWith('https://api.github.com')
			? { Authorization: `Bearer ${token}` }
			: {}
	const res = await fetch(url, { headers })
	// fail the build instead of publishing an empty downloads page
	if (!res.ok) throw new Error(`${res.status} while fetching ${url}`)
	return res.text()
}

// one file listing per branch, shared by every device page
const trees = new Map<string, Promise<string[]>>()
function files(branch: string) {
	if (!trees.has(branch)) {
		trees.set(
			branch,
			get(
				`https://api.github.com/repos/${REPO}/git/trees/${branch}?recursive=1`,
			).then((text) =>
				JSON.parse(text).tree.map((f: { path: string }) => f.path),
			),
		)
	}
	return trees.get(branch)!
}

async function fromBranch(
	branch: string,
	codename: string,
): Promise<Release | null> {
	// folder names and codenames differ in case (Pong vs pong)
	const mine = (await files(branch)).filter((p) =>
		p.toLowerCase().startsWith(`${codename.toLowerCase()}/`),
	)
	const otaPath = mine.find((p) => p.endsWith('/ota.json'))
	if (!otaPath) return null

	const raw = (path: string) =>
		get(`https://raw.githubusercontent.com/${REPO}/${branch}/${path}`)
	const text = await raw(otaPath)
	let build
	try {
		build = JSON.parse(text)
	} catch {
		console.warn(`Skipping invalid ${otaPath} on branch ${branch}`)
		return null
	}
	if (!(Number(build.version) >= MIN_VERSION)) return null

	const [, y, m, d] = build.filename.match(/(\d{4})(\d{2})(\d{2})/) ?? []
	const file = mine.find((p) => p.endsWith(`/changelog_${y}_${m}_${d}.txt`))
	const latest = file
		? {
				date: `${y}${m}${d}`,
				items: (await raw(file))
					.split('\n')
					.map((l) => l.replace(/^\s*[*-]\s*/, '').trim())
					.filter(Boolean),
			}
		: undefined

	return { version: build.version, build, latest }
}

export async function getReleases(codename: string) {
	const found = await Promise.all(
		BRANCHES.map((b) => fromBranch(b, codename)),
	)
	const byVersion = new Map<string, Release>()
	// both branches can carry the same build, so keep one per version
	for (const r of found)
		if (r && !byVersion.has(r.version)) byVersion.set(r.version, r)
	return [...byVersion.values()].sort(
		(a, b) => Number(b.version) - Number(a.version),
	)
}
