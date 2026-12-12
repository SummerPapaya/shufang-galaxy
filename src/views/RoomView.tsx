import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { Maximize2, Minimize2, ArrowLeft, ArrowRight } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useAppStore } from '@/store'
import { useRooms } from '@/data/rooms'
import type { Book, OfficialEpisode } from '@/data/catalog'
import { audioManager } from '@/audio/AudioManager'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'
import IllustrationStage from './room/IllustrationStage'
import ImmersiveRoom from './room/ImmersiveRoom'
import ShelfPlayer from './room/ShelfPlayer'
import StarDust from './room/StarDust'
import { HudNote, RoomBook, RoomHeading, RoomQuote } from './room/RoomInfo'
import { hexToRgba } from './room/utils'

/**
 * <RoomView> 书房详情视图（room.md）
 * - 2.5D 插画舞台（悬停视差 / 移动端漂移）+ 3 个脉冲热点（悬停气泡 / 点击诗意卡片）
 * - 拟物书架播放器：audioManager.play/toggleSample/seek，播放时 ambience ducking
 * - 信息区（标题 / 风格 / 语录 / 书目）强调色全部随 starColor 切换
 * - 入场：白场落地对焦（§2 时序）；退出：收拢 + 白场闪入后 closeRoom()
 * - ← / → 平行宇宙跳跃（面板滑出 + 白场淡入，动画 1.2 倍速）；ESC 返回星空
 */

const DuanStudy = lazy(() => import('./room/study3d/DuanStudy'))

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1]


function NavButton({
  children,
  color,
  onClick,
  ariaLabel,
}: {
  children: ReactNode
  color: string
  onClick: () => void
  ariaLabel: string
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      data-cursor="interactive"
      data-cursor-color={color}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className="room-nav-button"
      style={{ borderColor: hexToRgba(color, 0.3) }}
      onMouseEnter={(e) => (e.currentTarget.style.borderColor = hexToRgba(color, 0.7))}
      onMouseLeave={(e) => (e.currentTarget.style.borderColor = hexToRgba(color, 0.3))}
    >
      {children}
    </button>
  )
}

export default function RoomView() {
  const selectedRoomId = useAppStore((s) => s.selectedRoomId)
  const roomOrder = useAppStore((s) => s.roomOrder)
  const closeRoom = useAppStore((s) => s.closeRoom)
  const nextRoom = useAppStore((s) => s.nextRoom)
  const prevRoom = useAppStore((s) => s.prevRoom)

  const { rooms, error } = useRooms()
  const room = rooms.find(({ id }) => id === selectedRoomId)
  const reduced = useReducedMotion() ?? false
  const isMobile = useIsMobile()

  const [leaving, setLeaving] = useState(false)
  const [immersed, setImmersed] = useState(false)
  const [listening, setListening] = useState(false)
  useEffect(() => audioManager.subscribe((s) => setListening(s.playing)), [])
  const [activeHotspot, setActiveHotspot] = useState<number | null>(null)
  const [flash, setFlash] = useState({ index: -1, key: 0 })
  const [bookId, setBookId] = useState<string>()
  const [episodeId, setEpisodeId] = useState<string>()
  const stageScrollRef = useRef<HTMLDivElement>(null)

  // 平行宇宙跳跃方向（由 roomOrder 索引差推断，render 期间调整 state 模式）
  const [lastId, setLastId] = useState<string | null>(selectedRoomId)
  const [dir, setDir] = useState(1)
  if (lastId !== selectedRoomId) {
    const prevIdx = lastId ? roomOrder.indexOf(lastId) : -1
    const nextIdx = selectedRoomId ? roomOrder.indexOf(selectedRoomId) : -1
    if (prevIdx >= 0 && nextIdx >= 0 && prevIdx !== nextIdx) {
      // 末→首 回绕视为正向
      setDir(nextIdx === (prevIdx + 1) % roomOrder.length ? 1 : -1)
    }
    setLastId(selectedRoomId)
    setActiveHotspot(null)
    setBookId(undefined)
    setEpisodeId(undefined)
    setImmersed(false)
  }

  // 入场延迟倍率：首次白场落地 1，平行宇宙跳跃 0.7（1.2 倍速）
  const [firstId] = useState(selectedRoomId)
  const ds = reduced ? 0 : selectedRoomId === firstId ? 0.45 : 0.25

  const requestClose = useCallback(() => {
    setLeaving(true)
  }, [])

  // 键盘：ESC 返回星空；← → 切换书房
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.closest('input, textarea, select, [role=slider], [contenteditable=true]')) return
      if (e.key === 'Escape') {
        if (immersed) setImmersed(false)
        else requestClose()
      }
      else if (!immersed && e.key === 'ArrowRight') nextRoom()
      else if (!immersed && e.key === 'ArrowLeft') prevRoom()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [requestClose, nextRoom, prevRoom, immersed])

  // 切换房间 / 离开视图：停止当前 sample（300ms 淡出由 AudioManager 处理）
  useEffect(() => {
    return () => audioManager.stop()
  }, [selectedRoomId])

  if (!room) {
    // 数据仍在加载：星光闪烁骨架
    return (
      <div className="absolute inset-0 z-[30] flex items-center justify-center bg-void">
        <motion.p
          className="font-hud text-[11px] tracking-[0.35em] text-starlight-faint"
          animate={reduced ? { opacity: 0.6 } : { opacity: [0.25, 0.8, 0.25] }}
          transition={reduced ? { duration: 0.3 } : { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          {error ? '书房目录暂时无法加载' : '正在校准星轨 …'}
        </motion.p>
      </div>
    )
  }

  const roomIndex = Math.max(0, roomOrder.indexOf(room.id))

  const book = room.books.find((entry) => entry.id === bookId)
    ?? room.books.find((entry) => entry.episodes.length > 0)
    ?? room.books[0]
  const selected = book?.episodes.find((episode) => episode.id === episodeId) ?? book?.episodes[0]
  const episode = selected?.source === 'shufang' ? selected : undefined
  const handleSelectBook = (entry: Book) => {
    if (entry.id === book?.id) return
    audioManager.stop()
    setBookId(entry.id)
    setEpisodeId(undefined)
  }
  const handlePlay = (ep: OfficialEpisode) => {
    setEpisodeId(ep.id)
    audioManager.play(ep.id, ep.audio)
  }

  const guideToHotspot = (i: number) => {
    setFlash((f) => ({ index: i, key: f.key + 1 }))
    setActiveHotspot(i)
    if (isMobile) stageScrollRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
  }

  const topBar = (
    <div className="room-topbar">
      <NavButton color={room.starColor} onClick={requestClose} ariaLabel="返回星空"><ArrowLeft size={15} />星空</NavButton>
      <span className="room-position">{String(roomIndex + 1).padStart(2, '0')} <span>/ {String(roomOrder.length).padStart(2, '0')}</span></span>
      <div className="flex items-center gap-2">
        {room.img && <NavButton color={room.starColor} onClick={() => setImmersed(!immersed)} ariaLabel={immersed ? '退出沉浸观赏' : '沉浸观赏'}>
          {immersed ? <Minimize2 size={15} /> : <Maximize2 size={15} />}{immersed ? '退出沉浸' : '沉浸观赏'}
        </NavButton>}
        <NavButton color={room.starColor} onClick={prevRoom} ariaLabel="上一颗书房星"><ArrowLeft size={16} /></NavButton>
        <NavButton color={room.starColor} onClick={nextRoom} ariaLabel="下一颗书房星"><ArrowRight size={16} /></NavButton>
      </div>
    </div>
  )

  const stage = (
    <IllustrationStage
      room={room}
      enterDelay={reduced ? 0.1 : 0.3 * ds}
      reduced={reduced || listening}
      isMobile={isMobile}
      activeHotspot={activeHotspot}
      flash={flash}
      onActiveHotspot={setActiveHotspot}
    />
  )

  const player = book && episode && (
    <motion.div
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 1.1 * ds, ease: EASE_OUT }}
    >
      <ShelfPlayer episode={episode} bookTitle={book.title} reader={book.reader} color={room.starColor} reduced={reduced} />
    </motion.div>
  )

  return (
    <div className={cn('room-experience absolute inset-0 z-[30]', immersed && 'is-immersed', immersed && episode && 'has-study-player', immersed && room.id === 'duanjing' && 'is-study-three', listening && 'is-listening')} style={{ '--room-accent': room.starColor } as CSSProperties}>
      {room.img && <div className="room-atmosphere" aria-hidden key={`atmosphere-${room.id}`}><img src={room.img} alt="" /></div>}
      <div className="room-shade" aria-hidden />
      <StarDust seed={room.id} reduced={reduced || listening} />
      <div className="room-shell">
        {topBar}
        <AnimatePresence mode="wait" initial={false}>
          <motion.main key={room.id} className={cn('room-main scrollbar-starfield', !room.img && 'room-main-catalog')}
            initial={{ opacity: 0, y: reduced ? 0 : 12 }} animate={{ opacity: leaving ? 0 : 1, y: 0 }}
            exit={{ opacity: 0, x: reduced ? 0 : -16 * dir }} transition={{ duration: reduced ? 0.15 : 0.35, ease: EASE_OUT }}>
            {immersed ? room.id === 'duanjing' ? <Suspense fallback={<div className="study-loading">正在推开书房的门…</div>}><DuanStudy room={room} reduced={reduced} /></Suspense> : <ImmersiveRoom room={room} reduced={reduced} listening={listening} /> : <>
            {room.img && <div className="room-scene" ref={stageScrollRef}>
              {stage}
              <div className="room-scene-caption"><span>{listening ? '此刻，只听见书里的世界' : room.hotspots.length > 0 ? '轻触微光，发现书房里的故事' : '书房插画'}</span><span aria-hidden>✦</span></div>
            </div>}
            <section className="room-editorial scrollbar-starfield" aria-label="书房与朗读书目">
              {room.img && <p className="room-eyebrow">A ROOM AMONG THE STARS</p>}
              <RoomHeading room={room} roomIndex={roomIndex} ds={ds} reduced={reduced} />
              {room.quote && <RoomQuote room={room} roomIndex={roomIndex} ds={ds} reduced={reduced} />}
              {room.profileUrl && <a href={room.profileUrl} target="_blank" rel="noopener noreferrer" className="w-fit text-sm text-gold hover:underline">官网朗读者资料</a>}
              <RoomBook key={`book-${room.id}`} room={room} roomIndex={roomIndex} ds={ds} reduced={reduced}
                book={book} episode={episode} onSelectBook={handleSelectBook} onPlay={handlePlay} />
              {room.hotspots.length > 0 && <div className="room-objects">
                <p>房间里的小事</p>
                <div className="flex flex-wrap gap-2">{room.hotspots.map((spot, i) => (
                  <button key={i} type="button" aria-pressed={activeHotspot === i} onClick={() => guideToHotspot(i)} className="room-object-chip" data-cursor="interactive">
                    <span aria-hidden>0{i + 1}</span>{spot.label.split('·')[0].trim()}
                  </button>
                ))}</div>
              </div>}
            </section>
            </>}
          </motion.main>
        </AnimatePresence>
        <footer className="room-dock">
          <div className="room-dock-note"><span className="room-status-dot" />{listening ? '正在聆听' : '在这里，安静片刻'}<HudNote room={room} roomIndex={roomIndex} ds={ds} reduced={reduced} /></div>
          {player && <div className="room-dock-player">{player}</div>}
        </footer>
      </div>
      <motion.div aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-void" initial={{ opacity: 1 }} animate={{ opacity: leaving ? 1 : 0 }} transition={{ duration: reduced ? 0.15 : 0.35 }} onAnimationComplete={() => { if (leaving) closeRoom() }} />
    </div>
  )
}
