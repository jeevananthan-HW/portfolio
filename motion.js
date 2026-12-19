// Local effects share one animation clock. Only draw during an interaction.
(() => {
  const root = document.documentElement
  const toggle = one('#motion')
  const home = one('#home')
  const chip = one('.diagram')
  const title = one('h1')
  const header = one('header')
  const tau = Math.PI * 2
  const clamp = (value, low=0, high=1) => Math.max(low,Math.min(high,value))
  const lime = '#c3fa32'
  const darkLime = '#91c311'
  let frame = 0, lastTime = 0, lastMove = -Infinity, lastTap = -Infinity
  let target = null, pointer = null, lastPoint = null
  let activeImage = null, panel = null, activeControl = null
  let trail = [], flecks = [], waves = []
  let paused = false
  try { paused = localStorage.getItem('portfolio-pause') === 'yes' } catch {}
  const makeCanvas = (parent, name) => {
    const el = document.createElement('canvas')
    el.className = name
    el.setAttribute('aria-hidden','true')
    parent.append(el)
    return el
  }

  const spark = makeCanvas(document.body,'spark')
  const field = one('.field')
  const images = all('.visual, .enlarged')
  images.forEach((image,i) => {
    if (i < 4) image.dataset.effect = i
    makeCanvas(image,'overlay')
  })
  all('.split h2').forEach((heading,i) => {
    const screen = makeCanvas(heading,'instrument')
    screen.dataset.type = i
  })
  const contexts = new Map()
  function prepare(el,w,h) {
    const ratio = Math.min(devicePixelRatio || 1, el === spark ? 1.25 : 2)
    const width = Math.round(w * ratio), height = Math.round(h * ratio)
    if (el.width !== width || el.height !== height) {
      el.width = width
      el.height = height
    }
    if (!contexts.has(el)) contexts.set(el,el.getContext('2d'))
    const c = contexts.get(el)
    c.setTransform(ratio,0,0,ratio,0,0)
    c.clearRect(0,0,w,h)
    c.globalAlpha = 1
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.setLineDash([])
    return c
  }
  function clear(el) {
    const c = contexts.get(el)
    if (c) c.clearRect(0,0,el.width,el.height)
  }
  function dot(c,x,y,r,color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x,y,r,0,tau)
    c.fill()
  }
  function arc(c,x,y,r,color,width=1,start=0,end=tau) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.arc(x,y,r,start,end)
    c.stroke()
  }
  function light(c,x,y,r,color) {
    const gradient = c.createRadialGradient(x,y,0,x,y,r)
    gradient.addColorStop(0,color)
    gradient.addColorStop(1,'rgba(186,251,37,0)')
    c.fillStyle = gradient
    c.fillRect(x-r,y-r,2*r,2*r)
  }
  function pulse(x,y,time,press) {
    if (press) waves.push({x,y,time})
    const count = press ? 14 : 2
    for (let i=0; i<count; i++) {
      const angle = Math.random()*tau
      const distance = press ? 20+Math.random()*59 : 5+Math.random()*20
      flecks.push({x,y,time,dx:Math.cos(angle)*distance,dy:Math.sin(angle)*distance,
        size:Math.random()*2.6+1.4, life:press ? 640 : 320+Math.random()*260})
    }
    if (waves.length>8) waves.shift()
    if (flecks.length>90) flecks.splice(0,flecks.length-90)
  }
  function drawTrail(t) {
    const c = prepare(spark,innerWidth,innerHeight)
    trail = trail.filter(p => t-p.time<270)
    flecks = flecks.filter(p => t-p.time<p.life)
    waves = waves.filter(p => t-p.time<530)
    // Two tapering strands cross as the pointer accelerates.
    for (let strand=0; strand<2; strand++) {
      let prev = null
      for (let i=1; i<trail.length; i++) {
        const a=trail[i-1], b=trail[i], dx=b.x-a.x, dy=b.y-a.y
        const length = Math.hypot(dx,dy) || 1
        const age = clamp((t-b.time)/270)
        const offset = Math.sin(age*9) * Math.min(6,length*.7) * (strand?1:-1)
        const x = b.x + dy/length*offset, y = b.y - dx/length*offset
        if (prev && length<145) {
          c.globalAlpha = (1-age)**1.6 * (strand ? .85 : .5)
          c.strokeStyle = strand ? '#afe10f' : '#97bc1b'
          c.lineWidth = .55+(1-age)*(strand?2.4:.85)
          c.beginPath()
          c.moveTo(prev.x,prev.y)
          c.lineTo(x,y)
          c.stroke()
        }
        prev={x,y}
      }
    }
    for (const p of flecks) {
      const u = clamp((t-p.time)/p.life)
      const k=1-(1-u)**3
      const x=p.x+p.dx*k,y=p.y+p.dy*k-9*u
      c.globalAlpha = (1-u)*.88
      c.fillStyle = p.size>3 ? '#779d09' : '#b9e924'
      c.fillRect(x,y,p.size*(1-u),p.size*(1-u))
    }
    for (const p of waves) {
      const u = clamp((t-p.time)/530)
      c.globalAlpha = .9*(1-u)
      arc(c,p.x,p.y,8+46*(1-(1-u)**2),darkLime,2-u)
      arc(c,p.x,p.y,4+34*u,lime,1.5)
    }
    if (pointer && target && t-lastMove<640) {
      c.globalAlpha = clamp((640-t+lastMove)/280)*.65
      const r=target.closest('button,a,summary') ? 22 : 12
      arc(c,pointer.x,pointer.y,r,darkLime,1.2,t*.004,t*.004+2.3)
      arc(c,pointer.x,pointer.y,r,darkLime,1.2,t*.004+Math.PI,t*.004+5.44)
    }
  }

  function drawField(t,fade) {
    const rect = home.getBoundingClientRect()
    const w=rect.width, h=rect.height
    const x=pointer.x-rect.left, y=pointer.y-rect.top
    const c=prepare(field,w,h)
    c.globalAlpha=fade
    light(c,x,y,218,'rgba(189,246,47,.23)')
    // Illuminate a local grid of solder pads and 45-degree copper traces.
    const grid=44
    const cx=Math.round(x/grid),cy=Math.round(y/grid)
    for(let i=cx-5;i<=cx+5;i++) for(let j=cy-5;j<=cy+5;j++) {
      const bx=i*grid, by=j*grid
      const dist=Math.hypot(bx-x,by-y)
      if(dist>212) continue
      const energy=(1-dist/212)**1.4*fade
      const seed=Math.sin(i*33+j*91)
      const dir=seed<0?-1:1
      c.globalAlpha=energy*.75
      dot(c,bx,by,1+energy*2,'#8bb117')
      if(Math.abs(seed)>.92) {
        arc(c,bx,by,5.5,'#719700')
        continue
      }
      c.beginPath()
      c.moveTo(bx,by)
      c.lineTo(bx+grid*.5,by)
      c.lineTo(bx+grid,by+dir*grid*.5)
      c.lineTo(bx+grid,by+dir*grid)
      c.strokeStyle='#82a911'
      c.globalAlpha=energy*.38
      c.lineWidth=1
      c.stroke()
      c.setLineDash([9,68])
      c.lineDashOffset=-t*.088+seed*74
      c.globalAlpha=energy*.94
      c.strokeStyle='#9eca10'
      c.lineWidth=2
      c.stroke()
      c.setLineDash([])
    }
    // Route a pair of signal lines into the nearest edge of the chip.
    const box=chip.getBoundingClientRect()
    const dx=box.left+box.width*.5-rect.left-x
    const dy=box.top+box.height*.51-rect.top-y
    const run=Math.abs(dx)
    const opacity=clamp((run-box.width*.32)/145)*fade
    if (opacity>0 && w>740){
      c.save()
      c.translate(x,y)
      c.scale(Math.sign(dx),1)
      const bend=Math.min(Math.abs(dy),run*.56)
      const lead=(run-bend)*.36
      for (let line=0;line<2;line++){
        const offset=line*9
        c.beginPath()
        c.moveTo(14+offset,offset)
        c.lineTo(lead,offset)
        c.lineTo(lead+bend,dy+offset)
        c.lineTo(run,dy+offset)
        c.globalAlpha=opacity*.28
        c.lineWidth=1.2
        c.strokeStyle='#8eb013'
        c.stroke()
        c.globalAlpha=opacity*(line ? .56 : .93)
        c.strokeStyle='#a6d417'
        c.lineWidth=2
        c.setLineDash([line?8:26,204])
        c.lineDashOffset=-t*.28+line*97
        c.stroke()
        c.setLineDash([])
        dot(c,14+offset,offset,2.5,'#95bc0c')
      }
      c.restore()
    }
    const name=title.getBoundingClientRect()
    title.style.setProperty('--name-x',pointer.x-name.left+'px')
    title.style.setProperty('--name-y',pointer.y-name.top+'px')
    chip.style.setProperty('--field-x',clamp(x/w*2-1,-1,1)*fade)
    chip.style.setProperty('--field-y',clamp(y/h*2-1,-1,1)*fade)
  }

  function drawInstrument(el,t,fade) {
    const rect=el.getBoundingClientRect()
    const w=rect.width,h=rect.height
    if(!w || !h) return
    const c=prepare(el,w,h)
    const strength=.65+pointer.y/innerHeight
    const phase=t*.003+pointer.x*.009
    const type=Number(el.dataset.type)
    const focus=clamp(pointer.x/innerWidth)*w
    c.fillStyle='#8b9d7e'
    c.globalAlpha=fade*.36
    for(let x=0;x<w;x+=12) for(let y=10;y<h;y+=12) c.fillRect(x,y,1.5,1.5)
    function sample(x,n) {
      const u=x/w
      const envelope=Math.sin(u*Math.PI)
      const angle=18*u-phase+n*.62
      let v=Math.sin(angle)*.66+Math.cos(2*angle)*.3
      if(type===1) v=Math.tanh(15*Math.sin(angle))*.8
      if(type===2) v=Math.sin(angle)*Math.cos(11*u+phase*.4+n*.2)
      return h/2+v*strength*envelope*28
    }
    for(let n=3;n>=0;n--) {
      c.strokeStyle=n ? '#8cbf08':'#3a4819'
      c.lineWidth=n?1.25:1.7
      c.globalAlpha=fade*(n ? .58-n*.12:.85)
      c.beginPath()
      for(let x=0;x<=w;x+=1) c.lineTo(x,sample(x,n))
      c.stroke()
    }
    c.globalAlpha=fade
    c.fillStyle='#a5cc20'
    c.fillRect(focus,5,1,h-10)
    dot(c,focus,sample(focus,0),5,lime)
    arc(c,focus,sample(focus,0),5,'#5d7e15')
  }

  // Each photo has a distinct optical effect inspired by its hardware.
  function drawImage(el,t) {
    const rect=el.getBoundingClientRect(), w=rect.width, h=rect.height
    if(!w || !h) return
    const c=prepare(el.querySelector('canvas'),w,h)
    const x=clamp(pointer.x-rect.left,0,w),y=clamp(pointer.y-rect.top,0,h)
    const radius=Math.min(w,h)*.36
    const s=t*.001
    c.save()
    c.translate(x,y)
    c.globalCompositeOperation='lighter'
    switch (Number(el.dataset.effect)) {
      case 0: {
        const sweep=s*2.4
        c.rotate(sweep)
        const beam=c.createConicGradient(0,0,0)
        beam.addColorStop(0,'#caff4500')
        beam.addColorStop(.79,'#caff4500')
        beam.addColorStop(1,'#caff4560')
        dot(c,0,0,radius,beam)
        c.fillStyle='#e5ff94db'
        c.fillRect(0,0,radius,1.5)
        for(let i=1;i<=3;i++) arc(c,0,0,radius*i/3,'#dfff9280')
        c.rotate(-sweep)
        for(let i=0;i<8;i++) {
          const angle=i*2.4, d=radius*(.26+i*.09)
          c.globalAlpha=(1-((sweep-angle+tau*4)%tau)/tau)**2
          dot(c,Math.cos(angle)*d,Math.sin(angle)*d,2.5,lime)
        }
        break
      }
      case 1: {
        const size=radius*(.61+.05*Math.cos(s*4))
        c.strokeStyle='#dfff73'
        c.lineWidth=2
        for(let i=0;i<4;i++) {
          c.rotate(Math.PI/2)
          c.beginPath()
          c.moveTo(size*.53,size)
          c.lineTo(size,size)
          c.lineTo(size,size*.53)
          c.stroke()
          c.fillStyle='#ffffff90'
          c.fillRect(size+8,0,25,1)
          c.fillRect(3,0,6,1.5)
        }
        const scan=size*Math.sin(s*3.2)
        const band=c.createLinearGradient(0,scan-20,0,scan)
        band.addColorStop(0,'#baff1600')
        band.addColorStop(1,'#baff163d')
        c.fillStyle=band
        c.fillRect(-size,scan-20,size*2,20)
        c.fillStyle='#dfff82c9'
        c.fillRect(-size,scan,size*2,1)
        break
      }
      case 2: {
        const heat=c.createRadialGradient(0,0,0,0,0,radius*1.2)
        heat.addColorStop(0,'#ffed8d91')
        heat.addColorStop(.33,'#ff5f1875')
        heat.addColorStop(.64,'#e500603b')
        heat.addColorStop(1,'#5719af00')
        dot(c,0,0,radius*1.2,heat)
        for(let i=1;i<=6;i++){
          c.strokeStyle=['','#fffba0','#ffa463','#ff6459','#ff557f','#fa54c1','#bb6eff'][i]
          c.globalAlpha=.85-i*.09
          c.lineWidth=1.35
          c.beginPath()
          for(let j=0;j<=96;j++){
            const a=j*tau/96
            const r=radius*(.065+i*.159)*(1+.1*Math.sin(4*a+s*2+i*.4)+.085*Math.cos(a*3-s*2)+.07*Math.sin(a*6+s))
            c.lineTo(r*Math.cos(a),r*Math.sin(a))
          }
          c.closePath()
          c.stroke()
        }
        break
      }
      case 3: {
        const power=1-y/h
        for(let i=-25;i<=25;i++){
          const amp=(1-Math.abs(i)/26)**1.6
          const level=amp*radius*(.3+power*.7)*(.25+.55*Math.abs(Math.sin(s*5+i*.43))+.18*Math.cos(s*8-i))
          c.fillStyle=i%4?'#cbff3cc0':'#fffcea'
          c.fillRect(i*5,-level,2.5,level*2+1)
        }
        break
      }
    }
    c.restore()
  }

  function resetControl(){
    if(!activeControl)return
    for(const prop of ['--dx','--dy','--spot-x','--spot-y']) activeControl.style.removeProperty(prop)
    activeControl=null
  }
  function setControl(el){
    if(el!==activeControl) resetControl()
    if(!el)return
    activeControl=el
    const rect=el.getBoundingClientRect()
    const dx=pointer.x-rect.left,dy=pointer.y-rect.top
    el.style.setProperty('--spot-x',dx+'px')
    el.style.setProperty('--spot-y',dy+'px')
    el.style.setProperty('--dx',clamp(dx/rect.width*2-1,-1,1))
    el.style.setProperty('--dy',clamp(dy/rect.height*2-1,-1,1))
  }
  function cleanHero(){
    clear(field)
    title.style.removeProperty('--name-x')
    title.style.removeProperty('--name-y')
    chip.style.removeProperty('--field-x')
    chip.style.removeProperty('--field-y')
    chip.classList.remove('awake')
  }
  function tick(t) {
    frame=0
    const delta=clamp(t-lastTime,1,64)
    lastTime=t
    if(pointer && lastPoint) {
      const ease=1-Math.exp(-delta/49)
      pointer.x+=(lastPoint.x-pointer.x)*ease
      pointer.y+=(lastPoint.y-pointer.y)*ease
    }
    const age=t-lastMove
    const intensity=clamp((1200-age)/520)
    const isHome=target && home.contains(target)
    if (isHome && intensity) {
      chip.classList.add('awake')
      drawField(t,intensity)
    } else if(chip.classList.contains('awake')) cleanHero()
    if(target && age<540) setControl(target.closest('.btn,.logo,.point,.round,.layers button'))
    if(activeImage) drawImage(activeImage,t)
    if(panel) {
      if(intensity) drawInstrument(panel,t,intensity)
      else {clear(panel); panel=null}
    }
    if(!dialog.open && (age<840 || waves.length || trail.length || flecks.length)) drawTrail(t)
    if(activeImage || age<1210 || waves.length || flecks.length) requestTick()
  }
  function requestTick(){
    if(!frame && !motionOff()) frame=requestAnimationFrame(tick)
  }
  function reset(){
    cancelAnimationFrame(frame)
    frame=0
    lastMove=-Infinity
    lastPoint=pointer=target=panel=null
    activeImage=null
    trail=[];flecks=[];waves=[]
    contexts.forEach((_,el)=>clear(el))
    cleanHero()
    resetControl()
    window.dispatchEvent(new Event('motionreset'))
  }
  function move(e) {
    if(motionOff() || e.pointerType==='touch')return
    const now=performance.now()
    const point={x:e.clientX,y:e.clientY,time:now}
    const gap=lastPoint ? Math.hypot(point.x-lastPoint.x,point.y-lastPoint.y) : 0
    if(!pointer || now-lastMove>400 || gap>180) {
      pointer={...point}
      trail=[]
    }
    target=e.target
    lastMove=now
    lastPoint=point
    if(!dialog.open && (gap>=1 || !trail.length)) {
      trail.push(point)
      if(trail.length>48) trail.shift()
      if(gap>3 && now-lastTap>23) {
        pulse(point.x,point.y,now,false)
        lastTap=now
      }
    }
    const next=target.closest('.visual,.enlarged')
    activeImage=next
    const nextPanel=target.closest('.block')?.querySelector('.instrument')
    if(panel && panel!==nextPanel)clear(panel)
    panel=nextPanel
    requestTick()
  }
  function changeMode(){
    reset()
    root.classList.toggle('still',paused)
    toggle.hidden=motionPreference.matches
    toggle.title=paused?'Resume animations':'Pause animations'
    toggle.setAttribute('aria-label',toggle.title)
  }
  toggle.onclick=()=>{
    paused=!paused
    try{localStorage.setItem('portfolio-pause',paused?'yes':'no')}catch{}
    changeMode()
  }
  motionPreference.addEventListener?.('change',changeMode)
  window.addEventListener('blur',reset)
  window.addEventListener('resize',reset)
  document.addEventListener('visibilitychange',reset)
  document.addEventListener('pointerleave',reset)
  document.addEventListener('pointercancel',reset)
  document.addEventListener('pointermove',move,{passive:true})
  document.addEventListener('pointerdown',e=>{
    if(motionOff() || dialog.open || e.button!==0)return
    pulse(e.clientX,e.clientY,performance.now(),true)
    requestTick()
  },{passive:true})
  dialog.addEventListener('close',reset)
  track.addEventListener('click', reset)
  track.addEventListener('scroll',reset,{passive:true})
  images.forEach(image=>image.addEventListener('pointerleave',()=>{
    if(activeImage===image)activeImage=null
  }))
  function progress(){
    const height=document.documentElement.scrollHeight-innerHeight
    header.style.setProperty('--progress',height>0?clamp(scrollY/height):0)
  }
  window.addEventListener('scroll',()=>{
    progress()
    if(target)reset()
  },{passive:true})
  progress()
  changeMode()

  if('IntersectionObserver' in window){
    const observer = new IntersectionObserver(entries=>{
      let index=0
      for(const entry of entries) {
        if(!entry.isIntersecting)continue
        observer.unobserve(entry.target)
        if(motionOff() || entry.boundingClientRect.top<80)continue
        entry.target.style.setProperty('--stagger',Math.min(index++,3)*75+'ms')
        entry.target.classList.add('entered')
      }
    },{threshold:.07})
    all('.heading,.card,.split h2,.history article,.skills h3,.skills p,.paper,footer .wrap').forEach(el=>observer.observe(el))
  }
  one('.layers').addEventListener('click',e=>{
    if(!e.target.closest('button')||motionOff())return
    const text=one('.layer-text')
    text.classList.remove('changed')
    requestAnimationFrame(()=>requestAnimationFrame(()=>text.classList.add('changed')))
  })
})()
