(() => {
  for (const link of all('.employers a')) {
    const article = one(link.hash)
    for (const event of ['pointerenter', 'focusin']) {
      article.addEventListener(event, () => link.classList.add('active'))
    }
    for (const event of ['pointerleave', 'focusout']) {
      article.addEventListener(event, () => link.classList.remove('active'))
    }
    link.addEventListener('pointermove', e => {
      if (motionOff()) return
      const {left, top, width, height} = link.getBoundingClientRect()
      link.style.setProperty('--yaw', ((e.clientX - left) / width - .5) * 55 + 'deg')
      link.style.setProperty('--pitch', (.5 - (e.clientY - top) / height) * 55 + 'deg')
    })
    link.addEventListener('pointerleave', () => {
      link.style.removeProperty('--yaw')
      link.style.removeProperty('--pitch')
    })
  }

  // Keep the hero lightweight. The static renders also cover devices without WebGL.
  if (!('IntersectionObserver' in window)) return
  const loader = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue
      loader.unobserve(target)
      import('./models.js').then(({mount}) => mount(target))
        .catch(error => console.warn('Showing the static model.', error))
    }
  }, {rootMargin: '450px'})
  all('.model').forEach(el => loader.observe(el))
})()
