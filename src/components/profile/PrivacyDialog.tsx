import { useLayoutEffect, useRef } from 'react'
import { accountService } from '../../lib/accountSession'
import { Icon } from '../ui/Icon'

export function PrivacyDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    const trigger = document.activeElement
    dialog.showModal()
    return () => { dialog.close(); if (trigger instanceof HTMLElement) trigger.focus() }
  }, [])
  return (
    <dialog ref={ref} onCancel={e => { e.preventDefault(); onClose() }} aria-labelledby="privacy-heading"
      className="panel-wood m-auto max-h-[85dvh] w-[min(36rem,92vw)] overflow-y-auto p-2">
      <div className="surface-reading grid gap-4 p-5 text-[15px] leading-relaxed font-semibold text-ink sm:p-6">
        <header className="flex items-center gap-3"><Icon name="shield" className="h-9 w-9 shrink-0" />
          <h2 id="privacy-heading" className="font-display text-2xl">Privacy &amp; game data</h2></header>
        <section><h3 className="font-display text-lg">Guest play</h3><p>Capiture saves your nickname, character looks, story choices, lesson answers, rewards, purchases and tour settings in this browser. It keeps up to 400 visit dates for your streak and up to 20 recent duels for the weekly league. Someone using the same browser profile can open that guest game.</p></section>
        {accountService() && <section><h3 className="font-display text-lg">Local accounts</h3><p>An invited player can use a separate nickname and password. This computer’s account service stores a salted password hash, encrypted game save and first-answer results. A secure session cookie keeps you signed in for up to one day. Signing out ends the session. Guest progress stays separate.</p></section>}
        <section><h3 className="font-display text-lg">For families</h3><p>You can play as a guest with the default nickname. Please leave out real names, birthdays, contact details and real financial information. The opponent in the arena is computer-controlled. The game has no chat, advertising, analytics or paid items, and nothing about you is sold or shared.</p></section>
        <section><h3 className="font-display text-lg">Keeping or removing data</h3><p>Guest progress stays until you clear it in Profile or clear this site’s browser data. Profile → Download backup saves a copy. On this device a browser extension or another app with storage access could read a guest save. Keep downloaded copies private. When a host serves this game, it can receive connection information such as an IP address.</p>
        {accountService() && <p className="mt-2">An account save stays on this computer’s service until the account is deleted. From Profile you can download the game data, flag a privacy request for the person running this copy of Capiture, or delete the account with your password. The operator can read the request nickname. Remove downloaded copies separately.</p>}</section>
        <section><h3 className="font-display text-lg">Learning with Capiture</h3><p>All four lives simulate financial choices. Prices, returns, taxes and outcomes are teaching examples. FiCoins have no cash value. This is not financial advice. For a real money decision, talk with a trusted adult or a qualified professional and check current information. If you follow a source link in the Library, the destination receives a normal web request and applies its own privacy practices.</p></section>
        <a href={import.meta.env.BASE_URL + 'licenses.txt'} target="_blank" rel="noreferrer" className="min-h-10 text-[13px] font-bold text-ink-soft underline">Software and font credits</a>
        <p className="text-[13px] text-ink-soft">Capiture · December 17, 2026</p>
        <button type="button" className="btn-3d btn-parch min-h-11 justify-self-end px-5 font-bold" onClick={onClose}>Back to game</button>
      </div>
    </dialog>
  )
}

