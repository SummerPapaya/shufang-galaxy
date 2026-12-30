import { useEffect, useState } from 'react'
import { useAppStore } from '@/store'
import { fetchCatalog } from './catalog'
import type { Book, Catalog, CatalogReader } from './catalog'

/**
 * 书房数据层：fetch + 缓存 /assets/rooms.json。
 * 数据字段见 design.md §2 / §10。素材路径统一归一化为以 "/" 开头的绝对路径。
 */

export interface RoomHotspot {
  /** 0–1，相对插画宽度的归一化坐标 */
  x: number
  /** 0–1，相对插画高度的归一化坐标 */
  y: number
  label: string
  /** 物件专属短句，未填写时沿用标签扩写。 */
  story?: string
}

export interface Room {
  id: string
  /** 朗读者名 */
  reader: string
  /** 房间标题 */
  title: string
  /** 朗读者身份（创始人 / 朗读者…） */
  role: string
  /** 房间风格短句 */
  style: string
  /** 书房星专属色（辉光 / 详情页主题色） */
  starColor: string
  quote: string
  books: Book[]
  img?: string
  hotspots: RoomHotspot[]
  profileUrl?: string
}

type IllustratedRoom = Omit<Room, 'books' | 'profileUrl'> & { img: string }

function attachBooks(raw: IllustratedRoom, catalog: Catalog, reader?: CatalogReader): Room {
  return {
    ...raw,
    reader: reader?.name ?? raw.reader,
    img: raw.img.startsWith('/') ? raw.img : '/' + raw.img,
    books: catalog.booksByReader.get(reader?.name ?? raw.reader) ?? [],
    profileUrl: reader?.profileUrl,
  }
}

function catalogRoom(reader: CatalogReader, catalog: Catalog): Room {
  return {
    id: 'reader-' + reader.name,
    reader: reader.name,
    title: reader.name + '的书房',
    role: '朗读者',
    style: '朗读书目',
    starColor: '#ffd9a0',
    quote: '',
    books: catalog.booksByReader.get(reader.name) ?? [],
    hotspots: [],
    profileUrl: reader.profileUrl,
  }
}

let cache: Promise<Room[]> | null = null
let resolved: Room[] | null = null

export function fetchRooms(): Promise<Room[]> {
  if (!cache) {
    const illustrated = fetch('/assets/rooms.json').then((res) => {
      if (!res.ok) throw new Error(`rooms.json 加载失败: ${res.status}`)
      return res.json() as Promise<IllustratedRoom[]>
    })

    cache = Promise.all([illustrated, fetchCatalog()])
      .then(([rooms, catalog]) => {
        const readersByRoom = new Map(catalog.readers.flatMap((reader) =>
          reader.roomId ? [[reader.roomId, reader] as const] : [],
        ))
        const normalized = [
          ...rooms.map((room) => attachBooks(room, catalog, readersByRoom.get(room.id))),
          ...catalog.readers.filter((reader) => !reader.roomId).map((reader) => catalogRoom(reader, catalog)),
        ]
        resolved = normalized
        useAppStore.getState().setRoomOrder(normalized.map((room) => room.id))
        return normalized
      })
      .catch((error: unknown) => {
        cache = null
        throw error
      })
  }
  return cache
}

/** 同步获取缓存数据（仅在 fetchRooms 已 resolve 后非空） */
export function getRoomsSync(): Room[] | null {
  return resolved
}

export interface UseRoomsResult {
  rooms: Room[]
  loading: boolean
  error: Error | null
}

/** React hook：加载书房列表（自动写入 store.roomOrder） */
export function useRooms(): UseRoomsResult {
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchRooms()
      .then((data) => {
        if (!cancelled) {
          setRooms(data)
          setLoading(false)
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err)
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  return { rooms, loading, error }
}

/** 按 id 查找单个书房 */
export function useRoom(id: string | null): Room | null {
  const { rooms } = useRooms()
  return rooms.find((r) => r.id === id) ?? null
}

/** 预取书房插画（悬停星星时调用，进入详情前预热） */
export function preloadRoomImage(room: Room): void {
  if (!room.img) return
  const img = new Image()
  img.src = room.img
}
