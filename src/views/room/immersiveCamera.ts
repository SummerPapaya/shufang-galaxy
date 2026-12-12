/** Image-space camera. All offsets are viewport pixels; the artwork is a square. */
export interface RoomCamera { x: number; y: number; zoom: number }
export interface RoomViewport { width: number; height: number }
export const MIN_ZOOM = 1
export const MAX_ZOOM = 2.8
export function clampCamera(camera: RoomCamera, viewport: RoomViewport): RoomCamera {
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, camera.zoom))
  const size = Math.max(viewport.width, viewport.height) * zoom
  const boundX = Math.max(0, (size - viewport.width) / 2)
  const boundY = Math.max(0, (size - viewport.height) / 2)
  return { zoom, x: Math.max(-boundX, Math.min(boundX, camera.x)), y: Math.max(-boundY, Math.min(boundY, camera.y)) }
}
/** Keep the artwork under the pointer stationary during wheel/pinch zoom. */
export function zoomCameraAt(camera: RoomCamera, zoom: number, anchor: { x: number; y: number }, viewport: RoomViewport): RoomCamera {
  const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom))
  const ratio = nextZoom / camera.zoom
  return clampCamera({ zoom: nextZoom, x: anchor.x - (anchor.x - camera.x) * ratio, y: anchor.y - (anchor.y - camera.y) * ratio }, viewport)
}
export function focusCamera(point: { x: number; y: number }, viewport: RoomViewport): RoomCamera {
  const zoom = 1.85
  const size = Math.max(viewport.width, viewport.height) * zoom
  return clampCamera({ zoom, x: (0.5 - point.x) * size, y: (0.5 - point.y) * size }, viewport)
}
