export const healthOptions = [
  ['mobility', 'Movilidad o cambios de posición'],
  ['incontinence', 'Incontinencia urinaria o fecal'],
  ['diabetes', 'Diabetes'],
  ['circulation', 'Problemas de circulación'],
  ['sensitive-skin', 'Piel frágil o sensible'],
  ['pressure-injuries', 'Antecedentes de lesiones por presión'],
  ['chronic', 'Enfermedades crónicas'],
  ['other', 'Otras condiciones'],
  ['none', 'Ninguna condición conocida'],
] as const

export type HealthOption = typeof healthOptions[number][0] | 'position'

export function toggleHealthOption(selection: HealthOption[], option: HealthOption): HealthOption[] {
  if (option === 'mobility' && selection.includes('position')) return selection.filter(item => item !== 'mobility' && item !== 'position')
  if (selection.includes(option)) return selection.filter(item => item !== option)
  if (option === 'none') return ['none']
  return [...selection.filter(item => item !== 'none'), option]
}

export function profileSex(person: { sex?: string; gender?: string }) {
  if (person.sex !== undefined) return person.sex
  if (person.gender === 'Mujer') return 'Femenino'
  if (person.gender === 'Hombre') return 'Masculino'
  return person.gender ?? ''
}
