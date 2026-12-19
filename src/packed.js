// Exact two nearest neighbours for different images, with the same packed
// distance / row ordering as nearest.js. WebAssembly exposes i64.popcnt,
// which replaces sixteen table lookups per 256-bit comparison. No imports,
// dynamic code strings, external tools or separately fetched binaries.
// Compare four consecutive 256-bit descriptors per iteration. Only pack
// a result once it improves the current two distances. Increasing indices
// and strict comparisons preserve first-seen order even for tied scores.
// The scalar tail handles the last 0-3 rows. The wrapper bounds memory.
function build(){
  const n=4
  const i32=0x7f,i64=0x7e,end=0x0b,loop=[3,0x40],branch=[4,0x40]
  const get=i=>[0x20,i],set=i=>[0x21,i],num=v=>v<64?[0x41,v]:[0x41,128+(v&127),v>>>7]
  const add=0x6a,lt=0x49,again=[0x0d,0],max=[0x41,0xff,0xff,0xff,0xff,7]
  const split=0,stop=1,a=2,b=3,out=4,first=5,next=6,entry=7,firstDistance=12,nextDistance=13,distanceNow=14
  const load=(p,k)=>[...get(p),0x29,3,8*k]
  const init=[]
  for(let k=0;k<4;k++)init.push(...load(a,k),...set(8+k))
  const pair=i=>{
    const distance=[]
    for(let k=0;k<4;k++){
      distance.push(...get(8+k),...load(b,k+i*4),0x85,0x7b)
      if(k)distance.push(0x7c)
    }
    return [
      ...distance,0xa7,0x22,distanceNow,...get(nextDistance),lt,...branch,
      ...get(distanceNow),...num(16),0x74,
      ...get(b),...get(split),0x6b,...num(5),0x76,...(i?[...num(i),add]:[]),0x72,...set(entry),
      ...get(distanceNow),...get(firstDistance),lt,...branch,
        ...get(firstDistance),...set(nextDistance),...get(distanceNow),...set(firstDistance),
        ...get(first),...set(next),...get(entry),...set(first),
       5,...get(distanceNow),...set(nextDistance),...get(entry),...set(next),end,
      end]
  }
  const bulk=[...get(b),...num(32*(n-1)),add,...get(stop),lt]
  const code=[
    3,6,i32,4,i64,3,i32,
    ...get(stop),...set(out),
    ...loop,
      ...init,...max,...set(firstDistance),...max,...set(nextDistance),...max,...set(first),...max,...set(next),
      ...get(split),...set(b),
      ...bulk,...branch,...loop,
        ...Array.from({length:n},(_,i)=>pair(i)).flat(),
        ...get(b),...num(32*n),add,...set(b),...bulk,...again,
      end,end,
      ...get(b),...get(stop),lt,...branch,...loop,
        ...pair(0),
        ...get(b),...num(32),add,...set(b),...get(b),...get(stop),lt,...again,
      end,end,
      ...get(out),...get(first),0x36,2,0,...get(out),...get(next),0x36,2,4,
      ...get(out),...num(8),add,...set(out),
      ...get(a),...num(32),add,...set(a),...get(a),...get(split),lt,...again,
    end,end
  ]
  const sized=s=>[...(s.length<128?[s.length]:[128|(s.length&127),s.length>>7]),...s]
  const bytes=new Uint8Array([0,97,115,109,1,0,0,0,1,...sized([1,0x60,2,i32,i32,0]),
    3,...sized([1,0]),5,...sized([1,1,2,2]),7,...sized([2,1,109,2,0,1,102,0,0]),
    10,...sized([1,...sized(code)])])
  return new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports
}

let kernel
export function packedNearest(a,b){
  const stop=a.length+b.length,limit=stop+a.length/4
  if(!a.length||!b.length||limit>32768||a.length*b.length<256*256||a.length%8||b.length%8)return
  if(kernel===undefined){
    try{kernel=build()}catch{kernel=null}
  }
  if(!kernel)return
  const work=new Int32Array(kernel.m.buffer)
  try{
    work.set(a);work.set(b,a.length)
    kernel.f(4*a.length,4*stop)
    return new Uint32Array(work.buffer,4*stop,a.length/4).slice()
  }finally{
    work.fill(0,0,limit)
  }
}
