import { useMemo } from 'react'
import type { NpcId } from '../../data/npcs'
import type { LifeSim, SceneId } from '../../types/game'
import { SvgCharacter } from '../sprite/CharacterSprite'
import { SceneNpcs } from '../world/SceneNpcs'
import { scenes } from '../world/scenes'

/** A letterbox view of where the event happens: the same scene the stage draws. */
export function SceneWindow({ life, sceneId, npcs }: { life: LifeSim; sceneId: SceneId; npcs?: NpcId[] }) {
  const scene = useMemo(() => scenes[sceneId](), [sceneId])
  const { x, y } = scene.standAt
  // 5:1 strip of world, matched to the box so nothing crops unexpectedly. A scene can
  // ask for a taller strip to keep something like a hoop in view; past 104 tall the
  // world runs out of width, so the strip gets a little deeper than 5:1 instead.
  const top = scene.windowTop ?? y - 56
  // Someone standing nearer the front needs room for the role written under their feet.
  const bottom = Math.max(y + 8, ...(npcs?.length ? scene.npcSpots.map((s) => s.y + 13) : []))
  const h = bottom - top
  const w = Math.min(520, h * 5)
  // Phones zoom in on the middle of the strip, unless that would crop someone standing far to the side.
  const zoom = scene.windowTop === undefined && !(npcs?.length && scene.npcSpots.some((s) => Math.abs(s.x - x) > 70))
  return (
    <figure className="relative -mx-1 shrink-0 overflow-hidden rounded-[12px] border-[3px] border-ink">
      <svg
        viewBox={`${Math.max(-100, Math.min(420 - w, x - w / 2))} ${top} ${w} ${h}`}
        preserveAspectRatio="xMidYMax slice"
        shapeRendering="crispEdges"
        className={`block w-full ${zoom ? 'min-h-24 sm:min-h-0' : ''}`}
        style={{ aspectRatio: `${w} / ${h}` }}
        role="img"
        aria-label={`${scene.label}, where this happens`}
      >
        {scene.backdrop}
        <rect x={x - 12} y={y - 1} width={24} height={3} fill={scene.groundShadow} opacity={0.85} />
        <SceneNpcs scene={scene} sceneId={sceneId} ids={npcs} />
        <SvgCharacter appearance={life.appearance} x={x} y={y} />
        {scene.foreground}
      </svg>
      {/* On phones the place name sits under the picture, where it cannot cover anyone. */}
      <figcaption className="font-pixel bg-ink px-1.5 py-1 text-center text-[11px] leading-none text-parch-200 sm:absolute sm:bottom-1.5 sm:left-1.5 sm:rounded-[5px] sm:border-2 sm:border-ink sm:bg-ink/80 sm:py-0.5">
        {scene.label}
      </figcaption>
    </figure>
  )
}
