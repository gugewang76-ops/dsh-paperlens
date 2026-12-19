// Adapter for the two generated Emscripten call factories in
// @techstark/opencv-js 5.0.0-release.1. Use plain closures instead of compiling
// JS strings, keeping eval disabled. Only the in-memory build input changes.
// The original OpenCV WASM is unmodified.
export function forStrictCsp(source,hash) {
  if(hash!=='b873c8211421da7b9bf41ae157a923f05a46a0b8d3e5904c44c6f3ad6d39a1bd')throw new Error('Review OpenCV binding changes first.')
  const block=(begin,end,replacement)=>{
    const i=source.indexOf(begin),j=source.indexOf(end,i+begin.length)
    if(i<0||j<0||j-i>5000)throw new Error('Unexpected binding layout')
    source=source.slice(0,i)+replacement+source.slice(j)
  }
  block('function createJsInvoker(','function craftInvokerFunction(',`
function createJsInvoker(types,instance,returns){
  const n=types.length-2,stack=usesDestructorStack(types)
  return function(name,fail,invoke,target,free,decode,convertThis,...converters){
    const bound=function(...values){
      const trash=stack?[]:null
      const args=[target]
      if(instance)args.push(convertThis(trash,this))
      for(let j=0;j<n;j++)args.push(converters[j](trash,values[j]))
      const result=invoke(...args)
      if(stack)free(trash)
      else {
        let k=n
        for(let i=instance?1:2;i<types.length;i++){
          if(types[i].destructorFunction!==null)converters[k++](args[i-(instance?0:1)])
        }
      }
      if(returns)return decode(result)
    }
    Object.defineProperty(bound,'length',{value:n})
    return bound
  }
}
`)
  block('var captures={toValue:Emval.toValue};','var functionName=`methodCaller<',`
var invokerFunction=function(handle,methodName,destructorsRef,ptr){
  const args=argFromPtr.map((read,i)=>read(ptr+i*GenericWireTypeSize))
  const object=kind===3?undefined:Emval.toValue(handle)
  let result
  if(kind===0)result=object(...args)
  else if(kind===1)result=object[getStringOrSymbol(methodName)](...args)
  else if(kind===2)result=Reflect.construct(object,args)
  else if(kind===3)result=args[args.length-1]
  else throw new Error('Unknown OpenCV invocation kind')
  if(!retType.isVoid)return emval_returnValue(toReturnWire,destructorsRef,result)
};
`)
  if(source.includes('new Function('))throw new Error('Unexpected dynamic binding remaining')
  return source
}
