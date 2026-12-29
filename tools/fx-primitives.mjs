// node tools/fx-primitives.mjs /tmp/review [kind ...]
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [out,...subset]=process.argv.slice(2);
const server = await createServer({root:process.cwd(),server:{host:'127.0.0.1',port:5291,strictPort:false,open:false,hmr:false},
  plugins:[{name:'preview-page',configureServer(server){
    server.middlewares.use('/preview.html',(_req,res)=>{res.setHeader('Content-Type','text/html');res.end('<!doctype html><link rel="icon" href="data:,"><title>Preview</title>')});
  }}],
  cacheDir:'node_modules/.vite-fx-preview',logLevel:'error'});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-webgpu']});
  const page=await browser.newPage();
  page.on('console',message=>{if(message.type()==='error')console.error(message.text())});
  const url=server.resolvedUrls.local[0];
  // Use a blank same-origin page so the lab's own render loop never competes.
  await page.goto(url+'preview.html');
  const kinds = await page.evaluate(async()=>Object.keys((await import('/src/vfx-stack.ts')).primitives));
  for(const kind of kinds){
    if(subset.length&&!subset.includes(kind))continue;
    const result=await page.evaluate(async kind=>{
      const {fx}=await import('/src/fx.ts');
      const {layer,primitives}=await import('/src/vfx-stack.ts');
      const recipe=fx.compose(layer(kind));
      return {name:primitives[kind][0],...await fx.preview(recipe,{duration:2,captureFrames:6,resolution:[540,432],benchmark:false})};
    },kind);
    console.log(kind,result.frames.map(f=>f.litPercent),result.warnings);
    await mkdir(join(out,kind),{recursive:true});
    for(const [i,f] of result.frames.entries()){
      await writeFile(join(out,kind,i+'.png'),Buffer.from(f.png.split(',')[1],'base64'));
      delete f.png;
    }
    await writeFile(join(out,kind,'report.json'),JSON.stringify(result));
  }
} finally {
  await browser?.close();
  await server.close();
}

