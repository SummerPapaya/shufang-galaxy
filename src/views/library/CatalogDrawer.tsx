import { useMemo, useState } from 'react'
import type { Book, Catalog } from '@/data/catalog'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Search } from 'lucide-react'
import { formatLibraryAuthor } from './formatAuthor'

interface CatalogDrawerProps {
  catalog: Catalog | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSelect: (book: Book) => void
}

const collator = new Intl.Collator('zh-Hans-CN-u-co-pinyin', { numeric: true })
const compact = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[\s,、·・《》]/g, '')
const sourceLabels = { shufang: '官网可播', lizhi: '荔枝节目', qingting: '蜻蜓 FM 存档' }

export default function CatalogDrawer({ catalog, open, onOpenChange, onSelect }: CatalogDrawerProps) {
  const [query, setQuery] = useState('')
  const [reader, setReader] = useState('')
  const readers = useMemo(() => [...(catalog?.readers ?? [])].sort((a, b) => collator.compare(a.name, b.name)), [catalog])
  const selectedIds = reader ? new Set(catalog?.booksByReader.get(reader)?.map(({ id }) => id)) : null
  const term = compact(query)
  const books = (catalog?.books ?? []).filter((book) => (!selectedIds || selectedIds.has(book.id)) &&
    compact(book.title + ' ' + book.reader + ' ' + formatLibraryAuthor(book.author)).includes(term))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        type="button"
        disabled={!catalog}
        className="flex items-center gap-1.5 rounded-full border border-gold/50 px-3 py-1.5 font-hud text-[11px] text-gold transition-colors hover:bg-gold/10 disabled:opacity-40"
      >
        <Search size={13} aria-hidden /> 书目索引
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}
        className="flex max-h-[85dvh] min-h-0 flex-col gap-3.5 border-starlight-faint/40 bg-void text-starlight sm:max-w-[650px]"
      >
        <DialogTitle className="font-serif text-xl font-normal">书目索引</DialogTitle>
        <div className="flex flex-wrap gap-2">
          <label className="min-w-[8rem] flex-1">
            <span className="sr-only">搜索书名、作者或朗读者</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索书名、作者或朗读者"
              className="w-full rounded-md border border-starlight-faint/60 bg-nebula-deep px-3 py-2 text-base text-starlight placeholder:text-starlight-dim" />
          </label>
          <label>
            <span className="sr-only">按朗读者筛选</span>
            <select value={reader} onChange={(event) => setReader(event.target.value)}
              className="rounded-md border border-starlight-faint/60 bg-nebula-deep px-3 py-2 text-base text-starlight">
              <option value="">所有朗读者</option>
              {readers.map(({ name }) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
        </div>
        <p aria-live="polite" className="text-xs text-starlight-dim">
          {books.length ? `${books.length} 本` : '没有符合条件的书目'}
        </p>
        <ul className="scrollbar-starfield min-h-0 overflow-y-auto overscroll-contain">
          {books.map((book) => {
            const source = book.episodes[0]?.source
            return (
              <li key={book.id} className="border-b border-starlight-faint/20 last:border-0">
                <button type="button" onClick={() => onSelect(book)}
                  className="flex w-full items-center justify-between gap-2 rounded px-2 py-2.5 text-left hover:bg-white/10 focus-visible:ring-1 focus-visible:ring-gold">
                  <span className="min-w-0">
                    <span className="block font-serif text-sm">《{book.title}》</span>
                    <span className="mt-0.5 block text-xs text-starlight-dim">{[book.reader, formatLibraryAuthor(book.author)].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="shrink-0 text-xs text-gold">{source ? sourceLabels[source] : '待补音频'}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
