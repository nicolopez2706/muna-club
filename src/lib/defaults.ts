import type { CatalogItem, CollarDesign, SiteContent } from './types'

export const BRAND = {
  pink: '#FF87EB',
  orange: '#F55A32',
  blush: '#FFAAC3',
  yellow: '#FFD719',
  lime: '#D2D741',
  blue: '#465AE1',
  teal: '#6EC8BE',
} as const

export const DEFAULT_CONTENT: SiteContent = {
  hero: {
    kicker: 'Hecho a mano en Córdoba',
    title: 'Collares con',
    highlight: 'mucha onda',
    subtitle:
      'Elegí cada cuenta, cada color y cada pasante. Mirá el collar de tu mascota armarse en 3D y lo hacemos a mano, pieza por pieza.',
    cta: 'Diseñar mi collar',
  },
  gallery: [
    { url: 'brand/fotos/post-club.webp', alt: 'Boston terrier sobre fondo lima: ¿estás listo para sumarte al club?' },
    { url: 'brand/fotos/collar-trenzado-balu.webp', alt: 'Collar trenzado rojo con chapita de hueso que dice BALU', caption: 'Collar trenzado + chapita con nombre' },
    { url: 'brand/fotos/post-lanzamiento.webp', alt: 'Perrito asomándose por un papel amarillo roto' },
    { url: 'brand/fotos/post-tranqui.webp', alt: 'Gato durmiendo: estamos preparando algo, vos tranqui' },
    { url: 'brand/fotos/post-personalidad.webp', alt: 'Salchicha en la cama: tu mascota tiene personalidad, que se note' },
  ],
  marquee: ['hecho a mano', 'colores que alegran', 'a medida', 'para perros y gatos', 'pieza por pieza', 'muna club'],
  steps: [
    { title: 'Creá tu cuenta', text: 'Registrate en un minuto y sumá a tus mascotas con su nombre, medida de cuello y personalidad.' },
    { title: 'Diseñá en 3D', text: 'Elegí estilo, cuentas, pases y pasantes. El collar gira y se arma frente a vos en tiempo real.' },
    { title: 'Lo hacemos a mano', text: 'Tu pedido nos llega al instante, lo confirmamos con vos por WhatsApp y empezamos a tejerlo.' },
  ],
  about: {
    title: 'Hola, somos Muna Club',
    text:
      'Muna Club nació del amor por los animales y por las cosas hechas con tiempo. Cada collar se arma a mano con cuentas elegidas una por una, pensando en la personalidad de cada mascota. Queremos que tu compañero lleve algo tan único como él.',
    signature: 'El equipo de Muna Club',
  },
  faq: [
    { q: '¿Cómo mido el cuello de mi mascota?', a: 'Usá un centímetro de costura alrededor del cuello, dejando pasar dos dedos. Ese número es el que cargás en el perfil de tu mascota.' },
    { q: '¿Cuánto tarda mi pedido?', a: 'Cada collar se hace a mano. Una vez confirmado, está listo en 10 días hábiles.' },
    { q: '¿Hacen envíos?', a: 'Sí, coordinamos el envío o el retiro por WhatsApp cuando confirmamos tu pedido.' },
    { q: '¿Puedo cambiar algo después de enviar el pedido?', a: 'Sí, hasta que empecemos a hacerlo. Escribinos y lo ajustamos juntos.' },
  ],
  contact: {
    whatsapp: '5493513628273',
    email: 'guadacevedo@gmail.com',
    instagram: 'munaclub__',
    city: 'Córdoba, Argentina',
  },
  order_statuses: [
    { key: 'nuevo', label: 'Pendiente', color: 'bg-yellow' },
    { key: 'confirmado', label: 'Confirmado', color: 'bg-teal' },
    { key: 'en_produccion', label: 'En preparación', color: 'bg-pink' },
    { key: 'listo', label: 'Listo para entregar', color: 'bg-lime' },
    { key: 'entregado', label: 'Entregado', color: 'bg-blue' },
    { key: 'cancelado', label: 'Cancelado', color: 'bg-ink/15', cancel: true },
  ],
  tracking: { ga_id: '', pixel_id: '' },
  availability: { off: [] },
  pricing: { trenzado_con: 18000, trenzado_sin: 14000, regulable_con: 12000, regulable_sin: 9500, regulable_con_pronto: false, currency: 'ARS', show_prices: true },
  admins: ['guadacevedo@gmail.com'],
}

let n = 0
const item = (p: Omit<CatalogItem, 'id' | 'active' | 'sort' | 'price'> & Partial<CatalogItem>): CatalogItem => ({
  id: `seed-${++n}`,
  active: true,
  sort: n,
  price: 0,
  ...p,
})

/** Seed catalogue taken from the piece photos in the Muna Club Drive folder. Colours are approximations: adjust them in the admin panel. */
export const DEFAULT_CATALOG: CatalogItem[] = [
  item({ category: 'cuenta', name: 'Nacarada coral', color: '#FF7F6B', finish: 'nacarada', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Nacarada verde agua', color: '#8FE3CF', finish: 'nacarada', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Nacarada celeste', color: '#9AD3F0', finish: 'nacarada', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Nacarada lila', color: '#C7A6F0', finish: 'nacarada', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Nacarada naranja', color: '#FF9A3C', finish: 'nacarada', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Mora bordó', color: '#8A1F45', finish: 'mora', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Mora violeta', color: '#7E4FD1', finish: 'mora', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Mora verde', color: '#3FAF5A', finish: 'mora', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Mora celeste', color: '#6EC8F0', finish: 'mora', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Tornasolada violeta', color: '#9B6BE8', finish: 'tornasolada', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Tornasolada naranja', color: '#FF8A3D', finish: 'tornasolada', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Tornasolada fucsia', color: '#FF3FA4', finish: 'tornasolada', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Tornasolada rosa pastel', color: '#FFB8D2', finish: 'tornasolada', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Interior metalizado verde', color: '#2FAF6A', finish: 'metalizada', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Interior metalizado verde manzana', color: '#9BD34A', finish: 'metalizada', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Interior metalizado azul', color: '#465AE1', finish: 'metalizada', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Dorada 14mm', color: '#E8B84A', finish: 'metal', size_mm: 14 }),
  item({ category: 'cuenta', name: 'Plateada 14mm', color: '#D5D9E0', finish: 'metal', size_mm: 14 }),
  item({ category: 'cuenta', name: 'Perla 12mm', color: '#F7F1E6', finish: 'perla', size_mm: 12 }),
  item({ category: 'cuenta', name: 'Plástica blanca', color: '#FFFFFF', finish: 'plastica', size_mm: 10 }),
  item({ category: 'cuenta', name: 'Plástica rosa', color: '#FF9CC4', finish: 'plastica', size_mm: 10 }),
  item({ category: 'cuenta', name: 'Plástica celeste', color: '#8FD0F5', finish: 'plastica', size_mm: 10 }),
  item({ category: 'cuenta', name: 'Plástica tonos rosas', color: '#FF87EB', color2: '#FFAAC3', finish: 'plastica', size_mm: 10 }),

  item({ category: 'pase', name: 'Pase naranja', color: '#F55A32', finish: 'plastica' }),
  item({ category: 'pase', name: 'Pase rojo', color: '#E0262E', finish: 'plastica' }),
  item({ category: 'pase', name: 'Pase turquesa', color: '#2EC4C0', finish: 'plastica' }),
  item({ category: 'pase', name: 'Pase blanco', color: '#FFFFFF', finish: 'plastica' }),
  item({ category: 'pase', name: 'Pase translúcido azul', color: '#5C8DFF', finish: 'translucida' }),
  item({ category: 'pase', name: 'Pase multicolor', color: '#FFD719', color2: '#FF87EB', finish: 'plastica' }),
  item({ category: 'pase', name: 'Pase engomado verde manzana', color: '#A6D93B', finish: 'mate' }),
  item({ category: 'pase', name: 'Pase engomado rosa', color: '#FF8FB8', finish: 'mate' }),
  item({ category: 'pase', name: 'Pase engomado amarillo', color: '#FFD719', finish: 'mate' }),

  item({ category: 'pasante', name: 'Pasante ancho estrella', color: '#FFE97A', shape: 'estrella' }),
  item({ category: 'pasante', name: 'Pasante ancho corazón', color: '#F7A9D4', shape: 'corazon' }),
  item({ category: 'pasante', name: 'Pasante ancho flor', color: '#F9B3D1', shape: 'flor' }),
  item({ category: 'pasante', name: 'Pasante infantil variado', color: '#9ED9D2', shape: 'variado' }),
]

/** undyed cord shown until the customer picks the real colours */
export const NEUTRAL_CORD = '#D6D0C8'

export const DEFAULT_DESIGN: CollarDesign = {
  style: 'cuentas',
  neck_cm: 30,
  pattern: [], // a new design starts empty: the customer adds every piece
  braid_colors: [NEUTRAL_CORD, NEUTRAL_CORD],
  dije: false,
  dije_color: '#FF87EB',
  dije_shape: 'hueso',
  feature_ids: [],
  engraving: '',
  notes: '',
}

/** paracord colours we have in stock (braided and regulable) */
export const BRAID_COLORS = [
  { name: 'Rojo', hex: '#D9141E' },
  { name: 'Verde', hex: '#2E9E4F' },
  { name: 'Fucsia', hex: '#E8178A' },
  { name: 'Beige', hex: '#D8C3A0' },
  { name: 'Amarillo', hex: '#F7C81E' },
  { name: 'Rosa pastel', hex: '#F7B6CF' },
  { name: 'Lila', hex: '#B79CF2' },
  { name: 'Azul', hex: '#2F4DB8' },
  { name: 'Marrón', hex: '#6B4226' },
]

/** resin colours for the name tag */
export const DIJE_COLORS = [
  { name: 'Rosa chicle', hex: '#FF87EB' },
  { name: 'Naranja', hex: '#F55A32' },
  { name: 'Rosa', hex: '#FFAAC3' },
  { name: 'Amarillo', hex: '#FFD719' },
  { name: 'Azul', hex: '#465AE1' },
  { name: 'Verde agua', hex: '#6EC8BE' },
  { name: 'Blanco', hex: '#FFFFFF' },
  { name: 'Lila', hex: '#B79CF2' },
  { name: 'Rojo', hex: '#D9141E' },
  { name: 'Violeta', hex: '#7B3FC4' },
  { name: 'Celeste', hex: '#7CC8F2' },
  { name: 'Verde oscuro', hex: '#1F6B3A' },
  { name: 'Verde manzana', hex: '#8BD346' },
  { name: 'Fucsia', hex: '#E8178A' },
]

// Lima was taken out (2026-12): old orders that used it still show its name
const OLD_COLORS = [{ name: 'Lima', hex: '#D2D741' }]
export const colorName = (hex?: string | null) => [...BRAID_COLORS, ...DIJE_COLORS, ...OLD_COLORS].find((c) => c.hex.toLowerCase() === (hex ?? '').toLowerCase())?.name ?? hex ?? ''

export const PERSONALITY_TAGS = ['juguetón', 'dormilón', 'mimoso', 'aventurero', 'tranqui', 'curioso', 'glotón', 'tímido', 'sociable', 'guardián']
