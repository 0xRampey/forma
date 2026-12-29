import pkg from './package.json' with {type:'json'}
import {settings} from './src/three-vfx/vendor/config/settings.js'
import {defineConfig} from 'vite'
import {copyFileSync,mkdirSync,writeFileSync} from 'node:fs'
export default defineConfig({
  publicDir:false,
  build:{outDir:'dist-three',lib:{entry:{phenomena:'src/three-vfx/phenomena.ts',volume:'src/three-vfx/volume.ts',reaction:'src/three-vfx/reaction.ts',three:'src/three-vfx/three.ts',fluid:'src/three-vfx/fluid.ts'},formats:['es'],fileName:(_,name)=>name+'.js'},
    rollupOptions:{external:[/^three(\/|$)/]}},
  plugins:[{name:'three-package',// Freeze only the material defaults used by components. The interactive
    // showcase keeps its full live settings and lazy spell registry.
    load(id){
      if(id.endsWith('/vendor/config/settings.js')){
        const {global,environment,glacier,soulchain}=settings
        return 'export const settings='+JSON.stringify({global,environment,glacier,soulchain})
      }
    },
    generateBundle(_,bundle){
    for(const chunk of Object.values(bundle)){
      if(chunk.type==='chunk'&&Object.keys(chunk.modules).some(id=>/abilities\/registry\.js|@babylonjs|showcase\.ts/.test(id)))
        this.error('Unexpected showcase or spell dependency in Three.js build')
    }
  },writeBundle(){
    mkdirSync('dist-three',{recursive:true})
    copyFileSync('node_modules/@wolffo/three-fire/LICENSE','dist-three/FIRE-LICENSE')
    copyFileSync('src/three-vfx/vendor/LICENSE','dist-three/THIRD-PARTY-LICENSE')
    for(const file of ['LICENSE','THIRD_PARTY_NOTICES.md'])copyFileSync('node_modules/three-fluid-fx/'+file,'dist-three/FLUID-'+file)
    const exports={}
    for(const entry of ['three','fluid','phenomena','volume','reaction']){
      copyFileSync('declarations/'+entry+'.d.ts','dist-three/'+entry+'.d.ts')
      exports['./'+entry]={types:'./'+entry+'.d.ts',import:'./'+entry+'.js'}
    }
    copyFileSync('LICENSE','dist-three/LICENSE')
    copyFileSync('docs/agents.md','dist-three/AGENTS.md')
    copyFileSync('docs/package.md','dist-three/README.md')
    writeFileSync('dist-three/package.json',JSON.stringify({
      name:pkg.name,version:pkg.version,type:'module',license:pkg.license,
      description:'Compose procedural graphics, materials and motion in Three.js.',
      keywords:['three.js','webgl','shaders','creative-coding','vfx'],
      exports:{'.':exports['./three'],...exports},types:'./three.d.ts',
      dependencies:{'@types/three':'0.183.1'},
      peerDependencies:{three:'0.186.1'}
    },null,2))
  }}]
})
