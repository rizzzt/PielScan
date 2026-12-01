import type { VisualResult } from './visual-analysis'

export const zones = ['Talón', 'Tobillo', 'Cadera', 'Glúteos', 'Sacro o coxis', 'Espalda', 'Codo', 'Antebrazo', 'Otra zona'] as const
export type Zone = typeof zones[number]

export const scenarios = {
  normal: {title:'Sin cambios reportados', description:'No has indicado cambios en esta revisión.', guidance:'Sigue el plan de cambios de posición y revisa la piel a diario.'},
  valorar: {title:'Requiere valoración', description:'Has observado un cambio en la piel.', guidance:'Contacta con el equipo de salud para que valore la zona. Evita apoyar peso sobre ella.'},
  urgente: {title:'Requiere atención inmediata', description:'Has indicado un signo de alarma.', guidance:'Busca atención profesional sin demora. En una emergencia, llama al SAMU.'},
  incierto: {title:'Información insuficiente', description:'Faltan observaciones para orientar el cuidado.', guidance:'Si tienes dudas o notas un cambio, consulta al equipo de salud.'},
  habitual: {
    title: 'Seguimiento habitual',
    description: 'Este caso representa una revisión de rutina.',
    guidance: 'Mantén las revisiones de la piel y sigue el plan de cuidado acordado con el equipo de salud.',
  },
  observar: {
    title: 'Cambio para observar',
    description: 'Este caso representa un cambio ficticio en la piel que conviene comunicar.',
    guidance: 'Si observas un cambio real, anota cuándo apareció y coméntalo con el equipo de cuidado.',
  },
  critico: {
    title: 'Atención prioritaria',
    description: 'Este caso representa una señal de alerta ficticia.',
    guidance: 'Si aparece una herida abierta o un cambio preocupante en la piel, contacta con el equipo de salud para recibir orientación.',
  },
} as const

export type Scenario = keyof typeof scenarios
export type ObservationInput = { visual?: VisualResult; signs?: string[]; capturedAt?: number; photo: string; zone?: Zone; scenario: Scenario; note: string }
export type Observation = ObservationInput & { id: string; owner: [string, string]; createdAt: number }

export function recordDate(timestamp: number) {
  return new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' }).format(timestamp)
}

export const alarms = ['Fiebre', 'Dolor intenso o creciente', 'Zona caliente', 'Hinchazón', 'Secreciones o mal olor']
export const changes = ['Cambio de color', 'Dolor o sensibilidad', 'Cambio de temperatura', 'Ampolla', 'Herida abierta']
export function assess(signs: string[]): Scenario {
  if (signs.some(sign => alarms.includes(sign))) return 'urgente'
  if (signs.some(sign => changes.includes(sign))) return 'valorar'
  return signs.includes('Ningún cambio observado') ? 'normal' : 'incierto'
}
