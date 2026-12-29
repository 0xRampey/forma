import {preview} from 'vite'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
const host='127.0.0.1'
const server=await preview({preview:{host,port:5291}})
try{
  const {port}=server.httpServer.address()
  for(const args of [['tools/check-three.mjs'],['tools/check-forma.mjs',`http://${host}:${port}/forma.html`]]){
    const child=spawn(process.execPath,args,{stdio:'inherit'})
    const [code]=await once(child,'exit')
    if(code!==0)throw Error(args[0]+' failed')
  }
}finally{await server.close()}
