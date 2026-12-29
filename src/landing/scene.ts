import {
  Color, DirectionalLight, Euler, Fog, HemisphereLight, InstancedMesh, Matrix4, Mesh, PCFShadowMap, PMREMGenerator,
  PerspectiveCamera, PlaneGeometry, Quaternion, Raycaster, Scene, ShadowMaterial, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { bagGeometry, clockPlate, counter, foods, heroBag, matte } from './models'
import { clockMinutes, nomuCells, seg, stepAt } from './timeline'

const STEPS = 6
const marigold = '#ffb51f', green = '#0d4a3c', white = '#ffffff'
const grounds = [marigold, marigold, green, green, marigold, white].map((c) => new Color(c))
const bagColors = ['#24407a', '#1c857a', '#8c2740', '#565d68', '#6d7a2b', '#4f97d1', '#7a4a2b', '#d97796'].map((c) => new Color(c))

/** Places in line, about one bag apart along a winding path from the back (0,0) to the counter. */
function linePlaces(count: number) {
  const at = (z: number) => new Vector3(6 * Math.sin(z * 0.27) * Math.min(1, z / 6) + z * 0.42, 0, -z)
  const places: { p: Vector3; yaw: number }[] = []
  let z = 0, last = at(0)
  while (places.length < count) {
    z += 0.02
    const p = at(z)
    if (p.distanceTo(last) < 1.5) continue
    places.push({ p, yaw: Math.atan2(last.x - p.x, last.z - p.z) })
    last = p
  }
  return places
}

type Options = { still: boolean; onFrame: (scrolled: number, minutes: number) => void }

/** Draws the story into the canvas. `scroll` returns how far the reader is, in steps. Returns a function that removes it. */
export function startScene(canvas: HTMLCanvasElement, scroll: () => number, { still, onFrame }: Options) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  let sharpness = Math.min(window.devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.5 : 2)

  const scene = new Scene()
  const ground = new Color(marigold)
  scene.background = ground
  scene.fog = new Fog(ground, 20, 60)
  const fog = scene.fog as Fog
  const pmrem = new PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const environment = pmrem.fromScene(room, 0.04).texture
  room.dispose()
  pmrem.dispose()
  scene.environment = environment
  scene.environmentIntensity = 0.38
  const sun = new DirectionalLight('#fff4e0', 2.1)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.03
  scene.add(new HemisphereLight('#ffffff', '#d7a860', 0.85), sun, sun.target)
  const floor = new Mesh(new PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new ShadowMaterial({ opacity: 0.2 }))
  floor.receiveShadow = true
  scene.add(floor)

  const camera = new PerspectiveCamera(35, 1, 0.1, 200)

  // The line
  let letters = nomuCells(false)
  const count = letters.cells.length - 1
  const places = linePlaces(count)
  const line = new InstancedMesh(bagGeometry(), matte, count)
  places.forEach((_, i) => line.setColorAt(i, bagColors[(i * 5 + Math.floor(i / 8) * 3) % bagColors.length]))
  line.castShadow = line.receiveShadow = true
  line.frustumCulled = false
  scene.add(line)
  const jumpedAt = new Float32Array(count + 1).fill(-9)

  const { bag, lid } = heroBag('#f4570a')
  const dishes = foods()
  const plate = clockPlate()
  const stall = counter()
  scene.add(bag, plate.group, stall.group, ...dishes.map((d) => d.group))
  for (const root of [bag, plate.group, stall.group, ...dishes.map((d) => d.group)]) {
    root.traverse((o) => { if (o instanceof Mesh) o.castShadow = o.receiveShadow = true })
  }

  const front = places[count - 1].p
  const stallAt = new Vector3(front.x + 0.6, 0, front.z - 4.2)
  stall.group.rotation.y = 0
  stall.phone.position.set(1.25, 2.56, 0.45)
  stall.phone.rotation.set(-0.12, -0.28, 0)
  const start = new Vector3(0, 0, 0.4)
  const aside = new Vector3(6, 0, 4)
  const landed = stallAt.clone().add(new Vector3(-0.75, 1.5, 0.3))
  const above = aside.clone().add(new Vector3(0, 3.7, 0))
  const lettersAt = new Vector3(front.x / 2, 0, front.z / 2)

  let wide = true
  const views: { eye: Vector3; look: Vector3; shift: [number, number] }[] = []
  function setViews() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const aspect = w / h
    wide = aspect > 0.9
    letters = nomuCells(!wide)
    renderer.setPixelRatio(sharpness)
    renderer.setSize(w, h, false)
    camera.aspect = aspect
    const back = wide ? 1 : 1.25 // Narrow screens stand further away
    const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    const free = Math.max(0.3, 1 - (wide ? 265 : h < 700 ? 270 : 300) / h) // Share of the screen left under the words
    const down = (1 - free) / 2
    const high = Math.max(letters.depth / (free * (wide ? 0.84 : 0.97)), letters.width / (aspect * 0.86)) / 2 / tan
    // The shift moves the subject away from the words: right on wide screens, down on narrow ones
    views.splice(0, views.length,
      { eye: v(-3.6 * back, 3.6 * back, 7.6 * back), look: v(wide ? 1.6 : 0.6, 0.7, -2.6), shift: wide ? [0.14, 0.05] : [0.02, down + 0.045] },
      { eye: aside.clone().add(v(1.6 * back, 1.9 * back, 6.2 * back)), look: aside.clone().add(v(0, 0.95, 0)), shift: wide ? [0.2, 0.02] : [0, down] },
      { eye: aside.clone().add(v(0, 3.4, wide ? 13.5 : 20.5)), look: aside.clone().add(v(0, wide ? 3.1 : 2.75, 0)), shift: wide ? [0.22, 0] : [0, down - 0.02] },
      { eye: above.clone().add(v(0, wide ? 10 : 15, wide ? 6.6 : 9.5)), look: above.clone(), shift: wide ? [0.23, 0] : [0, down] },
      { eye: stallAt.clone().add(v(-2.6, 4.6, wide ? 15.5 : 16)), look: stallAt.clone().add(v(0, 2.1, 0)), shift: wide ? [0.22, 0] : [0, down] },
      { eye: lettersAt.clone().add(v(0, high, 0.01)), look: lettersAt.clone(), shift: [0, down - (wide ? 0.03 : 0.02)] },
    )
    // Shorter screens have less room under the words, so the subject stands further away
    if (!wide) views.slice(0, 5).forEach(({ eye, look }) => eye.sub(look).multiplyScalar(Math.max(1, 0.64 / free)).add(look))
  }
  setViews()

  const pointer = new Vector2()
  const eye = new Vector3(), look = new Vector3(), pos = new Vector3(), goal = new Vector3(), size = new Vector3(1, 1, 1)
  const turn = new Quaternion(), flat = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)), euler = new Euler(), matrix = new Matrix4()
  const mixed = new Color()
  const arc = (x: number) => 4 * x * (1 - x)

  function draw(t: number, time: number) {
    const { from, to, mix } = stepAt(t, STEPS)
    const a = views[from], b = views[to]
    if (!a) return
    const pops = (i: number) => { const s = (time - jumpedAt[i]) / 0.7; return s > 0 && s < 1 ? arc(s) : 0 }

    // The orange bag
    const out = seg(t, 0.38, 0.9), fly = seg(t, 3.4, 3.98), home = seg(t, 4.4, 4.85)
    const itch = still ? 0 : (1 - out) * Math.max(0, Math.sin(time * 5)) ** 3 * Math.max(0, Math.sin(time * 0.9))
    bag.position.lerpVectors(start, aside, out)
    bag.position.lerp(landed, fly)
    const last = letters.cells[count]
    bag.position.lerp(goal.set(lettersAt.x + last.x, 0.32, lettersAt.z + last.z + 0.65), home)
    bag.position.y += arc(out) * 1.7 + arc(fly) * 6 + arc(home) * 3 + itch * 0.45 + pops(count) * 1.5
    euler.set(-0.1 * arc(out) - arc(fly) * 0.5, out * Math.PI * 2 + 0.3 * out - fly * 0.05 + (1 - out) * (pointer.x * 0.7 - 0.25) + pops(count) * 1.2, itch * 0.14 - arc(fly) * 0.35)
    bag.quaternion.setFromEuler(euler).slerp(flat, home)
    const squash = 1 - 0.18 * (arc(seg(t, 0.34, 0.42)) + arc(seg(t, 0.88, 1)) + arc(seg(t, 1.2, 1.4)))
    bag.scale.set(2 - squash, squash, 2 - squash)
    lid.rotation.x = -1.95 * seg(t, 1.12, 1.35) * (1 - seg(t, 3.44, 3.55))

    eye.lerpVectors(a.eye, b.eye, mix)
    look.lerpVectors(a.look, b.look, mix)
    if (from === 3) eye.y += arc(mix) * 5 // Over the line, not through it
    look.lerp(bag.position, seg(t, 3.33, 3.44) * (1 - seg(t, 3.75, 4)))
    const calm = 1 - seg(t, 4.4, 4.9)
    eye.x += pointer.x * 0.5 * calm
    eye.y -= pointer.y * 0.3 * calm
    camera.position.copy(eye)
    camera.up.set(0, 1, 0)
    camera.lookAt(look)
    const w = canvas.clientWidth, h = canvas.clientHeight
    const sx = a.shift[0] + (b.shift[0] - a.shift[0]) * mix, sy = a.shift[1] + (b.shift[1] - a.shift[1]) * mix
    camera.setViewOffset(w, h, -sx * w, -sy * h, w, h)

    // The floor changes colour between two texts
    const f = seg(t - from, 0.45, 0.75)
    ground.copy(mixed.lerpColors(grounds[from], grounds[to], f))
    fog.color.copy(ground)
    const topDown = seg(t, 4.35, 4.6)
    fog.near = 20 + topDown * 150
    fog.far = 60 + topDown * 200
    sun.target.position.copy(look)
    sun.position.copy(look).add(goal.set(-7, 16, 9))
    const reach = 13 + topDown * 12
    if (sun.shadow.camera.right !== reach) {
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0.5, far: 60 })
      sun.shadow.camera.updateProjectionMatrix()
    }

    // The line shuffles forward in a wave, then runs to spell the name
    for (let i = 0; i < count; i++) {
      const place = places[i], cell = letters.cells[i]
      const wave = still ? 0 : Math.max(0, Math.sin(time * 2.4 - i * 0.5)) ** 6
      const delay = ((i * 37) % count) / count * 0.22
      const run = seg(t, 4.33 + delay, 4.74 + delay)
      const hop = wave * 0.2 * (1 - run) + pops(i) * 1.5 + arc(run) * 2.2
      pos.copy(place.p)
      pos.z -= wave * 0.12
      pos.lerp(goal.set(lettersAt.x + cell.x, 0.32, lettersAt.z + cell.z + 0.65), run)
      pos.y += hop
      turn.setFromEuler(euler.set(wave * -0.12, place.yaw + pops(i) * 0.8, wave * 0.08 * (i % 2 ? 1 : -1))).slerp(flat, run)
      // The others leave while food and time are picked
      const away = seg(t, 1.36 + delay, 1.6 + delay) * (1 - seg(t, 3.36 + delay, 3.6 + delay))
      size.setScalar(Math.max(0.001, 1 - away))
      line.setMatrixAt(i, matrix.compose(pos, turn, size))
    }
    line.instanceMatrix.needsUpdate = true

    // Food flies out, comes apart, closes again and lands on the plate, then goes back in the bag
    const came = seg(t, 3.33, 3.48)
    const apart = seg(t, 1.8, 2.02) * (1 - seg(t, 2.34, 2.55))
    dishes.forEach((dish, i) => {
      const rise = seg(t, 1.32 + i * 0.05, 1.72 + i * 0.05), settle = seg(t, 2.52 + i * 0.03, 2.86 + i * 0.03)
      const spin = still ? 0.5 : time * 0.35 + i
      dish.group.visible = rise > 0 && came < 1
      goal.set(aside.x + (i % 2 ? 1 : -1) * (wide ? 1.6 : 1.4), above.y + (i < 2 ? 1.75 : -0.95) + (i % 2 ? 0.25 : 0), aside.z)
      if (!still) goal.y += Math.sin(time * 1.1 + i * 1.7) * 0.08
      dish.group.position.set(aside.x, 0.9, aside.z).lerp(goal, rise)
      const angle = (i * Math.PI) / 2 + Math.PI / 4
      goal.set(above.x + Math.cos(angle) * 1.05, above.y + 0.42, above.z + Math.sin(angle) * 1.05)
      dish.group.position.lerp(goal, settle)
      dish.group.position.lerp(goal.set(aside.x, 0.9, aside.z), came)
      const upright = [0, 0.95, 0.42, 0.42][i] // Tip the flat ones towards the reader; the samosa already stands
      dish.group.rotation.set(upright * (1 - settle) + (i === 0 ? settle * -1.2 : 0), (Math.sin(spin) * 0.5 + (i === 0 ? 0.6 : 0)) * (1 - settle) + (1 - rise) * 5, 0)
      dish.group.scale.setScalar(Math.max(0.001, rise * (1 - settle * 0.24) * (1 - came)))
      dish.layers.forEach(({ mesh, apart: far }) => mesh.position.set(far[0] * apart, far[1] * apart, far[2] * apart))
    })

    const laid = seg(t, 2.42, 2.75)
    plate.group.visible = laid > 0 && came < 1
    plate.group.position.set(above.x, above.y - (1 - laid) * 4 - came * 3, above.z)
    plate.group.scale.setScalar(Math.max(0.001, laid * (1 - came)))
    const minutes = clockMinutes(t)
    plate.minute.rotation.y = (-minutes / 60) * Math.PI * 2
    plate.hour.rotation.y = (-minutes / 720) * Math.PI * 2
    onFrame(scroll(), minutes)

    const gone = seg(t, 4.33, 4.6)
    stall.group.visible = t > 3 && gone < 1
    stall.group.position.set(stallAt.x, stallAt.y - gone * 6, stallAt.z)
    stall.phone.scale.setScalar(Math.max(0.001, seg(t, 3.85, 4)))
    renderer.render(scene, camera)
  }

  // Draw only while the story is on screen
  let frame = 0, shown = 0, before = 0, onScreen = true, slow = 0, frames = 0
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick)
    const dt = Math.min(0.1, (now - before) / 1000)
    if (before && ++frames > 20 && dt > 0.028) slow++
    if (slow > 25) {
      // shortcut: one step down for weak phones, add more steps if real phones still stutter
      slow = -Infinity
      sharpness = 1
      renderer.shadowMap.enabled = false
      scene.traverse((o) => { if (o instanceof Mesh) for (const m of [o.material].flat()) m.needsUpdate = true })
      setViews()
    }
    before = now
    shown += (scroll() - shown) * (1 - Math.exp(-dt * 9))
    draw(shown, now / 1000)
  }
  const drawStill = () => draw(Math.round(scroll()), 0)
  const run = () => {
    cancelAnimationFrame(frame)
    before = 0
    if (still) drawStill()
    else if (onScreen && !document.hidden) frame = requestAnimationFrame(tick)
  }
  const resized = () => { setViews(); if (still) drawStill() }
  const moved = (e: PointerEvent) => pointer.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1)
  const caster = new Raycaster()
  const tapped = (e: PointerEvent) => {
    if ((e.target as Element).closest('a, button')) return
    const r = canvas.getBoundingClientRect()
    caster.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera)
    line.computeBoundingSphere()
    const [hit] = caster.intersectObjects([line, bag])
    if (hit) jumpedAt[hit.instanceId ?? count] = performance.now() / 1000
  }

  shown = scroll()
  const sizes = new ResizeObserver(resized)
  sizes.observe(canvas)
  const seen = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; run() })
  seen.observe(canvas)
  document.addEventListener('visibilitychange', run)
  if (still) window.addEventListener('scroll', drawStill, { passive: true })
  else {
    window.addEventListener('pointermove', moved, { passive: true })
    window.addEventListener('pointerdown', tapped)
  }

  return () => {
    cancelAnimationFrame(frame)
    sizes.disconnect()
    seen.disconnect()
    document.removeEventListener('visibilitychange', run)
    window.removeEventListener('scroll', drawStill)
    window.removeEventListener('pointermove', moved)
    window.removeEventListener('pointerdown', tapped)
    scene.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose() })
    line.dispose()
    environment.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
}
