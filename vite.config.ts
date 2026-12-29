import {formaExport} from './tools/forma-export.js'
import {defineConfig} from 'vite'
export default defineConfig({
  resolve:{alias:{'forma-vfx/three':decodeURIComponent(new URL('./src/three-vfx/three.js',import.meta.url).pathname),'vfx-sdk/three':decodeURIComponent(new URL('./src/three-vfx/three.js',import.meta.url).pathname)}},
  plugins:[formaExport()],build:{target:'es2022',rollupOptions:{input:['components.html','glasshouse.html','bay.html','sunset.html','ink.html','iris.html','silk.html','type.html','forma.html','fusion.html','prism.html','ferro.html','supernova.html','mandelbulb.html','mandelbrot.html','phenomena.html','elements.html','fire.html','bloom.html','reaction.html','tide.html','flow.html','cinema.html','index.html','vfx-lab.html']}}
})
