import { ExternalLink, Play } from 'lucide-react'
import type { OfficialEpisode, ReadingEpisode } from '@/data/catalog'
import { cn } from '@/lib/utils'

interface EpisodeListProps {
  episodes: ReadingEpisode[]
  currentId?: string
  onPlay: (episode: OfficialEpisode) => void
  onLeave: () => void
}

const episodeSources = {
  shufang: { label: '官网音频', action: '播放' },
  lizhi: { label: '荔枝节目', action: '去荔枝' },
  qingting: { label: '蜻蜓 FM 存档', action: '去蜻蜓 FM' },
} as const

export default function EpisodeList({ episodes, currentId, onPlay, onLeave }: EpisodeListProps) {
  if (!episodes.length) return <p className="text-sm text-starlight-dim">暂无公开单集</p>

  return (
    <div className="space-y-3">
      {Object.entries(episodeSources).map(([source, { label, action }]) => {
        const group = episodes.filter((episode) => episode.source === source)
        if (!group.length) return null
        return (
          <section key={source} aria-label={label}>
            <p className="mb-1 px-2 text-xs text-starlight-dim">{label} · {group.length} 集</p>
            <ul className="space-y-0.5">
              {group.map((episode) => (
                <li key={episode.id}>
                  {episode.source === 'shufang' ? (
                    <button type="button" onClick={() => onPlay(episode)}
                      aria-current={currentId === episode.id ? 'true' : undefined}
                      aria-label={`${action} ${episode.title}`}
                      className={cn('flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm leading-snug hover:bg-white/10',
                        currentId === episode.id ? 'bg-white/10 text-gold' : 'text-starlight')}>
                      <Play size={13} className="shrink-0" aria-hidden />
                      <span>{episode.title}</span>
                    </button>
                  ) : (
                    <a href={episode.pageUrl} target="_blank" rel="noopener noreferrer" onClick={onLeave}
                      aria-label={`${action}收听 ${episode.title}`}
                      className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm leading-snug text-starlight hover:bg-white/10">
                      <ExternalLink size={13} className="shrink-0 text-gold" aria-hidden />
                      <span>{episode.title}</span>
                      <span className="ml-auto shrink-0 text-xs text-gold">{action}</span>
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
