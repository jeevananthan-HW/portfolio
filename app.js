const one = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const menu = one('.menu')
const nav = one('nav')

function setMenu(open) {
  menu.setAttribute('aria-expanded', open)
  nav.classList.toggle('open', open)
}
menu.onclick = () => setMenu(!nav.classList.contains('open'))
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) setMenu(false)
  if (!e.target.closest('.point')) closeTip()
})

const sections = all('main section, footer')
function activeSection() {
  const current = sections.filter(section => section.getBoundingClientRect().top < 145).pop()
  for (const a of all('nav a')) {
    if (a.hash === '#' + current?.id) a.setAttribute('aria-current','location')
    else a.removeAttribute('aria-current')
  }
}
window.addEventListener('scroll', activeSection, {passive:true})
activeSection()

const topics = [
  ['FPGA logic', 'At Bharat Electronics, I used VHDL to build a clock divider, a 4-to-1 multiplexer, and parallel I/O logic on a ZCU102 board.'],
  ['Sensor fusion', 'Our off-road prototype used a hardware Kalman filter to combine sensor readings in under 2 milliseconds.'],
  ['High-speed interfaces', 'I checked signal quality at up to 16.3 Gbps using bit error rate tests and eye diagrams.']
]
const tip = one('#tip')
const points = all('.point')
function closeTip() {
  points.forEach(point => point.setAttribute('aria-expanded', 'false'))
  tip.hidden = true
}
points.forEach((point, index) => {
  point.onclick = () => {
    const wasOpen = point.getAttribute('aria-expanded') === 'true'
    closeTip()
    if (wasOpen) return
    point.setAttribute('aria-expanded','true')
    tip.style.top = index === 0 ? '32%' : 'auto'
    tip.style.bottom = index === 0 ? 'auto' : index === 1 ? '63%' : '39%'
    tip.hidden = false
    one('#tip strong').textContent = topics[index][0]
    one('#tip p').textContent = topics[index][1]
  }
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    closeTip()
    if (nav.classList.contains('open')) {
      setMenu(false)
      menu.focus()
    }
  }
})
document.addEventListener('focusin', e => {
  if (!e.target.closest('.point')) closeTip()
  if (!e.target.closest('header')) setMenu(false)
})

const projects = [
  {
    title: 'FPGA Sensor Fusion', role: 'Team member',
    alt: 'An off-road racing buggy with sensors on a gravel track',
    tags: ['FPGA','Kalman filter','Real-time control'],
    paragraphs: [
      'For our autonomous off-road racing project, we built a 1/10-scale prototype with torque vectoring. The challenge was to keep control decisions timely while the vehicle mapped unfamiliar terrain.',
      'We moved the Kalman filter onto the FPGA, cutting perception latency from 12 ms to under 2 ms. A separate microcontroller handled mapping and route planning, while a third monitored faults.'
    ]
  },
  {
    title: 'VIPER Rover', role: 'Project lead',
    alt: 'Four-wheel prototype rover with a raised camera and exposed electronics',
    tags: ['ESP32','Raspberry Pi','Computer vision'],
    paragraphs: [
      'I led the Vision Integrated Positioning & Engagement Rover project. The four-wheel-drive robot combined computer vision and radar measurements to track a drone.',
      'I connected a Raspberry Pi 4B and an ESP32 over UART so the two processors could exchange control data in real time.'
    ]
  },
  {
    title: 'Portable Thermal Camera', role: 'Project lead',
    alt: 'A compact thermal camera showing a heat map of a hand',
    tags: ['Python','Raspberry Pi','Thermal imaging'],
    paragraphs: [
      'I led development of a portable thermal camera that displayed live temperature patterns on an LCD. I configured Linux and networking on a Raspberry Pi Zero W and integrated the thermal sensor and screen.',
      'I wrote the display software in Python, using NumPy, SciPy, and Matplotlib to turn incoming readings into a live thermal image.'
    ]
  },
  {
    title: 'Sound Level Detector', role: 'Project lead',
    alt: 'Arduino with a microphone sensor and a digital decibel readout',
    tags: ['Arduino','Firmware','Sensors'],
    paragraphs: [
      'I led a multidisciplinary team building a device to measure ambient sound. We connected a microphone sensor to an Arduino and displayed the sound level in decibels.',
      'I wrote and optimized the firmware and coordinated hardware integration, software development, and testing.'
    ]
  }
]
const track = one('.track')
const dialog = one('dialog')
projects.forEach(({title, role, alt, tags, paragraphs}, i) => {
  const card = document.createElement('button')
  const src = 'assets/project-' + i + '.webp'
  const labels = tags.map(tag => '<span>' + tag + '</span>').join('')
  card.className = 'card'
  card.setAttribute('aria-haspopup','dialog')
  card.setAttribute('aria-label', 'View ' + title)
  card.innerHTML = '<span class="visual"><img src="' + src + '" alt=""></span><span class="card-title">' + title + '<svg><use href="#plus"/></svg></span><span class="tags">' + labels + '</span>'
  card.onclick = () => {
    one('.enlarged').dataset.effect = i
    one('.cover').src = src
    one('.cover').alt = 'Concept render. ' + alt
    one('dialog .meta').textContent = role + ' · Concept render'
    one('#project-name').textContent = title
    one('.description').replaceChildren(...paragraphs.map(text => {
      const p = document.createElement('p')
      p.textContent = text
      return p
    }))
    one('dialog .tags').innerHTML = labels
    dialog.showModal()
    dialog.scrollTop = 0
  }
  track.append(card)
})
dialog.onclick = event => {
  if (event.target !== dialog) return
  const {top, left, right, bottom} = dialog.getBoundingClientRect()
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close()
}
function slide(direction) {
  const width = track.children[1].offsetLeft - track.children[0].offsetLeft
  const end = track.scrollWidth - track.clientWidth
  let left = track.scrollLeft + direction * width
  if (direction === 1 && track.scrollLeft >= end - 2) left = 0
  if (direction === -1 && track.scrollLeft <= 2) left = end
  track.scrollTo({left, behavior:motionOff() ? 'instant' : 'smooth'})
}
one('.prev').onclick = () => slide(-1)
one('.next').onclick = () => slide(1)
const layerText = [
  one('.layer-text').textContent,
  'The planning microcontroller builds a map and estimates the vehicle’s position at the same time. It uses this map to plan a path while the FPGA continues running the control loop.',
  'An independent safety microcontroller watches for faults. A watchdog checks that the other processors are responding, and a finite state machine coordinates the safety response.'
]
const layers = all('.layers button')
layers.forEach((button, i) => {
  button.onclick = () => {
    layers.forEach(layer => layer.setAttribute('aria-pressed', layer === button))
    one('.layer-text').textContent = layerText[i]
  }
})

// One frame per paint, even with a high polling rate mouse. The surface
// itself never moves, so the measured bounds remain stable at its edges.
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)')
function motionOff() {
  return motionPreference.matches || document.documentElement.classList.contains('still')
}
function followPointer(surface) {
  let frame = 0
  let x, y
  function paint() {
    frame = 0
    const bounds = surface.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    const px = Math.max(0, Math.min(1, (x - bounds.left) / bounds.width))
    const py = Math.max(0, Math.min(1, (y - bounds.top) / bounds.height))
    surface.style.setProperty('--mx', 2 * px - 1)
    surface.style.setProperty('--my', 2 * py - 1)
    surface.style.setProperty('--light-x', px * 100 + '%')
    surface.style.setProperty('--light-y', py * 100 + '%')
    surface.classList.add('tracking')
  }
  function move(event) {
    if (motionOff() || event.pointerType === 'touch') return
    x = event.clientX
    y = event.clientY
    if (!frame) frame = requestAnimationFrame(paint)
  }
  function reset() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    surface.classList.remove('tracking')
    for (const prop of ['--mx','--my','--light-x','--light-y']) surface.style.removeProperty(prop)
  }
  surface.addEventListener('pointerenter', move)
  surface.addEventListener('pointermove', move)
  surface.addEventListener('pointerleave', reset)
  surface.addEventListener('pointercancel', reset)
  window.addEventListener('blur', reset)
  motionPreference.addEventListener?.('change', reset)
  window.addEventListener('motionreset', reset)
  if (dialog.contains(surface)) dialog.addEventListener('close', reset)
}
all('.diagram, .visual, .enlarged').forEach(followPointer)
