import { useEffect, useState } from 'react'

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }

const KEY = 'seeds-install-dismissed'
let deferred: InstallEvent | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

// O Android/Chrome dispara o evento cedo, antes de a tela montar: guardamos aqui.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferred = e as InstallEvent
  notify()
})
window.addEventListener('appinstalled', () => { deferred = null; notify() })

// Só na versão publicada; no desenvolvimento o cache atrapalharia.
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js')

export function InstallBanner() {
  const [, refresh] = useState(0)
  const [hidden, setHidden] = useState(() => localStorage.getItem(KEY) === '1')
  useEffect(() => {
    const l = () => refresh((n) => n + 1)
    listeners.add(l)
    return () => { listeners.delete(l) }
  }, [])

  const installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  // iPhone/iPad não têm convite automático: explicamos o caminho.
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  if (installed || hidden || (!deferred && !ios)) return null

  const dismiss = () => { localStorage.setItem(KEY, '1'); setHidden(true) }
  const install = async () => {
    await deferred?.prompt()
    deferred = null
    notify()
  }
  return (
    <div className="card install" role="region" aria-label="Instalar aplicativo">
      <img src="/icon-192.png" alt="" width="44" height="44" />
      <div>
        <strong>Instale o app SEEDS</strong>
        <small>{deferred ? 'Fica na tela inicial do celular, como um aplicativo.' : 'No Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".'}</small>
      </div>
      <div className="toolbar">
        {deferred && <button className="primary" onClick={install}>Instalar</button>}
        <button onClick={dismiss}>Agora não</button>
      </div>
    </div>
  )
}
