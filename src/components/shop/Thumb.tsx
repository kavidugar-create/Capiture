import { EffectLayer } from './EffectLayer'
import { FrameLayer } from './FrameLayer'
import { TitlePlaque } from './TitlePlaque'
import { CharacterPortrait, CharacterSprite } from '../sprite/CharacterSprite'
import { Icon } from '../ui/Icon'
import { useAsset } from '../../lib/shopAssets'
import type { ShopItem } from '../../data/shop'
import type { Appearance } from '../../sprites/catalog'

export function Thumb({ item, look }: { item: ShopItem; look: Appearance }) {
  switch (item.slot) {
    case 'title':
      return (
        <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_50%_40%,#35584a,#1d3029)] p-2">
          <TitlePlaque item={item} fixed />
        </div>
      )
    case 'background':
      return <BgThumb src={item.src} position={item.objectPosition} name={item.name} />
    case 'pet':
      return <PetThumb src={item.src} name={item.name} />
    case 'frame':
      return (
        <div className="relative h-full w-full bg-[radial-gradient(circle_at_50%_40%,#35584a,#1d3029)]">
          <FrameLayer item={item} />
        </div>
      )
    case 'effect':
      return (
        <div className="relative h-full w-full [container-type:inline-size] bg-[radial-gradient(circle_at_50%_40%,#2a4a3c,#14231c)]">
          <EffectLayer item={item} />
        </div>
      )
    case 'top':
    case 'bottom':
      return (
        <div className="grid h-full w-full place-items-center bg-[#e7efe3]">
          <CharacterSprite appearance={{ ...look, pack: 'none', ...item.patch }} className="h-[94%]" />
        </div>
      )
    default:
      return (
        <div className="grid h-full w-full place-items-center bg-[#cfe9f3]">
          <CharacterPortrait appearance={{ ...look, hat: 'none', glasses: 'none', ...item.patch }} className="aspect-square h-[88%]" />
        </div>
      )
  }
}

function BgThumb({ src, position, name }: { src: string; position: string; name: string }) {
  const state = useAsset(src)
  if (state === 'error') return <Missing name={name} />
  return state === 'ready' ? <img src={src} alt="" draggable={false} className="h-full w-full object-cover [image-rendering:pixelated]" style={{ objectPosition: position }} /> : <div className="h-full w-full animate-pulse bg-black/30" />
}

function PetThumb({ src, name }: { src: string; name: string }) {
  const state = useAsset(src)
  if (state === 'error') return <Missing name={name} />
  return (
    <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_50%_60%,#35584a,#1d3029)]">
      {state === 'ready' && <img src={src} alt="" draggable={false} className="h-[96%] w-[96%] object-contain [image-rendering:pixelated]" />}
    </div>
  )
}

function Missing({ name }: { name: string }) {
  return (
    <div className="grid h-full w-full place-items-center bg-black/40 p-2 text-center text-[12px] font-bold text-parch-200">
      <span>
        <Icon name="lock" className="mx-auto mb-1 h-6 w-6" />
        {name} art is unavailable, so it is not for sale.
      </span>
    </div>
  )
}

