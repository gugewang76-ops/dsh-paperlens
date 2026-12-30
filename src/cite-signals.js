// Local, conservative claim analysis. Anchors must describe the outcome, not
// just a shared research topic, statistical qualifier or number.
import {fold,key,tidy} from './cite-core.js'
const concepts=[
 ['纳入',/纳入|入组|招募|\b(?:include[ds]?|enroll?ed|recruited)\b/g],
 ['瘦体重',/瘦体重|去脂体重|去脂体质量|\blean (?:body )?mass\b|\bfat[- ]free mass\b/g],
 ['脂肪量',/脂肪量|体脂量|\b(?:body )?fat mass\b/g],
 ['体质指数',/体重指数|体质指数|\bbody mass index\b|\bbmi\b/g],
 ['糖化血红蛋白',/糖化血红蛋白|\b(?:glyc(?:osylated|ated) ha?emoglobin (?:a1c )?)?(?:hba1c|a1c)\b/g],
 ['步行',/步行|健步走|\bwalking\b/g],
 ['有氧训练',/有氧(?:训练|运动|锻炼)|\baerobic (?:exercise|training|group)\b/g],
 ['抗阻训练',/(?:抗阻|阻力)(?:训练|运动)|\bresistance (?:exercise|training|group)\b/g],
 ['联合训练',/(?:组合|联合|混合)(?:训练|锻炼)|\b(?:combined|combination) (?:exercise|training|group)\b/g],
 ['握力',/握力|\b(?:hand)?grip strength\b/g],
 ['肌力',/肌肉力量|肌力|\b(?:muscle|body) strength\b/g],
 ['血氧饱和度',/血氧饱和度|\boxygen saturation\b|\bspo2\b/g],
 ['肾功能',/肾功能|\b(?:renal|kidney) function\b/g],
 ['空腹血糖',/空腹(?:血浆)?血糖|\bfasting (?:blood |plasma )?glucose\b|\bfbg\b/g],
 ['腰围',/腰围|\bwaist circumference\b/g],
 ['睡眠质量',/睡眠质量|\bsleep quality\b/g],
 ['心血管',/心血管|\bcardiovascular\b/g],
 ['不良事件',/不良(?:事件|反应)|\badverse (?:events?|reactions?)\b/g],
 ['住院',/住院|\bhospitali[sz]ations?\b/g],
 ['生活质量',/生活质量|生命质量|\bquality of life\b/g],
 ['认知功能',/认知功能|\bcognitive function\b/g],
 ['胰岛素抵抗',/胰岛素抵抗|\binsulin resistance\b/g],
 ['荟萃分析',/荟萃分析|元分析|\bmeta[- ]analysis\b/g],
 ['随机试验',/随机(?:临床|对照)?试验|\brandomi[sz]ed (?:controlled |clinical )?trial\b|\brcts?\b/g],
 ['预印本',/预印本|\bpre-?prints?\b/g],
 ['存储库',/(?:仓库|存储库|储存库|存储平台)|\brepositor(?:y|ies)\b/g],
 ['关注评分',/(?:网络|在线|学术)?关注(?:度)?评分|\baltmetric (?:attention )?scores?\b/g],
 ['文献计量',/文献计量|\bbibliometrics?\b/g],
 ['死亡率',/死亡率|病死率|\bmortality(?: rate)?\b|\bdeath rates?\b/g],
 ['生存率',/生存率|存活率|\bsurvival rates?\b/g],['生存',/生存期|存活时间|\bsurvival(?: time)?\b/g],
 ['发病率',/发病率|\bincidence(?: rates?)?\b/g],['患病率',/患病率|\bprevalence\b/g],
 ['复发',/复发|\brecurrence\b|\brelapse\b/g],['风险',/风险|危险性|\brisks?\b/g],
 ['血糖',/血糖|\b(?:blood|plasma|serum) glucose\b|\bglyc(?:emic|aemic)\b/g],
 ['收缩压',/收缩压|\bsystolic (?:blood pressure|bp)\b|\bsbp\b/g],['舒张压',/舒张压|\bdiastolic (?:blood pressure|bp)\b|\bdbp\b/g],
 ['血压',/血压|\bblood pressure\b|\bbp\b/g],['血脂',/血脂|\bblood lipids?\b/g],['胆固醇',/胆固醇|\bcholesterol\b/g],
 ['体重',/体重|\b(?:body )?weight\b|\bbody mass\b/g],['体温',/体温|\bbody temperature\b/g],
 ['心率',/心率|\bheart rate\b/g],['炎症',/炎症|炎性|\binflammat(?:ion|ory)\b/g],
 ['疼痛',/疼痛|痛感|\bpain\b/g],['疲劳',/疲劳|\bfatigue\b/g],
 ['睡眠',/睡眠|\bsleep\b/g],['运动',/运动|锻炼|体力活动|\b(?:exercise|physical activity)\b/g],
 ['焦虑',/焦虑|\banxiety\b/g],['抑郁',/抑郁|\bdepression\b/g],['认知',/认知|\bcognition\b|\bcognitive\b/g],
 ['胰岛素',/胰岛素|\binsulin\b/g],['糖尿病',/糖尿病|\bdiabet(?:es|ic)\b/g],
 ['肥胖',/肥胖|\bobes(?:e|ity)\b/g],['吸烟',/吸烟|\bsmoking\b/g],
 ['肺癌',/肺癌|\blung cancer\b/g],['乳腺癌',/乳腺癌|\bbreast cancer\b/g],
 ['肿瘤',/肿瘤|癌症|\btumou?rs?\b|\bcancer\b/g],['体积',/体积|\bvolume\b/g],
 ['增殖',/增殖|\bproliferat(?:ion|e[ds]?|ing)\b/g],['细胞活力',/细胞活(?:力|性)|\bcell viability\b/g],
 ['凋亡',/凋亡|\bapoptosis\b|\bapoptotic\b/g],['迁移',/迁移|\bmigration\b/g],
 ['侵袭',/侵袭|\binvasion\b/g],['表达',/表达(?:量|水平)?|\bexpression(?: levels?)?\b/g],
 ['磷酸化',/磷酸化|\bphosphorylation\b/g],['含量',/浓度|含量|\bconcentrations?\b/g],
 ['活性',/活性|\bactivity\b/g],['蛋白',/蛋白(?:质)?|\bproteins?\b/g],
 ['准确率',/准确率|准确性|\baccuracy\b/g],['敏感性',/敏感性|灵敏度|\bsensitivity\b/g],['特异性',/特异性|\bspecificity\b/g],
 ['引用',/引文(?:数|率)?|引用(?:次?数|量|率)?|被引(?:次?数|量|率)?|\bcitations?(?: (?:rate|counts?|frequency))?\b/g],
 ['数据',/数据(?:集)?|\bdata(?:\s*sets?)?\b/g],['共享',/共享|分享|公开|\bshar(?:e[ds]?|ing)\b|\b(?:publicly )?available\b|\bavailability\b/g],
 ['科研',/研究(?:性)?|\bresearch\b/g],['微阵列',/微阵列|基因芯片|\bmicroarrays?\b/g],
 ['评分',/评分|得分|\bscores?\b/g],['效果',/有效性|疗效|\befficacy\b/g],['安慰剂',/安慰剂|\bplacebo\b/g],
 ['对照',/对照组?|(?:\bcontrol(?:s| group)?)\b/g],['治疗',/治疗组?|干预组?|\b(?:treatment|intervention|therapy)(?: group)?\b/g],
 ['剂量',/剂量|\bdoses?\b/g],['模型',/模型|\bmodels?\b/g],
 ['临床试验',/临床试验|\bclinical trials?\b/g],['文献',/文章|论文|文献|\b(?:papers?|publications?|articles?)\b/g]
]
const weak=new Set('荟萃分析 随机试验 科研 风险 表达 蛋白 含量 活性 模型 体积 剂量 治疗 对照 安慰剂 评分 文献 临床试验 效果 数据'.split(' '))
const enStop=new Set(('a an the this that these those from into over under since within about among than both each with without on of for in to and or as but while whereas however versus vs between by per at is was were be had are have has been being did do does can may might could should would must our their its we it who which where there they also all after before during very less more most fewer other across same such some no not nor non never neither found showed shows shown show reported report demonstrated demonstrate demonstrates observe observed observes suggested suggests suggest caused causes cause lead leads led due resulting resulted resulted results result effect effects effective improved improves improve improvement inhibiting inhibit inhibits inhibited associated association correlated correlation related relationship link linked statistically significant significantly difference differences change changed changes unchanged changing different differed increased increase increases increasing decrease decreased decreases decreasing decline decreased lower lowers lowered lowering higher elevated raising raise raised grew growing greater reduced reduces reduce reduction up down regulate upregulated downregulated upregulation downregulation attenuated indicate indicated indicates inducing induced promotes promoted promote strongly weakly positive negative positively negatively trend levels level high low total average mean median group groups population subjects participants adults patients humans human people mice mouse rats rat cells cell vitro vivo experiment baseline relative compared comparing compared following analysis analyses adjusted trial trials study studies case cases sample size significant randomized randomised cohort observational review previous prior patients men women children healthy long short including respectively values value approximately about nearly only directly proved prove confirms evidence data sustained additional general possible probability findings any difference et al eg ie days day weeks week months month years year hours hour times fold mg ml kg min ns age aged confidence interval ci or hr rr odds ratio hazard ratios risk beta').split(/\s+/))
const cnStop=/千克|毫克|微克|毫米汞柱|公斤|显著性?|明显|无统计学意义|统计学|未达到?|未见|无明显|没有|并未|并不|未能|不能|不影响|无关|有关|相关性?|关联|因果|导致|引起|诱导|促进|抑制|上调|下调|减少|增加|增多|增强|提高|上升|下降|降低|升高|更低|更高|高于|低于|改善|加重|减轻|差异|变化|影响|作用|提示|认为|证实|证明|发现|结果|显示|可能|趋势|观察到?|通过|相比|比较|对于|发生|分别|水平|数值|平均|中位|明显|部分|具有|呈现|持续|患者|人群|人体|小鼠|大鼠|细胞|体外|体内|健康|受试者|处理|实验组?|临床|试验|分析|样本|数量|时间|以下|以上|均可|有效|一些|来自|论文|作者|观察性|随机|成年|儿童|男性|女性|[和或了是的于在为与对有不无未但呈及均也可较能使将被比后前其中等至而并且着经由从通过向更地很该此性高低天月周年组时例值个则]|[^\p{Script=Han}]+/gu
const normalize=s=>normalizeFolded(fold(s))
const normalizeFolded=s=>s.replace(/[αβγδκ]/g,c=>({'α':'alpha','β':'beta','γ':'gamma','δ':'delta','κ':'kappa'})[c]).replace(/(tnf|il|nf|ifn|tgf|jak|stat|p|erk|bcl|akt)[-\s]+(?=\d|alpha|beta|gamma|kappa)/g,'$1').replace(/\binterleukin[\s-]*(\d+)/g,'il$1').replace(/白细胞介素[-\s]*(\d+)/g,'il$1')
export function glossary(input=''){
  const pairs=[]
  for(const line of String(input).split(/[\n；;]/).slice(0,60)){
    const aliases=[...new Set(line.split(/[=＝|]/).map(normalize).filter(x=>x.length>1&&x.length<=50))]
    if(aliases.length>1)pairs.push(aliases.slice(0,8))
  }
  return pairs
}
export const anchors=(input,pairs=[])=>anchorsFolded(fold(input),pairs)
export function anchorsFolded(input,pairs=[]){
  const terms=new Map()
  const add=(word,weight)=>{if(word&&terms.size<150)terms.set(word,Math.max(weight,terms.get(word)||0))}
  let s=normalizeFolded(input).replace(/\bpercentage points?\b|个?百分点/g,' ')
  for(const group of pairs){
    for(const term of group)if(s.includes(term)){
      const re=new RegExp((/^[a-z0-9]/.test(term)?'\\b':'')+term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+(/[a-z0-9]$/.test(term)?'\\b':''),'gu')
      s=s.replace(re,()=>{add(group[0],3);return ' '})
    }
  }
  s=s.replace(/(?:\b(?:drug|compound|agent|marker|biomarker|group|gene|protein|treatment|intervention|factor|cohort|score)(?!s\b)|(?:药物|化合物|指标|标志物|组别|基因|蛋白|因子|干预))[\s-]*([a-z]\d{0,3})(?![a-z0-9])|(?:^|[^a-z0-9])([a-z]\d{0,3})\s*(?=组|蛋白|药物|基因|指标|因子)/gu,(_,a,b)=>{add('标记'+(a||b).toUpperCase(),3);return ' '})
  for(const [label,re] of concepts)s=s.replace(re,()=>{add(label,weak.has(label)?.85:2.5);return ' '})
  // Quantities are compared separately with their measurement type.
  for(const [word] of s.matchAll(/[a-z][a-z0-9]*(?:[-/][a-z0-9]+)*/g)){
    if(enStop.has(word)||/^(?:p|n|x|s|g|mm|mmhg|ng|ug|um|mmol|dl|kda|i|h|d|u|l|hr|hrs|min|sec|ci|sd|se|log|km|cm|mg\/kg|mg\/dl)$/.test(word))continue
    if(word.length>=2&&/\d/.test(word))add(key(word),3.2)
    else if(word.length>2)add(word.replace(/(?<!s)s$/,''),1.35)
  }
  for(const term of s.split(cnStop)){
    if(term.length<2)continue
    if(term.length<=3)add(term,1.4)
    else for(let i=0;i<term.length-1;i++)add(term.slice(i,i+2),.85)
  }
  return terms
}
const roleRules=[
 ['mouse',/小鼠|\b(?:mice|mouse|murine)\b/],['rat',/大鼠|\brats?\b/],['animal',/动物(?:模型|实验|研究)|\banimal(?: models?| studies)?\b/],
 ['cell',/体外|细胞系|培养的?细胞|\bin vitro\b|\bcell (?:line|culture)s?\b|\bcultured cells?\b/],
 ['human',/人群|患者|受试者|人体|病人|志愿者|健康人|临床人群|\b(?:patient|participant|volunteer|individual|subject)s?\b|\badults\b|\bhuman[s]?\b(?!\s+cells?)/],
 ['children',/儿童|青少年|幼儿|\b(?:infants?|child(?:ren)?|p[ae]+diatric|adolescents?)\b/],['adult',/成年|成人|\badults?\b/],
 ['male',/男性|雄性|\b(?:men|males?)\b/],['female',/女性|雌性|\b(?:women|females?)\b/],
 ['obs',/观察性|回顾性|横断面|队列研究|病例对照|\b(?:observational|retrospective|cross-sectional|cohort study|case-control)\b/],
 ['rct',/随机(?:对照|分组|临床)|\brandomi[sz]ed\b|\brct\b/],['review',/综述|荟萃分析|元分析|\b(?:systematic review|meta-analysis|this review|literature review)\b/],
 ['adjusted',/经(?:过)?调整|调整后|校正后|\b(?:adjusted|after adjustment|multivaria(?:te|ble)|controlling for)\b/],['unadjusted',/未经?调整|校正前|\bunadjusted\b/]
]
export function roles(s){return roleRules.filter(([,re])=>re.test(s)).map(([name])=>name)}
function direction(s){
  s=s.replace(/\b(?:higher|lower|more|less)[- ](?:profile|income|class|dose|quality|level|bound|limit|tertile|quartile|decile|education|grade|case|left|right|limb|back|extremity|lung|abdomen|order|middle|middle-class|status|priority|rank|power)\b/g,' ')
  const up=/(?:上调|升高|高出|增高|增加|增多|提高|更高|高于|增大|上升|增强|促进(?!剂)|延长|富集|激活(?!剂)|加重|增殖加快|正向?相关|正向?关联)|\b(?:increas\w*|rose|rise[sn]?|higher|elevat\w*|enhanc(?:e[sd]?|ing|ement)|augment\w*|up-?regulat\w*|rais\w*|grew|greater|more|promot(?:e[sd]?|ing|ion)|longer|prolong\w*|activat(?:e[sd]?|ing|ion)|positive(?:ly)? (?:correlat|associat)\w*)\b/
  const down=/(?:下调|降低|低了|下降|减少|减低|低于|更低|减弱|减轻|减小|抑制(?!剂)|缩短|负向?相关|负向?关联|逆相关)|\b(?:decreas\w*|lower\w*|declin\w*|reduc\w*|attenuat\w*|diminish\w*|less|fewer|shorter|fell|prevent\w*|suppress(?:es|ed|ing|ion)?|inhibit(?:s|ed|ing|ion)?|down-?regulat\w*|negative(?:ly)? (?:correlat|associat)\w*|inversely (?:correlat|associat)\w*)\b/
  const same=/(?:无(?:明显|显著|任何)?(?:变化|差异|相关|关联|作用|影响|效果|改变)|未(?:发生|见|发现|观察到)?(?:显著|明显)?(?:变化|改变|差异|相关|关联)|不(?:变|相关|影响)|无关|未改变|没有(?:发现)?(?:明显|显著|任何)?(?:变化|差异|关联|相关|影响|效果))|\b(?:no(?: significant| statistically significant| detectable| meaningful)? (?:association|change|difference|effect|correlation|relationship|improvement|benefit)s?|unchanged|not (?:significantly )?(?:associated|correlated)|did not (?:differ|change|affect)|unrelated|not different|similar (?:between|to))\b/
  const u=up.test(s),d=down.test(s)
  if(u&&d)return 'mixed'
  if(same.test(s))return u||d?'mixed':'same'
  if(u||d)return u?'up':'down'
  if(/改善|好转|\bimprov\w*/.test(s))return 'better'
  if(/恶化|\bworsen\w*/.test(s))return 'worse'
  return ''
}
export const predicatesOf=input=>predicatesFolded(fold(input))
export function predicatesFolded(s){
  const sign=direction(s),neg=/(?:未(?:能|见|发现|显示|引起|导致|观察到|发生)?|没有|不能|无|并非|不(?:能)?)(?:任何|明显|显著|明显地|统计学显著的|证据表明)?(?:使|让)?[^，。；,;]{0,8}(?:增加|上升|升高|提高|促进|降低|减少|抑制|下降|改善|延长|缩短|增强|引起|导致|改变|相关|关联)|\b(?:not|no|never|fail(?:s|ed)? to|lack(?:ed|s)?(?: of)?|without|couldn['’]t|didn['’]t|doesn['’]t)\s+(?!(?:only|just|significant(?:ly)?\s+(?:but|whereas))\b)(?:[\w-]+ ){0,3}(?:increas|decreas|improv|reduc|promot|activat|elevat|lowe|high|upregulat|downregulat|suppress|inhibit|associat|correlat|affect|prevent|caus|enhanc|longer|shorter)/.test(s)
  const ns=/无(?:统计学|统计|显著性|显著)意义|未(?:达(?:到)?|见|发现|呈)?(?:统计学)?显著|(?:无|没有|不|未|并非)(?:统计学)?显著|差异无统计|无统计学差异|未达统计学|\b(?:not (?:statistically )?significant(?:ly)?|non[- ]?significant|no (?:statistically )?significant|insignificant|did not reach (?:statistical )?significance|n\.?s\.)\b/.test(s)
  const sig=ns?'ns':/(?:显著|有统计学意义|具有统计学意义)|\b(?:statistically significant|significant(?:ly)?|reached significance)\b/.test(s)?'sig':''
  const assoc=/相关|有关|关联|伴随|联系|无关|\b(?:associat\w*|correlat\w*|relationship|linked|unrelated to|unassociated with|links?)\b/.test(s)
  const causal=/(?:导致|造成|引起|诱发|诱导|直接使|因果关系|驱动|决定了|通过.+?调控)|\b(?:caus(?:al(?:ly|ity)?|ation|e[sd]?|ing)|leads? to|led to|drives?|drove|results? in|resulted in|induc(?:e[sd]?|ing)|prevents?|directly|responsible for|due to)\b/.test(s)
  const tentative=/可能|提示|或许|推测|尚需|趋势|倾向|尚不|有待|尚未|无法确定|\b(?:may|might|could|possibly|suggests?|suggested|appears?|likely|potentially|hypothesi[sz]e\w*|speculat\w*|tend(?:ed|s)? to|trend|remains? unclear|uncertain)\b/.test(s)
  const background=/已有研究|前人|据报道|既往|有报道|他人|文献报道|\b(?:previous(?:ly)?|earlier|prior|reported by|et al\.?|other studies|has been reported|was reported to)\b/.test(s)
  const rejectCause=/不能(?:推断|确定|证明|说明)因果|并非因果|未能证明因果|不代表因果|\b(?:cannot|can not|does not|did not|unable to|no)\b[^.;]{0,45}\bcaus/.test(s)
  const strongNull=/完全无效|没有任何|毫无|绝无|完全没有|完全一致|等效|无效|不影响|没有影响|无影响|无差异|无变化|无关|无相关|\b(?:ineffective|identical|equivalent|does not affect|no (?:change|difference|effect|association|influence))\b/.test(s)
  const assertive=/证明|证实|确定|必然|一定|肯定|所有|完全|\b(?:prove[ds]?|confirmed|definitively|always|every|all|completely|certainly)\b/.test(s)
  return {sign,neg,sig,assoc,causal,tentative,background,rejectCause,strongNull,assertive,roles:roles(s)}
}
