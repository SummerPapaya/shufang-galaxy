import { Component, Suspense, useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Canvas } from '@react-three/fiber'
import { Html, Sparkles } from '@react-three/drei'
import { BookOpen, LampDesk, Moon, Sun, RotateCcw, X, Move } from 'lucide-react'
import * as THREE from 'three'
import StudyCamera from './StudyCamera'
import StudyModel from './StudyModel'
import { STATIONS, OBSTACLES } from './layout'
import type { StudyStation } from './layout'
import type { Room } from '@/data/rooms'
import ImmersiveRoom from '../ImmersiveRoom'

class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { error: boolean }> {
  state={error:false}
  static getDerivedStateFromError(){return {error:true}}
  render(){return this.state.error?this.props.fallback:this.props.children}
}
function Unavailable({ onError, children }: { onError: () => void; children: ReactNode }) {
  useEffect(onError, [onError])
  return <>{children}</>
}
function StudyScene({ station, visit, reduced, evening, lamp, book, go, setLamp, setBook, onReady }: {
  station:StudyStation;visit:number;reduced:boolean;evening:boolean;lamp:boolean;book:boolean;go:(s:StudyStation)=>void;setLamp:(fn:(v:boolean)=>boolean)=>void;setBook:(fn:(v:boolean)=>boolean)=>void;onReady:()=>void
}) {
  const Model=StudyModel
  const locations=STATIONS
  return <>
    <color attach="background" args={['#b89976']} />
    <fog attach="fog" args={['#b39a7a',18,45]} />
    <ambientLight intensity={evening?.5:1.0} color={evening?'#8e9abd':'#efdac2'} />
    <hemisphereLight args={['#eed8b5','#493626',evening?.5:1.2]} />
    <directionalLight position={[-1.5,3.7,-6]} intensity={evening?1.4:4} color={evening?'#e99253':'#ffe2b0'} castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-camera-near={.1} shadow-camera-far={18} shadow-bias={-.0003} shadow-normalBias={.025} />
    <pointLight position={[0,3.6,0]} intensity={evening?5:12} color="#ffdcac" distance={11} decay={2} />
    <Model reduced={reduced} lamp={lamp} book={book} onLamp={(e)=>{if(e.delta>5)return;e.stopPropagation();setLamp((v)=>!v)}} onBook={(e)=>{if(e.delta>5)return;e.stopPropagation();setBook((v)=>!v)}} />
    {!reduced&&<Sparkles count={40} scale={[5,3,5]} position={[0,1.8,-1]} size={1.7} speed={.12} opacity={.32} color="#ffe4b1" />}
    <StudyCamera obstacles={OBSTACLES} station={station} visit={visit} reduced={reduced} onReady={onReady} label={'段老板'} />
    {([{id:'atlas',p:[-3.65,2.7,-1.45]},{id:'window',p:[1.55,2.4,-3.65]},{id:'desk',p:[-.2,1.4,-.4]}] as const).map((item)=><Html key={item.id} position={[...item.p]} center occlude zIndexRange={[15,1]}><button className="study-pin" onClick={()=>go(item.id)} aria-label={`靠近${locations[item.id].label}`}><span />{locations[item.id].label}</button></Html>)}
  </>
}
export default function DuanStudy({ room, reduced }: { room:Room;reduced:boolean }) {
  const locations=STATIONS
  const [station,setStation]=useState<StudyStation>('entrance'),[visit,setVisit]=useState(0)
  const [evening,setEvening]=useState(false),[lamp,setLamp]=useState(true),[book,setBook]=useState(true),[ready,setReady]=useState(false),[note,setNote]=useState(false),[failed,setFailed]=useState(false)
  const go=(id:StudyStation)=>{setStation(id);setVisit((v)=>v+1);setNote(id!=='entrance')}
  const onReady=useCallback(()=>setReady(true),[])
  const onError=useCallback(()=>setFailed(true),[])
  const fallback=<Unavailable onError={onError}><ImmersiveRoom room={room} reduced={reduced} listening={false} /><p className="study-fallback">3D 暂时不可用，已切换为插画探索。</p></Unavailable>
  if(failed) return <div className="study-three">{fallback}</div>
  return <div className="study-three">
    <SceneBoundary fallback={fallback}>
      <Canvas shadows camera={{fov:64,near:.08,far:40,position:STATIONS.entrance.position}} dpr={[1,1.5]} gl={{antialias:true,powerPreference:'high-performance',toneMapping:THREE.ACESFilmicToneMapping}} fallback={<p>浏览器不支持 3D，请退出沉浸模式查看插画。</p>}>
        <Suspense fallback={null}><StudyScene station={station} visit={visit} reduced={reduced} evening={evening} lamp={lamp} book={book} go={go} setLamp={setLamp} setBook={setBook} onReady={onReady} /></Suspense>
      </Canvas>
    </SceneBoundary>
    {!ready&&<div className="study-loading">正在推开书房的门…</div>}
    <div className="study-screen-shade" aria-hidden />
    <div className="study-heading"><span>段老板的书房</span><p>高窗、旧书与午后的光</p></div>
    <div className="study-controls">
      {note&&<div className="study-note"><button aria-label="收起介绍" onClick={()=>setNote(false)}><X size={16}/></button><p>{locations[station].title}</p><span>{locations[station].note}</span></div>}
      <div className="study-tools">
        <button onClick={()=>setEvening(!evening)} aria-pressed={evening}>{evening?<Moon size={15}/>:<Sun size={15}/>} {evening?'黄昏':'午后'}</button>
        <button onClick={()=>setLamp(!lamp)} aria-pressed={lamp}><LampDesk size={15}/>{lamp?'熄灯':'点灯'}</button>
        <button onClick={()=>setBook(!book)} aria-pressed={book}><BookOpen size={15}/>{book?'合上书':'翻开书'}</button>
        <button aria-label="回到入口" onClick={()=>go('entrance')}><RotateCcw size={15}/></button>
      </div>
      <div className="study-stations" aria-label="书房漫游地点">{(Object.keys(STATIONS) as StudyStation[]).map((id)=><button key={id} onClick={()=>go(id)} aria-pressed={station===id}>{locations[id].label}</button>)}</div>
      <p className="study-help"><Move size={12}/><span>拖动环顾 360° · 点击地点靠近<span className="max-sm:hidden"> · WASD 行走</span></span></p>
    </div>
  </div>
}
