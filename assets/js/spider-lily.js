const lily = document.querySelector('.c-index-art')
const ink = lily.querySelector('#lily-ink')
const pigment = ink.querySelector('stop')
const drawing = lily.querySelector('#lily-drawing')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

// Each ink landmark has a position, travel and a timing bias. Positive values open first.
const tips = [
    [60, 149, -44, -35, -0.6], [113, 150, -63, 1, 0.4], [135, 65, -79, -46, -0.3],
    [177, 55, -95, -14, 0.25], [218, 47, -54, -75, -0.6], [266, 94, -47, -61, 0.45],
    [307, 86, -20, -78, 0.7], [359, 17, 39, -104, -0.8], [358, 90, 45, -61, 0.25],
    [407, 128, 47, -32, -0.1], [484, 126, 88, -3, -0.45], [513, 118, 98, -62, -0.8],
    [591, 199, 91, -21, -0.7], [511, 291, 77, 42, -0.15], [370, 390, 47, 32, 0.45],
    [172, 334, -57, 30, 0.85], [286, 316, 0, 0, 0], [296, 254, 0, -5, 0.8]
]

// Blend the same arc into neighbouring ink strokes so the hatching follows each petal.
function trajectory(x, y) {
    const u = x / 2 + 30
    const v = y / 2 + 60
    let dx = 0, dy = 0, timing = 0, total = 0
    for (const [px, py, vx, vy, bias] of tips) {
        const distance = (u - px) ** 2 + (v - py) ** 2
        const weight = 1 / (distance + 1600) ** 2
        dx += vx * weight
        dy += vy * weight
        timing += bias * weight
        total += weight
    }
    const root = Math.min(1, Math.hypot(u - 288, Math.min(0, v - 274)) / 125)
    const reach = 2 * root * Math.max(0, Math.min(1, (435 - v) / 70))
    dx *= reach / total
    dy *= reach / total
    timing /= total
    const flexibility = Math.max(0, 1 - y / 1354) ** 1.5
    // The upper tips lead with a lift. Lower curls swing below their final position.
    const arc = Math.tanh((v - 270) / 60) * 0.3
    const side = Math.tanh(dx / 80)
    return progress => {
        const t = progress + timing * progress * (1 - progress)
        // One passing breeze bends the stem most at the crown and leaves a slight lean.
        const drift = flexibility * (18 * progress + 52 * Math.sin(Math.PI * progress))
        const bend = 4 * t * (1 - t) * arc
        const px = x + dx * t - side * dy * bend + drift
        const py = y + dy * t + side * dx * bend
        return `${px.toFixed(2)} ${py.toFixed(2)}`
    }
}

// Convert relative SVG commands to absolute points once. SVG interpolates the poses.
function poses(data) {
    let x = 0, y = 0, startX = 0, startY = 0
    const parts = []
    for (const segment of data.match(/[a-z][^a-z]*/gi)) {
        const command = segment[0]
        parts.push(command.toUpperCase())
        if (command === 'z') {
            x = startX
            y = startY
            continue
        }
        const values = segment.slice(1).match(/-?\d*\.?\d+/g).map(Number)
        const size = { M: 2, m: 2, c: 6, s: 4, l: 2, q: 4, a: 7 }[command]
        if (!size || values.length % size) throw new Error('Unexpected lily path command')
        for (let i = 0; i < values.length; i += size) {
            if (command === 'a') parts.push(values.slice(i, i + 5).join(' '))
            if (command === 'M' && i === 0) x = y = 0
            for (let j = i + (command === 'a' ? 5 : 0); j < i + size; j += 2) {
                parts.push(trajectory(x + values[j], y + values[j + 1]))
            }
            x += values[i + size - 2]
            y += values[i + size - 1]
            if (i === 0 && command.toLowerCase() === 'm') {
                startX = x
                startY = y
            }
        }
    }
    return [0, 0.25, 0.5, 0.75, 1].map(t =>
        parts.map(part => typeof part === 'string' ? part : part(t)).join(' ')
    ).join(';')
}

async function prepareFlower(url) {
    const response = await fetch(url)
    if (!response.ok) throw new Error(response.statusText)
    const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml')
    const paths = svg.querySelectorAll('#lily path')
    if (!paths.length) throw new Error('Missing spider lily paths')
    for (const path of paths) {
        const animation = document.createElementNS(lily.namespaceURI, 'animate')
        animation.setAttribute('attributeName', 'd')
        animation.setAttribute('dur', '1s')
        animation.setAttribute('fill', 'freeze')
        animation.setAttribute('values', poses(path.getAttribute('d')))
        path.style.fill = 'white'
        path.style.stroke = 'none'
        path.appendChild(animation)
    }
    drawing.replaceChildren(...paths)
}

let progress = 0
let target = 0
let lastTime = 0
let speed = 0
let frame

function smoothstep(t) {
    return t * t * (3 - 2 * t)
}

function rate() {
    return target ? 1 / 1600 : -1 / 1000
}

function draw(now) {
    const elapsed = Math.max(0, now - lastTime)
    lastTime = now
    // Ease through a change of direction when the pointer leaves mid-bloom.
    speed += (rate() - speed) * (1 - Math.exp(-elapsed / 50))
    progress = Math.max(0, Math.min(1, progress + speed * elapsed))
    const opening = reduced.matches ? 0 : smoothstep(progress)
    lily.setCurrentTime(opening)
    // Start with a broad, faint wash so the center never appears as a solid dot.
    const wash = smoothstep(Math.min(1, progress / 0.66))
    pigment.setAttribute('stop-opacity', smoothstep(Math.min(1, progress / 0.3)))
    pigment.setAttribute('offset', 0.66 * wash * wash)
    ink.setAttribute('r', 320 + (375 + 200 * opening) * wash)
    if (progress !== target) frame = requestAnimationFrame(draw)
}

function bloom(open) {
    cancelAnimationFrame(frame)
    target = open ? 1 : 0
    lastTime = performance.now()
    if (reduced.matches) {
        progress = target
        speed = 0
    } else if (progress === 0 || progress === 1) {
        speed = rate()
    }
    draw(lastTime)
}

lily.pauseAnimations()
lily.setCurrentTime(0)
const source = drawing.querySelector('use')
prepareFlower(source.dataset.src).catch(error => {
    source.setAttribute('href', source.dataset.src)
    console.warn('Using static spider lily', error)
})
lily.addEventListener('pointerenter', () => bloom(true))
lily.addEventListener('pointerleave', () => bloom(false))
reduced.addEventListener('change', () => bloom(lily.matches(':hover')))
