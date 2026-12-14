import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Book } from '@/data/catalog'
import { formatLibraryAuthor } from './formatAuthor'
import './RingCarousel.css'

interface RingCarouselProps {
  books: Book[]
  reduced: boolean
  paused: boolean
  activeBook: Book | null
  onSelect: (book: Book) => void
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const wrap = (value: number, count: number) => ((value % count) + count) % count
const colors = ['#f4cc90', '#94b6ee', '#cba9e6', '#97d6cf', '#e6a9ae', '#b4bbf2', '#96c6de']

function bookColor(book: Book, index: number) {
  return book.starColor === '#ffd9a0' ? colors[index % colors.length] : book.starColor
}

function geometry() {
  const width = window.innerWidth
  const narrow = width <= 640
  return {
    radius: clamp(width * 0.59, 235, 1250),
    pitch: narrow ? 78 : 100,
  }
}

// Position is measured in books. Only the visible arc is mounted, including
// neighbours across the last/first boundary. Angular spacing is independent of catalogue size.
export default function RingCarousel({ books, reduced, paused, activeBook, onSelect }: RingCarouselProps) {
  const count = books.length
  const [layout, setLayout] = useState(geometry)
  const [position, setPosition] = useState(0)
  const [hovered, setHovered] = useState<number | null>(null)
  const [zoom, setZoom] = useState(1)
  const [edge, setEdge] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const motion = useRef({ position: 0, velocity: 0, edgeSpeed: 0, wheeling: false, target: null as number | null })
  const drag = useRef({ id: -1, startX: 0, lastX: 0, lastTime: 0, moved: false })
  const pinch = useRef<{ distance: number; zoom: number } | null>(null)
  const nearest = Math.round(position)
  const front = wrap(nearest, count)
  const preview = hovered ?? front
  const book = books[preview]
  const pitch = layout.pitch * zoom
  const radius = layout.radius
  const halfArc = Math.ceil(1.28 * radius / pitch)
  const visibleCount = Math.min(count, halfArc * 2 + 1)

  const stopEdge = useCallback(() => {
    motion.current.edgeSpeed = 0
    setEdge(0)
  }, [])

  const moveTo = useCallback((index: number, instant = false) => {
    const state = motion.current
    stopEdge()
    setHovered(null)
    state.velocity = 0
    const distance = wrap(index - state.position + count / 2, count) - count / 2
    if (instant || reduced || Math.abs(distance) > 6) {
      state.target = null
      state.position = wrap(index, count)
      setPosition(state.position)
    } else {
      state.target = state.position + distance
    }
  }, [count, reduced, stopEdge])

  const step = useCallback((direction: number) => {
    const state = motion.current
    moveTo(Math.round(state.target ?? state.position) + direction)
  }, [moveTo])

  // Keep keyboard focus on the newly centred spine, including after wrapping.
  useEffect(() => {
    const root = rootRef.current
    if (!root || !document.activeElement?.matches('[data-book-index]:focus-visible')) return
    root.querySelector<HTMLButtonElement>('[data-book-index][tabindex="0"]')?.focus({ preventScroll: true })
  }, [front])

  useEffect(() => {
    if (!activeBook) return
    const frame = requestAnimationFrame(() => moveTo(books.indexOf(activeBook)))
    return () => cancelAnimationFrame(frame)
  }, [activeBook, books, moveTo])

  useEffect(() => {
    const resize = () => setLayout(geometry())
    const stop = () => {
      drag.current.id = -1
      pinch.current = null
      moveTo(Math.round(motion.current.position), true)
    }
    const frame = paused ? requestAnimationFrame(stop) : 0
    window.addEventListener('resize', resize)
    window.addEventListener('blur', stop)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      window.removeEventListener('blur', stop)
    }
  }, [moveTo, paused])

  useEffect(() => {
    if (paused) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const state = motion.current
      if (drag.current.id !== -1 || pinch.current || state.wheeling) return
      if (state.edgeSpeed) {
        state.position += state.edgeSpeed * dt
      } else if (state.velocity) {
        state.position += state.velocity * dt
        state.velocity *= Math.exp(-5 * dt)
        if (Math.abs(state.velocity) < 0.65) state.velocity = 0
      } else {
        const target = state.target ?? Math.round(state.position)
        const distance = target - state.position
        if (!distance && state.target === null) return
        if (reduced || Math.abs(distance) < 0.002) {
          state.position = wrap(target, count)
          state.target = null
        } else {
          state.position += distance * (1 - Math.exp(-16 * dt))
        }
      }
      setPosition(state.position)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [paused, reduced, count])

  useEffect(() => {
    if (paused) return
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return
      if (event.key === 'ArrowLeft') step(-1)
      else if (event.key === 'ArrowRight') step(1)
      else if (event.key === 'Home') moveTo(0)
      else if (event.key === 'End') moveTo(count - 1)
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [count, paused, step, moveTo])

  useEffect(() => {
    const el = rootRef.current
    if (!el || paused) return
    let wheelTimer = 0
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || pinch.current || drag.current.id !== -1) return
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      if (!delta) return
      event.preventDefault()
      stopEdge()
      setHovered(null)
      const state = motion.current
      const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? pitch * 3 : 1
      state.velocity = 0
      state.target = null
      state.position += clamp(delta * unit / pitch, -4, 4)
      state.wheeling = true
      window.clearTimeout(wheelTimer)
      wheelTimer = window.setTimeout(() => { state.wheeling = false }, 100)
      setPosition(state.position)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    const state = motion.current
    return () => {
      window.clearTimeout(wheelTimer)
      state.wheeling = false
      el.removeEventListener('wheel', onWheel)
    }
  }, [paused, pitch, stopEdge])

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (paused || event.button !== 0 || !event.isPrimary || pinch.current) return
    stopEdge()
    motion.current.target = null
    motion.current.velocity = 0
    drag.current = {
      id: event.pointerId, startX: event.clientX, lastX: event.clientX,
      lastTime: performance.now(), moved: false,
    }
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (paused || pinch.current) return
    const gesture = drag.current
    const state = motion.current
    if (gesture.id === -1) {
      if (event.pointerType !== 'mouse' || event.buttons) return
      const x = event.clientX / window.innerWidth * 2 - 1
      const y = event.clientY / window.innerHeight
      const intensity = y > 0.28 && y < 0.78 ? clamp((Math.abs(x) - 0.64) / 0.36, 0, 1) : 0
      if (intensity && !reduced) {
        state.target = null
        state.velocity = 0
        state.edgeSpeed = Math.sign(x) * (0.6 + 8 * intensity ** 1.5)
        setEdge(Math.sign(x))
        setHovered(null)
      } else {
        stopEdge()
        const spine = (event.target as Element).closest<HTMLElement>('[data-book-index]')
        if (spine && !state.velocity && !state.wheeling && state.target === null) {
          setHovered(Number(spine.dataset.bookIndex))
        } else if (y > 0.28 && !spine) {
          setHovered(null)
        }
      }
      return
    }
    if (gesture.id !== event.pointerId) return
    if (!gesture.moved) {
      if (Math.abs(event.clientX - gesture.startX) < 6) return
      gesture.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
      setHovered(null)
    }
    const now = performance.now()
    const delta = (gesture.lastX - event.clientX) / pitch
    const speed = delta * 1000 / Math.max(8, now - gesture.lastTime)
    state.position += delta
    state.velocity = clamp((state.velocity + speed) / 2, -22, 22)
    gesture.lastTime = now
    gesture.lastX = event.clientX
    setPosition(state.position)
  }

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const gesture = drag.current
    if (gesture.id !== event.pointerId) return
    gesture.id = -1
    if (event.type === 'pointercancel' || reduced || performance.now() - gesture.lastTime > 80) {
      motion.current.velocity = 0
    }
  }

  return (
    <div
      ref={rootRef}
      className="library-orbit absolute inset-0 select-none"
      role="region"
      aria-label="星空书廊"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onLostPointerCapture={endDrag}
      onPointerCancel={endDrag}
      onPointerLeave={() => {
        stopEdge()
        setHovered(null)
        if (!drag.current.moved) drag.current.id = -1
      }}
      onTouchStart={({ touches }) => {
        if (touches.length !== 2) return
        drag.current.id = -1
        drag.current.moved = true
        motion.current.velocity = 0
        const a = touches[0], b = touches[1]
        pinch.current = { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), zoom }
      }}
      onTouchMove={({ touches }) => {
        if (!pinch.current || touches.length !== 2 || pinch.current.distance < 8) return
        const a = touches[0], b = touches[1]
        const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
        setZoom(clamp(pinch.current.zoom * distance / pinch.current.distance, 0.72, 1.35))
      }}
      onTouchEnd={({ touches }) => { if (touches.length < 2) pinch.current = null }}
      onTouchCancel={() => { pinch.current = null }}
    >
      <div className="orbit-caption" role="group" aria-label="书籍信息">
        <p className="font-serif">{book.title}</p>
        <div>
          {book.author && <span>{formatLibraryAuthor(book.author)}</span>}
          <span>朗读 · {book.reader}</span>
          {book.officialUrl && (
            <a href={book.officialUrl} target="_blank" rel="noopener noreferrer"
              onPointerDown={event => event.stopPropagation()}>
              官网 <ArrowUpRight size={12} aria-hidden />
            </a>
          )}
        </div>
      </div>

      <div className="orbit-stage" style={{ '--zoom': zoom } as CSSProperties}>
        {Array.from({ length: visibleCount }, (_, slot) => {
          const offset = nearest + slot - Math.floor(visibleCount / 2)
          const index = wrap(offset, count)
          const item = books[index]
          const angle = (offset - position) * pitch / radius
          const depth = Math.cos(angle)
          const x = radius * Math.sin(angle)
          const z = radius * (depth - 1)
          const opacity = clamp((depth - 0.32) / 0.43, 0, 1)
          const color = bookColor(item, index)
          const title = item.spineTitle ?? item.title
          const author = formatLibraryAuthor(item.author)
          const textLength = title.length * 1.18 + author.length * 0.73
          return (
            <div
              key={item.id}
              className="orbit-slot"
              style={{
                '--tint': color,
                '--text-size': Math.min(1, 17 / textLength),
                opacity,
                pointerEvents: opacity > 0.25 ? 'auto' : 'none',
                transform: `perspective(${radius * 1.85}px) translate3d(${x}px, ${-42 * (1 - depth)}px, ${z}px) rotateY(${angle}rad)`,
              } as CSSProperties}
            >
              <button
                type="button"
                aria-label={`《${item.title}》，${item.reader}，查看单集`}
                data-book-index={index}
                data-current={preview === index}
                data-cursor="interactive"
                data-cursor-color={color}
                className="orbit-spine"
                tabIndex={index === front ? 0 : -1}
                onClick={event => {
                  if (event.detail && (drag.current.moved || pinch.current)) return
                  moveTo(index)
                  onSelect(item)
                }}
              >
                <span className="orbit-title font-serif">{title}</span>
                <span className="orbit-author font-hud">{author}</span>
              </button>
            </div>
          )
        })}
      </div>

      {!activeBook && (
        <nav className="orbit-navigation" aria-label="浏览全部书目"
          onPointerDown={event => event.stopPropagation()} onPointerMove={event => event.stopPropagation()}
          onPointerEnter={stopEdge}>
          <div className="orbit-controls">
            <button type="button" aria-label="上一本" onClick={() => step(-1)} data-active={edge < 0}>
              <ChevronLeft size={19} />
            </button>
            <div className="orbit-track">
              <input type="range" min={1} max={count} value={front + 1}
                aria-label="定位书目" aria-valuetext={`第 ${front + 1} 本，${books[front].title}`}
                onChange={event => moveTo(event.currentTarget.valueAsNumber - 1, true)} />
            </div>
            <span className="orbit-count font-hud"><b>{String(front + 1).padStart(3, '0')}</b> / {count}</span>
            <button type="button" aria-label="下一本" onClick={() => step(1)} data-active={edge > 0}>
              <ChevronRight size={19} />
            </button>
          </div>
          <p className="orbit-mouse-hint">{reduced ? '拖动书廊或按 ← → 浏览' : '鼠标移至两侧漫游 · 拖动书廊或按 ← → 浏览'}</p>
          <p className="orbit-touch-hint">左右滑动浏览 · 双指缩放</p>
        </nav>
      )}
    </div>
  )
}
