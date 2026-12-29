import { chapters, last } from './chapters.js'
import anchors from './anchors.json'
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const loadScene = () => import('./model.js')

// The render loop owns transient transforms and projected SVG points. React
// receives only the nearest chapter index, once per chapter boundary.
export function startTour(root, onIndex) {
  const controller = new AbortController()
  const { signal } = controller
  const listen = (node, type, fn, passive = true) => node.addEventListener(type, fn, { passive, signal })
  const find = (selector) => root.querySelector(selector)
  const scroller = find('.scroll'),
    canvas = find('canvas'),
    still = find('.fallback')
  const photos = find('.photos'),
    shadow = find('.shadow'),
    hero = find('.hero-copy')
  const finish = find('.finish'),
    assembly = find('.assembly'),
    copy = find('.chapters')
  const diagram = find('.diagram')
  const labels = Array.from(assembly.querySelectorAll('.callout'), (label, n) => ({
    label,
    path: diagram.children[n].querySelector('path'),
    dot: diagram.children[n].querySelector('circle'),
  }))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const stacked = matchMedia('(max-aspect-ratio: 11/10)')
  let index = 0,
    target = 0,
    current = 0,
    frame = 0,
    prevTime = 0
  let lens = 'smoke',
    model = null,
    loading = false,
    unavailable = false
  let viewHeight = scroller.clientHeight

  function updateStill() {
    const url = '/assets/model-' + lens + clamp(index, 1, 4) + '.webp'
    if (still.getAttribute('src') !== url) still.src = url
  }
  function useStills() {
    unavailable = true
    model?.dispose()
    model = null
    canvas.hidden = true
    updateStill()
    draw()
  }
  function warm() {
    if (unavailable || model || reduced.matches || loading) return
    // Reuse this context for Three.js and skip its bundle entirely on unsupported devices.
    try {
      if (!canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' }))
        return useStills()
    } catch {
      return useStills()
    }
    loading = true
    loadScene()
      .then(({ buildModel }) => {
        if (signal.aborted) return
        model = buildModel(canvas)
        listen(canvas, 'webglcontextlost', useStills)
        draw()
        still.removeAttribute('src')
      })
      .catch(() => {
        if (!signal.aborted) useStills()
      })
  }
  function annotate(points) {
    chapters[index].labels.forEach(([, u, v], n) => {
      const { label, dot, path } = labels[n]
      const [a, b] = points[n]
      // Match the model canvas viewBox, avoiding synchronous layout reads.
      const x = a * 1050,
        y = b * 800
      const tx = (innerWidth < 600 ? clamp(u, 0.165, 0.835) : u) * 1050,
        ty = v * 800
      const gap = innerWidth < 600 ? 38 : 19
      const end = ty + (ty < y ? gap : -gap)
      const d =
        Math.abs(x - tx) > 315
          ? `M${x} ${y} V762 H${tx - 52} L${tx} ${ty + gap}`
          : `M${x} ${y} V${end + (ty < y ? 24 : -24)} L${tx} ${end}`
      path.setAttribute('d', d)
      dot.setAttribute('cx', x)
      dot.setAttribute('cy', y)
      label.style.left = tx / 10.5 + '%'
      label.style.top = ty / 8 + '%'
    })
  }
  function draw() {
    const t = current,
      dist = Math.min(t, last - t),
      step = Math.round(t)
    if (step !== index) {
      index = step
      onIndex(step)
    }
    const spread = model ? smooth((dist - 0.06) / 0.21) : smooth((dist - 0.32) / 0.48)
    const p = smooth((dist - 0.07) / 0.93),
      finished = t > last / 2
    const shift = stacked.matches ? 0 : 15
    const y = (viewHeight <= 590 || stacked.matches ? 57 : 59.6) + (finished ? 3.3 : 0)
    const shrink = finished ? 0.84 : 1
    photos.style.opacity = 1 - spread
    photos.style.transform = `translate(${p * shift}vw,${(finished ? 3.3 : 0) - p * 6}dvh) scale(${shrink - p * 0.17})`
    shadow.style.opacity = 1 - p * 0.71
    shadow.style.transform = `translateX(${p * shift}vw) scale(${shrink - p * 0.25})`
    hero.style.opacity = 1 - smooth(t / 0.43)
    hero.style.transform = `translateY(${-smooth(t) * 10}dvh)`
    finish.style.opacity = 1 - smooth((last - t) / 0.57)
    finish.style.visibility = last - t < 0.5 ? 'visible' : 'hidden'
    finish.style.transform = `translateY(${-smooth(last - t) * 7}dvh)`
    assembly.style.opacity = spread
    assembly.style.transform = `translate(${-shift * (1 - p)}vw,${(1 - p) * (y - (stacked.matches ? 55 : 49))}dvh) scale(${1 + (1 - p) * (shrink * 1.16 - 1)})`
    let points = anchors[index]
    if (spread > 0) {
      if (model) {
        const phase = dist < 1 ? clamp((dist - 0.19) / 0.81) : dist
        points = model.render(finished ? last - phase : phase, lens)
      } else updateStill()
    }
    const alpha = chapters[index] ? 1 - smooth((Math.abs(t - index) - 0.025) / 0.29) : 0
    copy.style.opacity = alpha
    copy.style.transform = `translateY(${(1 - alpha) * 10}px)`
    assembly.style.setProperty('--label-opacity', alpha)
    if (alpha && points?.length) annotate(points)
  }
  function tick(now) {
    const dt = clamp(now - prevTime, 1, 65)
    prevTime = now
    current += (target - current) * (1 - Math.exp(-dt / 100))
    if (Math.abs(current - target) < 0.0015 || reduced.matches) current = target
    draw()
    frame = current === target ? 0 : requestAnimationFrame(tick)
  }
  function move(value) {
    target = clamp(value, 0, last)
    if (target) warm()
    if (reduced.matches) target = Math.round(target)
    if (!frame) {
      prevTime = performance.now() - 16
      frame = requestAnimationFrame(tick)
    }
  }
  function go(i) {
    const dest = clamp(i, 0, last)
    if (dest) warm()
    scroller.scrollTo({ top: dest * viewHeight, behavior: reduced.matches ? 'instant' : 'smooth' })
  }
  listen(scroller, 'scroll', () => move(scroller.scrollTop / viewHeight))
  listen(window, 'resize', () => {
    viewHeight = scroller.clientHeight
    scroller.scrollTop = index * viewHeight
    model?.resize()
    move(index)
  })
  const keys = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowDown: 1,
    ArrowUp: -1,
    PageUp: -1,
    PageDown: 1,
    Home: -last,
    End: last,
  }
  listen(
    document,
    'keydown',
    (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return
      const jump = e.key === ' ' && !e.target.closest('button,a') ? (e.shiftKey ? -1 : 1) : keys[e.key]
      if (typeof jump !== 'number') return
      e.preventDefault()
      go(index + jump)
    },
    false,
  )
  let swipe
  listen(scroller, 'touchstart', (e) => {
    if (e.touches.length !== 1) {
      swipe = null
      move(index)
      return
    }
    const { clientX: x, clientY: y } = e.touches[0]
    swipe = { x, y, step: index, delta: 0 }
  })
  listen(scroller, 'touchmove', (e) => {
    if (!swipe || e.touches.length !== 1) return
    const { clientX: x, clientY: y } = e.touches[0]
    const dy = swipe.y - y
    if (Math.abs(x - swipe.x) > Math.abs(dy) && !swipe.delta) return
    swipe.delta = dy
    if (!reduced.matches) move(swipe.step + clamp(dy / (viewHeight * 0.66), -0.94, 0.94))
  })
  function release(e) {
    if (!swipe) return
    const { step, delta } = swipe
    swipe = null
    const advance = e.type === 'touchend' && Math.abs(delta) > Math.min(45, viewHeight * 0.08)
    const dest = clamp(step + (advance ? Math.sign(delta) : 0), 0, last)
    scroller.scrollTop = dest * viewHeight
    move(dest)
  }
  listen(scroller, 'touchend', release)
  listen(scroller, 'touchcancel', release)
  let lastWheel = 0,
    locked = 0,
    total = 0
  listen(
    window,
    'wheel',
    (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX) || document.querySelector('dialog[open]'))
        return
      e.preventDefault()
      const now = performance.now(),
        paused = now - lastWheel > 145
      lastWheel = now
      if (paused) total = 0
      if ((!paused && locked && now < locked + 550) || now < locked) return
      locked = 0
      total += e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? viewHeight : 1)
      if (Math.abs(total) < 10) return
      go(index + Math.sign(total))
      total = 0
      locked = now + 420
    },
    false,
  )
  if (scroller.scrollTop) move(scroller.scrollTop / viewHeight)
  return {
    go,
    warm,
    setLens(next) {
      if (lens === next) return
      lens = next
      draw()
    },
    dispose() {
      controller.abort()
      cancelAnimationFrame(frame)
      model?.dispose()
    },
  }
}
