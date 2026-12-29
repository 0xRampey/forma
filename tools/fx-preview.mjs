// node tools/fx-preview.mjs 'Arc flash' /tmp/arc '{"duration":2}'
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [name='Arc flash', out='test-results/fx-preview', json] = process.argv.slice(2);
const options = JSON.parse(json || '{}');
const input = name.endsWith('.json') ? JSON.parse(await readFile(name,'utf8')) : name;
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
  const result=await page.evaluate(async({input,options})=>{
    const {fx}=await import('/src/fx.ts');
    const {presets}=await import('/src/vfx-presets.ts');
    const recipe=typeof input==='string'?presets[input]:fx.fromJSON(input);
    if(!recipe?.toJSON)throw Error('Choose a JSON file or '+Object.keys(presets).join(', '));
    return {recipe:recipe.toJSON(),...await fx.preview(recipe,options)};
  },{input,options});
  await mkdir(out,{recursive:true});
  for(const [i,frame] of result.frames.entries()){
    const file='frame-'+i+'.png';
    await writeFile(join(out,file),Buffer.from(frame.png.split(',')[1],'base64'));
    frame.png=file;
  }
  await writeFile(join(out,'report.json'), JSON.stringify(result,null,2));
  await writeFile(join(out,'effect.json'), JSON.stringify(result.recipe,null,2));
  const {recipe,...summary}=result;
  console.log(JSON.stringify(summary),out);
} finally {
  await browser?.close();
  await server.close();
}

