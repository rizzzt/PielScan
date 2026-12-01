import type { Priority } from './data'

const clinic = 'https://www.clinicbarcelona.org/asistencia/vida-saludable/cuidando-al-cuidador'
const pressure = { label: 'MedlinePlus · Prevenir las lesiones por presión', url: 'https://medlineplus.gov/spanish/ency/patientinstructions/000147.htm' }
const mobility = { label: 'Hospital Clínic Barcelona · Movilización', url: `${clinic}/movilizacion-de-la-persona-dependiente` }
const hygiene = { label: 'Hospital Clínic Barcelona · Higiene personal', url: `${clinic}/higiene-personal` }
const hospitalPrevention = { label: 'Hospital Universitario Infanta Sofía · Prevención del deterioro funcional', url: 'https://www.comunidad.madrid/hospital/infantasofia/prevencion-deterioro-funcional-personas-mayores' }
const continence = { label: 'MedlinePlus · Cuidado de la piel e incontinencia', url: 'https://medlineplus.gov/spanish/ency/article/003976.htm' }

export type Guide = {
  title: string
  category: string
  priority: Priority
  intro: string
  sections: string[]
  source: { label: string; url: string }
  image?: { src: string; alt: string }
  video?: { id: string; publisher: string; page: string }
}

export const guides: Guide[] = [
  {
    title: 'Dónde observar la piel', category: 'Piel y prevención', priority: 'piel',
    image: { src: '/muestra-talon.jpg', alt: 'Ilustración de un talón apoyado sobre una toalla' },
    intro: 'Identifica las zonas que suelen soportar más presión.',
    sections: [
      'Durante la revisión habitual, presta atención a los talones, tobillos, caderas, codos y al área del cóccix. Usa buena luz y compara con el aspecto habitual de la piel.',
      'Un cambio de temperatura, textura o color puede ser importante. Si notas un cambio preocupante, comunícalo al equipo de salud.',
    ], source: pressure,
  },
  {
    title: 'Prevenir lesiones por presión', category: 'Piel y prevención', priority: 'piel',
    intro: 'La revisión de la piel, el movimiento y el manejo de la humedad forman parte de la prevención.',
    sections: [
      'La presión mantenida sobre una zona puede dañar la piel. Sigue la pauta de movilidad y los apoyos acordados con el equipo de cuidado.',
      'Revisa la piel durante el aseo y procura que la ropa y las sábanas estén lisas y secas. El video muestra recomendaciones en el contexto de un ingreso hospitalario.',
    ], source: pressure, video: { id: 'a8UVb_JwVU8', publisher: 'Hospital Universitario Infanta Sofía', page: hospitalPrevention.url },
  },
  {
    title: 'Cambios de posición en la cama', category: 'Movilidad', priority: 'movilidad',
    intro: 'Aprende a organizar los cambios de posición con la pauta del equipo de cuidado.',
    sections: [
      'Pide que te enseñen las posiciones y la frecuencia adecuadas. Explica lo que vas a hacer y anima a la persona a participar en lo que pueda.',
      'Si varias personas se turnan, anota la hora y cualquier dificultad. Antes de aplicar una técnica del video, consulta si es adecuada para la persona a tu cuidado.',
    ], source: mobility, video: { id: 'OQB0ORIYMhc', publisher: 'Hospital Clínic Barcelona', page: mobility.url },
  },
  {
    title: 'Preparar un espacio seguro para moverse', category: 'Movilidad', priority: 'movilidad',
    intro: 'Revisa el entorno antes de acompañar a la persona al caminar.',
    sections: [
      'Despeja el trayecto, enciende una luz suficiente y deja a mano la ayuda para caminar que le hayan recomendado.',
      'Conversa con la persona sobre la ayuda que necesita. Si caminar le cuesta más que antes, coméntalo con su equipo de cuidado.',
    ], source: mobility, video: { id: 'klQq46dhN2w', publisher: 'Hospital Clínic Barcelona', page: mobility.url },
  },
  {
    title: 'Traslados de la cama a la silla', category: 'Movilidad', priority: 'movilidad',
    intro: 'Prepara el traslado y acuerda cuánta ayuda será necesaria.',
    sections: [
      'Antes de empezar, comprueba que la silla esté estable y explica cada paso. Usa las ayudas técnicas que te hayan recomendado.',
      'Si la persona tiene dolor, se marea o no puede colaborar como de costumbre, pide orientación antes de intentar el traslado.',
    ], source: mobility, video: { id: 'PvnNNEv3pEk', publisher: 'Hospital Clínic Barcelona', page: mobility.url },
  },
  {
    title: 'Higiene suave en el cuidado diario', category: 'Higiene e incontinencia', priority: 'aprendizaje',
    intro: 'Cuida la piel y respeta la intimidad durante el aseo.',
    sections: [
      'Deja todo preparado, explica el aseo y permite que la persona participe en lo que pueda. Lava con suavidad y seca sin frotar.',
      'Si el traslado al baño resulta inseguro, pide al equipo de cuidado que te enseñe una alternativa adaptada.',
    ], source: hygiene, video: { id: 'mEp1J1Iv2dg', publisher: 'Hospital Clínic Barcelona', page: hygiene.url },
  },
  {
    title: 'Cuidar la piel ante la incontinencia', category: 'Higiene e incontinencia', priority: 'piel',
    intro: 'Reduce el tiempo que la piel pasa en contacto con la humedad.',
    sections: [
      'Después de un episodio de incontinencia, limpia la zona con suavidad y sécala con pequeños toques. Cambia los productos absorbentes cuando estén sucios o húmedos.',
      'Pregunta al equipo de salud si conviene usar una crema de barrera. Si aparece irritación persistente, coméntalo con ellos.',
    ], source: continence, video: { id: '0pFDOETJ5lo', publisher: 'Hospital Universitario Guadarrama', page: 'https://www.comunidad.madrid/hospital/guadarrama/comunicacion/hospital-guadarrama-incontinencia-urinaria' },
  },
  {
    title: 'Cuidado cotidiano de la piel', category: 'Piel y prevención', priority: 'piel',
    intro: 'El aseo es un buen momento para revisar y proteger la piel.',
    sections: [
      'Evita restregar la piel y procura que los pliegues queden secos. Si la piel está reseca, consulta qué producto hidratante es apropiado.',
      'Observa si la ropa, el calzado o un apoyo dejan marcas que persisten. Comenta los cambios con el equipo de cuidado.',
    ], source: pressure,
  },
  {
    title: 'Hidratación durante el día', category: 'Alimentación e hidratación', priority: 'aprendizaje',
    intro: 'Incorpora momentos para beber a la rutina acordada.',
    sections: [
      'Algunas personas mayores perciben menos la sed. Ofrece bebidas accesibles en los momentos que mejor se ajusten a su rutina.',
      'Si tiene una pauta de líquidos o dificultades para tragar, consulta cómo seguir sus indicaciones con seguridad.',
    ], source: { label: 'MedlinePlus · Deshidratación', url: 'https://medlineplus.gov/spanish/dehydration.html' },
  },
  {
    title: 'Alimentación en la persona mayor', category: 'Alimentación e hidratación', priority: 'aprendizaje',
    image: { src: '/cuidado.jpg', alt: 'Ilustración de una mujer mayor junto a su cuidadora' },
    intro: 'Organiza comidas variadas y adapta la rutina a sus preferencias.',
    sections: [
      'Incluye alimentos variados según las pautas acordadas. Ofrece tiempo suficiente para comer y pregunta por las preferencias de la persona.',
      'Si pierde el apetito, tiene problemas para masticar o tragar, o su peso cambia sin motivo aparente, pide orientación al equipo de salud.',
    ], source: { label: 'MedlinePlus · Nutrición para personas mayores', url: 'https://medlineplus.gov/spanish/nutritionforolderadults.html' },
    video: { id: 'alXbeRr4pZw', publisher: 'Hospital Clínic Barcelona', page: `${clinic}/la-nutricion-y-las-personas-mayores` },
  },
  {
    title: 'Preparar tus observaciones para una consulta', category: 'Piel y prevención', priority: 'registros',
    image: { src: '/muestra-antebrazo.jpg', alt: 'Ilustración de un antebrazo apoyado sobre tela lavanda' },
    intro: 'Lleva un registro claro de lo que viste y cuándo cambió.',
    sections: [
      'Anota la zona, la fecha y los cambios que notaste. Una fotografía sirve de referencia para acompañar tus observaciones.',
      'Si aparece un cambio que te preocupa, contacta con el equipo de salud. Lleva tus preguntas y las anotaciones de seguimiento.',
    ], source: pressure,
  },
]
