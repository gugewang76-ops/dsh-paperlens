import {fmt} from './model.js'

// A single field mapping for the evidence text, the on-screen tags and
// exported review items. Counts and dimensionless coefficients stay separate.
export function matchMetrics(m){
  const count=m.points||0
  const noun=m.method==='tiles'?'像素块':m.method==='spots'?'光点':m.compact?'取样点':'匹配点'
  const coefficient=Number.isFinite(m.correlation)?m.correlation.toFixed(4):'—'
  const countLabel=count?count+' 个'+noun:''
  const correlationLabel=(count?'局部相关':'缩略图相关')+' '+coefficient
  const details=m.method==='tiles'?
    '有 '+count+' 个分散的 9 × 9 像素块逐像素一致，局部灰度相关系数中位数为 '+coefficient+'。':m.method==='background'?
    '已排除明显亮点与暗点，在 '+count+' 个分散取样点核对微弱背景纹理，局部灰度相关系数中位数为 '+coefficient+'。请核对是否共用了背景或底图。':
    m.method==='spots'?'通过形状与纹理核对的光点有 '+count+' 个，局部灰度相关系数中位数为 '+coefficient+'。':count?
    (m.compact?'经二次验证的局部取样点':'通过几何与局部纹理验证的匹配点')+
      '有 '+count+' 个，局部灰度相关系数中位数为 '+coefficient+'。':
    '缩略图灰度相关系数为 '+coefficient+'。'
  return {countLabel,correlationLabel,details}
}
function originalDescription(m,scale){
  const transform=(m.mirror?'水平镜像后，':'')+'旋转约 '+Number(m.angle.toFixed(1))+'°，宽度缩放约 '+fmt(scale,3)+' 倍'
  const evidence=m.support==='filaments'?' 已单独比对细线之间的底纹。上述取样点中有 '+m.outerTiles+' 块位于拟合区外，各取样块互不重叠。':
    m.support==='regions'?' 先按颗粒的相对位置对齐，再用原图核对外围纹理。':
    m.support==='scales'?' 常规和精细尺度的线索相互印证，已用原图核对外围纹理。':
    ' 另在拟合窗口外核对了分散的纹理，请放大查看相邻结构。'
  return '从 A 到 B，'+transform+'。'+matchMetrics(m).details+(m.method==='fragment'?evidence:m.signalPoints?' 另有 '+m.signalPoints+' 个分散光点的位置和明暗变化彼此对应。':m.fineTexture?' 已复核边缘以外的细微纹理。':'')
}

export function describeMatch(m,scale){
  const basic=originalDescription(m,scale)
  if(!m||!['grains','lattice'].includes(m.support))return basic
  const kind=m.support==='lattice'?'已核对规则点阵之间的纹理。':'已核对颗粒间的纹理。'
  const count=Number.isInteger(m.outerTiles)&&m.outerTiles>0&&m.outerTiles<=m.points?
    '其中 '+m.outerTiles+' 个取样点位于拟合窗口及定位点邻域外，已计入总数。':''
  return basic.replace('另在拟合窗口外核对了分散的纹理，请放大查看相邻结构。','').trimEnd()+' '+kind+count
}
