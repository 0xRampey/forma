import {sunsetScene} from './sunset-scene.ts'
import {element as $} from './dom'
const canvas=$('canvas'),scene=sunsetScene(canvas)
const {exp}=Math
function resize(){scene.resize();paint()}
function paint(){scene.paint(time,shift)}
let time=0,last=0,shift=0,target=0,visible=true,raf=0
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let playing=!reduced.matches
function frame(now:number){
  if(!playing||!visible)return
  const dt=last?Math.max(0,Math.min(.075,(now-last)*.001)):0
  last=now;time+=dt
  shift+=(target-shift)*(1-exp(-dt*3))
  paint()
  raf=requestAnimationFrame(frame)
}
function sync(){
  cancelAnimationFrame(raf);last=0
  $('#pause').textContent=playing?'Pause':'Play'
  $('#pause').setAttribute('aria-label',playing?'Pause scene':'Play scene')
  if(playing&&visible)raf=requestAnimationFrame(frame)
}
$('.hero').onpointermove=e=>target=e.clientX/canvas.clientWidth*2-1
$('.hero').onpointerleave=()=>target=0
$('#pause').onclick=()=>{playing=!playing;sync()}
reduced.onchange=()=>{playing=!reduced.matches;sync()}
new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(canvas)
new ResizeObserver(resize).observe(canvas)
resize();sync()
const notes=[
  ['The hour the city turns pink','The first thing to change is the glass. A kitchen window across the street catches a little square of sun. Then a second one lights up. For a minute I can tell which way every house is facing.','Down at the water, the west tower has already gone purple. There’s still enough gold on the bay to draw a line from the bridge to my shoes.'],
  ['Learning to draw with numbers','I started with a perfectly straight line for the horizon. It looked like a ruler. I added a few hundred short strokes, then let each one slide a little sideways at its own speed. Suddenly it looked wet.','The best part was turning off the sky. Even with nothing above it, the water still looked like it was reflecting a sunset.'],
  ['About Fieldnotes','A small collection of essays about design, code and the view from the edge of the city.','The landscape on this page is drawn in your browser. You can pause it with the button in the top corner.']
]
function read([title,first,second]:string[]){
  $('dialog h2').textContent=title
  $('dialog p').textContent=first
  $('dialog p+p').textContent=second
  $('dialog').showModal()
}
document.querySelectorAll<HTMLButtonElement>('button.row').forEach((button,i)=>button.onclick=()=>read(notes[i]))
$('#about').onclick=()=>read(notes[2])
$('#close').onclick=()=>$('dialog').close()
