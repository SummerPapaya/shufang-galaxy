import { motion } from 'framer-motion'
import type { Room } from '@/data/rooms'
import type { Book, OfficialEpisode } from '@/data/catalog'
import EpisodeList from '../reading/EpisodeList'
import { audioManager } from '@/audio/AudioManager'
import TypeGlow from '@/components/TypeGlow'
import { cn } from '@/lib/utils'
import { hexToRgba } from './utils'

/**
 * 信息区子组件（room.md §1 / §5）：标题块 / 引言 / 书目卡 / HUD 角注。
 * 全部强调色随 room.starColor 切换；入场时序按 §2（delayScale 在平行宇宙跳跃时压缩）。
 */

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1]

interface TimedProps {
  room: Room
  roomIndex: number
  /** 延迟倍率：首次入场 1，切换房间 0.7（§2 动画 1.2 倍速） */
  ds: number
  reduced: boolean
  className?: string
}

/** role 胶囊 + 房间标题 H1（逐字入场）+ 风格行 + 分隔细线 */
export function RoomHeading({ room, ds, reduced, className }: TimedProps) {
  const chars = Array.from(room.title)
  const base = 0.7 * ds
  return (
    <div className={className}>
      {/* role 胶囊标签 */}
      <motion.span
        className="inline-block rounded-full border px-3 py-1 font-hud text-[12px] uppercase tracking-[0.22em]"
        style={{ borderColor: hexToRgba(room.starColor, 0.4), color: room.starColor }}
        initial={reduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4, delay: base, ease: EASE_OUT }}
      >
        {room.role}
      </motion.span>

      {/* 房间标题 H1：40px Serif 700 + TypeGlow（光晕 starColor），逐字 stagger 60ms */}
      <h1 aria-label={room.title} className="mt-3 font-serif text-[30px] font-bold leading-tight tracking-[0.08em] text-starlight md:text-[34px] lg:text-[40px]">
        <TypeGlow glowColor={hexToRgba(room.starColor, 0.4)}>
          {reduced
            ? room.title
            : chars.map((ch, i) => (
                <motion.span
                  key={`${room.id}-ch-${i}`}
                  className="inline-block"
                  initial={{ opacity: 0, y: 24, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ duration: 0.5, delay: base + i * 0.06, ease: EASE_OUT }}
                >
                  {ch === ' ' ? ' ' : ch}
                </motion.span>
              ))}
        </TypeGlow>
      </h1>

      {/* 风格行：✦（starColor）+ gold 文字 */}
      <motion.p
        className="mt-2 flex items-center gap-2 text-[14px] text-gold"
        initial={reduced ? { opacity: 0 } : { opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.4, delay: base + 0.15, ease: EASE_OUT }}
      >
        <span aria-hidden style={{ color: room.starColor }}>
          ✦
        </span>
        {room.style}
      </motion.p>

      {/* 分隔细线 */}
      <motion.div
        aria-hidden
        className="mt-5 h-px w-full origin-left"
        style={{ background: `linear-gradient(to right, ${hexToRgba(room.starColor, 0.45)}, transparent)` }}
        initial={{ opacity: 0, scaleX: reduced ? 1 : 0.4 }}
        animate={{ opacity: 1, scaleX: 1 }}
        transition={{ duration: 0.6, delay: base + 0.2, ease: EASE_OUT }}
      />
    </div>
  )
}

/** 引言 quote：装饰引号 ❝ ❞ 从两侧划入 + 正文淡入 + 落款 */
export function RoomQuote({ room, ds, reduced, className }: TimedProps) {
  const base = 0.9 * ds
  return (
    <figure className={className} style={{ paddingLeft: 6 }}>
      <div className="flex">
        <motion.span
          aria-hidden
          className="mr-1 shrink-0 font-serif text-[32px] leading-none"
          style={{ color: hexToRgba(room.starColor, 0.5) }}
          initial={reduced ? { opacity: 0 } : { opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, delay: base, ease: EASE_OUT }}
        >
          ❝
        </motion.span>
        <motion.blockquote
          className="pt-3 font-serif text-[18px] font-normal leading-[1.9] text-starlight lg:text-[21px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduced ? 0.4 : 0.6, delay: base + 0.1 }}
        >
          {room.quote}
        </motion.blockquote>
        <motion.span
          aria-hidden
          className="-mr-1 ml-1 shrink-0 self-end font-serif text-[32px] leading-none"
          style={{ color: hexToRgba(room.starColor, 0.5) }}
          initial={reduced ? { opacity: 0 } : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, delay: base, ease: EASE_OUT }}
        >
          ❞
        </motion.span>
      </div>
      {/* 署名已隐藏
      <motion.figcaption
        className="mt-2 text-right font-hud text-[11px] tracking-[0.2em] text-starlight-dim"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5, delay: base + 0.25 }}
      >
        —— {room.reader}
      </motion.figcaption>
      */}
    </figure>
  )
}

export function RoomBook({
  room,
  ds,
  reduced,
  className,
  book,
  episode,
  onSelectBook,
  onPlay,
}: TimedProps & {
  book?: Book
  episode?: OfficialEpisode
  onSelectBook: (book: Book) => void
  onPlay: (episode: OfficialEpisode) => void
}) {
  return (
    <motion.div
      className={cn('py-1', className)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0.4 : 0.6, delay: 1.1 * ds }}
    >
      <h2 className="font-hud text-[12px] tracking-[0.22em] text-starlight-dim">朗读书目</h2>
      {room.books.length === 0 && <p className="mt-2 text-sm text-starlight-dim">暂无可收听书目</p>}
      <div className="mt-2.5 flex flex-wrap items-stretch gap-2">
        {room.books.map((entry) => {
          const active = book?.id === entry.id
          return (
            <button key={entry.id} type="button" data-cursor="interactive" data-cursor-color={room.starColor}
              aria-pressed={active} onClick={() => onSelectBook(entry)}
              className={cn('rounded-lg border px-3.5 py-2 text-left transition-colors', active ? 'text-starlight' : 'text-starlight-dim hover:text-starlight')}
              style={{
                borderColor: hexToRgba(room.starColor, active ? 0.65 : 0.22),
                background: active ? hexToRgba(room.starColor, 0.09) : 'rgba(245,240,230,0.03)',
              }}>
              <span className="block font-serif text-[14px] leading-snug">《{entry.title}》</span>
              {entry.author && <span className="mt-0.5 block text-xs">{entry.author}</span>}
            </button>
          )
        })}
      </div>
      {book && (
        <div className="mt-3 space-y-2">
          {book.creditNote && <p className="text-xs text-starlight-dim">{book.creditNote}</p>}
          {book.availabilityNote && <p className="text-xs text-starlight-dim">{book.availabilityNote}</p>}
          <EpisodeList episodes={book.episodes} currentId={episode?.id} onPlay={onPlay} onLeave={() => audioManager.stop()} />
          {!book.episodes.length && book.announcementUrl && (
            <a href={book.announcementUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-gold hover:underline">{book.announcementLabel ?? '查看发布记录'}</a>
          )}
        </div>
      )}
    </motion.div>
  )
}

/** HUD 角注：STAR No.0{i} · {ID} · 亮度 {starColor} */
export function HudNote({ room, roomIndex, ds, reduced, className }: TimedProps) {
  return (
    <motion.p
      className={cn('font-hud text-[12px] uppercase tracking-[0.22em] text-starlight-faint', className)}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5, delay: (reduced ? 0.2 : 1.3) * ds }}
    >
      STAR No.{String(roomIndex + 1).padStart(2, '0')} · {room.id.toUpperCase()} · {room.style}
    </motion.p>
  )
}
