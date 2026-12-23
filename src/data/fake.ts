// Todos os dados daqui são inventados.
import type { DB, Seed, Member, Event, Attendance, Moment, Stage } from '../types'

const first = ['Ana', 'Bruno', 'Clara', 'Davi', 'Elisa', 'Felipe', 'Giovana', 'Heitor', 'Isabela', 'João', 'Lara', 'Miguel', 'Nina', 'Otávio', 'Pietra', 'Rafael']
const last = ['Exemplo', 'Teste', 'Fictício', 'Modelo', 'Demo']
const day = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

export function fakeData(): DB {
  const churches = [
    { id: 'c1', name: 'Igreja Central', address: 'Rua A, 10', eventHostId: '', hasSquads: true },
    { id: 'c2', name: 'Igreja Norte', address: 'Rua B, 20', eventHostId: '', hasSquads: true },
    { id: 'c3', name: 'Igreja Sul', address: 'Rua C, 30', eventHostId: 'c1', hasSquads: false },
  ]
  const squads = [
    { id: 'q1', churchId: 'c1', name: 'Squad Águia' },
    { id: 'q2', churchId: 'c1', name: 'Squad Leão' },
    { id: 'q3', churchId: 'c2', name: 'Squad Farol' },
    { id: 'q4', churchId: 'c1', name: 'Squad Tigre' },
    { id: 'q5', churchId: 'c1', name: 'Squad Falcão' },
  ]
  const name = (i: number) => `${first[i % first.length]} ${last[i % last.length]}`
  const year = new Date().getFullYear()

  const seeds: Seed[] = Array.from({ length: 48 }, (_, i) => {
    // 0-27 Central, 28-37 Norte, 38-43 Sul, 44-47 visitantes da Central
    const churchId = i < 28 || i >= 44 ? 'c1' : i < 38 ? 'c2' : 'c3'
    const step = (offset: number, stage: Stage, note: string): Moment => ({ date: day(offset), stage, churchId, note })
    const entry = ['Kids 4', 'Novo Membro', 'Convidado por Membro', 'Já era membro da igreja', 'Visitante'][i % 5]
    const start = -200 + i * 3
    const visitor = i >= 44
    const history = visitor ? [step(-14, 'Visitante', 'Primeira visita')]
      : [...(entry === 'Visitante' ? [step(start - 20, 'Visitante', 'Primeira visita')] : []), step(start, 'Seed', entry)]
    if (i === 37) history.push(step(-25, 'Saiu', ''))
    const squadId = visitor ? '' : churchId === 'c1' ? ['q1', 'q2', 'q4', 'q5'][i % 4] : churchId === 'c2' ? 'q3' : ''
    return {
      id: `s${i}`, churchId, name: name(i), photo: '',
      // os dois de fora da Central fizeram 14 este ano: viram Winners sozinhos
      birthDate: `${year - (i === 30 || i === 40 ? 14 : 12 + (i % 2))}-0${(i % 8) + 1}-15`,
      sex: i % 2 ? 'Masculino' : 'Feminino', entryMethod: visitor ? '' : entry,
      guardian1: `Responsável de ${first[i % first.length]}`, phone1: '(00) 00000-0000', guardian2: '', phone2: '',
      hasAllergy: i % 7 === 0, allergyDetails: i % 7 === 0 ? 'Amendoim (exemplo)' : '',
      hasMedication: false, medicationDetails: '', notes: '', squadId, history,
    }
  })

  const members: Member[] = Array.from({ length: 12 }, (_, i) => ({
    id: `m${i}`, churchId: churches[i % 3].id, name: name(i + 7), photo: '', dateOfBirth: `${year - 20 - i}-03-10`,
    role: i < 4 ? 'Líder' : 'Membro', sex: i % 2 ? 'Feminino' : 'Masculino', phone: '(00) 00000-0000',
    entryDate: `${year - 1}-0${(i % 9) + 1}`,
    history: [],
    squadId: ({ 0: 'q1', 3: 'q2', 6: 'q4', 9: 'q5', 1: 'q3' } as Record<number, string>)[i] ?? '',
    ebm: ['Não feito', 'Em progresso', 'Completo'][i % 3], te: ['Completo', 'Não feito', 'Em progresso'][i % 3],
  }))

  const ev = (id: string, churchId: string, title: string, offset: number, category: string, hasSquad = false): Event =>
    ({ id, churchId, title, date: day(offset), time: '19:00', category, location: 'Salão', description: '', hasSquad })
  const events = [
    ev('e0', 'c1', 'Culto de abertura', -35, 'Culto', true),
    ev('e1', 'c1', 'Culto de sábado', -14, 'Culto', true),
    ev('e2', 'c1', 'Hangout', -7, 'Hangout', true),
    ev('e3', 'c2', 'Culto', -7, 'Culto', true),
    ev('e4', 'c1', 'Show de Talentos', 6, 'Show de Talentos'),
    ev('e5', '', 'Camp de verão', 20, 'Camp'),
    ev('e6', '', 'Camp de inverno', -60, 'Camp'),
    ev('e7', '', 'Connection', -21, 'Connection'),
  ]

  const attendances: Attendance[] = events.filter((e) => e.date < day(0)).flatMap((e, n) => {
    const row = (type: 'seed' | 'team', personId: string, visitor: boolean, squadId: string, i: number): Attendance => ({
      id: `${e.id}-${personId}`, eventId: e.id, type, personId, present: true, visitor,
      squadId, squadPresent: e.hasSquad && !!squadId && (i + n) % 5 !== 0, isParticipant: false, talentDetails: '',
    })
    const teens = seeds.flatMap((s, i) => {
      const step = [...s.history].reverse().find((h) => h.date <= e.date)
      if ((e.churchId && s.churchId !== e.churchId) || !step || (step.stage !== 'Seed' && step.stage !== 'Visitante') || (step.stage === 'Seed' && (i + n) % 4 === 0)) return []
      return [row('seed', s.id, step.stage === 'Visitante', s.squadId, i)]
    })
    const team = members.flatMap((m, i) => ((!e.churchId || m.churchId === e.churchId) && (i + n) % 3 !== 0 ? [row('team', m.id, false, m.squadId, i)] : []))
    return [...teens, ...team]
  })

  const users = [
    { id: 'u1', name: 'Admin Demo', email: 'admin@exemplo.test', role: 'admin' as const, status: 'Ativo' as const, churchIds: [] },
    { id: 'u2', name: 'Líder Demo', email: 'lider@exemplo.test', role: 'user' as const, status: 'Ativo' as const, churchIds: ['c1'] },
  ]
  return { churches, users, seeds, members, squads, events, attendances }
}
