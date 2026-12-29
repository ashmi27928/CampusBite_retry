import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, LatheGeometry, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Shape, ExtrudeGeometry, SphereGeometry, TorusGeometry, Vector2,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const matte = new MeshStandardMaterial({ vertexColors: true, roughness: 0.72 })
export const steel = new MeshStandardMaterial({ color: '#d9dde2', metalness: 0.95, roughness: 0.24, envMapIntensity: 2.6 })

/** Gives a shape one colour and a place, ready to be merged with others into one mesh. */
function part(geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry
  g.deleteAttribute('uv')
  const c = new Color(color)
  g.setAttribute('color', new Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c.toArray()).flat(), 3))
  return g.translate(x, y, z)
}
const solid = (...parts: BufferGeometry[]) => new Mesh(mergeGeometries(parts), matte)
const box = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 4, r)
const disc = (r: number, h: number, segments = 40) => new CylinderGeometry(r, r, h, segments)
const lathe = (points: [number, number][]) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), 48)

// Bags. White parts take each bag's own colour, grey parts a darker shade of it.
const pocket = () => [
  part(box(0.84, 0.54, 0.24, 0.1), '#ececec', 0, 0.42, 0.34),
  part(box(0.6, 0.035, 0.03, 0.012), '#4a4a4a', 0, 0.58, 0.465),
  part(box(0.05, 0.12, 0.03, 0.012), '#d8d8d8', 0.26, 0.52, 0.475),
]
const straps = () => [-0.3, 0.3].map((x) => part(new TorusGeometry(0.34, 0.06, 8, 16, Math.PI).rotateZ(Math.PI / 2).rotateY(-Math.PI / 2), '#8a8a8a', x, 0.62, -0.26))
const handle = (y: number, z: number) => part(new TorusGeometry(0.15, 0.04, 8, 16, Math.PI), '#8a8a8a', 0, y, z)
const zip = (y: number, z: number) => part(new TorusGeometry(0.42, 0.016, 6, 28, Math.PI), '#4a4a4a', 0, y, z)

export function bagGeometry() {
  return mergeGeometries([part(box(1.1, 1.28, 0.64, 0.22), '#ffffff', 0, 0.66, 0), ...pocket(), ...straps(), handle(1.27, 0), zip(0.74, 0.312)])
}

/** The orange bag, with a top that opens. */
export function heroBag(color: string) {
  const own = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, color })
  const bag = new Group()
  const body = new Mesh(mergeGeometries([part(box(1.1, 0.98, 0.64, 0.16), '#ffffff', 0, 0.51, 0), ...pocket(), ...straps(), part(box(0.92, 0.02, 0.48, 0.01), '#2a1208', 0, 1.0, 0)]), own)
  const lid = new Mesh(mergeGeometries([part(box(1.1, 0.34, 0.64, 0.16), '#ffffff', 0, 0.13, 0.3), handle(0.28, 0.3)]), own)
  lid.position.set(0, 1.0, -0.3)
  bag.add(body, lid)
  return { bag, lid }
}

// Food. Each one is a group of layers, and `apart` is where a layer goes when the food comes apart.
export type Layer = { mesh: Mesh; apart: [number, number, number] }
export type Food = { group: Group; layers: Layer[] }
function food(...layers: [Mesh, [number, number, number]][]): Food {
  const group = new Group()
  layers.forEach(([mesh]) => group.add(mesh))
  return { group, layers: layers.map(([mesh, apart]) => ({ mesh, apart })) }
}

/** A soft lens of dough with a rounded triangle outline: half a samosa. */
function samosaHalf(side: 1 | -1) {
  const rings = 14, around = 60, points: number[] = [], index: number[] = []
  for (let r = 0; r <= rings; r++) {
    for (let a = 0; a < around; a++) {
      const u = r / rings, angle = (a / around) * Math.PI * 2 + Math.PI / 2
      const reach = 0.72 / Math.pow(Math.max(...[0, 1, 2].map((k) => Math.cos(angle + Math.PI / 2 + (k * 2 * Math.PI) / 3))), 0.72)
      const ripple = u > 0.86 ? Math.sin(a * 1.2) * 0.012 : 0
      points.push(Math.cos(angle) * reach * u, Math.sin(angle) * reach * u, side * (0.46 * Math.pow(1 - u * u, 0.62) + 0.025 + ripple))
      if (r < rings) {
        const p = r * around + a, q = r * around + ((a + 1) % around)
        index.push(...(side > 0 ? [p, p + around, q, q, p + around, q + around] : [p, q, p + around, q, q + around, p + around]))
      }
    }
  }
  const g = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
function samosa() {
  const peas = [[-0.2, -0.1, 0.16], [0.18, 0.08, 0.2], [0.02, 0.3, 0.12], [0.24, -0.2, 0.05], [-0.1, 0.1, -0.2], [0.12, -0.12, -0.2], [-0.28, -0.24, 0]]
  const filling = [part(new SphereGeometry(0.4, 24, 16).scale(1, 1, 0.55), '#e9b93a'), ...peas.map(([x, y, z]) => part(new SphereGeometry(0.085, 12, 8), '#4f9a3a', x, y, z))]
  const shell = matte.clone()
  shell.side = DoubleSide // The halves are open, so their insides show
  return food(
    [new Mesh(part(samosaHalf(-1), '#c9812f'), shell), [0, 0, -0.62]],
    [solid(...filling), [0, 0, 0]],
    [new Mesh(part(samosaHalf(1), '#d8923a'), shell), [0, 0, 0.62]],
  )
}

function burger() {
  const seeds = Array.from({ length: 26 }, (_, i) => {
    const a = i * 2.4, r = 0.13 + (i / 26) * 0.42
    return part(new SphereGeometry(0.03, 8, 6).scale(1, 0.6, 1.5), '#fbe9c0', Math.cos(a) * r, 0.62 * Math.sqrt(1 - (r / 0.78) ** 2) * 0.72 + 0.2, Math.sin(a) * r)
  })
  const leaf = disc(0.8, 0.06, 72)
  const pos = leaf.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getZ(i))
    if (r > 0.5) pos.setY(i, pos.getY(i) + Math.sin(Math.atan2(pos.getZ(i), pos.getX(i)) * 11) * 0.055)
  }
  leaf.computeVertexNormals()
  return food(
    [solid(part(lathe([[0, -0.52], [0.62, -0.52], [0.74, -0.44], [0.76, -0.32], [0.7, -0.24], [0, -0.24]]), '#d99a4e')), [0, -0.62, 0]],
    [solid(part(lathe([[0, -0.24], [0.68, -0.24], [0.76, -0.17], [0.76, -0.1], [0.68, -0.03], [0, -0.03]]), '#6d3b22')), [0, -0.32, 0]],
    [solid(part(box(1.16, 0.05, 1.16, 0.02).rotateY(0.6), '#ffc233', 0, 0, 0)), [0, -0.02, 0]],
    [solid(...[[-0.3, -0.2], [0.3, -0.18], [0, 0.32]].map(([x, z]) => part(disc(0.32, 0.07), '#e0412f', x, 0.06, z))), [0, 0.24, 0]],
    [solid(part(leaf, '#6cb33f', 0, 0.13, 0)), [0, 0.46, 0]],
    [solid(part(lathe([[0, 0.17], [0.7, 0.17], [0.78, 0.24], [0.74, 0.4], [0.58, 0.55], [0.32, 0.64], [0, 0.67]]), '#e0a254'), ...seeds), [0, 0.86, 0]],
  )
}

function pizza() {
  const slices = Array.from({ length: 6 }, (_, i): [Mesh, [number, number, number]] => {
    const half = Math.PI / 6 - 0.02, mid = (i * Math.PI) / 3
    const wedge = (r: number, depth: number, y: number, color: string) => {
      const s = new Shape().moveTo(0, 0).absarc(0, 0, r, -half, half, false).lineTo(0, 0)
      return part(new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 }).rotateX(-Math.PI / 2), color, 0, y, 0)
    }
    const crust = part(new TorusGeometry(0.98, 0.085, 10, 14, half * 2).rotateZ(-half).rotateX(-Math.PI / 2), '#d08a3e', 0, 0.06, 0)
    const toppings = [
      part(disc(0.13, 0.05, 20), '#c93a26', 0.66, 0.13, 0.14), part(disc(0.12, 0.05, 20), '#c93a26', 0.4, 0.13, -0.08),
      part(box(0.15, 0.09, 0.15, 0.03), '#fff6df', 0.72, 0.14, -0.22), part(new TorusGeometry(0.06, 0.026, 8, 14).rotateX(Math.PI / 2), '#2f3b2a', 0.56, 0.13, 0.02),
      part(box(0.16, 0.03, 0.05, 0.012).rotateY(0.7), '#4f9a3a', 0.8, 0.125, 0.0),
    ]
    const mesh = new Mesh(mergeGeometries([wedge(1, 0.05, 0, '#dfa458'), wedge(0.93, 0.04, 0.05, '#ffcf5c'), crust, ...toppings]).rotateY(-mid), matte)
    return [mesh, [Math.cos(mid) * 0.5, (i % 2) * 0.28, Math.sin(mid) * 0.5]]
  })
  return food(...slices)
}

function coffee() {
  const heart = new Shape().moveTo(0, -0.26).bezierCurveTo(-0.42, 0.04, -0.24, 0.34, 0, 0.14).bezierCurveTo(0.24, 0.34, 0.42, 0.04, 0, -0.26)
  const cup = lathe([[0, -0.42], [0.3, -0.42], [0.34, -0.36], [0.5, -0.16], [0.6, 0.16], [0.63, 0.36], [0.58, 0.36], [0.54, 0.16], [0.44, -0.12], [0, -0.3]])
  return food(
    [solid(part(lathe([[0, -0.5], [0.5, -0.5], [0.92, -0.38], [0.94, -0.34], [0.5, -0.44], [0, -0.44]]), '#f7f4ee')), [0, -0.5, 0]],
    [solid(part(cup, '#ffffff'), part(new TorusGeometry(0.2, 0.055, 10, 24), '#ffffff', 0.72, 0.02, 0)), [0, -0.12, 0]],
    [solid(part(disc(0.565, 0.06), '#7a4522', 0, 0.24, 0)), [0, 0.42, 0]],
    [solid(part(new ExtrudeGeometry(heart, { depth: 0.04, bevelEnabled: false }).rotateX(-Math.PI / 2), '#f6dfbd', 0, 0.27, 0)), [0, 0.74, 0]],
  )
}
export const foods = () => [samosa(), pizza(), burger(), coffee()]

/** A steel plate whose rim is a clock. */
export function clockPlate() {
  const group = new Group()
  const plate = new Mesh(lathe([[0, 0], [1.75, 0], [1.95, 0.05], [2.1, 0.26], [2.55, 0.3], [2.6, 0.26], [2.6, 0.22], [2.12, 0.18], [2, -0.03], [0, -0.06]]), steel)
  const ticks = solid(...Array.from({ length: 12 }, (_, i) =>
    part(box(i % 3 ? 0.07 : 0.12, 0.05, i % 3 ? 0.2 : 0.3, 0.02).translate(0, 0.31, -2.33).rotateY((-i * Math.PI) / 6), '#17211d')))
  const minute = solid(part(box(0.12, 0.07, 1.95, 0.03), '#f2590d', 0, 1.1, -0.8), part(disc(0.16, 0.16, 24), '#f2590d', 0, 1.1, 0))
  const hour = solid(part(box(0.17, 0.07, 1.35, 0.03), '#ffffff', 0, 1.0, -0.5))
  group.add(plate, ticks, minute, hour)
  return { group, minute, hour }
}

/** A made-up pattern that looks like a QR code. It is scenery and holds no link. */
function qrTexture() {
  const n = 25, canvas = document.createElement('canvas')
  canvas.width = canvas.height = n * 8
  const c = canvas.getContext('2d')!
  const cell = (x: number, y: number, w: number, color: string) => { c.fillStyle = color; c.fillRect(x * 8, y * 8, w * 8, w * 8) }
  cell(0, 0, n, '#fff')
  for (let i = 0; i < n * n; i++) if ((Math.imul(i + 7, 2654435761) >>> 13) % 100 < 48) cell(i % n, Math.floor(i / n), 1, '#111')
  for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    cell(x - (x ? 1 : 0), y - (y ? 1 : 0), 8, '#fff'); cell(x, y, 7, '#111'); cell(x + 1, y + 1, 5, '#fff'); cell(x + 2, y + 2, 3, '#111')
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

/** The canteen counter with an awning, and a phone standing on it. */
export function counter() {
  const group = new Group()
  const stripes = Array.from({ length: 9 }, (_, i) => {
    const color = i % 2 ? '#ffffff' : '#c23a12', x = (i - 4) * 0.82
    return [
      part(new BoxGeometry(0.82, 0.08, 2.1).rotateX(0.3), color, x, 4.35, 0.5),
      part(new CylinderGeometry(0.41, 0.41, 0.08, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), color, x, 4.03, 1.5),
    ]
  }).flat()
  const stall = solid(
    part(box(7.2, 1.35, 1.5, 0.1), '#1f6f5c', 0, 0.68, 0), part(box(7.5, 0.16, 1.8, 0.06), '#f4f1ea', 0, 1.43, 0),
    part(box(7.2, 4.4, 0.2, 0.06), '#17584a', 0, 2.2, -1.5),
    part(box(6, 0.1, 0.5, 0.04), '#f4f1ea', 0, 2.9, -1.2),
    ...[-2.2, -1.3, 1.1, 2].map((x) => part(disc(0.22, 0.5, 24), '#e3b23c', x, 3.2, -1.2)), ...[-0.4, 0.3].map((x) => part(disc(0.26, 0.36, 24), '#c9502b', x, 3.13, -1.2)),
    ...[-3.5, 3.5].map((x) => part(disc(0.07, 4.2, 16), '#f4f1ea', x, 2.1, 1.1)), ...stripes,
  )
  const phone = new Group()
  const screen = new Mesh(new PlaneGeometry(0.86, 0.86), new MeshBasicMaterial({ map: qrTexture() }))
  screen.position.set(0, 0.08, 0.079)
  phone.add(solid(part(box(1.12, 2.1, 0.13, 0.06), '#15161a'), part(box(1.02, 1.98, 0.02, 0.008), '#ffffff', 0, 0, 0.066), part(box(0.8, 0.2, 0.02, 0.008), '#15803d', 0, -0.68, 0.072)), screen)
  group.add(stall, phone)
  return { group, phone }
}
