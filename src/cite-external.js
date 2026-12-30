// Literature lookup always runs in the DSH host, never in the standalone
// viewer. Inputs are bibliographic identifiers or one reviewed title only.
import {identifiers,tidy,sameId,idConflict} from './cite-core.js'
import {europe,crossref,pubmed} from './cite-registry.js'
import {readArticle} from './cite-xml.js'
const epmc='https://www.ebi.ac.uk/europepmc/webservices/rest/'
const cr='https://api.crossref.org/works'
const pm='https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi'
const domains=new Set(['www.ebi.ac.uk','api.crossref.org','eutils.ncbi.nlm.nih.gov'])
const intervals={'www.ebi.ac.uk':400,'api.crossref.org':1050,'eutils.ncbi.nlm.nih.gov':450}
const wait=(ms,signal)=>new Promise((resolve,reject)=>{
  if(signal.aborted)return reject(signal.reason)
  const stop=()=>{clearTimeout(timer);reject(signal.reason)}
  const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve()},ms)
  signal.addEventListener('abort',stop,{once:true})
})
function check(test,msg='未通过文献查询参数校验。'){if(!test)throw new Error(msg)}
export function checkedQuery(raw){
  check(raw&&typeof raw==='object'&&!Array.isArray(raw))
  const {doi,pmid,pmcid,title}=raw
  check(Object.keys(raw).every(k=>['doi','pmid','pmcid','title'].includes(k)))
  check(Object.values(raw).every(v=>typeof v==='string'&&v.length<=300&&v.length>0&&!/[\x00-\x1f\x7f]/.test(v)))
  check(doi||pmid||pmcid||title)
  check(!doi||/^[a-z0-9().+:/_;-]+$/.test(doi)&&identifiers(doi).doi===doi&&!doi.includes('..'))
  check(!pmid||/^[1-9]\d{0,8}$/.test(pmid))
  check(!pmcid||/^PMC\d{1,10}$/.test(pmcid))
  check(!title||!doi&&!pmid&&!pmcid&&title.length>=5&&!/https?:\/\/|@|[<>]/i.test(title))
  return {doi,pmid,pmcid,title}
}
const xmlLimit=8500000
async function limitedBody(response,limit){
  const reader=response.body?.getReader()
  try{
    check(reader&&Number(response.headers.get('content-length')||0)<=limit)
    let total=0,s=''
    const decoder=new TextDecoder()
    for(;;){
      const part=await reader.read()
      if(part.done)break
      total+=part.value.byteLength
      check(total<=limit,'文献服务响应过大，已停止。')
      s+=decoder.decode(part.value,{stream:true})
    }
    return s+decoder.decode()
  }finally{await reader?.cancel().catch(()=>{})}
}
function pmcURL(query,limit=4){
  const u=new URL(epmc+'search')
  const {doi,pmid,pmcid,title}=query
  const q=doi?'DOI:"'+doi+'"':pmid?'EXT_ID:'+pmid+' AND SRC:MED':pmcid?'PMCID:'+pmcid:'TITLE:"'+title.replace(/["\\]/g,' ')+'"'
  u.search=new URLSearchParams({query:q,format:'json',pageSize:String(limit),resultType:'core'})
  return u
}
function crossrefURL({doi,title}){
  const url=new URL(cr+(doi?'/'+encodeURIComponent(doi):''))
  if(!doi)url.search=new URLSearchParams({'query.title':title,rows:'4',select:'DOI,title,author,container-title,short-container-title,issued,published-print,published-online,type,volume,issue,page,article-number,relation,update-to'})
  return url
}
function pubmedURL(pmid){
  const url=new URL(pm)
  url.search=new URLSearchParams({db:'pubmed',id:pmid,retmode:'json',tool:'dsh_manuscript_checker'})
  return url
}
export function makeLiteratureClient(request=globalThis.fetch,throttle=true){
  const next=new Map()
  async function get(url,signal,xml=false,limitMs=19000){
    signal.throwIfAborted()
    check(url.protocol==='https:'&&domains.has(url.hostname)&&!url.username&&!url.password&&!url.port)
    if(throttle){
      const after=Math.max(0,(next.get(url.hostname)||0)-Date.now())
      check(after<7000)
      next.set(url.hostname,Date.now()+after+intervals[url.hostname])
      if(after)await wait(after,signal)
    }
    const timed=AbortSignal.any([signal,AbortSignal.timeout(limitMs)])
    const response=await request(url,{method:'GET',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:timed,headers:{Accept:xml?'application/xml,text/xml':'application/json','User-Agent':'dsh-manuscript-checker/0.1.11 (user-initiated reference checks)'}})
    if(response.status===404){await response.body?.cancel();return xml?'':null}
    if(!response.ok){await response.body?.cancel();throw Error(response.status===429?'rate':'unavailable')}
    const body=await limitedBody(response,xml?xmlLimit:3200000)
    return xml?body:JSON.parse(body)
  }
  async function lookup(raw,signal){
    const q=checkedQuery(raw)
    const records=[],errors=[],sources=[]
    const query=async(name,url,convert)=>{
      sources.push(name)
      try{
        const result=await get(url,signal)
        if(result){
          if(result.error||result.errorlist||result.errCode||result.status==='failed')throw Error('invalid')
          const rows=convert(result)
          records.push(...rows)
        }
      }catch(e){
        signal.throwIfAborted()
        errors.push(name+(e.message==='rate'?' 请求频繁，稍后再试':e.name==='TimeoutError'?' 连接超时':' 暂不可用'))
      }
    }
    const tasks=[query('Europe PMC',pmcURL(q),europe)]
    if(q.doi||q.title)tasks.push(query('Crossref',crossrefURL(q),crossref))
    if(q.pmid)tasks.push(query('PubMed',pubmedURL(q.pmid),pubmed))
    await Promise.all(tasks)
    const hit=records.find(x=>x.database==='Europe PMC'&&sameId(x,q)&&!idConflict(x,q))
    // Only follow a persistent identifier returned by the public database for
    // an exact ID query. A title-based candidate requires a user selection.
    if(hit&&!q.title){
      if(!q.doi&&hit.doi&&/^[a-z0-9().+:/_;-]+$/.test(hit.doi))await query('Crossref',crossrefURL({doi:hit.doi}),crossref)
      if(!q.pmid&&hit.pmid)await query('PubMed',pubmedURL(hit.pmid),pubmed)
    }
    records.sort((a,b)=>['Europe PMC','PubMed','Crossref'].indexOf(a.database)-['Europe PMC','PubMed','Crossref'].indexOf(b.database))
    return {records,sources,errors}
  }
  async function readOpen(raw,signal){
    const q=checkedQuery(raw)
    check(q.pmcid)
    const candidates=europe(await get(pmcURL({pmcid:q.pmcid},1),signal,false,25000))
    const selected=candidates.find(r=>r.pmcid===q.pmcid&&r.open&&!idConflict(q,r))
    check(selected,'未确认开放获取资格，或编号有冲突。请用本人有权阅读的文件。')
    const url=new URL(epmc+q.pmcid+'/fullTextXML')
    // Only retry a timeout of an approved article body. Never retry an
    // explicit cancellation, an access denial, a rate limit or invalid XML.
    let xml,retried=false
    try{
      xml=await get(url,signal,true,33000)
    }catch(e){
      signal.throwIfAborted()
      if(e.name!=='TimeoutError'&&!['UND_ERR_CONNECT_TIMEOUT','UND_ERR_HEADERS_TIMEOUT','ETIMEDOUT'].includes(e.cause?.code))throw e
      retried=true
      if(throttle)await wait(1000,signal)
      xml=await get(url,signal,true,60000)
    }
    signal.throwIfAborted()
    check(xml,'未取得可核实的正文，请补充本地原文。')
    const article=readArticle(xml,selected)
    check(!idConflict(article,q))
    return {...article,retried,license:selected.license,pmcid:selected.pmcid,doi:selected.doi,pmid:selected.pmid,notice:selected.notice,retrievedAt:new Date().toISOString()}
  }
  return {lookup,readOpen}
}
