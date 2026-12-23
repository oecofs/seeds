import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp, uid } from '../data/store'
import { FormModal, type Field } from '../ui'
import { current, memberStage } from '../lib'
import type { Squad } from '../types'

export function Squads() {
  const { db, scope, selected, myChurches, save, remove } = useApp()
  const [editing, setEditing] = useState<Squad | null>(null)
  const active = db.seeds.filter((p) => scope.has(p.churchId) && current(p) === 'Seed')
  const enabled = new Set(db.churches.filter((c) => c.hasSquads && scope.has(c.id)).map((c) => c.id))
  const squads = db.squads.filter((q) => enabled.has(q.churchId))
  const without = active.filter((p) => enabled.has(p.churchId) && !squads.some((q) => q.id === p.squadId))

  const fields: Field[] = [
    { key: 'name', label: 'Nome do squad', required: true },
    ...(db.squads.some((q) => q.id === editing?.id) ? [] : [{ key: 'churchId', label: 'Igreja', type: 'select', required: true, options: myChurches.filter((c) => c.hasSquads).map((c) => [c.id, c.name]) } as Field]),
  ]

  return (
    <>
      <h1>Squads</h1>
      <div className="toolbar"><button onClick={() => setEditing({ id: uid(), churchId: selected?.hasSquads ? selected.id : '', name: '' })}>Novo Squad</button></div>
      {without.length > 0 && <p className="card warn">{without.length} Seed(s) sem squad.</p>}
      <div className="two">
        {squads.map((q) => {
          const people = active.filter((p) => p.squadId === q.id)
          const sizes = squads.filter((x) => x.churchId === q.churchId).map((x) => active.filter((p) => p.squadId === x.id).length)
          const average = sizes.reduce((a, b) => a + b, 0) / sizes.length
          return (
            <section className="card" key={q.id}>
              <h2>{q.name} ({people.length})<span className="tag">média {Number(average.toFixed(1))}</span></h2>
              <p className="muted">{db.churches.find((c) => c.id === q.churchId)?.name}</p>
              <b>Líderes (equipe)</b>
              {db.members.filter((m) => m.squadId === q.id).map((m) => (
                <div className="person" key={m.id}><Link to={`/equipe/${m.id}`}>{m.name}</Link><button className="ghost" onClick={() => save('members', { ...m, squadId: '' })}>Tirar</button></div>
              ))}
              <select aria-label={`Adicionar líder ao ${q.name}`} value="" onChange={(e) => { const m = db.members.find((x) => x.id === e.target.value); if (m) save('members', { ...m, squadId: q.id }) }}>
                <option value="">Adicionar líder...</option>
                {db.members.filter((m) => m.churchId === q.churchId && memberStage(m) === 'Equipe' && m.squadId !== q.id).map((m) => <option key={m.id} value={m.id}>{m.name}{m.squadId ? ' (trocar de squad)' : ''}</option>)}
              </select>
              <p><b>Seeds</b></p>
              {people.map((p) => (
                <div className="person" key={p.id}><Link to={`/pessoas/${p.id}`}>{p.name}</Link><button className="ghost" onClick={() => save('seeds', { ...p, squadId: '' })}>Tirar</button></div>
              ))}
              <select aria-label={`Adicionar Seed ao ${q.name}`} value="" onChange={(e) => { const p = active.find((x) => x.id === e.target.value); if (p) save('seeds', { ...p, squadId: q.id }) }}>
                <option value="">Adicionar Seed...</option>
                {active.filter((p) => p.churchId === q.churchId && p.squadId !== q.id).map((p) => <option key={p.id} value={p.id}>{p.name}{p.squadId ? ' (trocar de squad)' : ''}</option>)}
              </select>
              <div className="toolbar">
                <button className="ghost" onClick={() => setEditing(q)}>Editar</button>
                <button className="danger" onClick={() => confirm(`Excluir ${q.name}? Os Seeds continuam no cadastro.`) && remove('squads', q.id)}>Excluir</button>
              </div>
            </section>
          )
        })}
      </div>
      {!squads.length && <p className="muted">Nenhum squad ainda.</p>}
      {editing && <FormModal title="Squad" fields={fields} initial={editing} onClose={() => setEditing(null)} onSave={(v) => { save('squads', v); setEditing(null) }} />}
    </>
  )
}
