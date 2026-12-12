import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { motion } from 'framer-motion'
import type { OfficialEpisode } from '@/data/catalog'
import { audioManager } from '@/audio/AudioManager'
import { cn } from '@/lib/utils'
import { formatTime, hexToRgba, seededRandoms } from './utils'

interface ShelfPlayerProps {
  episode: OfficialEpisode
  bookTitle: string
  reader: string
  color: string
  reduced?: boolean
}

const BAR_COUNT = 32

/** 波形可视化 canvas（rAF 直绘，不触发 React 重渲染） */
function Waveform({ color, seed, playing, active, reduced }: { color: string; seed: string; playing: boolean; active: boolean; reduced: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef({ playing, active, reduced })
  useEffect(() => {
    stateRef.current = { playing, active, reduced }
  }, [playing, active, reduced])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const base = seededRandoms(seed, BAR_COUNT).map((r) => 0.25 + r * 0.75)
    let raf = 0

    const draw = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr
        canvas.height = h * dpr
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const t = now / 1000
      const { playing: isPlaying, active: isActive, reduced: isReduced } = stateRef.current
      const gap = 2
      const barW = Math.max(1.5, (w - gap * (BAR_COUNT - 1)) / BAR_COUNT)
      for (let i = 0; i < BAR_COUNT; i++) {
        let amp: number
        if (isPlaying && !isReduced) {
          // 播放中：基准振幅 × 多频正弦起伏（类实时波形）
          amp =
            base[i] *
            (0.3 +
              0.45 * Math.abs(Math.sin(t * 3.1 + i * 0.63)) +
              0.25 * Math.abs(Math.sin(t * 5.7 + i * 1.7)))
        } else if (isReduced) {
          amp = base[i] * (isActive ? 0.3 : 0.18)
        } else {
          // 暂停 / 待机：低幅度正弦呼吸
          amp = base[i] * (0.14 + 0.07 * Math.sin(t * 1.4 + i * 0.5))
        }
        const bh = Math.max(2, amp * (h - 2))
        const x = i * (barW + gap)
        const y = (h - bh) / 2
        ctx.fillStyle = hexToRgba(color, Math.min(1, 0.22 + amp * 0.78))
        ctx.beginPath()
        ctx.roundRect(x, y, barW, bh, barW / 2)
        ctx.fill()
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [color, seed])

  return <canvas ref={canvasRef} style={{ width: '100%', height: 24, display: 'block' }} aria-hidden />
}

/** 可点击 / 拖动 seek 的进度条 */
function ProgressBar({
  ratio,
  color,
  disabled,
  onSeek,
}: {
  ratio: number
  color: string
  disabled: boolean
  onSeek: (ratio: number) => void
}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)

  const ratioFromEvent = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return 0
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
  }

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label="播放进度"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onKeyDown={(e) => {
        if (disabled) return
        const step = e.key === 'ArrowRight' ? 0.05 : e.key === 'ArrowLeft' ? -0.05 : 0
        if (step || e.key === 'Home' || e.key === 'End') {
          e.preventDefault(); e.stopPropagation()
          onSeek(e.key === 'Home' ? 0 : e.key === 'End' ? 1 : Math.min(1, Math.max(0, ratio + step)))
        }
      }}
      data-cursor={disabled ? undefined : 'interactive'}
      data-cursor-color={disabled ? undefined : color}
      className={cn('group relative h-4 w-full', disabled ? 'cursor-not-allowed' : 'cursor-pointer')}
      onPointerDown={(e) => {
        if (disabled) return
        e.stopPropagation()
        setDragging(true)
        e.currentTarget.setPointerCapture(e.pointerId)
        onSeek(ratioFromEvent(e.clientX))
      }}
      onPointerMove={(e) => {
        if (dragging && !disabled) onSeek(ratioFromEvent(e.clientX))
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
    >
      <div className="absolute left-0 right-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-[rgba(245,240,230,0.12)]" />
      <div
        className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full transition-[width] duration-150"
        style={{
          width: `${ratio * 100}%`,
          backgroundColor: color,
          boxShadow: `0 0 8px ${hexToRgba(color, 0.5)}`,
        }}
      />
      {/* 拖动手柄（悬停/拖动时浮现） */}
      <div
        aria-hidden
        className={cn(
          'absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-150',
          dragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
        )}
        style={{ left: `${ratio * 100}%`, backgroundColor: color, boxShadow: `0 0 8px ${hexToRgba(color, 0.6)}` }}
      />
    </div>
  )
}

function PlayIcon({ playing, color }: { playing: boolean; color: string }) {
  return playing ? (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      <rect x="2" y="1.5" width="3.4" height="11" rx="1" fill={color} />
      <rect x="8.6" y="1.5" width="3.4" height="11" rx="1" fill={color} />
    </svg>
  ) : (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      <path d="M4 1.8 12 7l-8 5.2z" fill={color} />
    </svg>
  )
}

export default function ShelfPlayer({ episode, bookTitle, reader, color, reduced = false }: ShelfPlayerProps) {
  const state = useSyncExternalStore(audioManager.subscribe, audioManager.getState)
  const [hoverBtn, setHoverBtn] = useState(false)
  const isCurrent = state.playingId === episode.id
  const playing = isCurrent && state.playing
  const loading = isCurrent && state.sampleLoading
  const failed = isCurrent && state.sampleError
  const progress = isCurrent ? state.progress : 0
  const duration = isCurrent ? state.duration : 0

  const handleToggle = () => {
    if (isCurrent && !failed) audioManager.toggleSample()
    else audioManager.play(episode.id, episode.audio)
  }

  return (
    <div
      className="relative flex min-w-0 items-center gap-4 overflow-hidden rounded-md border bg-void/80 py-3 pl-5 pr-4 backdrop-blur-md"
      style={{ borderColor: hexToRgba(color, 0.3), minHeight: 96 }}
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 transition-opacity"
        style={{ backgroundColor: color, opacity: playing ? 1 : 0.4 }} />
      <button
        type="button"
        aria-label={playing || loading ? '暂停朗读' : '播放朗读'}
        data-cursor="interactive"
        data-cursor-color={color}
        onClick={handleToggle}
        onMouseEnter={() => setHoverBtn(true)}
        onMouseLeave={() => setHoverBtn(false)}
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border"
        style={{ borderColor: hexToRgba(color, 0.8) }}
      >
        {hoverBtn && !reduced && (
          <motion.span aria-hidden className="absolute inset-[-5px] rounded-full border border-dashed"
            style={{ borderColor: hexToRgba(color, 0.5) }} animate={{ rotate: 360 }}
            transition={{ duration: 12, repeat: Infinity, ease: 'linear' }} />
        )}
        <PlayIcon playing={playing || loading} color={color} />
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm text-starlight" title={episode.title}>{episode.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
          <span role="status" className="text-starlight-dim">
            {failed ? '音频加载失败，可重试' : loading ? '正在加载音频…' : playing ? `${reader} 正在朗读` : reader}
          </span>
          <a href={episode.pageUrl} target="_blank" rel="noopener noreferrer" className="text-gold hover:underline">官网原页</a>
          {failed && episode.alternateUrl && (
            <a href={episode.alternateUrl} target="_blank" rel="noopener noreferrer" className="text-gold hover:underline">去荔枝收听</a>
          )}
        </div>
        <div className="mt-1.5 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <ProgressBar ratio={progress} color={color} disabled={!duration} onSeek={(ratio) => audioManager.seek(ratio)} />
            <Waveform color={color} seed={bookTitle} playing={playing} active={isCurrent} reduced={reduced} />
          </div>
          <span className="shrink-0 pt-0.5 font-hud text-xs tabular-nums text-starlight-dim">
            {formatTime(progress * duration)} / {formatTime(duration)}
          </span>
        </div>
      </div>
    </div>
  )
}
