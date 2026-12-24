import { useState } from 'react'
import { useApp } from '../data/store'
import { FormModal } from '../ui'
import type { Event } from '../types'

const isWebLink = (s: string) => {
  try { return ['http:', 'https:'].includes(new URL(s).protocol) } catch { return false }
}

/** As fotos ficam no Drive de cada igreja; aqui guardamos só o link. */
export function Gallery({ event, churchIds }: { event: Event; churchIds: string[] }) {
  const { db, scope, save } = useApp()
  const [editing, setEditing] = useState('')
  const churches = db.churches.filter((c) => churchIds.includes(c.id) && scope.has(c.id))

  function store(churchId: string, value: string) {
    let url = value.trim()
    if (url && !url.includes('://')) url = `https://${url}`
    if (url && !isWebLink(url)) return alert('Cole um link válido, começando com https://')
    const galleries = { ...event.galleries }
    if (url) galleries[churchId] = url
    else delete galleries[churchId]
    save('events', { ...event, galleries })
    setEditing('')
  }

  return (
    <section className="card">
      <h2>Galeria de fotos</h2>
      {churches.map((c) => {
        const url = event.galleries?.[c.id]
        return (
          <div className="gallery" key={c.id}>
            <span>{c.name}{!url && <small>Sem link ainda</small>}</span>
            {url && isWebLink(url) && <a className="button" href={url} target="_blank" rel="noopener noreferrer">Ver fotos</a>}
            <button className="ghost" onClick={() => setEditing(c.id)}>{url ? 'Editar link' : 'Adicionar link'}</button>
          </div>
        )
      })}
      {editing && <FormModal title="Link da galeria" fields={[{ key: 'url', label: 'Link da pasta (Drive ou OneDrive). Deixe vazio para remover.' }]}
        initial={{ url: event.galleries?.[editing] ?? '' }} onClose={() => setEditing('')} onSave={(v) => store(editing, v.url)} />}
    </section>
  )
}
