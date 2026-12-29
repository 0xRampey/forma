// Fail at the template boundary if a required control is missing.
export function element<K extends keyof HTMLElementTagNameMap>(selector:K):HTMLElementTagNameMap[K]
export function element<E extends HTMLElement=HTMLElement>(selector:string):E
export function element(selector:string){
  const node=document.querySelector<HTMLElement>(selector)
  if(!node)throw Error('Missing element '+selector)
  return node
}
