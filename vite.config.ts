import { directoryEntry, directoryTerms } from './src/fleetDirectoryData'
import { makeDocuments } from './src/search/documents'
import { makePreview, partitionText } from './src/search/build'
import { compareMedia } from './src/mediaOrder'
import { fieldCard, lessonDirectory, lessonText, toolCard, toolSupplement } from './src/directoryData'
import type { Lesson, Resource } from './src/types'
import type { SoftwareFieldNote } from './src/softwareFieldData'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { directoryStyleIndex } from './scripts/directory-style-index'

// The panel preview, headings, postings and body pages share one snapshot.
// The original JSON files never become static dependencies of the search UI.
const searchId =
  /^virtual:orbital-search-(preview|headings|text|(?:words|body)-\d+)$/
async function mediaFiles() {
  return (await readdir(new URL('./research/', import.meta.url)))
    .filter((n) => /^media-.*\.json$/.test(n))
    .sort()
}
async function collectSearch() {
  const names = await mediaFiles()
  const files = [
    'learning.json',
    'library.json',
    'vehicles.json',
    'briefings.json',
    'workflows.json',
    'research-dossiers-v10.json',
    ...names,
  ].map((name) => fileURLToPath(new URL('./research/' + name, import.meta.url)))
  const [lessons, resources, vehicles, news, workflows, dossiers, ...photos] =
    await Promise.all(
      files.map(async (file) => JSON.parse(await readFile(file, 'utf8'))),
    )
  const documents = makeDocuments({
    lessons,
    resources,
    vehicles,
    workflows,
    briefings: news.sort((a: { date: string }, b: { date: string }) =>
      b.date.localeCompare(a.date),
    ),
    dossiers: dossiers.dossiers,
    mediaItems: photos.filter(Array.isArray).flat().sort(compareMedia),
  })
  const ids = new Set<string>()
  for (const entry of documents) {
    if (ids.has(entry.id)) throw new Error('Duplicate search ID: ' + entry.id)
    ids.add(entry.id)
  }
  let text: ReturnType<typeof partitionText> | undefined
  return { files, documents, index: () => (text ??= partitionText(documents)) }
}

// Keep neighboring records together, without making either entire book a
// prerequisite of reading one article. The manifest contains only known IDs.
function articlePages<T extends { id: string }>(rows: T[]) {
  const pages: T[][] = []
  const seen = new Set<string>()
  let bytes = 0
  for (const row of rows) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(row.id) || seen.has(row.id))
      throw new Error('Invalid reading ID: ' + row.id)
    seen.add(row.id)
    const size = Buffer.byteLength(JSON.stringify(row))
    if (!pages.length || bytes + size > 32000) {
      pages.push([])
      bytes = 0
    }
    pages[pages.length - 1].push(row)
    bytes += size
  }
  return pages
}

async function collectDirectories() {
  const files = [
    'learning.json', 'library.json', 'knowledge-graph.json',
    'software-field-notes-v24.json', ...(await mediaFiles()),
  ].map(name => fileURLToPath(new URL('./research/' + name, import.meta.url)))
  const rows = await Promise.all(files.map(async file => JSON.parse(await readFile(file, 'utf8'))))
  const lessons: Lesson[] = rows[0], tools: Resource[] = rows[1]
  const notes: SoftwareFieldNote[] = rows[3]
  const photos = rows.slice(4).filter(Array.isArray).flat().sort(compareMedia)
  const indexes = {
    'lesson-index': lessonDirectory(lessons, rows[2], photos),
    'lesson-terms': Object.fromEntries(lessons.map(l => [l.id, lessonText(l)])),
    'tool-index': tools.map(toolCard),
    'tool-terms': Object.fromEntries(tools.map(r =>
      [r.id, toolSupplement(r, notes.find(n => n.id === r.id))])),
    'bench-tools': tools.map(({ id, title, tags }) => ({ id, title, tags })),
    'field-index': notes.map(fieldCard),
  }
  const pages = { lesson: articlePages(lessons), tool: articlePages(tools) }
  return { files, indexes, pages }
}

const directoryId = /^virtual:orbital-((?:lesson|tool)-(?:index|terms|pages|page-\d+)|bench-tools|field-index)$/

// Derive small client indexes from the same records as the reader, in dev and production.
function catalogIndexes(): Plugin {
  const profileIndex = 'virtual:orbital-profiles'
  const profilePrefix = 'virtual:orbital-profile-'
  const isProfile = (id: string) =>
    id === profileIndex || id.startsWith(profilePrefix)
  const profilePath = fileURLToPath(
    new URL('./research/vehicles.json', import.meta.url),
  )
  // A single read for the directory and all generated records, with explicit
  // invalidation in development. No address supplied by a reader becomes a path.
  let profiles: Promise<Map<string, unknown>> | undefined
  let search: ReturnType<typeof collectSearch> | undefined
  let directories: ReturnType<typeof collectDirectories> | undefined
  const modules = [
    'virtual:orbital-directory',
    'virtual:orbital-journal-cover',
    'virtual:orbital-fleet-terms',
    'virtual:orbital-references',
    'virtual:orbital-fleet',
    'virtual:orbital-route-links',
    'virtual:orbital-review-flags',
  ]
  const sources = {
    lesson: { file: 'learning', fields: ['id', 'title', 'sources'] },
    resource: {
      file: 'library',
      fields: ['id', 'title', 'url', 'docsUrl', 'license', 'verifiedOn'],
    },
    vehicle: { file: 'vehicles', fields: ['id', 'name', 'sources'] },
    briefing: {
      file: 'briefings',
      fields: ['id', 'title', 'source', 'date', 'publishedOn'],
    },
  }
  const pick = (records: Record<string, unknown>[], fields: string[]) =>
    records.map((record) =>
      Object.fromEntries(fields.map((field) => [field, record[field]])),
    )
  const serialize = (value: unknown) =>
    `export default ${JSON.stringify(value)}`
  return {
    name: 'orbital-catalog-indexes',
    watchChange(id) {
      if (id.replaceAll('\\', '/').includes('/research/')) {
        search = undefined
        directories = undefined
      }
      if (id.replaceAll('\\', '/') === profilePath.replaceAll('\\', '/'))
        profiles = undefined
    },
    resolveId(source) {
      if (directoryId.test(source)) return '\0' + source
      if (searchId.test(source)) return '\0' + source
      if (isProfile(source)) return '\0' + source
      if (modules.includes(source)) return '\0' + source
    },
    async load(source) {
      // The first Mercury plate is part of the lazy intelligence view. Its
      // 192 px thumbnail can paint with the view, without a second round trip.
      if (source === '\0virtual:orbital-journal-cover') {
        const file = fileURLToPath(new URL('./public/images/plates/separated-192.webp', import.meta.url))
        this.addWatchFile(file)
        return serialize('data:image/webp;base64,' + (await readFile(file)).toString('base64'))
      }
      const directory = source.startsWith('\0') && directoryId.exec(source.slice(1))?.[1]
      if (directory) {
        const snapshot = await (directories ??= collectDirectories().catch(error => {
          directories = undefined
          throw error
        }))
        snapshot.files.forEach(file => this.addWatchFile(file))
        if (Object.hasOwn(snapshot.indexes, directory))
          return serialize(snapshot.indexes[directory as keyof typeof snapshot.indexes])
        const [kind, part, number] = directory.split('-')
        const pages = kind === 'lesson' ? snapshot.pages.lesson : snapshot.pages.tool
        if (part === 'pages') {
          const loaders = pages.map((_, i) =>
            '()=>import("virtual:orbital-' + kind + '-page-' + i + '").then(m=>m.default)')
          const entries = pages.flatMap((page, i) =>
            page.map(row => '[' + JSON.stringify(row.id) + ',pages[' + i + ']]'))
          return 'const pages=[' + loaders.join(',') + '];export default new Map([' + entries.join(',') + '])'
        }
        const rows = pages[Number(number)]
        if (!rows) this.error('Unknown article page ' + directory)
        return serialize(rows)
      }
      const key = source.startsWith('\0') && searchId.exec(source.slice(1))?.[1]
      if (key) {
        const snapshot = await (search ??= collectSearch().catch((error) => {
          search = undefined
          throw error
        }))
        snapshot.files.forEach((file) => this.addWatchFile(file))
        if (key === 'preview') return serialize(makePreview(snapshot.documents))
        if (key === 'headings')
          return serialize(
            snapshot.documents.map(({ searchText, ...heading }) => heading),
          )
        const { words, bodies, aliases, block } = snapshot.index()
        if (key === 'text') {
          const loaders = (name: string, rows: unknown[]) =>
            '[' +
            rows
              .map(
                (_, i) =>
                  '()=>import("virtual:orbital-search-' +
                  name +
                  '-' +
                  i +
                  '").then(m=>m.default)',
              )
              .join(',') +
            ']'
          return (
            'export default {aliases:' +
            JSON.stringify(aliases) +
            ',block:' +
            JSON.stringify(block) +
            ',words:' +
            loaders('words', words) +
            ',bodies:' +
            loaders('body', bodies) +
            '}'
          )
        }
        const [kind, id] = key.split('-')
        const value = (kind === 'words' ? words : bodies)[Number(id)]
        if (!value) this.error('Unknown search block ' + key)
        return serialize(value)
      }
      if (source.startsWith('\0') && isProfile(source.slice(1))) {
        this.addWatchFile(profilePath)
        profiles ??= readFile(profilePath, 'utf8').then((data) => {
          const records = new Map<string, unknown>()
          for (const row of JSON.parse(data)) {
            if (!/^[a-z0-9][a-z0-9-]*$/.test(row.id) || records.has(row.id))
              throw new Error('Invalid vehicle identifier ' + row.id)
            records.set(row.id, row)
          }
          return records
        })
        const records = await profiles
        if (source.slice(1) === profileIndex) {
          const entries = Array.from(
            records.keys(),
            (id) =>
              '[' +
              JSON.stringify(id) +
              ',()=>import(' +
              JSON.stringify(profilePrefix + id) +
              ').then(m=>m.default)]',
          )
          return 'export default new Map([' + entries.join(',') + '])'
        }
        const id = source.slice(1 + profilePrefix.length)
        if (!records.has(id)) this.error('Unknown vehicle ' + id)
        return serialize(records.get(id))
      }
      if (!source.startsWith('\0') || !modules.includes(source.slice(1))) return
      const read = async (name: string) => {
        const path = fileURLToPath(
          new URL(`./research/${name}.json`, import.meta.url),
        )
        this.addWatchFile(path)
        return JSON.parse(await readFile(path, 'utf8'))
      }
      if (source === '\0virtual:orbital-review-flags') {
        const result: Record<string, Record<string, string>> = {}
        const { records } = await read('tools-audit-v26')
        for (const item of records) {
          result[item.id] = Object.fromEntries(
            ['homepage', 'docs', 'application', 'license'].map((k) => [
              k,
              item[k].status,
            ]),
          )
        }
        return serialize(result)
      }
      if (source === '\0virtual:orbital-directory') {
        return serialize((await read('vehicles')).map(directoryEntry))
      }
      if (source === '\0virtual:orbital-fleet-terms') {
        const records = await read('vehicles')
        return serialize(
          Object.fromEntries(
            records.map((v: Parameters<typeof directoryTerms>[0]) => [
              v.id,
              directoryTerms(v),
            ]),
          ),
        )
      }
      if (source === '\0virtual:orbital-fleet') {
        return serialize(
          pick(await read('vehicles'), [
            'id',
            'name',
            'family',
            'type',
            'country',
            'year',
            'organization',
            'mission',
          ]),
        )
      }
      if (source === '\0virtual:orbital-route-links') {
        const plans = [
          ...(await read('workflows')),
          ...(await read('research-dossiers-v10')).dossiers,
        ]
        const links: Record<string, unknown> = {}
        for (const [kind, { file, fields }] of Object.entries(sources)) {
          const ids = new Set(plans.flatMap((plan) => plan[kind + 'Ids'] || []))
          const records = await read(file)
          if (kind === 'resource') links.resourceCount = records.length
          const items = records.filter((item: { id: string }) =>
            ids.has(item.id),
          )
          // Preserve the ordering of citations in existing dossier exports.
          if (kind === 'briefing')
            items.sort((a: { date: string }, b: { date: string }) =>
              b.date.localeCompare(a.date),
            )
          links[kind + 's'] = pick(items, fields)
        }
        return serialize(links)
      }
      const references: Record<string, unknown> = {}
      for (const [kind, { file }] of Object.entries(sources)) {
        for (const item of await read(file)) {
          if (Object.hasOwn(references, item.id))
            this.error(`Duplicate reading ID: ${item.id}`)
          references[item.id] = {
            kind,
            id: item.id,
            title: item.title ?? item.name,
          }
        }
      }
      return serialize(references)
    },
  }
}
export default defineConfig({
  base: './',
  plugins: [react(), catalogIndexes(), directoryStyleIndex()],
  build: { manifest: true },
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
})
