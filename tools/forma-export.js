import ts from 'typescript'
import {settings} from '../src/three-vfx/vendor/config/settings.js'
import {readFile} from 'node:fs/promises'
import {build} from 'vite'

// The dev spell editor needs the complete settings registry. Static pages,
// standalone exports and the SDK only need the shared material defaults.
export function materialDefaults(){
  return {
    name:'forma-material-defaults',
    enforce:'pre',
    load(id){
      if(id.endsWith('/vendor/config/settings.js')){
        const {global,environment,glacier,soulchain}=settings
        return 'export const settings='+JSON.stringify({global,environment,glacier,soulchain})
      }
    },
    generateBundle(_,bundle){
      for(const chunk of Object.values(bundle)){
        if(chunk.type==='chunk'&&Object.keys(chunk.modules).some(id=>id.endsWith('/abilities/registry.js')))
          this.error('The development spell registry is not part of the release')
      }
    }
  }
}

// Generate only on export in development. Production serves the same
// self-contained runtime as a static asset, outside the homepage bundle.
async function bundle(){
  const result=await build({
    configFile:false,publicDir:false,
    plugins:[materialDefaults(),{
      name:'forma-offline-earth',enforce:'pre',
      load(id){
        if(id.endsWith('/earth-data.png?url'))return 'export default ""'
      }
    }],logLevel:'error',
    build:{write:false,target:'es2022',minify:true,
      lib:{entry:'src/forma-standalone.ts',name:'FormaRuntime',formats:['iife']},
      rollupOptions:{output:{inlineDynamicImports:true}}}
  })
  const licenses=await Promise.all(['LICENSE','node_modules/three/LICENSE','node_modules/@wolffo/three-fire/LICENSE',
    'src/three-vfx/vendor/LICENSE','node_modules/three-fluid-fx/LICENSE','node_modules/three-fluid-fx/THIRD_PARTY_NOTICES.md']
    .map(file=>readFile(file,'utf8')))
  return '/*\n'+licenses.join('\n').replaceAll('*/','* /')+'\n*/\n'+(Array.isArray(result)?result[0]:result).output.find(o=>o.type==='chunk').code
}
export function formaExport(){
  return {name:'forma-export',
    async load(id){
      if(!id.endsWith('.ts?javascript'))return
      const text=await readFile(id.split('?')[0],'utf8')
      const source=ts.transpileModule(text,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText
      return 'export default '+JSON.stringify(source)
    },
    configureServer(server){
      server.middlewares.use('/forma-runtime.txt',async(req,res,next)=>{
        try{res.setHeader('Content-Type','text/plain');res.end(await bundle())}
        catch(error){next(error)}
      })
    },
    async generateBundle(){this.emitFile({type:'asset',fileName:'forma-runtime.txt',source:await bundle()})}
  }
}
