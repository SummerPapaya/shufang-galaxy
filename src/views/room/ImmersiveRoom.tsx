import { useCallback, useEffect, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useTransform } from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { Minus, Plus, RotateCcw, Move, X } from 'lucide-react'
import type { Room, RoomHotspot } from '@/data/rooms'
import { poeticLine, seededRandoms } from './utils'
import { clampCamera, focusCamera, zoomCameraAt, MIN_ZOOM, MAX_ZOOM } from './immersiveCamera'
import type { RoomCamera, RoomViewport } from './immersiveCamera'

function ScenePoint({ spot, index, size, x, y, zoom, active, onSelect }: {
  spot: RoomHotspot; index: number; size: number; x: MotionValue<number>; y: MotionValue<number>; zoom: MotionValue<number>; active: boolean; onSelect: () => void
}) {
  // Project separately from the picture so hit targets remain 44px at every zoom.
  const sx = useTransform(() => (spot.x - 0.5) * size * zoom.get() + x.get())
  const sy = useTransform(() => (spot.y - 0.5) * size * zoom.get() + y.get())
  return <motion.button type="button" className="immersive-point" style={{ x: sx, y: sy }} onClick={onSelect} aria-label={`靠近${spot.label.split('·')[0].trim()}`} aria-pressed={active}>
    <span className="immersive-point-core">{String(index + 1).padStart(2, '0')}</span>
    <span className="immersive-point-label">{spot.label.split('·')[0].trim()}</span>
  </motion.button>
}

export default function ImmersiveRoom({ room, reduced, listening }: { room: Room; reduced: boolean; listening: boolean }) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const dimensions = useRef<RoomViewport>({ width: 1, height: 1 })
  const [size, setSize] = useState(1)
  const [active, setActive] = useState<number | null>(null)
  const [zoomLabel, setZoomLabel] = useState(100)
  const [dragging, setDragging] = useState(false)
  const [failed, setFailed] = useState(false)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const zoom = useMotionValue(1)
  const dustX = useTransform(x, (v) => v * 0.07)
  const dustY = useTransform(y, (v) => v * 0.07)
  const lightX = useTransform(x, (v) => v * -0.025)
  const flights = useRef<Array<{ stop: () => void }>>([])
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const velocity = useRef({ x: 0, y: 0, time: 0 })
  useMotionValueEvent(zoom, 'change', (value) => setZoomLabel(Math.round(value * 100)))
  const stop = useCallback(() => { flights.current.forEach((flight) => flight.stop()); flights.current = [] }, [])
  const current = useCallback((): RoomCamera => ({ x: x.get(), y: y.get(), zoom: zoom.get() }), [x, y, zoom])
  const move = useCallback((camera: RoomCamera, duration = 0) => {
    stop()
    const next = clampCamera(camera, dimensions.current)
    if (duration && !reduced) {
      const transition = { duration, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] }
      flights.current = [animate(x, next.x, transition), animate(y, next.y, transition), animate(zoom, next.zoom, transition)]
    } else { x.set(next.x); y.set(next.y); zoom.set(next.zoom) }
  }, [stop, reduced, x, y, zoom])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const previousFocus = document.activeElement as HTMLElement | null
    viewport.focus({ preventScroll: true })
    let first = true
    const resize = () => {
      const rect = viewport.getBoundingClientRect()
      if (!first && rect.width === dimensions.current.width && rect.height === dimensions.current.height) return
      const oldSize = Math.max(dimensions.current.width, dimensions.current.height)
      const nextSize = Math.max(rect.width, rect.height)
      dimensions.current = { width: rect.width, height: rect.height }
      setSize(nextSize)
      const camera = current()
      move(first ? { x: 0, y: 0, zoom: 1.15 } : { ...camera, x: camera.x * nextSize / oldSize, y: camera.y * nextSize / oldSize }, first ? 1.1 : 0)
      first = false
    }
    const observer = new ResizeObserver(resize)
    observer.observe(viewport)
    resize()
    return () => { observer.disconnect(); stop(); previousFocus?.focus({ preventScroll: true }) }
  }, [current, move, stop])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      const rect = viewport.getBoundingClientRect()
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1)
      const camera = current()
      move(zoomCameraAt(camera, camera.zoom * Math.exp(-delta * 0.0015), { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 }, dimensions.current))
    }
    viewport.addEventListener('wheel', wheel, { passive: false })
    return () => viewport.removeEventListener('wheel', wheel)
  }, [current, move])

  const reset = () => { setActive(null); move({ x: 0, y: 0, zoom: 1 }, 0.7) }
  const select = (index: number) => { setActive(index); move(focusCamera(room.hotspots[index], dimensions.current), 0.85) }
  const changeZoom = (factor: number) => { const c = current(); move(zoomCameraAt(c, c.zoom * factor, { x: 0, y: 0 }, dimensions.current), 0.35) }
  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button,a') || event.button !== 0) return
    event.currentTarget.focus({ preventScroll: true })
    stop()
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    event.currentTarget.setPointerCapture(event.pointerId)
    velocity.current = { x: 0, y: 0, time: event.timeStamp }
    setDragging(true)
  }
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const previous = pointers.current.get(event.pointerId)
    if (!previous) return
    const before = Array.from(pointers.current.values())
    const next = { x: event.clientX, y: event.clientY }
    pointers.current.set(event.pointerId, next)
    const after = Array.from(pointers.current.values())
    const c = current()
    if (after.length === 2) {
      const mid = (points: typeof after) => ({ x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 })
      const dist = (points: typeof after) => Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
      const a = mid(before), b = mid(after)
      const rect = event.currentTarget.getBoundingClientRect()
      const camera = zoomCameraAt(c, c.zoom * dist(after) / Math.max(1, dist(before)), { x: a.x - rect.left - rect.width / 2, y: a.y - rect.top - rect.height / 2 }, dimensions.current)
      move({ ...camera, x: camera.x + b.x - a.x, y: camera.y + b.y - a.y })
      velocity.current = { x: 0, y: 0, time: event.timeStamp }
    } else if (after.length === 1) {
      const dx = next.x - previous.x, dy = next.y - previous.y
      const dt = Math.max(8, event.timeStamp - velocity.current.time)
      velocity.current = { x: dx / dt, y: dy / dt, time: event.timeStamp }
      move({ ...c, x: c.x + dx, y: c.y + dy })
    }
  }
  const endPointer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(event.pointerId)) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    if (pointers.current.size) return
    setDragging(false)
    const c = current(), v = velocity.current
    if (event.type === 'pointerup' && event.timeStamp - v.time < 100) move({ ...c, x: c.x + v.x * 100, y: c.y + v.y * 100 }, 0.45)
  }

  return <motion.div className="immersive-room" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0.1 : 0.55 }}>
    <div ref={viewportRef} className="immersive-viewport" data-dragging={dragging} tabIndex={0} role="region" aria-label={`${room.reader}的书房近景，拖动环顾，方向键移动，加减键缩放，Home复位`} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endPointer} onPointerCancel={endPointer} onLostPointerCapture={endPointer}
      onKeyDown={(event) => {
        if (event.metaKey || event.ctrlKey || event.altKey || (event.target as HTMLElement).closest('button')) return
        const directions: Record<string, [number, number]> = { ArrowLeft: [100, 0], ArrowRight: [-100, 0], ArrowUp: [0, 100], ArrowDown: [0, -100] }
        if (directions[event.key]) { event.preventDefault(); event.stopPropagation(); const [dx, dy] = directions[event.key]; const c = current(); move({ ...c, x: c.x + dx, y: c.y + dy }, 0.2) }
        else if (['+', '=', '-', 'Home'].includes(event.key)) { event.preventDefault(); event.stopPropagation(); if (event.key === 'Home') reset(); else changeZoom(event.key === '-' ? 1 / 1.2 : 1.2) }
      }}>
      <motion.div className="immersive-art-plane" style={{ width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, x, y, scale: zoom }}>
        <img src={room.img} alt={`${room.reader}的书房全景插画`} draggable={false} onError={() => setFailed(true)} />
        <div className="immersive-picture-shade" aria-hidden />
      </motion.div>
      <motion.div className="immersive-window-light" style={{ x: lightX }} aria-hidden />
      {!reduced && !listening && <motion.div className="immersive-dust room-motes" style={{ x: dustX, y: dustY }} aria-hidden>{seededRandoms(room.id, 25).map((v, i) => <i key={i} style={{ left: `${v * 100}%`, top: `${(v * 193 + i * 13) % 100}%`, '--mote-delay': `${-i * 1.7}s`, '--mote-duration': `${16 + v * 14}s` } as CSSProperties} />)}</motion.div>}
      {room.hotspots.map((spot, index) => <ScenePoint key={index} spot={spot} index={index} size={size} x={x} y={y} zoom={zoom} active={active === index} onSelect={() => select(index)} />)}
    </div>
    <div className="immersive-edge-shade" aria-hidden />
    <div className="immersive-title"><span>此刻，在{room.reader}的书房</span><p><Move size={13} />拖动环顾 · 滚轮或双指缩放</p></div>
    <div className="immersive-controls" aria-label="近景镜头控制">
      <div className="immersive-zoom-controls">
        <button type="button" aria-label="拉远镜头" onClick={() => changeZoom(1 / 1.2)} disabled={zoomLabel <= MIN_ZOOM * 100}><Minus size={16} /></button>
        <output aria-label="镜头放大比例">{zoomLabel}%</output>
        <button type="button" aria-label="靠近镜头" onClick={() => changeZoom(1.2)} disabled={zoomLabel >= MAX_ZOOM * 100}><Plus size={16} /></button>
        <button type="button" aria-label="镜头复位" onClick={reset}><RotateCcw size={15} /></button>
      </div>
      <div className="immersive-tour" aria-label="发现房间物件">{room.hotspots.map((spot, index) => <button type="button" key={index} onClick={() => select(index)} aria-pressed={active === index}><span>0{index + 1}</span>{spot.label.split('·')[0].trim()}</button>)}</div>
    </div>
    <AnimatePresence>{active !== null && <motion.aside className="immersive-story" key={active} initial={{ opacity: 0, y: reduced ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} aria-live="polite">
      <div><span>房间里的小事 · 0{active + 1}</span><button type="button" aria-label="关闭物件故事" onClick={() => setActive(null)}><X size={16} /></button></div>
      <h2>{room.hotspots[active].label.split('·')[0].trim()}</h2><p>{room.hotspots[active].story ?? poeticLine(room.hotspots[active].label)}</p>
    </motion.aside>}</AnimatePresence>
    {failed && <p role="alert" className="immersive-load-error">书房画面暂时无法加载，请退出后重试。</p>}
  </motion.div>
}
