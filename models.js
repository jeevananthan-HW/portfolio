// Locally bundled Three.js r180, RoundedBoxGeometry and BufferGeometryUtils.
import * as T from './assets/three.min.js'

const pi = Math.PI
const vector = (x,y,z) => new T.Vector3(x,y,z)
const clamp = (n,low,high) => Math.max(low,Math.min(high,n))
const solid = (color,shininess=28,specular=0x333333) =>
  new T.MeshPhongMaterial({color,shininess,specular})
const flat = color => new T.MeshBasicMaterial({color})

function add(parent, object, x=0, y=0, z=0) {
  parent.add(object)
  object.position.set(x,y,z)
  return object
}
function group(parent,...position) {
  return add(parent,new T.Group(),...position)
}
function mesh(parent,geometry,material,...position) {
  return add(parent,new T.Mesh(geometry,material),...position)
}
function box(parent,mat,x,y,z,w,h,d,r=0) {
  return mesh(parent,r ? new T.RoundedBoxGeometry(w,h,d,1,r) : new T.BoxGeometry(w,h,d),mat,x,y,z)
}
function cylinder(parent,mat,x,y,z,r,h,segments=32) {
  return mesh(parent,new T.CylinderGeometry(r,r,h,segments),mat,x,y,z)
}
function rod(parent,mat,from,to,r) {
  const a=vector(...from), b=vector(...to)
  const mid=a.clone().lerp(b,.5)
  const part=cylinder(parent,mat,mid.x,mid.y,mid.z,r,a.distanceTo(b),10)
  part.quaternion.setFromUnitVectors(vector(0,1,0),b.sub(a).normalize())
  return part
}
function ring(parent,mat,x,y,z,r,t) {
  return mesh(parent,new T.TorusGeometry(r,t,8,48),mat,x,y,z)
}
function texture(width,height,paint) {
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  paint(canvas.getContext('2d'),width,height)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
function decal(parent,map,x,y,z,w,d,opacity=1) {
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity})
  const plane=mesh(parent,new T.PlaneGeometry(w,d),mat,x,y,z)
  plane.rotation.x=-pi/2
  return plane
}
function halo(color) {
  return texture(128,128,c=>{
    const fade=c.createRadialGradient(64,64,0,64,64,64)
    fade.addColorStop(0,color)
    fade.addColorStop(.45,color+'80')
    fade.addColorStop(1,color+'00')
    c.fillStyle=fade
    c.fillRect(0,0,128,128)
  })
}

// Group fixed parts by finish so even hundreds of header pins cost one draw call.
function combine(parent) {
  const batches=new Map()
  parent.updateMatrixWorld()
  const inverse=parent.matrixWorld.clone().invert()
  parent.traverse(part=>{
    if(!part.isMesh || part.material.transparent) return
    const batch=batches.get(part.material) || []
    batch.push(part)
    batches.set(part.material,batch)
  })
  batches.forEach((parts,material)=>{
    if(parts.length<2) return
    const pieces=parts.map(part=>{
      const geometry=part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone()
      geometry.deleteAttribute('uv') // Opaque batches only use position and normal.
      geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,part.matrixWorld))
      part.removeFromParent()
      return geometry
    })
    mesh(parent,T.mergeGeometries(pieces),material)
  })
}

function makeBoard(world) {
  const board=group(world,0,.06)
  const laminate=solid(0x123832)
  const mask=solid(0x14574c,40,0x18342b)
  const gold=solid(0xe7b450,64,0xffdf98)
  const nickel=solid(0xacbdc4,75,0xddeaff)
  const ceramic=solid(0x152129,24,0x444444)
  const black=solid(0x080f17)
  const blue=solid(0x147096)
  const green=flat(0xd6ff4b)
  const glow=halo('#bcff18')
  const shadow=halo('#081815')
  const w=5.6,d=3.55
  decal(world,shadow,0,-.36,0,7.2,4.9,.42)
  box(board,laminate,0,0,0,w,.145,d,.065)
  box(board,mask,0,.055,0,w-.016,.06,d-.016,.026)
  const routes=[]
  for(let i=0;i<12;i++) {
    const z=-.72+i*.113
    routes.push([[-1.45,z],[-1.69,z],[-2.02,z+(i<6?-.25:.25)],[-2.45,z+(i<6?-.25:.25)]])
    routes.push([[.05,z],[.25,z],[.51,z*.64],[.87,z*.64]])
    routes.push([[1.48,z*.64],[1.83,z*.64],[2.15,z],[2.61,z]])
    for(const side of [-1,1]){
      const x=-1.39+i*.12
      routes.push([[x,.59*side],[x,.88*side],[x+.32,1.19*side],[x+.32,1.49*side]])
      routes.push([[x+1.95,.43*side],[x+1.95,.82*side],[x+2.23,1.1*side],[x+2.23,1.48*side]])
    }
  }
  const silk=texture(1120,710,(c,width,height)=>{
    c.translate(width/2,height/2)
    c.scale(200,200)
    c.lineWidth=.016
    for (const [i,route] of routes.entries()) {
      c.strokeStyle=i%4 ? '#60ae83':'#cdb058'
      c.beginPath()
      for(const [x,z] of route)c.lineTo(x,z)
      c.stroke()
      const [x,z]=route.at(-1)
      c.fillStyle='#cfb168'
      c.beginPath(); c.arc(x,z,.032,0,2*pi); c.fill()
    }
    c.fillStyle='#e0ffdf'
    c.font='bold 0.12px monospace'
    c.fillText('J K   //   E C E',-1.96,-1.08)
    c.fillText('GPIO   01 — 36',.8,1.26)
    c.fillText('REV 1.0',1.74,-1.1)
    c.strokeStyle='#c7f8be'
    c.strokeRect(-1.62,-.94,1.83,1.83)
    c.strokeRect(.5,-.74,1.34,1.34)
    c.strokeRect(-2.68,-1.66,5.36,3.32)
  })
  decal(board,silk,0,.089,0,w,d)
  for(const x of [-2.54,2.54]) for(const z of [-1.49,1.49]) {
    cylinder(board,gold,x,.085,z,.149,.025)
    cylinder(board,black,x,.1,z,.096,.01)
    ring(board,nickel,x,.11,z,.098,.014).rotation.x=pi/2
  }
  for(const z of [-1.48,1.48]){
    box(board,black,0,.19,z,4.42,.175,.245,.025)
    for(let i=0;i<36;i++)for(const row of [-.061,.061]){
      box(board,gold,(i-17.5)*.12,.33,z+row,.045,.24,.045)
    }
  }
  function chip(x,z,size,title,pins) {
    box(board,black,x,.139,z,size+.04,.08,size+.04,.028)
    box(board,ceramic,x,.229,z,size,.16,size,.032)
    const label=texture(384,384,c=>{
      c.fillStyle='#cbdad9'
      c.textAlign='center'
      c.font='bold 78px Arial'
      c.fillText(title,192,209)
      c.font='32px monospace'
      c.fillStyle='#8a9a9f'
      c.fillText(title==='FPGA'?'LOGIC  /  01':'CORE  /  02',192,270)
      c.fillStyle='#bff23b'
      c.fillRect(137,102,110,9)
      c.fillRect(27,332,18,18)
    })
    decal(board,label,x,.311,z,size,size)
    for(let j=0;j<4;j++){
      const row=group(board,x,.135,z)
      row.rotation.y=j*pi/2
      for(let i=0;i<pins;i++) {
        box(row,nickel,(i-(pins-1)/2)*size/(pins+1),0,size/2+.063,.036,.055,.18)
      }
    }
  }
  chip(-.705,-.025,1.43,'FPGA',20)
  chip(1.17,-.07,1,'MCU',14)
  // Ethernet and USB sockets with metal shells, dark recesses and contacts.
  for(const [z,size,height] of [[-.64,.92,.72],[.46,.67,.45]]) {
    const x=-2.46
    box(board,nickel,x,.09+height/2,z,.89,height,size,.035)
    box(board,black,x-.45,.09+height/2,z,.028,height*.77,size*.84)
    box(board,z<0 ? ceramic : blue,x-.466,.09+height*.43,z,.028,.082,size*.69)
    for(let i=-3;i<=3;i++)box(board,gold,x-.483,.09+height*.54,z+i*.068,.012,.045,.026)
    for(const dz of [-.18,.18])box(board,ceramic,x+.15,.094+height,z+dz,.115,.009,.06)
  }
  for(const z of [-.83,-.39,.05,.49,.93]){
    cylinder(board,black,2.24,.242,z,.178,.31)
    cylinder(board,nickel,2.24,.37,z,.171,.18)
    box(board,ceramic,2.24,.461,z,.18,.006,.016)
  }
  for(let i=0;i<7;i++){
    for(const z of [-1.035,.94]){
      const x=.25+.195*i
      box(board,nickel,x,.128,z,.112,.056,.23)
      box(board,ceramic,x,.15,z,.117,.067,.133)
    }
  }
  const leds=[]
  for(let i=0;i<4;i++) {
    const x=-2.35+i*.19
    box(board,black,x,.135,1.025,.154,.088,.188)
    box(board,green,x,.19,1.025,.107,.044,.118)
    leds.push(decal(board,glow,x,.22,1.025,.52,.52))
  }
  combine(board)
  const pulses=routes.filter((_,i)=>i%3===0).map(path=>({
    path, light:decal(board,glow,0,.105,0,.23,.23)
  }))
  const areas=[[-.705,-.025,1.68,1.68,.34],[1.17,-.07,1.26,1.26,.34],[-2.46,-.12,.99,2.12,.85],[2.24,.05,.62,2.35,.51]]
  const marker=group(board)
  for(const x of [-1,1])for(const z of [-1,1]) {
    box(marker,green,x*.445,0,z*.5,.131,.028,.02)
    box(marker,green,x*.5,0,z*.445,.02,.028,.131)
  }
  combine(marker)
  return {
    angle:.48, elevation:.82, center:.12,
    update(t,selected) {
      board.position.y=.07+Math.sin(t*1.6)*.07
      marker.visible=selected>=0
      if(marker.visible) {
        const [x,z,width,depth,y]=areas[selected]
        marker.position.set(x,y+.022*Math.sin(t*4),z)
        marker.scale.set(width,1,depth)
      }
      leds.forEach((led,i)=>led.material.opacity=.48+Math.sin(t*4+i)*.42)
      pulses.forEach(({path,light},i)=>{
        const progress=((t*.67+i*.267)%1)*3
        const j=Math.floor(progress), f=progress-j
        const [x,z]=path[j], [u,v]=path[j+1]
        light.position.set(x+(u-x)*f,.105,z+(v-z)*f)
        light.material.opacity=.85*Math.sin(progress*pi/3)
      })
    }
  }
}

// Loft a faceted shell through transverse sections [length, height, half-width].
function shell(parent,mat,profiles) {
  const vertices=[]
  const triangle=(a,b,c)=>vertices.push(...a,...b,...c)
  const faces=profiles.map(([x,bottom,top,w])=>[
    [x,bottom,-w],[x,bottom,w],[x,top-.12,w],
    [x,top,w*.78],[x,top,-w*.78],[x,top-.12,-w]
  ])
  for(let i=1;i<faces.length;i++) {
    const a=faces[i-1], b=faces[i]
    for(let j=0;j<6;j++) {
      const k=(j+1)%6
      triangle(a[j],b[j],b[k])
      triangle(a[j],b[k],a[k])
    }
  }
  for(let i=2;i<6;i++){
    const a=faces[0], b=faces.at(-1)
    triangle(a[0],a[i-1],a[i])
    triangle(b[0],b[i],b[i-1])
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.computeVertexNormals()
  mesh(parent,geo,mat)
}

function makeRacer(world) {
  const chassis=group(world)
  const lime=solid(0xb6f119,58,0x566627)
  const graphite=solid(0x222b32,60,0x515863)
  const carbon=solid(0x0c1016,28,0x252b30)
  const glass=solid(0x203949,85,0x92b3cd)
  const rubber=solid(0x16181b,14,0x151515)
  const tread=solid(0x222529,22,0x252627)
  const steel=solid(0x9aa9ab,60,0xd9e0e9)
  const acid=flat(0xc5ff2a)
  const amber=flat(0xff8838)
  const ice=flat(0xe7ffff)
  const greenLight=halo('#c0ff30')
  const shadow=halo('#141b1a')
  decal(world,shadow,0,.012,0,7.1,4.72,.68)

  const tire=new T.Group()
  function axle(parent,mat,x,y,z,r,length) {
    const drum=cylinder(parent,mat,x,y,z,r,length,48)
    drum.rotation.x=pi/2
    return drum
  }
  axle(tire,rubber,0,0,0,.692,.716)
  for(const side of [-1,1])ring(tire,rubber,0,0,side*.329,.603,.095)
  for(let j=0;j<24;j++) {
    const row=group(tire)
    row.rotation.z=j*pi/12
    for(const side of [-1,1]){
      const lug=box(row,tread,0,.687,side*.21,.124,.091,.344)
      lug.rotation.y=side*.32
      box(row,tread,0,.62,side*.378,.105,.117,.051)
    }
  }
  axle(tire,carbon,0,0,.39,.488,.04)
  ring(tire,graphite,0,0,.414,.428,.043)
  ring(tire,lime,0,0,.445,.414,.022)
  for(let j=0;j<8;j++){
    const spoke=group(tire)
    spoke.rotation.z=j*pi/4
    box(spoke,graphite,.025,.24,.442,.095,.329,.056).rotation.z=-.19
    axle(spoke,steel,0,.149,.493,.024,.024)
    axle(spoke,steel,0,.525,.415,.02,.018)
  }
  axle(tire,graphite,0,0,.456,.177,.05)
  axle(tire,steel,0,0,.49,.103,.051)
  axle(tire,carbon,0,0,.52,.062,.021)
  combine(tire)

  const wheels=[]
  for (const x of [-1.64,1.64]) for (const sign of [-1,1]) {
    const hub=group(world,x,.735,sign*1.32)
    const wheel=add(hub,tire.clone())
    if(sign<0)wheel.rotation.y=pi
    decal(world,shadow,x,.017,sign*1.32,1.95,1.39,.89)
    wheels.push(hub)
    axle(chassis,carbon,x,.77,sign*.78,.085,1.15)
    for(const dx of [-.36,.36]) {
      rod(chassis,graphite,[x+dx,.62,.44*sign],[x,.62,1.35*sign],.065)
      rod(chassis,steel,[x+dx,.96,.52*sign],[x,.84,1.23*sign],.037)
    }
    const top=[x*.71,1.54,.73*sign], base=[x,.72,1.21*sign]
    rod(chassis,steel,base,top,.044)
    const spring=group(chassis,...base)
    const axis=vector(...top).sub(vector(...base))
    spring.quaternion.setFromUnitVectors(vector(0,1,0),axis.clone().normalize())
    for(let n=0;n<9;n++)ring(spring,lime,0,.26+n*.085,0,.083,.022).rotation.x=pi/2
  }
  box(chassis,carbon,0,.69,0,4.46,.26,1.44,.1)
  shell(chassis,graphite,[[-2.17,.72,1.25,.69],[-.9,.63,1.47,.88],[.78,.63,1.32,.88],[2.27,.68,1.01,.67]])
  // Side pods, roll cage, sloped windshield, hood and twin racing stripes.
  shell(chassis,glass,[[-1.3,1.23,1.54,.74],[-.77,1.27,2.03,.685],[.19,1.26,2.01,.67],[1.02,1.14,1.38,.71]])
  shell(chassis,lime,[[.82,1.11,1.47,.8],[1.57,.99,1.39,.76],[2.29,.83,1.14,.68]])
  shell(chassis,lime,[[-.94,1.97,2.15,.74],[.29,1.95,2.12,.725]])
  for(const side of [-1,1]) {
    const z=side*.76
    const body=group(chassis,0,0,side*.84)
    shell(body,lime,[[-.97,.73,1.46,.11],[.39,.79,1.44,.11],[1.09,.93,1.3,.06]])
    rod(chassis,carbon,[-1.9,1.22,z],[-.84,2.1,z*.89],.058)
    rod(chassis,graphite,[-.89,2.08,z*.89],[-.4,1.42,z],.052)
    rod(chassis,carbon,[.21,2.06,z*.89],[.99,1.36,z],.06)
    rod(chassis,carbon,[-.89,2.09,z*.89],[.23,2.06,z*.89],.054)
    rod(chassis,graphite,[-1,.68,side*.96],[1,.68,side*.96],.069)
    rod(chassis,carbon,[-.855,1.34,side*.96],[.92,.85,side*.94],.043)
    for(let i=0;i<3;i++){
      box(chassis,graphite,-.74+i*.149,.97,side*.956,.084,.345,.018).rotation.z=-.36
    }
    box(chassis,graphite,1.21,1.435,side*.209,.8,.024,.202).rotation.z=-.106
    box(chassis,graphite,1.932,1.273,side*.209,.76,.024,.202).rotation.z=-.334
    box(chassis,carbon,2.29,.984,side*.445,.073,.202,.36,.04)
    for(let i=0;i<3;i++)box(chassis,ice,2.335,.998,side*(.343+i*.104),.026,.083,.076)
    box(chassis,graphite,-2.06,1.467,side*.455,.14,1.02,.1).rotation.z=.35
    box(chassis,lime,-2.26,1.98,side*1.219,.704,.312,.058,.022).rotation.z=-.09
    box(chassis,amber,-2.181,1.102,side*.51,.041,.11,.28)
  }
  // Spoiler and impact bar.
  box(chassis,carbon,-2.25,1.95,0,.652,.091,2.44,.033).rotation.z=-.15
  box(chassis,lime,-2.543,2.018,0,.079,.067,2.43)
  box(chassis,graphite,2.39,.687,0,.292,.236,1.9,.078)
  box(chassis,lime,2.521,.686,0,.04,.067,1.6)
  for(let j=-3;j<=3;j++)box(chassis,carbon,2.317,.892,j*.069,.031,.265,.042)
  box(chassis,graphite,.3,2.159,0,.126,.173,1.116,.04)
  for(let i=-4;i<=4;i++)box(chassis,ice,.362,2.169,.113*i,.014,.091,.075)
  cylinder(chassis,graphite,-.37,2.21,0,.29,.135)
  cylinder(chassis,carbon,-.37,2.33,0,.241,.16)
  cylinder(chassis,steel,-.37,2.425,0,.243,.042)
  cylinder(chassis,acid,-.37,2.332,0,.245,.036)
  combine(chassis)

  const scan=group(chassis,-.37,2.32,0)
  const beam=texture(256,128,(c,w,h)=>{
    const fade=c.createLinearGradient(0,0,w,0)
    fade.addColorStop(0,'#b2ef119f')
    fade.addColorStop(1,'#94df0030')
    c.fillStyle=fade
    c.beginPath();c.moveTo(0,h/2);c.lineTo(w,0);c.lineTo(w,h);c.fill()
    c.strokeStyle='#92c400e8';c.lineWidth=1.6;c.stroke()
  })
  decal(scan,beam,1.69,0,0,3.38,1.04).rotation.order='ZXY'
  scan.rotation.order='YXZ'
  const route=group(world)
  const pathColor=solid(0x679900)
  const waypoints=[]
  for(let j=0;j<13;j++) {
    const u=j/12
    const x=2.27+1.03*Math.sin(u*2)
    const z=-1.35+u*2.7
    waypoints.push(cylinder(route,pathColor,x,.031,z,.06,.027,12))
  }
  const safety=group(world)
  const perimeter=ring(safety,flat(0xf09c21),0,.045,0,2.5,.019)
  perimeter.rotation.x=pi/2
  perimeter.scale.set(1.23,.99,1)
  for(let j=0;j<8;j++) {
    const a=j*pi/4
    cylinder(safety,amber,3.075*Math.cos(a),.042,2.475*Math.sin(a),.071,.044,12)
  }
  combine(safety)
  const radar=decal(scan,greenLight,.03,.02,0,.88,.88)
  return {
    angle:-.71,elevation:.42,center:1.08,
    update(t,mode) {
      const safetyOn=mode===2
      wheels.forEach((hub,i)=>{
        hub.rotation.z=-t*2.55
        hub.position.y=.735+.022*Math.sin(6.3*t+i*1.5)
      })
      chassis.position.y=.025*Math.sin(6.3*t)
      chassis.rotation.z=.014*Math.cos(6.3*t)
      chassis.rotation.x=.015*Math.sin(5*t)
      scan.visible=mode===0
      scan.rotation.y=Math.sin(t*1.9)*.85
      scan.rotation.z=-.18
      radar.material.opacity=.65+.28*Math.sin(t*4)
      route.visible=mode===1
      waypoints.forEach((dot,i)=>dot.scale.setScalar(1+.62*Math.cos(t*4-i*.55)))
      safety.visible=safetyOn
      safety.scale.setScalar(1+.035*Math.sin(t*3.6))
    }
  }
}

// Attach skill controls only after the interactive board renders successfully.
function bindSkills(select) {
  const headings=[...document.querySelectorAll('.skills h3')]
  const buttons=headings.map(heading=>{
    const button=document.createElement('button')
    button.type='button'
    button.textContent=heading.textContent
    button.setAttribute('aria-pressed','false')
    heading.replaceChildren(button)
    return button
  })
  let pinned=-1
  function show(index) {
    select(index)
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)))
  }
  buttons.forEach((button,i)=>{
    button.addEventListener('click',()=>{
      pinned=pinned===i ? -1 : i
      show(pinned)
    })
    for(const el of [button,headings[i].nextElementSibling]){
      el.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')show(i)})
      el.addEventListener('pointerleave',()=>show(pinned))
    }
    button.addEventListener('focus',()=>show(i))
    button.addEventListener('blur',()=>show(pinned))
  })
}

// The crest is built in the coordinate system of the university artwork.
// The seal, open book and nameplate sit at different depths on both faces.
function makeEmblem(world,image) {
  const badge=group(world)
  badge.scale.setScalar(.01)
  const brass=solid(0xb27b32,44,0xffde97)
  const edge=solid(0xe4b963,56,0xffeabc)
  const enamel=solid(0x112439,58,0x788da4)
  const artwork=new T.CanvasTexture(image)
  artwork.colorSpace=T.SRGBColorSpace
  artwork.anisotropy=4
  const porcelain=new T.MeshPhongMaterial({
    color:0xf5f1db, map:artwork, bumpMap:artwork, bumpScale:-.023,
    specular:0x292e33, shininess:48
  })
  const seal=new T.Shape()
  seal.moveTo(-110,-57)
  seal.bezierCurveTo(-132,-31,-145,-3,-145,32)
  seal.bezierCurveTo(-145,112,-80,176,0,176)
  seal.bezierCurveTo(80,176,145,112,145,32)
  seal.bezierCurveTo(145,-3,132,-31,110,-57)
  seal.lineTo(0,-75)
  seal.closePath()

  // Draw the lower silhouettes in image pixels, then recenter for rotation.
  function outline(points) {
    return new T.Shape(points.map(([x,y])=>new T.Vector2(x-146,177-y)))
  }
  const base=outline([[45,271],[245,271],[284,296],[284,350],[6,350],[6,296]])
  const book=outline([[19,251],[63,209],[100,216],[110,217],[146,240],[182,218],
    [227,212],[274,256],[219,272],[148,295],[142,295],[76,270]])
  function casting(shape,depth,bevel,material) {
    const g=new T.ExtrudeGeometry(shape,{
      depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,
      bevelSegments:3,curveSegments:22
    })
    g.translate(0,0,-depth/2)
    mesh(badge,g,material)
  }
  function face(shape,depth) {
    const g=new T.ShapeGeometry(shape,22)
    const {position,uv}=g.attributes
    for(let i=0;i<position.count;i++){
      uv.setXY(i,(position.getX(i)+146)/293,1-(177-position.getY(i))/355)
    }
    mesh(badge,g,porcelain,0,0,depth)
    mesh(badge,g,porcelain,0,0,-depth).rotation.y=pi
  }
  for(const [shape,depth] of [[seal,10],[base,14],[book,18]]) {
    casting(shape,2*(depth-5),4.7,brass)
    casting(shape,2*(depth-2),2.6,edge)
    casting(shape,2*depth,1.2,enamel)
    face(shape,depth+1.4)
  }
  // A narrow raised bead catches the light as the seal turns.
  for(const side of [-1,1]) {
    const bead=mesh(badge,new T.TorusGeometry(146.4,1.55,8,112,pi+1.29),edge,0,31,11*side)
    bead.rotation.z=-.645
  }
  const shadow=decal(world,halo('#122330'),0,-1.94,0,3.32,2.2,.37)
  return {
    angle:-.29, elevation:.12, center:-.065,
    update(t) {
      const lift=Math.sin(t*1.68)
      badge.position.y=lift*.052
      shadow.material.opacity=.35-lift*.07
    }
  }
}

export async function mount(host) {
  const isEmblem=host.dataset.model==='cusat'
  const image=host.querySelector('img')
  if(isEmblem) await image.decode()
  const isBoard=host.dataset.model==='board'
  const canvas=document.createElement('canvas')
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true})
  if (!context) return
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,40)
  const world=group(scene)
  scene.add(new T.HemisphereLight(0xf8fcff,0xc0c1b9,1.79))
  add(scene,new T.DirectionalLight(0xfff7e5,2.04),4,8,4)
  add(scene,new T.DirectionalLight(0xc3e5ff,1.62),-4,4,-4)
  add(scene,new T.DirectionalLight(0xeaf3ff,.5),-4,2,6)

  const model=isEmblem ? makeEmblem(world,image) : isBoard ? makeBoard(world) : makeRacer(world)
  const minPitch=isEmblem ? -.65 : .16
  const maxPitch=isEmblem ? .65 : 1.37
  const layers=host.dataset.model==='racer' ? [...document.querySelectorAll('.layers button')] : []
  let mode=layers.findIndex(el=>el.getAttribute('aria-pressed')==='true')
  let pitch=0,turn=0,hover=0,drag=null,spinStart=null
  let angle=model.angle, elevation=model.elevation
  let frame=0,visible=false,previous=0,time=0
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  const paused=()=>reduce.matches || document.documentElement.classList.contains('still')
  const paint=()=>{
    const sin=Math.sin(elevation),cos=Math.cos(elevation)
    camera.position.set(0,model.center+12*sin,12*cos)
    camera.lookAt(0,model.center,0)
    const width=isEmblem ? 4.12 : isBoard ? Math.max(7.25,(6.66*sin+cos+.45)/.72) : Math.max(7.4,(5.8*sin+2.45*cos+.42)/.72)
    camera.left=-width/2; camera.right=width/2
    camera.top=width*(isEmblem ? .5 : .36); camera.bottom=-camera.top
    camera.updateProjectionMatrix()
    world.rotation.y=angle
    if(spinStart!==null) {
      const progress=Math.min(1,(time-spinStart)/1.12)
      world.rotation.y+=pi*(1-Math.cos(progress*pi))
      if(progress===1) spinStart=null
    }
    model.update(time,mode)
    renderer.render(scene,camera)
  }
  function tick(now) {
    frame=0
    if (!visible || document.hidden || paused()) return
    // Limit continuous idle animation to 30 fps. Keep direct manipulation fluid.
    if(!drag && spinStart===null && Math.abs(model.angle+turn+hover-angle)<.16 && previous && now-previous<31) {
      frame=requestAnimationFrame(tick)
      return
    }
    const delta=previous ? Math.min(.05,(now-previous)/1000) : 0
    previous=now
    time+=delta
    const ease=1-Math.exp(-11*delta)
    const idle=drag ? 0 : Math.sin(time*.78)*.13
    angle+=(model.angle+turn+hover+idle-angle)*ease
    elevation+=(clamp(model.elevation+pitch,minPitch,maxPitch)-elevation)*ease
    paint()
    frame=requestAnimationFrame(tick)
  }
  function wake() {
    previous=0
    if (!frame && visible && !document.hidden && !paused())frame=requestAnimationFrame(tick)
  }
  function resize() {
    renderer.setPixelRatio(Math.min(2.5,Math.max(1.5,window.devicePixelRatio)))
    renderer.setSize(host.clientWidth,host.clientHeight,false)
    paint()
  }
  resize()
  canvas.tabIndex=0
  canvas.setAttribute('role','img')
  canvas.title='Drag or use the arrow keys to rotate. Double-click or press Home to reset.'
  if(isEmblem) canvas.title+=' Tap or press Enter to spin.'
  canvas.setAttribute('aria-label',image.alt+'. '+canvas.title)
  host.append(canvas)
  const select=index=>{mode=index;paint()}
  if(isBoard)bindSkills(select)
  else layers.forEach((el,i)=>el.addEventListener('click',()=>select(i)))
  new ResizeObserver(resize).observe(host)
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    wake()
  }).observe(host)
  new MutationObserver(wake).observe(document.documentElement,{attributeFilter:['class']})
  reduce.addEventListener('change',wake)
  document.addEventListener('visibilitychange',wake)
  canvas.addEventListener('webglcontextlost',()=>{visible=false;canvas.hidden=true;host.classList.add('lost')})
  canvas.addEventListener('webglcontextrestored',()=>{
    canvas.hidden=false
    host.classList.remove('lost')
    resize()
    visible=true
    wake()
  })

  function orient() {
    if(!paused()) return
    angle=model.angle+turn
    elevation=clamp(model.elevation+pitch,minPitch,maxPitch)
    paint()
  }
  function spin() {
    if(paused()) {
      turn+=pi/4
      orient()
    } else spinStart=time
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0)return
    canvas.setPointerCapture(e.pointerId)
    if (spinStart!==null) {
      turn=world.rotation.y-model.angle
      angle=world.rotation.y
      spinStart=null
    } else turn+=hover
    hover=0
    drag={x:e.clientX,y:e.clientY,turn,pitch,moved:false}
  })
  canvas.addEventListener('pointermove',e=>{
    if(!e.isPrimary)return
    const rect=canvas.getBoundingClientRect()
    if(drag) {
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5) drag.moved=true
      turn=drag.turn+(e.clientX-drag.x)*2*pi/rect.width
      pitch=clamp(drag.pitch+(e.clientY-drag.y)*1.55/rect.height,minPitch-model.elevation,maxPitch-model.elevation)
      orient()
    } else if(e.pointerType==='mouse' && !paused()) {
      hover=((e.clientX-rect.left)/rect.width-.5)*1.55
      pitch=((e.clientY-rect.top)/rect.height-.5)*.52
    }
  })
  if(isEmblem) canvas.addEventListener('pointerup',e=>{
    if(e.isPrimary && drag && !drag.moved) spin()
  })
  canvas.addEventListener('lostpointercapture',()=>{drag=null})
  canvas.addEventListener('pointerleave',()=>{
    if(!drag) {hover=0; pitch=0}
  })
  function reset(){spinStart=null;turn=hover=pitch=0;orient()}
  canvas.addEventListener('dblclick',reset)
  canvas.addEventListener('keydown',e=>{
    if(e.key==='Home')reset()
    else if(isEmblem && (e.key==='Enter' || e.key===' '))spin()
    else if(e.key==='ArrowLeft')turn-=pi/8
    else if(e.key==='ArrowRight')turn+=pi/8
    else if(e.key==='ArrowUp')pitch=Math.min(pitch+.16,maxPitch-model.elevation)
    else if(e.key==='ArrowDown')pitch=Math.max(pitch-.16,minPitch-model.elevation)
    else return
    e.preventDefault()
    orient()
  })
}
