/* eslint-disable react-hooks/immutability -- Three.js camera and renderer are imperative objects owned by R3F. */
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { floorRoute, moveOnFloor, STATIONS, OBSTACLES } from './layout'
import type { StudyStation, Obstacle } from './layout'

export default function StudyCamera({ station, visit, reduced, onReady, label, obstacles=OBSTACLES }: { obstacles?:Obstacle[]; label:string; station: StudyStation; visit: number; reduced: boolean; onReady: () => void }) {
  const { camera, gl } = useThree()
  const state = useRef({ yaw:0, pitch:0, targetYaw:0, targetPitch:0, fov:64, moving:false, destination:new THREE.Vector3(), ready:false })
  const route = useRef<[number,number][]>([])
  const keys = useRef(new Set<string>())
  const drag = useRef<{id:number;x:number;y:number} | null>(null)
  useEffect(() => {
    const point=STATIONS[station], direction=new THREE.Vector3(...point.look).sub(new THREE.Vector3(...point.position)).normalize()
    const s=state.current
    const yaw=Math.atan2(-direction.x,-direction.z), pitch=Math.asin(direction.y)
    if(!s.ready) {
      camera.position.set(...point.position)
      s.yaw=s.targetYaw=yaw; s.pitch=s.targetPitch=pitch; s.ready=true; onReady()
    }
    route.current=floorRoute([camera.position.x,camera.position.z],[point.position[0],point.position[2]],obstacles)
    s.fov=64
    s.destination.set(...point.position)
    // Shortest turn prevents a 350-degree spin when moving between locations.
    s.targetYaw=s.yaw+Math.atan2(Math.sin(yaw-s.yaw),Math.cos(yaw-s.yaw))
    s.targetPitch=pitch; s.moving=true
    if(reduced) { camera.position.copy(s.destination); s.yaw=s.targetYaw; s.pitch=pitch; s.moving=false }
  },[station,visit,camera,reduced,onReady,obstacles])
  useEffect(() => {
    const el=gl.domElement
    el.tabIndex=0
    el.setAttribute('aria-label',`${label}的3D书房：拖动环顾，WASD移动，方向键转头，滚轮调整视角`)
    const down=(e:PointerEvent) => { if(e.button!==0) return; drag.current={id:e.pointerId,x:e.clientX,y:e.clientY}; el.setPointerCapture(e.pointerId); el.focus({preventScroll:true}) }
    const move=(e:PointerEvent) => { const d=drag.current; if(!d||d.id!==e.pointerId) return; const s=state.current; s.targetYaw-=(e.clientX-d.x)*.0035; s.targetPitch=THREE.MathUtils.clamp(s.targetPitch-(e.clientY-d.y)*.003,-1.12,1.12); d.x=e.clientX;d.y=e.clientY }
    const up=(e:PointerEvent) => { if(drag.current?.id===e.pointerId) drag.current=null; if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId) }
    const wheel=(e:WheelEvent) => { e.preventDefault(); state.current.fov=THREE.MathUtils.clamp(state.current.fov+e.deltaY*.018,42,78) }
    const downKey=(e:KeyboardEvent) => { if(!['w','a','s','d','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)||e.ctrlKey||e.metaKey)return; e.preventDefault();e.stopPropagation();keys.current.add(e.key) }
    const upKey=(e:KeyboardEvent) => keys.current.delete(e.key)
    const clear=()=>{keys.current.clear();drag.current=null}
    el.addEventListener('pointerdown',down); el.addEventListener('pointermove',move); el.addEventListener('pointerup',up);el.addEventListener('pointercancel',up)
    el.addEventListener('wheel',wheel,{passive:false});el.addEventListener('keydown',downKey);window.addEventListener('keyup',upKey);el.addEventListener('blur',clear)
    return ()=>{el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);el.removeEventListener('wheel',wheel);el.removeEventListener('keydown',downKey);window.removeEventListener('keyup',upKey);el.removeEventListener('blur',clear)}
  },[gl,label])
  useFrame((_,rawDelta)=>{
    const delta=Math.min(rawDelta,.05),s=state.current,k=keys.current
    if(k.has('ArrowLeft'))s.targetYaw+=delta*.85
    if(k.has('ArrowRight'))s.targetYaw-=delta*.85
    if(k.has('ArrowUp'))s.targetPitch=Math.min(1.12,s.targetPitch+delta*.65)
    if(k.has('ArrowDown'))s.targetPitch=Math.max(-1.12,s.targetPitch-delta*.65)
    s.yaw=THREE.MathUtils.damp(s.yaw,s.targetYaw,reduced?100:12,delta);s.pitch=THREE.MathUtils.damp(s.pitch,s.targetPitch,reduced?100:12,delta)
    const forward=(k.has('w')?1:0)-(k.has('s')?1:0),side=(k.has('d')?1:0)-(k.has('a')?1:0)
    if(forward||side){s.moving=false;const speed=delta*1.3;const [x,z]=moveOnFloor(camera.position.x,camera.position.z,(-Math.sin(s.yaw)*forward+Math.cos(s.yaw)*side)*speed,(-Math.cos(s.yaw)*forward-Math.sin(s.yaw)*side)*speed,obstacles);camera.position.x=x;camera.position.z=z}
    if(s.moving){
      const next=route.current[0]
      const target=next?new THREE.Vector3(next[0],s.destination.y,next[1]):s.destination
      camera.position.lerp(target,1-Math.exp(-delta*3))
      if(camera.position.distanceTo(target)<.035){camera.position.copy(target);route.current.shift();if(!route.current.length)s.moving=false}
    }
    camera.rotation.set(s.pitch,s.yaw,0,'YXZ')
    const perspective=camera as THREE.PerspectiveCamera
    const next=THREE.MathUtils.damp(perspective.fov,s.fov,8,delta)
    if(Math.abs(perspective.fov-next)>.01){perspective.fov=next;perspective.updateProjectionMatrix()}
  })
  return null
}
