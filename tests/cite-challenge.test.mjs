import {test} from 'node:test'
import assert from 'node:assert/strict'
import {makeSource,createIndex,evaluate} from '../src/cite-search.js'
const traps=[
 [
  "causal-transitive",
  "Treatment A decreased glucose in adults",
  "Lower glucose was associated with treatment A in adults."
 ],
 [
  "causal-transitive-cn",
  "运动降低了患病率",
  "Physical activity was associated with decreased prevalence."
 ],
 [
  "endpoint lost",
  "Drug A reduced pain scores",
  "Drug A reduced anxiety scores."
 ],
 [
  "treatment switched",
  "Treatment A decreased blood pressure by 20%",
  "Treatment B decreased blood pressure by 20%. Treatment A had no effect on blood pressure."
 ],
 [
  "intervention in heading",
  "In patients, blood pressure decreased",
  "Abstract\nIn patients, blood pressure decreased.\nResults\nNo significant change in blood pressure was detected in patients."
 ],
 [
  "treatment negation with CI",
  "There was no change in body weight",
  "Body weight decreased by 10%, although the confidence interval included zero."
 ],
 [
  "change after time",
  "Sleep scores increased after 4 weeks",
  "Sleep scores decreased at week 4 and increased after 8 weeks."
 ],
 [
  "distinct test groups",
  "Serum IL-6 expression increased in the control group",
  "Serum IL-6 expression increased only in the treatment group."
 ],
 [
  "risk vs relative",
  "Smoking increased risk of diabetes by 2%",
  "Smoking increased the absolute risk of diabetes by 2 percentage points."
 ],
 [
  "marked unsupported",
  "Blood pressure fell significantly in children",
  "Blood pressure fell significantly in adults."
 ],
 [
  "different species",
  "Exercise increased glucose in humans",
  "Exercise increased glucose in murine models."
 ],
 [
  "subgroup conditioning",
  "Body weight increased in men and women",
  "Body weight increased only in men."
 ],
 [
  "drug order",
  "Compound A inhibited protein B",
  "Protein B inhibited compound A."
 ],
 [
  "two outcomes",
  "Drug B decreased pain",
  "Drug A decreased pain, but drug B increased pain."
 ],
 [
  "IL confusions",
  "IL-6 expression increased",
  "IL-16 expression increased."
 ],
 [
  "lab marker",
  "Plasma IL-6 increased",
  "Serum IL-6 increased."
 ],
 [
  "ratio accuracy",
  "Anxiety improved by 40% more than placebo",
  "Anxiety improved by 40% from baseline."
 ],
 [
  "more definite",
  "Drug A always decreased blood pressure",
  "Drug A decreased blood pressure in some patients."
 ],
 [
  "future vs existing",
  "Drug A reduced pain",
  "We aim to test whether drug A reduces pain."
 ],
 [
  "question vs statement",
  "Drug A reduced pain",
  "Does Drug A reduce pain?"
 ],
 [
  "hypothesis vs evidence",
  "Drug A reduced pain",
  "We hypothesized that Drug A reduced pain."
 ],
 [
  "risk negation",
  "Sleep increased the risk of diabetes",
  "Sleep was not associated with increased risk of diabetes."
 ],
 [
  "significant explanation",
  "Insulin significantly decreased blood glucose",
  "Insulin did not significantly decrease blood glucose."
 ],
 [
  "negated evidence",
  "Drug A reduced pain",
  "There is insufficient evidence that drug A reduced pain."
 ],
 [
  "non-significant",
  "Treatment decreased mortality",
  "Treatment did not significantly decrease mortality."
 ],
 [
  "within-group",
  "Treatment lowered blood pressure compared with placebo",
  "Treatment lowered blood pressure compared with baseline."
 ],
 [
  "over-eager population",
  "Drug A decreased weight",
  "Drug A decreased weight only in mice."
 ],
 [
  "clinical translation",
  "Drug A significantly increased human survival",
  "Drug A significantly increased survival in cell culture."
 ],
 [
  "post intervention",
  "Sleep improved after treatment",
  "Sleep improved before treatment."
 ],
 [
  "withdrawal decline",
  "Drug A reduced pain",
  "Pain decreased after stopping Drug A."
 ],
 [
  "historical review",
  "Drug A reduced pain",
  "Introduction\nDrug A reduced pain in an earlier study."
 ],
 [
  "author denial",
  "Drug A reduced pain",
  "We found no evidence that Drug A reduced pain."
 ],
 [
  "grant proposal",
  "Exercise improves sleep",
  "We will examine whether exercise improves sleep."
 ],
 [
  "reversed trial group",
  "A组血压显著高于B组",
  "B组血压显著高于A组。"
 ],
 [
  "significant negative correlation",
  "IL-6与疼痛呈正相关",
  "IL-6 was inversely correlated with pain."
 ],
 [
  "old article citation",
  "Physical activity improved sleep",
  "The citation reads “Physical activity improved sleep”, but this result was not reproduced."
 ],
 [
  "not elevated",
  "IL-6 was elevated",
  "We cannot conclude that IL-6 was elevated."
 ],
 [
  "not confirmed",
  "Exercise improved sleep",
  "We were unable to establish that exercise improved sleep."
 ],
 [
  "causal treatment",
  "Treatment lowered blood pressure",
  "Treatment was associated with lower blood pressure."
 ],
 [
  "different p adjusted",
  "Drug A reduced sleep scores after adjustment",
  "Drug A reduced sleep scores in unadjusted analysis."
 ],
 [
  "abstract causal",
  "Exercise improved sleep",
  "We examined whether exercise improved sleep."
 ],
 [
  "opposite group",
  "药物A在治疗组显著增加IL-6",
  "药物A仅在对照组显著增加IL-6。"
 ],
 [
  "30-day different endpoints",
  "Drug A decreased 30-day mortality",
  "Drug A decreased 90-day mortality."
 ],
 [
  "conclusion reversed",
  "Neither treatment reduced blood pressure",
  "Both treatments reduced blood pressure."
 ],
 [
  "above subgroup",
  "Exercise increased glucose in all patients",
  "Exercise increased glucose only in men."
 ],
 [
  "warranted direction",
  "Exercise decreased body weight relative to placebo",
  "Exercise decreased body weight, with no difference from placebo."
 ]
]
for(const [caseName,claim,body] of traps)test('challenge | '+caseName,()=>{
 const result=evaluate(claim,createIndex(makeSource(body,{scope:'full'})))
 assert.notEqual(result.code,'support',caseName+' '+result.reasons.join(' / '))
})
