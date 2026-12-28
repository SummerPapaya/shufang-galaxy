import { useEffect, useState } from 'react'

interface CatalogLink {
  title: string
  pageUrl: string
}

export interface OfficialEpisode extends CatalogLink {
  id: string
  source: 'shufang'
  audio: string
  alternateUrl?: string
}

export type ReadingEpisode = OfficialEpisode | (CatalogLink & { id: string; source: 'lizhi' | 'qingting' })

export interface Book {
  id: string
  title: string
  spineTitle?: string
  author: string
  reader: string
  starColor: string
  episodes: ReadingEpisode[]
  officialUrl?: string
  announcements: { url: string; label: string }[]
  creditNote?: string
  availabilityNote?: string
}

export interface CatalogReader {
  name: string
  aliases: string[]
  roomId?: string
  bookIds: string[]
  mentionBookIds: string[]
  projectBookIds: string[]
  profileUrl?: string
}

interface RawOfficialEpisode extends CatalogLink {
  originAudioUrl: string
  likelyLizhiPageUrl?: string
}

interface RawBook {
  id: string
  book: string
  author: string
  officialBookUrl?: string
  readingCredits: { name: string; note?: string }[]
  projectEntries: { reader: string; author: string }[]
  mentions: { names: string[]; url: string; label?: string }[]
  availabilityNote?: string
  officialEpisodes: RawOfficialEpisode[]
  lizhiEpisodes: (CatalogLink & { id: string; likelyOfficialPageUrl?: string })[]
  qingtingEpisodes?: (CatalogLink & { id: string })[]
}

interface RawCatalog {
  readers: (Omit<CatalogReader, 'profileUrl'> & { evidence: { officialProfile?: string } })[]
  books: RawBook[]
  libraryFeatures: { bookId: string; spineTitle?: string; starColor?: string }[]
  otherPrograms: { shufang: RawOfficialEpisode[] }
}

export interface Catalog {
  readers: CatalogReader[]
  books: Book[]
  booksByReader: Map<string, Book[]>
}

const DEFAULT_BOOK_COLOR = '#ffd9a0'
const ANNIVERSARY_ID = 'ten-years'
const titleOrder = new Intl.Collator('zh-Hans-CN-u-co-pinyin', { numeric: true })

function compareBooks(a: Book, b: Book): number {
  if (a.id === ANNIVERSARY_ID) return -1
  if (b.id === ANNIVERSARY_ID) return 1
  return titleOrder.compare(a.title, b.title)
}

function officialEpisode(ep: RawOfficialEpisode): OfficialEpisode {
  return {
    id: ep.pageUrl,
    title: ep.title,
    source: 'shufang',
    audio: ep.originAudioUrl,
    pageUrl: ep.pageUrl,
    alternateUrl: ep.likelyLizhiPageUrl,
  }
}

function readCatalog(raw: RawCatalog): Catalog {
  const readers = raw.readers.map(({ evidence, ...reader }) => ({
    ...reader,
    profileUrl: evidence.officialProfile,
  }))
  const presentation = new Map(raw.libraryFeatures.map((entry) => [entry.bookId, entry]))
  const books = raw.books.map((entry): Book => {
    const confirmedNames = [...new Set(entry.readingCredits.map(({ name }) => name))]
    const publishedEpisodes = entry.officialEpisodes.map(officialEpisode)
    const matches = new Set(publishedEpisodes.map(({ pageUrl }) => pageUrl))
    const externalEpisodes = entry.lizhiEpisodes
      .filter(({ likelyOfficialPageUrl }) => !likelyOfficialPageUrl || !matches.has(likelyOfficialPageUrl))
      .map((ep): ReadingEpisode => ({ id: 'lizhi:' + ep.id, title: ep.title, pageUrl: ep.pageUrl, source: 'lizhi' }))
    const archiveEpisodes = (entry.qingtingEpisodes ?? [])
      .map((ep): ReadingEpisode => ({ id: 'qingting:' + ep.id, title: ep.title, pageUrl: ep.pageUrl, source: 'qingting' }))
    return {
      id: entry.id,
      title: entry.book,
      author: entry.author || entry.projectEntries[0]?.author || '',
      reader: confirmedNames.join('、') || '朗读署名待核',
      starColor: presentation.get(entry.id)?.starColor ?? DEFAULT_BOOK_COLOR,
      spineTitle: presentation.get(entry.id)?.spineTitle,
      episodes: [...publishedEpisodes, ...externalEpisodes, ...archiveEpisodes],
      officialUrl: entry.officialBookUrl,
      announcements: entry.mentions.map(({ url, label }) => ({
        url,
        label: label ?? '查看发布记录',
      })),
      creditNote: entry.readingCredits.find(({ note }) => note)?.note,
      availabilityNote: entry.availabilityNote,
    }
  })

  const anniversary = raw.otherPrograms.shufang.find((ep) => new URL(ep.pageUrl).pathname === '/10-years.html')
  if (anniversary) {
    books.unshift({
      id: ANNIVERSARY_ID,
      title: '书房十周年特别企划',
      author: '一个人的书房',
      reader: '朗读者们',
      starColor: DEFAULT_BOOK_COLOR,
      episodes: [officialEpisode(anniversary)],
      officialUrl: anniversary.pageUrl,
      announcements: [],
    })
  }

  books.sort(compareBooks)
  const byId = new Map(books.map((book) => [book.id, book]))
  const booksByReader = new Map(readers.map((reader) => {
    const ids = new Set([...reader.projectBookIds, ...reader.bookIds, ...reader.mentionBookIds])
    return [reader.name, [...ids].flatMap((id) => {
      const book = byId.get(id)
      return book ? [book] : []
    })] as const
  }))

  return { readers, books, booksByReader }
}

let cached: Catalog | null = null
let inflight: Promise<Catalog> | null = null

export function fetchCatalog(): Promise<Catalog> {
  if (cached) return Promise.resolve(cached)
  if (!inflight) {
    inflight = import('../../docs/shufang-catalog.json')
      .then(({ default: raw }) => {
        cached = readCatalog(raw)
        return cached
      })
      .finally(() => { inflight = null })
  }
  return inflight
}

export function useCatalog() {
  const [catalog, setCatalog] = useState(cached)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchCatalog().then(
      (data) => { if (!cancelled) setCatalog(data) },
      (reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason : new Error(String(reason)))
      },
    )
    return () => { cancelled = true }
  }, [])

  return { catalog, error }
}
