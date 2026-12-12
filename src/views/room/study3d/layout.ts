export type StudyStation = 'entrance' | 'desk' | 'atlas' | 'window' | 'reading'
export type Vec3 = [number, number, number]
export const STATIONS: Record<StudyStation, { label: string; position: Vec3; look: Vec3; title: string; note: string }> = {
  entrance: { label: '全室', position: [2.9, 1.7, 3.2], look: [-.5, 1.65, -1.8], title: '段老板的书房', note: '午后的光停在书页上，房间还有很多角落，等你慢慢发现。' },
  desk: { label: '写字台', position: [1.6, 1.58, .95], look: [-.25, 1.03, -.7], title: '摊开的稿纸', note: '靠近桌面，翻开书页；也可以点亮台灯，让这一角更温暖。' },
  atlas: { label: '航海图', position: [-2, 1.7, -.15], look: [-3.85, 2.55, -1.65], title: '旧航线的梦', note: '一道道航线，把尚未抵达的远方，留在这间小小的书房。' },
  window: { label: '高窗', position: [1.65, 1.65, -2.55], look: [0, 2.55, -3.92], title: '斜进来的光', note: '透过木格高窗，看光落在桌上。试试切换黄昏，房间会换一种呼吸。' },
  reading: { label: '阅读角', position: [.7, 1.6, 2.7], look: [-2.8, 1.1, 2.3], title: '一个人的房间', note: '转过身，书房的另一面是安静的沙发与满墙藏书。' },
}
// Footprints include a small body clearance. Camera movement is confined to navigable floor.
export type Obstacle = {minX:number;maxX:number;minZ:number;maxZ:number}
export const OBSTACLES: Obstacle[] = [
  { minX: -1.62, maxX: 1.05, minZ: -1.6, maxZ: .25 }, // writing table
  { minX: -3.92, maxX: -2.1, minZ: 1.35, maxZ: 3.15 }, // sofa
  { minX: -3.92, maxX: -3.1, minZ: -3.95, maxZ: .95 }, // left cabinetry
  { minX: 3.15, maxX: 3.92, minZ: -3.3, maxZ: 2.2 }, // right shelving
  { minX: -2.7, maxX: .4, minZ: 3.15, maxZ: 3.95 }, // rear shelves
]
export function walkable(x: number, z: number, obstacles: Obstacle[] = OBSTACLES) {
  return Math.abs(x) <= 3.65 && Math.abs(z) <= 3.65 && !obstacles.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ)
}
export function moveOnFloor(x: number, z: number, dx: number, dz: number, obstacles: Obstacle[] = OBSTACLES): [number, number] {
  // Resolve axes separately so you slide alongside a desk rather than getting stuck.
  let nx = x, nz = z
  if (walkable(x + dx, z, obstacles)) nx = x + dx
  if (walkable(nx, z + dz, obstacles)) nz = z + dz
  return [nx, nz]
}

// Visibility graph around furniture keeps guided camera trips above clear floor.
export function floorRoute(start: [number, number], end: [number, number], obstacles: Obstacle[] = OBSTACLES): [number, number][] {
  const nodes: [number, number][] = [start, end]
  for (const b of obstacles) for (const x of [b.minX - .08, b.maxX + .08]) for (const z of [b.minZ - .08, b.maxZ + .08]) if (walkable(x, z, obstacles)) nodes.push([x, z])
  const clear = (a: number[], b: number[]) => {
    const steps = Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1]) / .04)
    for(let i=1;i<=steps;i++) if(!walkable(a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps,obstacles)) return false
    return true
  }
  const distances = nodes.map(()=>Infinity), previous = nodes.map(()=>-1), visited = new Set<number>()
  distances[0]=0
  for(let step=0;step<nodes.length;step++) {
    let u=-1
    for(let i=0;i<nodes.length;i++) if(!visited.has(i)&&(u<0||distances[i]<distances[u]))u=i
    if(u<0||!Number.isFinite(distances[u]))break
    if(u===1)break
    visited.add(u)
    for(let v=0;v<nodes.length;v++) if(!visited.has(v)&&clear(nodes[u],nodes[v])) {
      const d=distances[u]+Math.hypot(nodes[u][0]-nodes[v][0],nodes[u][1]-nodes[v][1])
      if(d<distances[v]){distances[v]=d;previous[v]=u}
    }
  }
  if(!Number.isFinite(distances[1]))return []
  const path: [number, number][]=[]
  for(let u=1;u!==0;u=previous[u])path.unshift(nodes[u])
  return path
}
