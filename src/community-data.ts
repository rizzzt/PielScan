export const categories = ['Cuidado diario', 'Movilidad', 'Consultas', 'Experiencias'] as const
export type CommunityCategory = typeof categories[number]
export type Message = { id: string; author: string; text: string; date: number; parent?: string; local?: boolean }
export type PostInput = { title: string; category: CommunityCategory; text: string }
export type Post = PostInput & { id: string; author: string; date: number; comments: Message[]; reactions: number; reacted?: boolean; owner?: string; local?: boolean }

const sampleDate = Date.UTC(2026, 10, 28, 14)

export const samplePosts: Post[] = [
  {
    id: 'rutina', title: '¿Cómo organizan la revisión de la piel?', category: 'Cuidado diario', author: 'Cuidadora de ejemplo',
    text: 'Quiero integrar la revisión en nuestra rutina sin que sea un momento incómodo. ¿Qué les ha ayudado a conversar sobre el tema?',
    date: sampleDate, reactions: 4,
    comments: [{ id: 'rutina-1', author: 'Familiar de ejemplo', text: 'En casa nos ayuda acordar primero un momento tranquilo y preguntar qué prefiere mi papá.', date: sampleDate + 30_000 }],
  },
  {
    id: 'turnos', title: 'Un calendario para repartir los cuidados', category: 'Experiencias', author: 'Familia de ejemplo',
    text: 'Compartimos un calendario entre hermanos y anotamos quién se encarga de cada actividad. Ahora nos resulta más fácil cambiar de turno cuando alguien tiene una cita.',
    date: sampleDate - 86_400_000, reactions: 7, comments: [],
  },
  {
    id: 'equipo', title: 'Preparar preguntas para el equipo de salud', category: 'Consultas', author: 'Cuidadora de ejemplo',
    text: '¿Qué información suelen llevar a una consulta de seguimiento? Estoy preparando una lista para que podamos hacer todas nuestras preguntas.',
    date: sampleDate - 170_000_000, reactions: 2, comments: [],
  },
  {
    id: 'movilidad', title: 'Entender mejor el plan de cambios de posición', category: 'Movilidad', author: 'Cuidador de ejemplo',
    text: 'Pedí al equipo que nos enseñara el plan de movilización antes del regreso a casa. Tenerlo por escrito nos ayuda a organizarnos entre turnos.',
    date: sampleDate - 250_000_000, reactions: 3, comments: [],
  },
]
