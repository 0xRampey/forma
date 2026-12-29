import ts from 'typescript'
import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('http://sdk.test/**',async route=>{
    const path=new URL(route.request().url()).pathname
    if(path==='/')return route.fulfill({contentType:'text/html',body:
      '<script type="importmap">{"imports":{"three":"/three.module.js","forma/phenomena":"/phenomena.js","forma/reaction":"/reaction.js","forma/fluid":"/fluid.js","forma":"/three.js"}}</script>'})
    if(path==='/silk.js')return route.fulfill({contentType:'text/javascript',path:resolve('examples/silk/index.js')})
    if(path==='/opal.js')return route.fulfill({contentType:'text/javascript',path:resolve('examples/opal/index.js')})
    if(path==='/recipes.js')return route.fulfill({contentType:'text/javascript',body:
      ts.transpileModule(await readFile('src/three-vfx/recipes.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText.replace("'./index.ts'","'forma'")})
    const root=path.startsWith('/three.')&&path!=='/three.js'?'node_modules/three/build':'dist-three'
    return route.fulfill({path:resolve(root,path.slice(1)),contentType:'text/javascript'})
  })
  await page.goto('http://sdk.test/')
  const results=await page.evaluate(async()=>{
    const T=await import('three'),recipes=await import('/recipes.js')
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.1,100),renderer=new T.WebGLRenderer()
    renderer.setSize(256,256)
    camera.position.set(0,4,12)
    camera.lookAt(0,2,0)
    scene.add(new T.HemisphereLight(0xffffff,0x555555,2))
    const results={}
    for(const [name,recipe] of Object.entries(recipes)){
      const effect=await recipe().mount(scene)
      effect.update(2.15)
      renderer.render(scene,camera)
      const gl=renderer.getContext(),pixels=new Uint8Array(256*256*4)
      gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      const lit=pixels.some((c,i)=>i%4!==3&&c>30)
      if(!lit||!renderer.info.render.calls)throw Error('Empty frame '+name)
      results[name]=renderer.info.render.calls
      effect.dispose()
      if(scene.children.length!==1)throw Error('Leaked scene nodes '+name)
    }
    const {fx}=await import('forma')
    const {fluid,smoke,embers,fronds,bubbles,shafts}=await import('forma/fluid')
    const ortho=new T.OrthographicCamera(-1,1,1,-1,.1,5)
    ortho.position.z=2
    const plan=fx.compose(fluid({splatRadius:.003},smoke(),embers()))
    // One impulse, no driver. Measure each layer in isolation.
    for(const direction of [-1,1]){
      const instance=await plan.mount(scene,{renderer})
      const flow=instance.fields.get('flow')
      flow.splat(.5,.5,direction*180,0)
      for(let i=0;i<12;i++)instance.update(1/60)
      for(const layer of flow.object.children){
        for(const child of flow.object.children)child.visible=child===layer
        renderer.render(scene,ortho)
        const pixels=new Uint8Array(256*256*4),gl=renderer.getContext()
        gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        let mass=0,moment=0
        for(let i=0;i<pixels.length;i+=4){
          const brightness=Math.max(...pixels.subarray(i,i+3))
          mass+=brightness
          moment+=brightness*((i/4)%256-127.5)
        }
        const offset=moment/mass
        results[layer.name+direction]=offset
        if(!(offset*direction>1))throw Error(layer.name+' displacement '+offset)
      }
      instance.dispose()
      if(instance.fields.size||scene.children.length!==1)throw Error('Leaked flow')
    }
    // Same initial state, same duration, only the second run has a current.
    const garden=fx.compose(fluid({splatRadius:.004},fronds(),bubbles(),shafts(),smoke()))
    const still={}
    for(const moving of [false,true]){
      const instance=await garden.mount(scene,{renderer})
      const water=instance.fields.get('flow')
      for(let i=0;i<16;i++){
        if(moving)water.splat(.46,.25,60,10)
        instance.update(1/60)
      }
      for(const layer of water.object.children){
        for(const child of water.object.children)child.visible=child===layer
        renderer.render(scene,ortho)
        const pixels=new Uint8Array(256*256*4),gl=renderer.getContext()
        gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        if(!moving)still[layer.name]=pixels
        else{
          const changes=pixels.reduce((n,x,i)=>n+(Math.abs(x-still[layer.name][i])>2),0)
          results[layer.name]=changes
          if(changes<10)throw Error('No response from '+layer.name)
        }
      }
      instance.dispose()
    }
    const {reaction,membrane}=await import('forma/reaction')
    const planSkin=fx.compose(reaction({},membrane(),membrane({material:'basalt'})))
    const knot=await planSkin.mount(scene,{renderer})
    const skin=knot.fields.get('skin')
    camera.position.set(0,0,6)
    camera.lookAt(0,0,0)
    const sample=name=>{
      for(const mesh of skin.object.children){
        if(mesh.material.uniforms.state!==skin.state)throw Error('Unshared reaction state')
        mesh.visible=mesh.name===name
      }
      renderer.render(scene,camera)
      const gl=renderer.getContext(),pixels=new Uint8Array(256*256*4)
      gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      if(!pixels.some((x,i)=>i%4!==3&&x>80))throw Error('Dark '+name)
      return pixels
    }
    const pearl=sample('pearl'),basalt=sample('basalt')
    const changes=(a,b)=>a.reduce((n,x,i)=>n+(x!==b[i]),0)
    if(!changes(pearl,basalt)||changes(pearl,sample('pearl')))throw Error('Material switch failed')
    const ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2(.35,0),camera)
    const {uv}=ray.intersectObject(skin.object.children[0])[0]
    skin.seed(uv.x,uv.y)
    knot.update(1/160)
    const painted=sample('pearl')
    knot.dispose()
    const control=await planSkin.mount(scene,{renderer})
    control.fields.get('skin').object.children[1].visible=false
    control.update(1/160)
    renderer.render(scene,camera)
    const gl=renderer.getContext()
    gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pearl)
    results.seed=changes(painted,pearl)
    if(!results.seed)throw Error('Seed had no effect')
    control.dispose()
    if(control.fields.size||scene.children.length!==1)throw Error('Leaked reaction')
    const {phenomena,phenomenon}=await import('forma/phenomena')
    for(const [id,entry] of Object.entries(phenomena)){
      const model=await phenomenon(id).mount(scene,{renderer})
      camera.position.set(0,id==='waves'||id==='binary'?5:0,7)
      camera.lookAt(0,0,0)
      for(const [key,control] of Object.entries(entry.controls)){
        model.set(key,control.min)
        model.set(key,control.max)
        model.set(key,control.value)
      }
      model.update(.05)
      renderer.render(scene,camera)
      const pixels=new Uint8Array(256*256*4)
      gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      const lit=pixels.reduce((n,x,i)=>n+(i%4!==3&&x>40),0)
      if(!lit)throw Error('Empty phenomenon '+id)
      results['phenomenon-'+id]=lit
      model.dispose()
      if(scene.children.length!==1)throw Error('Leaked phenomenon '+id)
    }
    // Compare GPU perturbation with independent double-precision iteration.
    const x=-.7436454913754926,y=.13181830628210275,span=3/2**30
    const zoom=await phenomenon('mandelbrot',{x,y,zoom:30,aspect:1,iterations:1024}).mount(scene)
    const mat=zoom.object.material
    mat.fragmentShader=mat.fragmentShader.replace('col=ink(color)*lit+vec3(.09,.14,.19)*pow(lit,14.);',
      'col=vec3(float(i/256),float(i%256),255.)/255.;')
    mat.needsUpdate=true
    renderer.render(scene,ortho)
    const samplePixels=new Uint8Array(256*256*4)
    gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,samplePixels)
    let matched=0
    for(let j=4;j<256;j+=8)for(let i=4;i<256;i+=8){
      const cx=x+span*((i+.5)/256-.5),cy=y+span*((j+.5)/256-.5)
      let a=0,b=0,n=0
      for(;n<1024;n++){
        const next=a*a-b*b+cx
        b=2*a*b+cy
        a=next
        if(a*a+b*b>256)break
      }
      const offset=4*(j*256+i)
      const pixel=samplePixels[offset+2]===255?samplePixels[offset]*256+samplePixels[offset+1]:1024
      if(n===pixel)matched++
    }
    results.deepZoomMatches=matched
    if(matched<900)throw Error('Deep zoom agreement '+matched+'/1024')
    zoom.dispose()
    const novaScene=new T.Scene()
    const eye=new T.PerspectiveCamera(42,1,.1,100)
    const nova=await fx.compose(fx.collapsingStar(),fx.shockwave(),fx.polarJets(),fx.ejecta()).mount(novaScene)
    results.nova=[]
    renderer.setRenderTarget(null)
    for(const [dt,distance] of [[1,7],[4,10],[2,16]]){
      eye.position.z=distance
      nova.update(dt)
      renderer.render(novaScene,eye)
      gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,samplePixels)
      let lit=0
      for(let i=0;i<samplePixels.length;i+=4)if(samplePixels[i]+samplePixels[i+2]>50)lit++
      if(lit<100)throw Error('Empty supernova frame at distance '+distance)
      results.nova.push(lit)
    }
    nova.dispose()
    const {chrome,glass,onyx}=await import('forma')
    const {opal}=await import('/opal.js')
    const typeCamera=new T.OrthographicCamera(-2,2,2,-2,.1,10)
    typeCamera.position.z=3
    const textScene=new T.Scene()
    function pixels(){
      renderer.render(textScene,typeCamera)
      const data=new Uint8Array(256*256*4)
      gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,data)
      return data
    }
    const images=[]
    for(const material of ['chrome',chrome(),'glass',glass(),'onyx',onyx(),opal(),opal({intensity:0})]){
      const text=await fx.compose(fx.text('FORMA').material(material)).mount(textScene)
      text.update(1)
      const image=pixels()
      if(!image.some((v,i)=>i%4!==3&&v>50))throw Error('Missing typography')
      images.push(image)
      text.dispose()
      if(textScene.children.length)throw Error('Leaked text mesh')
    }
    const different=(a,b)=>images[a].some((v,i)=>v!==images[b][i])
    for(const index of [0,2,4])if(different(index,index+1))throw Error('Material alias mismatch')
    if(!different(6,7))throw Error('External parameter ignored')
    results.materials='Three aliases and external Opal passed'
    const {silk}=await import('/silk.js')
    let depth=0
    const fabric=await fx.compose(silk(opal(),null,()=>depth)()).mount(textScene)
    fabric.update(1)
    const flat=pixels()
    depth=1
    fabric.update(0)
    const folded=pixels()
    const changed=folded.reduce((sum,v,i)=>sum+(Math.abs(v-flat[i])>8),0)
    if(changed<1000)throw Error('Silk deformation missing')
    results.silkChangedChannels=changed
    fabric.dispose()
    renderer.dispose()
    return results
  })
  console.log(results)
  if(errors.length)throw Error(errors.join('\n'))
}finally{await browser.close()}
