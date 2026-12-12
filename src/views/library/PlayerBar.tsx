import { useState } from 'react'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'
import { audioManager } from '@/audio/AudioManager'
import type { Book, OfficialEpisode } from '@/data/catalog'
import EpisodeList from '../reading/EpisodeList'
import ShelfPlayer from '../room/ShelfPlayer'
import { hexToRgba } from '../room/utils'
import { formatLibraryAuthor } from './formatAuthor'

interface PlayerBarProps {
  book: Book
  reduced: boolean
  onClose: () => void
}

export default function PlayerBar({ book, reduced, onClose }: PlayerBarProps) {
  const [episode, setEpisode] = useState(() => book.episodes.find((entry) => entry.source === 'shufang'))

  const playEpisode = (entry: OfficialEpisode) => {
    setEpisode(entry)
    audioManager.play(entry.id, entry.audio)
  }

  return (
    <motion.section
      aria-label="图书馆单集"
      initial={{ opacity: 0, y: reduced ? 0 : 32 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reduced ? 0 : 32 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-5"
    >
      <div
        className="flex max-h-[85dvh] w-[min(96vw,660px)] flex-col gap-2 overflow-y-auto rounded-xl border bg-void/95 p-3.5 text-starlight backdrop-blur-md sm:p-4"
        style={{ borderColor: hexToRgba(book.starColor, 0.36) }}
      >
        <header className="flex items-start justify-between gap-3 px-1">
          <div className="min-w-0">
            <h2 className="font-serif text-base leading-tight">《{book.title}》</h2>
            <p className="mt-1 text-xs text-starlight-dim">{[formatLibraryAuthor(book.author), book.reader].filter(Boolean).join(' · ')}</p>
            {book.creditNote && <p className="mt-0.5 text-xs text-starlight-dim">{book.creditNote}</p>}
            {book.availabilityNote && <p className="mt-0.5 text-xs text-starlight-dim">{book.availabilityNote}</p>}
          </div>
          <button type="button" aria-label="关闭播放器" onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-starlight-faint/50 text-starlight-dim hover:text-starlight">
            <X size={15} aria-hidden />
          </button>
        </header>
        {episode && <ShelfPlayer episode={episode} bookTitle={book.title} reader={book.reader} color={book.starColor} reduced={reduced} />}
        <div className="scrollbar-starfield min-h-0 overflow-y-auto overscroll-contain" style={{ maxHeight: 'min(38dvh, 19rem)' }}>
          <EpisodeList episodes={book.episodes} currentId={episode?.id} onPlay={playEpisode} onLeave={() => audioManager.stop()} />
        </div>
        {book.officialUrl && <a href={book.officialUrl} target="_blank" rel="noopener noreferrer" className="w-fit px-1 text-xs text-gold hover:underline">官网书目</a>}
        {!book.episodes.length && book.announcementUrl && (
          <a href={book.announcementUrl} target="_blank" rel="noopener noreferrer" className="w-fit px-1 text-xs text-gold hover:underline">{book.announcementLabel ?? '查看发布记录'}</a>
        )}
      </div>
    </motion.section>
  )
}
