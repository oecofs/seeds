import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../data/store'
import { Avatar, Stat } from '../ui'
import { br, memberChurchAt, memberStage, momentAt, pct, timeline, today } from '../lib'
import type { Event } from '../types'
import { ENTRY } from './People'
import { HBars, Numbers, Presentation, type Slide } from './Presentation'

const TABS = ['Resumo do ano', 'Por evento', 'Equipe', 'Squads']

export function Reports() {
  const { db, scope, selected, withHosted } = useApp()
  const [tab, setTab] = useState(TABS[0])
  const [year, setYear] = useState(today().slice(0, 4))
  const [category, setCategory] = useState('')
  const [eventId, setEventId] = useState('')

  const years = [...new Set([today().slice(0, 4), ...db.events.map((e) => e.date.slice(0, 4)), ...db.seeds.flatMap((p) => p.history.map((h) => h.date.slice(0, 4)))])].sort().reverse()
  const events = db.events.filter((e) => e.date.startsWith(year) && e.date <= today() && (!e.churchId || scope.has(e.churchId)))
    .sort((a, b) => b.date.localeCompare(a.date))
  const person = (id: string) => db.seeds.find((p) => p.id === id) ?? db.members.find((m) => m.id === id)

  /** Números de um evento, só com pessoas das igrejas visíveis. */
  function summary(e: Event) {
    const list = db.attendances.filter((a) => a.eventId === e.id && (!!e.churchId || scope.has(person(a.personId)?.churchId ?? '')))
    const present = list.filter((a) => a.present)
    const seeds = present.filter((a) => a.type === 'seed' && !a.visitor)
    const team = present.filter((a) => a.type === 'team')
    // esperados: a igreja do evento e as hospedadas que compareceram
    const came = new Set(present.map((a) => { const p = db.seeds.find((x) => x.id === a.personId); return p && momentAt(p, e.date)?.churchId }))
    const churches = e.churchId ? withHosted(e.churchId).filter((c) => c === e.churchId || came.has(c)) : []
    const expected = db.seeds.filter((p) => { const h = momentAt(p, e.date); return h?.stage === 'Seed' && churches.includes(h.churchId) }).length
    const teamExpected = db.members.filter((m) => churches.includes(memberChurchAt(m, e.date) ?? '')).length
    return { e, list, present: present.length, seeds, team, visitors: present.filter((a) => a.visitor), squad: e.hasSquad ? present.filter((a) => a.squadId) : [], expected, teamExpected }
  }
  const all = events.map(summary)
  const avg = (ns: number[]) => (ns.length ? (ns.reduce((a, b) => a + b, 0) / ns.length).toFixed(1) : '—')
  const frequency = (rows: typeof all) => {
    const own = rows.filter((r) => r.e.churchId)
    return pct(own.reduce((n, r) => n + r.seeds.length, 0), own.reduce((n, r) => n + r.expected, 0))
  }
  const categories = [...new Set(events.map((e) => e.category))]

  // movimentações do ano
  const moves = db.seeds.flatMap((p) => timeline(p).map((h, i, list) => ({ p, h, before: list.slice(0, i) })))
    .filter((m) => m.h.date.startsWith(year) && scope.has(m.h.fromChurchId ?? m.h.churchId))
  const joined = moves.filter((m) => m.h.stage === 'Seed' && !m.h.fromChurchId && !m.before.some((h) => h.stage === 'Seed'))
  const groups: [string, typeof moves][] = [
    ['Visitantes novos', moves.filter((m) => m.h.stage === 'Visitante')],
    ['Visitantes que viraram Seeds', joined.filter((m) => m.before.some((h) => h.stage === 'Visitante'))],
    ['Seeds novos', joined],
    ...ENTRY.map((o) => [`Entraram: ${o}`, joined.filter((m) => m.p.entryMethod === o)] as [string, typeof moves]),
    ['Viraram Winners', moves.filter((m) => m.h.stage === 'Winner')],
    ['Mudaram de sede Mananciais', moves.filter((m) => m.h.fromChurchId || m.h.stage === 'Outra sede')],
    ['Foram para outra igreja', moves.filter((m) => m.h.stage === 'Outra igreja')],
    ['Saíram', moves.filter((m) => m.h.stage === 'Saiu')],
  ]
  const [group, setGroup] = useState('')
  const teamMoves = db.members.flatMap((m) => m.history.map((h) => ({ m, h })))
    .filter((x) => x.h.date.startsWith(year) && scope.has(x.h.fromChurchId ?? x.h.churchId))
  const teamGroups: [string, typeof teamMoves][] = [
    ['Saíram da equipe', teamMoves.filter((x) => x.h.stage === 'Saiu' || x.h.stage === 'Outra igreja')],
    ['Equipe que mudou de sede', teamMoves.filter((x) => x.h.fromChurchId || x.h.stage === 'Outra sede')],
  ]
  const chosen = all.find((r) => r.e.id === eventId)
  const [box, setBox] = useState('')
  const [squadBox, setSquadBox] = useState('')
  const [presenting, setPresenting] = useState(false)

  const count = (label: string) => groups.find(([l]) => l === label)![1].length
  const open = groups.find(([l]) => l === group)
  const origins = ENTRY.map((o) => ({ label: o, value: count(`Entraram: ${o}`) }))
  const squadsInUse = db.squads.filter((q) => scope.has(q.churchId) && db.churches.some((c) => c.id === q.churchId && c.hasSquads))

  function squadStats(q: (typeof db.squads)[number]) {
    const size = (id: string) => db.seeds.filter((p) => p.squadId === id && timeline(p).pop()?.stage === 'Seed').length
    const meetings = all.filter((r) => r.e.hasSquad && r.e.churchId === q.churchId)
    let expected = 0
    let went = 0
    for (const r of meetings) {
      // quem estava no squad naquele dia; sem registro de presença, vale o squad atual
      expected += db.seeds.filter((p) => {
        const a = r.list.find((x) => x.personId === p.id)
        return a ? (a.squadId || p.squadId) === q.id && !a.visitor : p.squadId === q.id && momentAt(p, r.e.date)?.stage === 'Seed'
      }).length
      went += r.squad.filter((a) => a.type === 'seed' && a.squadId === q.id).length
    }
    return {
      size: size(q.id), average: avg(db.squads.filter((x) => x.churchId === q.churchId).map((x) => size(x.id))),
      meetings: meetings.length, perMeeting: meetings.length ? (went / meetings.length).toFixed(1) : '—', frequency: pct(went, expected), rate: expected ? Math.round((went / expected) * 100) : 0,
    }
  }

  /** Lista de pessoas, uma embaixo da outra. */
  const People = ({ rows }: { rows: typeof db.attendances }) => (
    <>
      {rows.map((a) => {
        const p = person(a.personId)
        if (!p) return null
        return (
          <div className="person" key={a.id}>
            <div className="who"><Avatar name={p.name} photo={p.photo} />
              <div><Link to={a.type === 'team' ? `/equipe/${p.id}` : `/pessoas/${p.id}`}>{p.name}</Link><small>{a.type === 'team' ? 'Equipe · ' : ''}{db.churches.find((c) => c.id === p.churchId)?.name}</small></div>
            </div>
          </div>
        )
      })}
      {!rows.length && <p className="muted">Ninguém.</p>}
    </>
  )

  function slides(): Slide[] {
    const past = all.filter((r) => r.present > 0)
    const months = [...new Set(past.map((r) => r.e.date.slice(0, 7)))].sort()
    const mean = (ns: number[]) => Math.round((ns.reduce((a, b) => a + b, 0) / ns.length) * 10) / 10
    return [
      { title: `Seeds ${year}`, body: <p className="big">{selected?.name ?? 'Todas as igrejas'}</p> },
      { title: 'O ano em números', body: <Numbers items={[['eventos realizados', past.length], ['presença dos Seeds', frequency(all)], ['visitantes novos', count('Visitantes novos')], ['Seeds novos', count('Seeds novos')]]} /> },
      { title: 'Quem chegou', body: <><Numbers items={[['visitantes novos', count('Visitantes novos')], ['viraram Seeds', count('Visitantes que viraram Seeds')]]} /><h3>Como os Seeds novos entraram</h3><HBars data={origins} /></> },
      { title: 'Nossos encontros', body: <HBars data={categories.map((c) => {
        const rows = past.filter((r) => r.e.category === c)
        return { label: c, value: rows.length ? mean(rows.map((r) => r.seeds.length + r.visitors.length)) : 0, text: `média ${rows.length ? mean(rows.map((r) => r.seeds.length + r.visitors.length)) : 0} · ${rows.length} evento(s)` }
      })} /> },
      { title: 'Seeds por evento, mês a mês', body: <HBars data={months.map((m) => {
        const value = mean(past.filter((r) => r.e.date.startsWith(m)).map((r) => r.seeds.length + r.visitors.length))
        return { label: `${m.slice(5)}/${m.slice(0, 4)}`, value, text: String(value) }
      })} /> },
      ...(squadsInUse.length ? [{ title: 'Frequência dos squads', body: <HBars data={squadsInUse.map((q) => ({ label: q.name, value: squadStats(q).rate, text: squadStats(q).frequency }))} /> }] : []),
      { title: 'Novas fases', body: <Numbers items={[['viraram Winners', count('Viraram Winners')], ['mudaram de sede', count('Mudaram de sede Mananciais')], ['foram para outra igreja', count('Foram para outra igreja')], ['saíram', count('Saíram')]]} /> },
      { title: 'Obrigado!', body: <p className="big">Vamos juntos para o próximo ano.</p> },
    ]
  }

  return (
    <>
      <h1>Relatórios</h1>
      <div className="toolbar">
        {TABS.map((t) => <button key={t} className={tab === t ? 'chip on' : 'chip'} onClick={() => setTab(t)}>{t}</button>)}
        <button onClick={() => setPresenting(true)}>Gerar apresentação do ano</button>
        <select aria-label="Ano" style={{ width: 'auto' }} value={year} onChange={(e) => setYear(e.target.value)}>{years.map((y) => <option key={y}>{y}</option>)}</select>
      </div>

      {tab === 'Resumo do ano' && (
        <>
          <h2>Frequência</h2>
          <div className="grid">
            <Stat label="Presença dos Seeds" value={frequency(all)} hint="Nos eventos das igrejas" />
            {['Culto', 'Hangout'].map((c) => <Stat key={c} label={`Média por ${c}`} value={avg(all.filter((r) => r.e.category === c).map((r) => r.seeds.length + r.visitors.length))} hint="Seeds e visitantes" />)}
          </div>
          {([['Quem chegou', ['Visitantes novos', 'Visitantes que viraram Seeds', 'Seeds novos']], ['Novas fases e saídas', ['Viraram Winners', 'Mudaram de sede Mananciais', 'Foram para outra igreja', 'Saíram']]] as const).map(([title, labels]) => (
            <div key={title}>
              <h2>{title}</h2>
              <div className="grid">
                {labels.map((label) => (
                  <button key={label} className={group === label ? 'box on' : 'box'} onClick={() => setGroup(group === label ? '' : label)}><strong>{count(label)}</strong>{label}</button>
                ))}
              </div>
            </div>
          ))}
          <section className="card"><h2>Como os Seeds novos entraram</h2><HBars data={origins} /></section>
          {open && (
            <section className="card">
              <h2>{open[0]}</h2>
              {open[1].map((m, i) => <div className="person" key={i}><div className="who"><Avatar name={m.p.name} photo={m.p.photo} /><Link to={`/pessoas/${m.p.id}`}>{m.p.name}</Link></div><span>{br(m.h.date)}</span></div>)}
              {!open[1].length && <p className="muted">Ninguém.</p>}
            </section>
          )}
        </>
      )}

      {tab === 'Por evento' && (
        <>
          <div className="toolbar">
            {categories.map((c) => <button key={c} className={category === c ? 'chip on' : 'chip'} onClick={() => { setCategory(c); setEventId(''); setBox('') }}>{c} ({events.filter((e) => e.category === c).length})</button>)}
          </div>
          {!category && <p className="muted">Escolha um tipo de evento.</p>}
          {category && (
            <section className="card scroll">
              <p>Presença dos Seeds: <b>{frequency(all.filter((r) => r.e.category === category))}</b></p>
              <table>
                <thead><tr><th>Data</th><th>Evento</th><th>Seeds</th><th>Visitantes</th><th>Equipe</th><th>Squad</th></tr></thead>
                <tbody>
                  {all.filter((r) => r.e.category === category).map((r) => (
                    <tr key={r.e.id} className={eventId === r.e.id ? 'click sel' : 'click'} onClick={() => { setEventId(r.e.id); setBox(''); setSquadBox('') }}>
                      <td>{br(r.e.date)}</td><td><button className="chip">{r.e.title}</button></td><td>{r.seeds.length}{r.e.churchId && ` (${pct(r.seeds.length, r.expected)})`}</td>
                      <td>{r.visitors.length}</td><td>{r.team.length}{r.e.churchId && ` (${pct(r.team.length, r.teamExpected)})`}</td><td>{r.e.hasSquad ? r.squad.length : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
          {chosen && (
            <section className="card">
              <h2>{chosen.e.title} · {br(chosen.e.date)}</h2>
              <p><Link to={`/eventos/${chosen.e.id}`}>Abrir check-in</Link></p>
              {!chosen.e.churchId && (
                <p>Seeds por igreja: {db.churches.filter((c) => scope.has(c.id)).map((c) => `${c.name} ${chosen.seeds.filter((a) => person(a.personId)?.churchId === c.id).length}`).join(' · ')}</p>
              )}
              <div className="grid">
                {([['Seeds', chosen.seeds.length], ['Visitantes', chosen.visitors.length], ['Equipe', chosen.team.length],
                  ...(chosen.e.hasSquad ? [['Squads', squadsInUse.filter((q) => chosen.squad.some((a) => a.squadId === q.id)).length]] : [])] as [string, number][]).map(([label, n]) => (
                  <button key={label} className={box === label ? 'box on' : 'box'} aria-expanded={box === label} onClick={() => { setBox(box === label ? '' : label); setSquadBox('') }}><strong>{n}</strong>{label}</button>
                ))}
              </div>
              {box === 'Seeds' && <People rows={chosen.seeds} />}
              {box === 'Visitantes' && <People rows={chosen.visitors} />}
              {box === 'Equipe' && <People rows={chosen.team} />}
              {box === 'Squads' && (
                <>
                  <div className="grid">
                    {squadsInUse.filter((q) => chosen.e.churchId === q.churchId || !chosen.e.churchId).map((q) => (
                      <button key={q.id} className={squadBox === q.id ? 'box on' : 'box'} aria-expanded={squadBox === q.id} onClick={() => setSquadBox(squadBox === q.id ? '' : q.id)}>
                        <strong>{chosen.squad.filter((a) => a.type === 'seed' && a.squadId === q.id).length}</strong>{q.name}
                      </button>
                    ))}
                  </div>
                  {squadBox && <People rows={chosen.squad.filter((a) => a.squadId === squadBox)} />}
                </>
              )}
            </section>
          )}
        </>
      )}

      {tab === 'Equipe' && (
        <section className="card scroll">
          {teamGroups.map(([label, list]) => (
            <div key={label}>
              <h2>{label} ({list.length})</h2>
              {list.map((x, i) => <div className="person" key={i}><Link to={`/equipe/${x.m.id}`}>{x.m.name}</Link><span>{br(x.h.date)}</span></div>)}
            </div>
          ))}
          <h2>Frequência</h2>
          <table>
            <thead><tr><th>Membro</th><th>Presenças</th><th>Eventos da igreja</th><th>Frequência</th></tr></thead>
            <tbody>
              {db.members.filter((m) => scope.has(m.churchId) && (memberStage(m) === 'Equipe' || all.some((r) => r.team.some((a) => a.personId === m.id)))).map((m) => {
                const own = all.filter((r) => r.e.churchId && r.e.churchId === memberChurchAt(m, r.e.date))
                const went = own.filter((r) => r.team.some((a) => a.personId === m.id)).length
                return <tr key={m.id}><td>{m.name}</td><td>{went}</td><td>{own.length}</td><td>{pct(went, own.length)}</td></tr>
              })}
            </tbody>
          </table>
        </section>
      )}

      {tab === 'Squads' && (
        <section className="card scroll">
          <p className="muted">O número de Seeds é o cadastrado no squad; faltas aparecem só na presença. Frequência: presenças no squad sobre quem estava registrado nele em cada evento com squad.</p>
          <table>
            <thead><tr><th>Squad</th><th>Igreja</th><th>Seeds no squad</th><th>Média da igreja</th><th>Reuniões</th><th>Presentes por reunião</th><th>Frequência</th></tr></thead>
            <tbody>
              {squadsInUse.map((q) => {
                const n = squadStats(q)
                return (
                  <tr key={q.id}><td>{q.name}</td><td>{db.churches.find((c) => c.id === q.churchId)?.name}</td><td>{n.size}</td>
                    <td>{n.average}</td><td>{n.meetings}</td><td>{n.perMeeting}</td><td>{n.frequency}</td></tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}
      {presenting && <Presentation slides={slides()} onClose={() => setPresenting(false)} />}
    </>
  )
}
