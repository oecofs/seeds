export type Church = { id: string; name: string; address: string; eventHostId: string; hasSquads: boolean }
export type User = { id: string; name: string; email: string; role: 'user' | 'admin'; status: 'Ativo' | 'Inativo'; churchIds: string[] }

export type Stage = 'Visitante' | 'Seed' | 'Equipe' | 'Winner' | 'Outra sede' | 'Outra igreja' | 'Saiu'
/** Um passo da trajetória. A situação atual da pessoa é a do passo mais recente. */
export type Moment = { date: string; stage: Stage; churchId: string; fromChurchId?: string; note: string }

/** Todo adolescente que passou por aqui: visitante, Seed, Winner ou quem saiu. */
export type Seed = {
  id: string; churchId: string; name: string; photo: string; birthDate: string; sex: string; entryMethod: string
  guardian1: string; phone1: string; guardian2: string; phone2: string
  hasAllergy: boolean; allergyDetails: string; hasMedication: boolean; medicationDetails: string
  notes: string; squadId: string; history: Moment[]
}

export type Member = {
  id: string; churchId: string; name: string; photo: string; dateOfBirth: string; role: string; sex: string
  phone: string; entryDate: string; ebm: string; te: string; squadId: string; history: Moment[] // vazio = sempre ativo na igreja atual
}

export type Squad = { id: string; churchId: string; name: string } // líderes: membros da equipe com este squadId

export type Event = {
  id: string; churchId: string // vazio = evento geral
  title: string; date: string; time: string; category: string; location: string; description: string; hasSquad: boolean
  galleries?: Record<string, string> // link das fotos (Drive/OneDrive) por id da igreja
}

export type Attendance = {
  id: string; eventId: string; type: 'seed' | 'team'; personId: string; present: boolean
  visitor: boolean // era visitante no dia do evento
  squadId: string; squadPresent: boolean // squad em que estava no dia
  isParticipant: boolean; talentDetails: string
}

export type DB = {
  churches: Church[]; users: User[]; seeds: Seed[]; members: Member[]; squads: Squad[]; events: Event[]; attendances: Attendance[]
}
