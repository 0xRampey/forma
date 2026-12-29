// Sample every second 120 Hz frame. WebP retains the gradients of the shaders.
import {execFileSync} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

const temp=mkdtempSync(join(tmpdir(),'forma-webp-'))
try {
  for (const name of ['sun','metal','black-hole','jupiter']) {
    const base='docs/motion/'+name
    execFileSync('ffmpeg',['-loglevel','error','-y','-i',base+'.mp4','-vf','select=not(mod(n\\,2)),scale=384:256:flags=lanczos','-fps_mode','passthrough','-start_number','0',join(temp,'%d.png')])
    const ms=i=>Math.round(i*1000/60)
    const frames=Array.from({length:240},(_,i)=>['-d',String(ms(i+1)-ms(i)),join(temp,i+'.png')]).flat()
    execFileSync('img2webp',['-loop','0','-lossy','-q','76','-m','3',...frames,'-o',base+'.webp'])
  }
}finally{rmSync(temp,{recursive:true,force:true})}
