import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { seededRandoms } from '../utils'
import type { Vec3 } from './layout'

const walnut = '#543226', edge = '#936340', brass = '#c39551', plaster = '#b49a7a'
function Block({ p, s, color = walnut, rotation, onClick }: { p: Vec3; s: Vec3; color?: string; rotation?: Vec3; onClick?: (e: ThreeEvent<MouseEvent>) => void }) {
  return <mesh position={p} rotation={rotation} castShadow receiveShadow onClick={onClick}><boxGeometry args={s} /><meshStandardMaterial color={color} roughness={.7} /></mesh>
}
function Rod({ p, radius = .035, h, color = brass }: { p: Vec3; radius?: number; h: number; color?: string }) {
  return <mesh position={p} castShadow receiveShadow><cylinderGeometry args={[radius, radius * 1.12, h, 12]} /><meshStandardMaterial color={color} metalness={color === brass ? .65 : .05} roughness={.4} /></mesh>
}
function Sphere({ p, r, color, scale }: { p: Vec3; r: number; color: string; scale?: Vec3 }) {
  return <mesh position={p} scale={scale} castShadow><sphereGeometry args={[r, 16, 12]} /><meshStandardMaterial color={color} roughness={.65} /></mesh>
}
function Floor() {
  const mesh = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    if (!mesh.current) return
    const m = new THREE.Object3D(), randoms = seededRandoms('parquet-duan', 160)
    let i = 0
    for (let row = 0; row < 20; row++) for (let col = 0; col < 8; col++) {
      m.position.set(-3.5 + col, -.055, -3.8 + row * .4)
      m.updateMatrix(); mesh.current.setMatrixAt(i, m.matrix)
      mesh.current.setColorAt(i, new THREE.Color().setHSL(.07, .27, .25 + randoms[i] * .13)); i++
    }
    mesh.current.instanceMatrix.needsUpdate = true
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true
  }, [])
  return <><Block p={[0, -.16, 0]} s={[8.2, .18, 8.2]} color="#30221b" /><instancedMesh ref={mesh} args={[undefined, undefined, 160]} receiveShadow><boxGeometry args={[.992, .12, .39]} /><meshStandardMaterial roughness={.48} /></instancedMesh></>
}
function Window({ x }: { x: number }) {
  const shape = useMemo(() => {
    const s = new THREE.Shape(); s.moveTo(-.78, 1); s.lineTo(.78, 1); s.lineTo(.78, 3.25); s.absarc(0, 3.25, .78, 0, Math.PI, false); s.lineTo(-.78, 1); return s
  }, [])
  return <group position={[x, 0, -3.94]}>
    <mesh><shapeGeometry args={[shape]} /><meshBasicMaterial color="#f7d59a" side={THREE.DoubleSide} /></mesh>
    <mesh position={[0, 0, -.045]}><shapeGeometry args={[shape]} /><meshBasicMaterial color="#efcf9a" side={THREE.DoubleSide} /></mesh>
    {[-.86,.86].map((v) => <Block key={v} p={[v,2.1,.04]} s={[.16,2.36,.22]} color={edge} />)}
    <mesh position={[0,3.25,.04]} rotation={[0,0,0]} castShadow><torusGeometry args={[.86,.085,8,32,Math.PI]} /><meshStandardMaterial color={edge} /></mesh>
    <Block p={[0,2.47,.09]} s={[.075,2.94,.13]} color={walnut} />
    {[1.05,1.72,2.4,3.08].map((h) => <Block key={h} p={[0,h,.09]} s={[1.65,.065,.16]} color={walnut} />)}
    <Block p={[0,.99,.12]} s={[1.95,.14,.42]} color={edge} />
    <Block p={[0,.5,.03]} s={[1.82,.84,.16]} color={walnut} />
    <Block p={[0,.5,.14]} s={[1.45,.6,.025]} color="#724b36" />
    {/* Thin curtains hang at the sides; their shape is actual folded geometry. */}
    {[-1,1].map((side) => <group key={side} position={[side*.97,2.23,.18]}>
      {[0,1,2].map((i) => <mesh key={i} position={[side*i*.07,0,Math.sin(i)*.06]} castShadow><cylinderGeometry args={[.07,.11,2.7,10,1,true,0,Math.PI]} /><meshStandardMaterial color="#b2956a" roughness={1} side={THREE.DoubleSide} /></mesh>)}
    </group>)}
  </group>
}
function Architecture() {
  return <>
    <Floor />
    <Block p={[-4.08,2.25,0]} s={[.2,4.5,8.2]} color={plaster} />
    <Block p={[4.08,2.25,0]} s={[.2,4.5,8.2]} color={plaster} />
    <Block p={[0,2.25,4.08]} s={[8.2,4.5,.2]} color={plaster} />
    <Block p={[0,4.55,0]} s={[8.2,.2,8.2]} color="#6e5844" />
    {/* Real openings in the back wall allow window-frame shadows into the room. */}
    {[-3.48,0,3.48].map((x,i) => <Block key={i} p={[x,2.25,-4.06]} s={[i===1?1.35:1.05,4.5,.22]} color={plaster} />)}
    <Block p={[0,.43,-4.06]} s={[8.2,.86,.22]} color={plaster} />
    <Block p={[0,4.35,-4.06]} s={[8.2,.4,.22]} color={plaster} />
    <Window x={-1.55} /><Window x={1.55} />
    {[0,1,2,3].map((side) => <group key={side} rotation={[0,side*Math.PI/2,0]}>
      <Block p={[0,.18,-3.98]} s={[8,.24,.12]} color={walnut} />
      <Block p={[0,1.04,-3.98]} s={[8,.1,.12]} color={edge} />
      <Block p={[0,4.22,-3.98]} s={[8,.2,.23]} color={walnut} />
      <Block p={[0,4.34,-3.92]} s={[8,.065,.26]} color={edge} />
      {[-3.85,3.85].map((x) => <Block key={x} p={[x,2.2,-3.87]} s={[.24,4.4,.25]} color={walnut} />)}
      {[-3,-2,-1,0,1,2,3].map((x) => <Block key={x} p={[x,.63,-3.93]} s={[.035,.65,.06]} color={edge} />)}
    </group>)}
    {[-2.5,0,2.5].map((x) => <Block key={x} p={[x,4.4,0]} s={[.16,.24,8]} color={walnut} />)}
  </>
}
const BOOK_COLORS = ['#6e4330','#354b43','#7a3f38','#b29158','#464958','#735847','#a58466','#304345']
function Bookcase({ position, rotation = 0, width = 2.2, height = 2.7, seed }: { position: Vec3; rotation?: number; width?: number; height?: number; seed: string }) {
  const covers = useRef<THREE.InstancedMesh>(null), bands = useRef<THREE.InstancedMesh>(null)
  const count = Math.floor(width / .115) * 4
  useLayoutEffect(() => {
    if (!covers.current || !bands.current) return
    const randoms = seededRandoms(seed, count*3), m = new THREE.Object3D(), columns = Math.floor(width/.115)
    for (let i=0;i<count;i++) {
      const shelf = Math.floor(i/columns), col = i%columns
      const h = .26 + randoms[i]*.18, w = .062 + randoms[i+count]*.032
      m.position.set(-width/2 + .16 + col*(width-.28)/columns, .32+shelf*(height-.48)/4+h/2, .04)
      m.rotation.set(0,0,(randoms[i+count*2]-.5)*.09); m.scale.set(w,h,.29); m.updateMatrix()
      covers.current.setMatrixAt(i,m.matrix); covers.current.setColorAt(i,new THREE.Color(BOOK_COLORS[i%BOOK_COLORS.length]))
      m.position.z=.19; m.position.y+=h*.28; m.scale.set(w*.8,.012,.004); m.updateMatrix(); bands.current.setMatrixAt(i,m.matrix)
    }
    covers.current.instanceMatrix.needsUpdate=true; bands.current.instanceMatrix.needsUpdate=true
    if(covers.current.instanceColor) covers.current.instanceColor.needsUpdate=true
  },[count,width,height,seed])
  return <group position={position} rotation={[0,rotation,0]}>
    <Block p={[0,height/2,-.17]} s={[width,height,.14]} />
    {[-1,1].map((v) => <Block key={v} p={[v*(width/2-.055),height/2,.06]} s={[.11,height,.52]} color={edge} />)}
    {[0,1,2,3,4].map((i) => <Block key={i} p={[0,.26+i*(height-.48)/4,.06]} s={[width,.075,.5]} />)}
    <Block p={[0,.12,.08]} s={[width+.1,.2,.58]} color={edge} />
    <Block p={[0,height+.03,.02]} s={[width+.15,.13,.6]} color={edge} />
    <instancedMesh ref={covers} args={[undefined,undefined,count]} castShadow receiveShadow><boxGeometry args={[1,1,1]} /><meshStandardMaterial roughness={.92} /></instancedMesh>
    <instancedMesh ref={bands} args={[undefined,undefined,count]}><boxGeometry args={[1,1,1]} /><meshStandardMaterial color={brass} roughness={.45} metalness={.35} /></instancedMesh>
  </group>
}
function BookStack({ p, count = 4 }: { p: Vec3; count?: number }) {
  return <group position={p}>{Array.from({length:count},(_,i) => <group key={i} position={[Math.sin(i)*.025,i*.055,0]} rotation={[0,i*.13,0]}>
    <Block p={[0,.025,0]} s={[.33,.047,.24]} color="#d2bc95" />
    <Block p={[0,0,0]} s={[.35,.014,.255]} color={BOOK_COLORS[i%8]} /><Block p={[0,.05,0]} s={[.35,.014,.255]} color={BOOK_COLORS[i%8]} />
  </group>)}</group>
}
function Chair({ p, rotation=0 }: { p: Vec3; rotation?: number }) {
  return <group position={p} rotation={[0,rotation,0]}>
    <Block p={[0,.48,0]} s={[.55,.1,.53]} color={edge} />
    <Block p={[0,.55,0]} s={[.48,.06,.45]} color="#4c5140" />
    {[-.22,.22].flatMap((x) => [-.2,.2].map((z) => <Rod key={`${x}-${z}`} p={[x,z===.2?.6:.24,z]} radius={.025} h={z===.2?1.18:.48} color={walnut} />))}
    {[.8,1.02,1.18].map((y) => <Block key={y} p={[0,y,.2]} s={[.46,.055,.055]} color={edge} />)}
  </group>
}
function Plant({ p, scale=1 }: { p: Vec3; scale?: number }) {
  return <group position={p} scale={scale}>
    <mesh position={[0,.19,0]} castShadow><cylinderGeometry args={[.22,.16,.38,20]} /><meshStandardMaterial color="#885944" roughness={.95} /></mesh>
    <mesh position={[0,.39,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[.2,20]} /><meshStandardMaterial color="#34261a" /></mesh>
    {Array.from({length:9},(_,i) => { const a=i*2.4; const length=.32+(i%3)*.08; return <group key={i} position={[0,.38+i*.04,0]} rotation={[Math.sin(a)*.5,a,.5]}>
      <Rod p={[0,length/2,0]} h={length} radius={.008} color="#52613a" />
      <mesh position={[0,length,.05]} rotation={[.5,0,-.4]} scale={[.1,.27,.032]} castShadow><sphereGeometry args={[1,12,8]} /><meshStandardMaterial color={i%2?'#607447':'#344f3b'} roughness={.85} /></mesh>
    </group>})}
  </group>
}
function Atlas() {
  const texture = useTexture('/assets/study3d/duan-nautical-map.png')
  return <group position={[-3.91,2.55,-1.45]} rotation={[0,Math.PI/2,0]}>
    <Block p={[0,0,-.06]} s={[1.7,2.1,.09]} color={walnut} />
    <mesh><circleGeometry args={[.75,64]} /><meshStandardMaterial map={texture} roughness={.95} /></mesh>
    <mesh position={[0,0,.018]}><torusGeometry args={[.78,.055,12,64]} /><meshStandardMaterial color={brass} metalness={.5} roughness={.38} /></mesh>
    <mesh position={[0,0,.015]}><torusGeometry args={[.85,.014,8,64]} /><meshStandardMaterial color={edge} /></mesh>
    <Block p={[0,-1.13,0]} s={[1.95,.13,.4]} color={edge} />
  </group>
}
function ReadingCorner() {
  return <group>
    <group position={[-2.98,0,2.25]} rotation={[0,Math.PI/2,0]}>
      <Block p={[0,.25,0]} s={[1.65,.3,.75]} />
      <Block p={[0,.49,0]} s={[1.56,.22,.7]} color="#63716a" />
      <Block p={[0,.85,.33]} s={[1.7,.7,.16]} color="#46574f" />
      {[-.78,.78].map((x) => <Block key={x} p={[x,.65,0]} s={[.16,.36,.86]} color={edge} />)}
      <Block p={[-.35,.76,.22]} s={[.43,.4,.16]} color="#b19a78" rotation={[-.15,0,-.15]} />
      <Block p={[.22,.76,.22]} s={[.4,.4,.16]} color="#98705a" rotation={[-.15,0,.1]} />
    </group>
    <group position={[-1.7,0,2.23]}>
      <mesh position={[0,.55,0]} castShadow receiveShadow><cylinderGeometry args={[.32,.32,.06,32]} /><meshStandardMaterial color={edge} /></mesh>
      <Rod p={[0,.27,0]} h={.5} radius={.055} color={walnut} /><BookStack p={[0,.59,0]} count={2} />
    </group>
    <Plant p={[-3.35,0,3.4]} scale={1.4} />
  </group>
}
function OpenBook({ opened, reduced, onClick }: { opened: boolean; reduced: boolean; onClick: (e: ThreeEvent<MouseEvent>) => void }) {
  const hinge = useRef<THREE.Group>(null)
  useFrame((_,delta) => { if(hinge.current) hinge.current.rotation.z = reduced ? (opened?Math.PI-.12:.05) : THREE.MathUtils.damp(hinge.current.rotation.z, opened?Math.PI-.12:.05,6,delta) })
  return <group position={[-.12,1.1,-.55]} rotation={[0,-.15,0]} onClick={onClick}>
    <Block p={[.14,0,0]} s={[.29,.025,.4]} color="#4a594d" />
    <Block p={[.14,.032,0]} s={[.265,.05,.37]} color="#d9c99e" />
    {Array.from({length:10},(_,i) => <Block key={i} p={[.145,.06,-.135+i*.028]} s={[i%3===0?.16:.2,.002,.003]} color="#8e8066" />)}
    <group ref={hinge}>
      <Block p={[.14,.072,0]} s={[.29,.018,.4]} color="#4a594d" />
      <Block p={[.14,.059,0]} s={[.265,.004,.37]} color="#e4d5af" />
    </group>
  </group>
}
function Desk({ lamp, book, reduced, onLamp, onBook }: { reduced:boolean; lamp:boolean; book:boolean; onLamp:(e:ThreeEvent<MouseEvent>)=>void; onBook:(e:ThreeEvent<MouseEvent>)=>void }) {
  return <>
    <group position={[-.3,0,-.68]}>
      <Block p={[0,.99,0]} s={[2.3,.13,1.25]} color={edge} />
      <Block p={[0,1.065,0]} s={[2.17,.025,1.13]} color="#795439" />
      <Block p={[0,.81,0]} s={[2.1,.25,1.07]} />
      {[-.96,.96].flatMap((x) => [-.48,.48].map((z) => <group key={`${x}-${z}`}><Rod p={[x,.4,z]} h={.8} radius={.045} color={walnut} /><Sphere p={[x,.55,z]} r={.066} color={edge} /><Rod p={[x,.085,z]} h={.13} radius={.053} /></group>))}
      {[-.65,0,.65].map((x) => <group key={x}><Block p={[x,.82,.551]} s={[.58,.17,.035]} color={edge} /><Rod p={[x,.82,.59]} h={.025} radius={.025} /></group>)}
      <Block p={[.15,1.087,.2]} s={[.7,.006,.48]} color="#ceb78d" rotation={[0,.11,0]} />
      <Block p={[.09,1.096,.19]} s={[.53,.006,.4]} color="#dfcfab" rotation={[0,-.04,0]} />
      <BookStack p={[.73,1.09,-.27]} count={5} />
      <BookStack p={[-.8,1.09,.17]} count={2} />
      <group position={[-.72,1.09,-.36]} onClick={onLamp}>
        <mesh position={[0,.035,0]} castShadow><cylinderGeometry args={[.17,.19,.07,24]} /><meshStandardMaterial color={brass} metalness={.7} roughness={.3} /></mesh>
        <Rod p={[0,.28,0]} h={.5} radius={.023} />
        <mesh position={[0,.53,0]} castShadow><coneGeometry args={[.25,.22,32,1,true]} /><meshStandardMaterial color="#355448" side={THREE.DoubleSide} roughness={.25} metalness={.15} /></mesh>
        <Sphere p={[0,.45,0]} r={.055} color={lamp?'#ffe3a4':'#bda77d'} />
        <pointLight position={[0,.44,0]} color="#ffce85" intensity={lamp?3.5:0} distance={3} decay={2} />
      </group>
      <mesh position={[.58,1.15,.32]} castShadow><cylinderGeometry args={[.065,.052,.12,20]} /><meshStandardMaterial color="#d4ba91" roughness={.35} /></mesh>
      <mesh position={[.647,1.16,.32]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[.045,.012,8,16]} /><meshStandardMaterial color="#d4ba91" /></mesh>
      <Block p={[.16,1.105,.26]} s={[.22,.015,.015]} color="#34352c" rotation={[0,.5,0]} />
    </group>
    <OpenBook reduced={reduced} opened={book} onClick={onBook} />
    <Chair p={[-.45,0,.52]} />
    <Chair p={[-.3,0,-1.67]} rotation={Math.PI} />
  </>
}
function Rug() {
  return <group position={[-.2,.018,.55]}>
    <Block p={[0,0,0]} s={[3.15,.012,3.95]} color="#74624c" />
    <Block p={[0,.01,0]} s={[2.94,.005,3.74]} color="#655c4b" />
    {[-1,1].map((side) => <group key={side}><Block p={[side*1.38,.016,0]} s={[.035,.002,3.45]} color="#b39a70" /><Block p={[0,.016,side*1.68]} s={[2.8,.002,.035]} color="#b39a70" /></group>)}
  </group>
}
export default function StudyModel({ lamp, book, reduced, onLamp, onBook }: { reduced:boolean; lamp:boolean; book:boolean; onLamp:(e:ThreeEvent<MouseEvent>)=>void; onBook:(e:ThreeEvent<MouseEvent>)=>void }) {
  return <>
    <Architecture /><Rug />
    <Bookcase position={[-3.63,0,-1.4]} rotation={Math.PI/2} width={2.4} height={1.4} seed="atlas-base" />
    <Bookcase position={[-3.63,0,-3.25]} rotation={Math.PI/2} width={1.1} height={3.5} seed="left-tall" />
    <Bookcase position={[3.63,0,-1.7]} rotation={-Math.PI/2} width={2.1} height={3.25} seed="right-one" />
    <Bookcase position={[3.63,0,.55]} rotation={-Math.PI/2} width={2.1} height={3.25} seed="right-two" />
    <Bookcase position={[-1.15,0,3.65]} rotation={Math.PI} width={2.8} height={3.15} seed="rear-library" />
    <Atlas /><Desk reduced={reduced} lamp={lamp} book={book} onLamp={onLamp} onBook={onBook} /><ReadingCorner />
    <Plant p={[2.9,0,-3.35]} scale={1.75} /><Plant p={[-2.9,0,-3.4]} scale={1.3} />
    <BookStack p={[-3.6,1.49,-.7]} /><BookStack p={[1.5,0,2.95]} count={6} />
    <group position={[2.55,0,3.98]} rotation={[0,Math.PI,0]}>
      <Block p={[0,1.28,0]} s={[1.38,2.56,.16]} color="#4e372b" />
      <Block p={[0,1.34,.09]} s={[1.16,2.2,.05]} color="#6e4e36" />
      <Block p={[0,1.7,.125]} s={[.9,.97,.025]} color="#5a3e2e" />
      <Block p={[0,.62,.125]} s={[.9,.65,.025]} color="#5a3e2e" />
      <Sphere p={[.43,1.13,.2]} r={.045} color={brass} />
    </group>
  </>
}
