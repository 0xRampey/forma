import {formaExport,materialDefaults} from './tools/forma-export.js'
import {defineConfig} from 'vite'

// Publish the procedural showcase only. Integration experiments remain available in dev.
const pages = [
  'materials','films','studies','components','glasshouse','bay','iris','silk','type','forma',
  'fusion','prism','ferro','supernova','mandelbulb','mandelbrot','phenomena',
  'reaction','tide','flow','universe','index'
]
const path = (relative:string) => decodeURIComponent(new URL(relative,import.meta.url).pathname)
export default defineConfig(({mode}) => ({
  root: mode === 'test' ? '.' : 'examples',
  base: './',
  publicDir: path('./public'),
  server: {fs:{allow:[path('./')]}},
  // In dev, the example HTML resolves ../src at the server root.
  resolve: {alias:[{find:/^\/src\//,replacement:path('./src/')},{find:/^forma$/,replacement:path('./src/three-vfx/three.ts')}]},
  plugins:[formaExport(),{...materialDefaults(),apply:'build'}],
  build:{
    outDir:path('./dist'),emptyOutDir:true,target:'es2022',
    rollupOptions:{input:pages.map(name=>path('./examples/'+name+'.html'))}
  }
}))
