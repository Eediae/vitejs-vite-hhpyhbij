import { useState, useEffect, useCallback, useRef } from "react";

/* ═══════════════════════════════════════════════════════════════
   SAFESTEP — Comprehensive Fall Prevention Platform
   Features: Dashboard · Assessment · Trajectory · Drug Interaction
            Handover · Tasks · Referrals · Patient Education
            Ward Analytics · Incident Log · Audit Trail
            Seasonal Alerts · Reassessment Scheduler
═══════════════════════════════════════════════════════════════ */

// ── Fonts ──────────────────────────────────────────────────────
const FONT = "https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700;800&family=Lora:ital,wght@0,500;0,600;0,700;1,500&display=swap";

// ── Theme ──────────────────────────────────────────────────────
const C = {
  bg: "#0f1623", panel: "#161d2e", card: "#1c2540",
  border: "#2a3350", borderLight: "#333f60",
  text: "#e8edf8", muted: "#6b7fa8", dim: "#3d4f70",
  accent: "#4f8ef7", accentDim: "#1a3060",
  low: "#22d3a0", lowDim: "#0a2e26",
  mod: "#f5a623", modDim: "#2e2008",
  high: "#f7604f", highDim: "#2e0e0a",
  crit: "#c471f5", critDim: "#200a2e",
  tug: "#4f8ef7",
};

// ── Risk helpers ───────────────────────────────────────────────
function getRisk(score, max) {
  const p = max > 0 ? score / max : 0;
  if (p < 0.25) return { label:"Low", color:C.low, dim:C.lowDim, tier:0 };
  if (p < 0.5) return { label:"Moderate", color:C.mod, dim:C.modDim, tier:1 };
  if (p < 0.75) return { label:"High", color:C.high, dim:C.highDim, tier:2 };
  return { label:"Critical", color:C.crit, dim:C.critDim, tier:3 };
}

// ── Domain definitions (condensed for space) ──────────────────
const DOMAINS = [
  { id:"mobility", label:"Mobility & Gait", icon:"🚶", color:"#4f8ef7",
    subs:[
      { id:"walkingAid", label:"Walking Aid Use", opts:["No aid","Occasional aid","Daily cane/stick","Walker/frame","Wheelchair/bedbound"] },
      { id:"gaitStability", label:"Gait Stability", opts:["Smooth gait","Mildly reduced","Shuffling/wide-base","Unsteady/near-misses","Cannot walk safely"] },
      { id:"muscleStrength", label:"Lower Limb Strength", opts:["Full strength","Mild weakness","Moderate weakness","Difficulty rising","Cannot bear weight"] },
      { id:"chairRise", label:"Chair Rise (TUG)", opts:["TUG <12s easy","TUG 12-20s some effort","TUG 20-30s needs arms","TUG >30s very difficult","Cannot complete TUG"] },
      { id:"physActivity", label:"Physical Activity", opts:["Active 150+ min/wk","Moderately active","Light activity only","Mostly sedentary","Largely immobile"] },
    ],
    recs:{2:["Gait analysis referral","Review walking aid fit"],3:["Urgent physio referral","Consider hip protectors"],4:["MDT mobility review","Supervised transfers only"]}
  },
  { id:"vision", label:"Vision & Eyes", icon:"👁️", color:"#22d3a0",
    subs:[
      { id:"visualAcuity", label:"Visual Acuity", opts:["Normal/corrected","Mild reduction","Moderate despite correction","Significant impairment","Severely impaired/blind"] },
      { id:"eyeConditions", label:"Eye Conditions", opts:["None","Mild/managed","Cataracts/early glaucoma","Active glaucoma/AMD","Bilateral severe conditions"] },
      { id:"spectacleUse", label:"Spectacle Compliance", opts:["Consistent use","Occasional lapses","Outdated prescription","Varifocals on stairs","Refuses/unable to use"] },
      { id:"depthPerception", label:"Depth Perception", opts:["Normal","Mild difficulty","Moderate avoidance","Marked difficulty","Cannot judge steps"] },
      { id:"nightVision", label:"Night Vision", opts:["No difficulty","Slight hesitancy","Avoids moving at night","Cannot navigate safely","Functionally blind in dim light"] },
    ],
    recs:{2:["Optometry review within 3 months"],3:["Urgent ophthalmology referral","Increase home lighting"],4:["Priority surgery assessment","Contrast strips all steps"]}
  },
  { id:"medication", label:"Polypharmacy", icon:"💊", color:"#f5a623",
    subs:[
      { id:"medCount", label:"Medication Count", opts:["0-1 meds","2-3 meds","4-5 (polypharmacy)","6-9 (significant)","10+ (hyper-polypharmacy)"] },
      { id:"psychotropics", label:"CNS/Psychotropic Agents", opts:["None","Low-dose SSRI","SSRI + anxiolytic","Benzodiazepine/opioid/hypnotic","Multiple CNS agents"] },
      { id:"antihypertensives", label:"BP/Cardiac Medications", opts:["None/single agent","Single no symptoms","Multiple antihypertensives","Diuretics + dizziness","Documented orthostatic OH"] },
      { id:"anticoagulants", label:"Anticoagulants", opts:["None","Antiplatelet only","DOAC","Warfarin monitored","Warfarin unstable INR"] },
      { id:"hypoglycaemics", label:"Hypoglycaemic Agents", opts:["None","Metformin only","Sulphonylurea","Insulin well-controlled","Insulin frequent hypos"] },
      { id:"medCompliance", label:"Compliance & Understanding", opts:["Fully compliant","Occasional missed dose","Frequent errors","Cannot self-manage","Non-compliant/refuses"] },
    ],
    recs:{2:["Pharmacist MUR","Check interactions"],3:["Deprescribing review","Orthostatic BP monitoring"],4:["Urgent pharmacology review","STOPP criteria screening"]}
  },
  { id:"footHealth", label:"Foot Health", icon:"🦶", color:"#f7604f",
    subs:[
      { id:"footDeformity", label:"Foot Deformities", opts:["None","Mild asymptomatic","Moderate affecting gait","Severe with pain","Charcot/bilateral severe"] },
      { id:"footSkin", label:"Skin & Nail Integrity", opts:["Healthy","Mild calluses","Significant calluses/corns","Painful corns/ingrown nails","Active ulceration"] },
      { id:"footSensation", label:"Sensation/Neuropathy", opts:["Normal","Slightly reduced","Moderate neuropathy","Significant neuropathy","Absent sensation"] },
      { id:"footwearType", label:"Footwear Appropriateness", opts:["Well-fitting non-slip","Mostly appropriate","Loose slippers indoors","Ill-fitting/high-heeled","Barefoot/socks on smooth floors"] },
      { id:"footPain", label:"Foot/Ankle Pain", opts:["None","Mild not affecting gait","Moderate altering gait","Significant avoidance","Unable to weight-bear"] },
    ],
    recs:{2:["Podiatry referral","Advise non-slip soles"],3:["Urgent podiatry review","Eliminate high-risk footwear"],4:["Priority podiatry","Daily foot inspection","No barefoot walking"]}
  },
  { id:"cognition", label:"Cognition & Mental Health", icon:"🧠", color:"#c471f5",
    subs:[
      { id:"cognitiveStatus", label:"Cognitive Function (MMSE)", opts:["Normal ≥27","Mild impairment 24-26","Mild-moderate 18-23","Moderate-severe 10-17","Severe <10"] },
      { id:"delirium", label:"Delirium Risk", opts:["None","Occasional mild confusion","Fluctuating/possible delirium","Confirmed acute delirium","Severe agitated delirium"] },
      { id:"depression", label:"Depression (GDS)", opts:["None","Mild low mood","Moderate GDS 6-10","Significant affecting function","Severe/suicidal ideation"] },
      { id:"anxiety", label:"Anxiety/Fear of Falling", opts:["Confident","Mild anxiety","Moderate fear","Marked restriction","Housebound through fear"] },
      { id:"impulsivity", label:"Safety Awareness", opts:["Fully aware","Occasionally overestimates","Frequently attempts unsafe acts","Poor insight","No safety awareness"] },
    ],
    recs:{2:["Formal cognitive assessment","Carer education"],3:["Memory clinic referral","Supervision plan","Bed sensor alarm"],4:["1:1 care when mobile","Wandering risk assessment"]}
  },
  { id:"environment", label:"Environment & Hazards", icon:"🏠", color:"#22d3a0",
    subs:[
      { id:"lighting", label:"Lighting Adequacy", opts:["Good throughout","Minor poor areas","Several poorly lit","Dark corridors/stairs","Very poor overall"] },
      { id:"tripHazards", label:"Trip Hazards", opts:["None","Minor 1-2 items","Several loose rugs/wires","Multiple significant","Extreme clutter/hoarding"] },
      { id:"bathroomSafety", label:"Bathroom Safety", opts:["Grab rails + non-slip mat","Mostly safe minor gap","No grab rails/slippery","Unsafe significant risk","Cannot use safely with equipment"] },
      { id:"stairSafety", label:"Stairs & Steps", opts:["Bilateral rails safe","One handrail","Struggles no rails","Significant fall risk","Cannot use stairs"] },
      { id:"callSystem", label:"Emergency Call System", opts:["Pendant worn/tested","Available not always worn","Phone only","Relies on shouting","None + lives alone"] },
    ],
    recs:{2:["OT environmental checklist","Night lights installed"],3:["OT home visit urgently","Remove all trip hazards"],4:["Full home adaptation assessment","Telecare installation urgent"]}
  },
  { id:"balance", label:"Balance & Vestibular", icon:"⚖️", color:"#4f8ef7",
    subs:[
      { id:"orthostaticBP", label:"Orthostatic Hypotension", opts:["No drop","Mild drop no symptoms","Drop ≥20mmHg occasional","Symptomatic every stand","Severe near-syncope"] },
      { id:"dizziness", label:"Dizziness/Vertigo", opts:["None","Occasional mild","Intermittent affecting activity","Frequent vertigo","Constant cannot function"] },
      { id:"staticBalance", label:"Static Balance", opts:["Steady unsupported","Mild sway","Needs support to stand","Cannot stand still","Cannot stand unsupported"] },
      { id:"dynamicBalance", label:"Dynamic Balance", opts:["Confident turning","Slightly cautious","Notable wide turns","Unsteady high near-miss","Cannot turn safely"] },
      { id:"syncope", label:"Syncope Risk", opts:["No history","One investigated episode","Recurrent under investigation","Frequent activity restrictions","High-risk active episodes"] },
    ],
    recs:{2:["Lying/standing BP check","Vestibular physio if indicated"],3:["Orthostatic management","Balance training programme"],4:["Urgent cardiology referral","Supervised positional changes only"]}
  },
  { id:"fallHistory", label:"Fall History & Bone Health", icon:"📋", color:"#f7604f",
    subs:[
      { id:"fallFrequency", label:"Fall Frequency (12mo)", opts:["No falls","1 fall no injury","2-3 falls","4-5 falls","6+ falls/'faller' status"] },
      { id:"injurySeverity", label:"Injury from Falls", opts:["No injury","Minor bruising","Soft tissue requiring treatment","Fracture (wrist/vertebral)","Hip fracture/serious head injury"] },
      { id:"boneHealth", label:"Bone Health/Osteoporosis", opts:["Normal density (recent DEXA)","Osteopenia T-score -1 to -2.5","Osteoporosis T-score <-2.5","On treatment compliance uncertain","Severe with vertebral fractures"] },
      { id:"longLie", label:"'Long Lie' Risk", opts:["Always gets up independently","Gets up with difficulty","Sometimes cannot get up","Frequently found on floor","Found after long lie >1hr"] },
      { id:"fearFalling", label:"Fear of Falling", opts:["Confident no fear","Mild caution","Moderate avoids some activities","Significant restriction","Housebound/bedbound through fear"] },
    ],
    recs:{2:["Full falls history documented","Community falls programme referral"],3:["MDT falls review","Post-fall protocol","DEXA scan"],4:["Immediate care plan","Orthopaedic assessment","Hip protectors"]}
  },
  { id:"healthConditions", label:"Systemic Health", icon:"🩺", color:"#c471f5",
    subs:[
      { id:"cardiovascular", label:"Cardiovascular Disease", opts:["None","Well-controlled hypertension","AF/HF stable","Symptomatic HF/arrhythmia","Severe haemodynamic effects"] },
      { id:"neurological", label:"Neurological Conditions", opts:["None","Mild peripheral neuropathy","Parkinson's mild managed","Parkinson's moderate/post-stroke","Severe impairment"] },
      { id:"musculoskeletal", label:"Musculoskeletal/Arthritis", opts:["None","Mild well-managed","Moderate affecting gait","Severe joint pain/replacement","Multiple joints severely limiting"] },
      { id:"diabetes", label:"Diabetes & Complications", opts:["None","Well-controlled diet/metformin","Type 2 no complications","Diabetes with neuropathy/retinopathy","Poorly controlled multiple complications"] },
      { id:"continence", label:"Continence/Urgency", opts:["Full continence","Mild stress incontinence","Urge incontinence rushes","Frequent urgency rushed mobilisation","Nocturia multiple night trips"] },
      { id:"nutrition", label:"Nutrition & Hydration", opts:["Well-nourished/hydrated","Mildly reduced appetite","MUST score 1 risk","Malnutrition MUST 2+","Severe malnutrition/dehydration"] },
    ],
    recs:{2:["Specialist follow-up confirmed","Medication review"],3:["Urgent specialist referral","MDT review"],4:["Priority intervention","Full care needs assessment"]}
  },
];

const MAX_SCORE = DOMAINS.reduce((s,d) => s + d.subs.length * 4, 0);

function domainMax(d) { return d.subs.length * 4; }
function domainScore(d, scores) { return d.subs.reduce((s,i) => s + (scores[i.id]||0), 0); }
function totalScore(scores) { return DOMAINS.reduce((s,d) => s + domainScore(d, scores), 0); }
function emptyScores() {
  const s = {};
  DOMAINS.forEach(d => d.subs.forEach(i => { s[i.id] = 0; }));
  return s;
}

// ── High-risk medication database ─────────────────────────────
const HIGH_RISK_MEDS = [
  { name:"Warfarin", category:"Anticoagulant", risk:"Bleed risk on fall", score:3 },
  { name:"Apixaban", category:"Anticoagulant", risk:"Bleed risk on fall", score:2 },
  { name:"Rivaroxaban", category:"Anticoagulant", risk:"Bleed risk on fall", score:2 },
  { name:"Edoxaban", category:"Anticoagulant", risk:"Bleed risk on fall", score:2 },
  { name:"Diazepam", category:"Benzodiazepine", risk:"Sedation, muscle relaxation", score:4 },
  { name:"Lorazepam", category:"Benzodiazepine", risk:"Sedation, muscle relaxation", score:4 },
  { name:"Clonazepam", category:"Benzodiazepine", risk:"Sedation, muscle relaxation", score:4 },
  { name:"Zopiclone", category:"Hypnotic", risk:"Next-day sedation, ataxia", score:4 },
  { name:"Zolpidem", category:"Hypnotic", risk:"Next-day sedation, ataxia", score:4 },
  { name:"Tramadol", category:"Opioid", risk:"Sedation, dizziness", score:3 },
  { name:"Morphine", category:"Opioid", risk:"Sedation, hypotension", score:4 },
  { name:"Oxycodone", category:"Opioid", risk:"Sedation, hypotension", score:4 },
  { name:"Codeine", category:"Opioid", risk:"Sedation", score:2 },
  { name:"Quetiapine", category:"Antipsychotic", risk:"Sedation, orthostatic hypotension", score:4 },
  { name:"Haloperidol", category:"Antipsychotic", risk:"Extrapyramidal, sedation", score:3 },
  { name:"Risperidone", category:"Antipsychotic", risk:"Orthostatic hypotension", score:3 },
  { name:"Furosemide", category:"Loop Diuretic", risk:"Dehydration, electrolyte imbalance", score:3 },
  { name:"Bumetanide", category:"Loop Diuretic", risk:"Dehydration, electrolyte imbalance", score:3 },
  { name:"Amlodipine", category:"Calcium Channel Blocker", risk:"Peripheral oedema, hypotension", score:2 },
  { name:"Lisinopril", category:"ACE Inhibitor", risk:"Orthostatic hypotension", score:2 },
  { name:"Ramipril", category:"ACE Inhibitor", risk:"Orthostatic hypotension", score:2 },
  { name:"Metoprolol", category:"Beta Blocker", risk:"Bradycardia, fatigue", score:2 },
  { name:"Bisoprolol", category:"Beta Blocker", risk:"Bradycardia, fatigue", score:2 },
  { name:"Donepezil", category:"Acetylcholinesterase Inhibitor", risk:"Syncope, bradycardia", score:3 },
  { name:"Amitriptyline", category:"TCA", risk:"Anticholinergic, orthostatic hypotension", score:4 },
  { name:"Gabapentin", category:"Anticonvulsant", risk:"Sedation, dizziness, ataxia", score:3 },
  { name:"Pregabalin", category:"Anticonvulsant", risk:"Sedation, dizziness, ataxia", score:3 },
  { name:"Insulin", category:"Insulin", risk:"Hypoglycaemia causing falls", score:3 },
  { name:"Glibenclamide", category:"Sulphonylurea", risk:"Hypoglycaemia", score:3 },
];

function analyseMeds(meds) {
  const found = [];
  meds.forEach(m => {
    const match = HIGH_RISK_MEDS.find(h => m.toLowerCase().includes(h.name.toLowerCase()));
    if (match) found.push({ med: m, ...match });
  });
  const burden = found.reduce((s, f) => s + f.score, 0);
  const level = burden === 0 ? "Low" : burden <= 4 ? "Moderate" : burden <= 8 ? "High" : "Critical";
  return { found, burden, level };
}

// ── Sample patients with history ──────────────────────────────
function makeHistory(base, variance, months) {
  const h = [];
  let s = base + variance * 2;
  for (let i = months; i >= 0; i--) {
    const d = new Date(); d.setMonth(d.getMonth() - i);
    s = Math.max(0, Math.min(MAX_SCORE, s + (Math.random() - 0.5) * variance * 2));
    h.push({ date: d.toISOString().slice(0,10), score: Math.round(s) });
  }
  return h;
}

const SAMPLE_PATIENTS = [
  {
    id:1, name:"Margaret Thompson", age:82, ward:"Geriatrics A", room:"204",
    clinician:"Dr. A. Clarke", lastAssessed:"2026-04-10",
    medications:["Warfarin","Lisinopril","Furosemide","Metoprolol","Diazepam"],
    conditions:["Osteoporosis","Hypertension","Heart Failure","Mild Dementia"],
    notes:"Previous fall Jan 2026. Walking frame. Night wandering noted.",
    fallHistory:2, fallIncidents:[
      { date:"2026-01-14", time:"02:30", location:"Bedroom", cause:"Night-time nocturia", injury:"Bruised hip", actioned:true },
      { date:"2025-09-03", time:"11:00", location:"Bathroom", cause:"Wet floor/no grab rail", injury:"Minor lacerations", actioned:true },
    ],
    scores:{ walkingAid:3,gaitStability:3,muscleStrength:2,chairRise:3,physActivity:3, visualAcuity:1,eyeConditions:1,spectacleUse:2,depthPerception:1,nightVision:2, medCount:2,psychotropics:3,antihypertensives:2,anticoagulants:3,hypoglycaemics:0,medCompliance:2, footDeformity:1,footSkin:1,footSensation:1,footwearType:2,footPain:1, cognitiveStatus:2,delirium:1,depression:1,anxiety:2,impulsivity:2, lighting:2,tripHazards:2,bathroomSafety:2,stairSafety:2,callSystem:1, orthostaticBP:1,dizziness:1,staticBalance:3,dynamicBalance:3,syncope:0, fallFrequency:2,injurySeverity:2,boneHealth:3,longLie:2,fearFalling:2, cardiovascular:2,neurological:0,musculoskeletal:1,diabetes:0,continence:2,nutrition:1 },
    scoreHistory: makeHistory(62, 8, 8),
    tasks:[ { id:1,text:"Physiotherapy referral — gait & balance",assignee:"Dr. Clarke",due:"2026-04-18",done:false,priority:"high" }, { id:2,text:"OT bathroom assessment",assignee:"S. Patel (OT)",due:"2026-04-20",done:false,priority:"high" }, { id:3,text:"Pharmacist medication review",assignee:"T. Nguyen (Pharm)",due:"2026-04-25",done:true,priority:"mod" } ],
  },
  {
    id:2, name:"Robert Kensington", age:74, ward:"Geriatrics B", room:"118",
    clinician:"Dr. A. Clarke", lastAssessed:"2026-04-11",
    medications:["Atorvastatin","Metformin","Amlodipine"],
    conditions:["Type 2 Diabetes","Hypertension","Peripheral Neuropathy"],
    notes:"Occasional dizziness on standing. Wears bifocals.",
    fallHistory:0, fallIncidents:[],
    scores:{ walkingAid:0,gaitStability:1,muscleStrength:1,chairRise:1,physActivity:2, visualAcuity:1,eyeConditions:0,spectacleUse:2,depthPerception:2,nightVision:1, medCount:1,psychotropics:0,antihypertensives:1,anticoagulants:0,hypoglycaemics:1,medCompliance:1, footDeformity:1,footSkin:1,footSensation:2,footwearType:1,footPain:1, cognitiveStatus:0,delirium:0,depression:1,anxiety:1,impulsivity:0, lighting:1,tripHazards:1,bathroomSafety:1,stairSafety:1,callSystem:1, orthostaticBP:2,dizziness:2,staticBalance:1,dynamicBalance:1,syncope:0, fallFrequency:0,injurySeverity:0,boneHealth:1,longLie:0,fearFalling:1, cardiovascular:1,neurological:1,musculoskeletal:0,diabetes:2,continence:0,nutrition:0 },
    scoreHistory: makeHistory(28, 5, 8),
    tasks:[ { id:1,text:"Lying/standing BP assessment",assignee:"Dr. Clarke",due:"2026-04-17",done:false,priority:"mod" } ],
  },
  {
    id:3, name:"Evelyn Chamberlain", age:85, ward:"Memory Care", room:"305",
    clinician:"Dr. A. Clarke", lastAssessed:"2026-04-08",
    medications:["Donepezil","Quetiapine","Diazepam","Warfarin","Furosemide","Omeprazole"],
    conditions:["Alzheimer's Disease","Atrial Fibrillation","Heart Failure","Diabetic Neuropathy","Bilateral Macular Degeneration"],
    notes:"Night wandering. Severe cognitive impairment. High-risk footwear. 5 falls in 12 months.",
    fallHistory:5, fallIncidents:[
      { date:"2026-03-22", time:"03:15", location:"Corridor", cause:"Night wandering, disorientation", injury:"Head laceration", actioned:false },
      { date:"2026-02-08", time:"14:00", location:"Day room", cause:"Attempted to stand without assistance", injury:"Bruised knee", actioned:true },
      { date:"2026-01-30", time:"07:20", location:"Bathroom", cause:"Wet floor, no supervision", injury:"None", actioned:true },
    ],
    scores:{ walkingAid:3,gaitStability:4,muscleStrength:3,chairRise:4,physActivity:4, visualAcuity:3,eyeConditions:4,spectacleUse:3,depthPerception:4,nightVision:4, medCount:3,psychotropics:4,antihypertensives:2,anticoagulants:3,hypoglycaemics:3,medCompliance:4, footDeformity:2,footSkin:2,footSensation:3,footwearType:4,footPain:2, cognitiveStatus:4,delirium:2,depression:2,anxiety:2,impulsivity:4, lighting:2,tripHazards:2,bathroomSafety:3,stairSafety:4,callSystem:3, orthostaticBP:2,dizziness:3,staticBalance:4,dynamicBalance:4,syncope:2, fallFrequency:4,injurySeverity:3,boneHealth:3,longLie:4,fearFalling:1, cardiovascular:3,neurological:2,musculoskeletal:2,diabetes:3,continence:3,nutrition:2 },
    scoreHistory: makeHistory(145, 12, 8),
    tasks:[ { id:1,text:"1:1 nursing supervision during mobility",assignee:"Ward Team",due:"2026-04-14",done:false,priority:"crit" }, { id:2,text:"Urgent ophthalmology review — bilateral AMD",assignee:"Dr. Clarke",due:"2026-04-16",done:false,priority:"crit" }, { id:3,text:"Diabetology referral — insulin adjustment",assignee:"Dr. Osei",due:"2026-04-20",done:false,priority:"high" }, { id:4,text:"Fall sensor mat installation bedside",assignee:"S. Patel (OT)",due:"2026-04-15",done:true,priority:"high" } ],
  },
  {
    id:4, name:"Harold Pennington", age:68, ward:"Outpatients", room:"—",
    clinician:"Dr. A. Clarke", lastAssessed:"2026-04-12",
    medications:["Ramipril"],
    conditions:["Hypertension"],
    notes:"Annual review. No concerns raised.",
    fallHistory:0, fallIncidents:[],
    scores:{ walkingAid:0,gaitStability:0,muscleStrength:0,chairRise:0,physActivity:1, visualAcuity:0,eyeConditions:0,spectacleUse:1,depthPerception:0,nightVision:0, medCount:0,psychotropics:0,antihypertensives:1,anticoagulants:0,hypoglycaemics:0,medCompliance:0, footDeformity:0,footSkin:1,footSensation:0,footwearType:0,footPain:0, cognitiveStatus:0,delirium:0,depression:0,anxiety:0,impulsivity:0, lighting:0,tripHazards:1,bathroomSafety:0,stairSafety:1,callSystem:1, orthostaticBP:1,dizziness:0,staticBalance:0,dynamicBalance:0,syncope:0, fallFrequency:0,injurySeverity:0,boneHealth:0,longLie:0,fearFalling:0, cardiovascular:1,neurological:0,musculoskeletal:0,diabetes:0,continence:0,nutrition:0 },
    scoreHistory: makeHistory(9, 3, 8),
    tasks:[],
  },
];

// ── Seasonal risk ─────────────────────────────────────────────
function getSeasonalAlerts() {
  const m = new Date().getMonth();
  const alerts = [];
  if (m >= 10 || m <= 1) alerts.push({ icon:"❄️", text:"Winter: Icy surfaces, reduced daylight, lower Vitamin D — review all High/Critical patients", color:C.accent });
  if (m >= 5 && m <= 7) alerts.push({ icon:"☀️", text:"Summer: Dehydration risk increases orthostatic hypotension — ensure adequate fluid intake", color:C.mod });
  alerts.push({ icon:"🌙", text:"Circadian: 70% of falls occur between 6–10 AM and 10 PM–2 AM — review night-time safety protocols", color:C.crit });
  return alerts;
}

// ── Mini Recharts-free sparkline ───────────────────────────────
function Sparkline({ data, color, width=120, height=40 }) {
  if (!data || data.length < 2) return null;
  const vals = data.map(d => d.score);
  const mn = Math.min(...vals), mx = Math.max(...vals);
  const range = mx - mn || 1;
  const pts = vals.map((v,i) => {
    const x = (i / (vals.length-1)) * width;
    const y = height - ((v - mn) / range) * height;
    return `${x},${y}`;
  }).join(" ");
  const trend = vals[vals.length-1] - vals[0];
  return (
    <svg width={width} height={height} style={{overflow:"visible"}}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round"/>
      <circle cx={(vals.length-1)/(vals.length-1)*width} cy={height-((vals[vals.length-1]-mn)/range)*height} r={3} fill={color}/>
      <text x={width} y={6} fontSize={9} fill={trend>0?C.high:C.low} textAnchor="end" fontFamily="Sora">
        {trend>0?"↑":"↓"}{Math.abs(Math.round(trend))}
      </text>
    </svg>
  );
}

// ── Shared UI atoms ────────────────────────────────────────────
function Badge({ level, small }) {
  const map = { Low:C.low, Moderate:C.mod, High:C.high, Critical:C.crit };
  const c = map[level] || C.muted;
  return (
    <span style={{ display:"inline-flex",alignItems:"center",gap:4, padding:small?"1px 8px":"4px 12px", borderRadius:999,fontSize:small?9:11,fontWeight:700,letterSpacing:"0.07em",textTransform:"uppercase", background:`${c}20`,color:c,border:`1px solid ${c}40` }}>
      <span style={{width:5,height:5,borderRadius:"50%",background:c,display:"inline-block"}}/>
      {level}
    </span>
  );
}

function Pill({ children, color, bg, small }) {
  return <span style={{ display:"inline-block",padding:small?"1px 7px":"3px 10px",borderRadius:999,fontSize:small?10:12,fontWeight:600,background:bg||`${color}20`,color:color||C.text,border:`1px solid ${color||C.border}40` }}>{children}</span>;
}

function Card({ children, style }) {
  return <div style={{ background:C.card,borderRadius:16,border:`1px solid ${C.border}`,padding:"18px 20px",...style }}>{children}</div>;
}

function SectionTitle({ children }) {
  return <div style={{ fontSize:11,fontWeight:700,letterSpacing:"0.1em",textTransform:"uppercase",color:C.muted,marginBottom:12 }}>{children}</div>;
}

function ProgressBar({ value, max, color, height=6 }) {
  return (
    <div style={{ background:C.border,borderRadius:999,height,overflow:"hidden" }}>
      <div style={{ height:"100%",width:`${Math.min(100,(value/max)*100)}%`,background:color,borderRadius:999,transition:"width 0.4s" }}/>
    </div>
  );
}

function AIBtn({ onClick, loading, label="Generate AI Content" }) {
  return (
    <button onClick={onClick} disabled={loading} style={{
      display:"flex",alignItems:"center",gap:6,
      background:loading?"#2a3350":C.accent,color:"#fff",
      border:"none",borderRadius:8,padding:"8px 16px",fontSize:12,fontWeight:700,
      cursor:loading?"not-allowed":"pointer",fontFamily:"inherit",transition:"all 0.2s",
    }}>
      <span>{loading?"⏳":""}</span>{loading?"Generating…":label}
    </button>
  );
}

async function callAI(prompt) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({ model:"claude-sonnet-4-20250514", max_tokens:1200, messages:[{role:"user",content:prompt}] }),
  });
  const d = await res.json();
  return d?.content?.map(b=>b.text||"").join("") || "Unable to generate content.";
}

// ─────────────────────────────────────────────────────────────
// VIEWS
// ─────────────────────────────────────────────────────────────

// ── 1. WARD ANALYTICS ─────────────────────────────────────────
function WardAnalytics({ patients }) {
  const risks = patients.map(p => ({ ...getRisk(totalScore(p.scores), MAX_SCORE), name:p.name, score:totalScore(p.scores) }));
  const counts = { Critical:0, High:0, Moderate:0, Low:0 };
  risks.forEach(r => counts[r.label]++);

  // Domain averages
  const domainAvgs = DOMAINS.map(d => {
    const avg = patients.reduce((s,p) => s + domainScore(d,p.scores), 0) / patients.length;
    return { label:d.label, icon:d.icon, color:d.color, avg: Math.round(avg*10)/10, max:domainMax(d) };
  }).sort((a,b) => (b.avg/b.max)-(a.avg/a.max));

  // Overdue reassessments
  const overdue = patients.filter(p => {
    const risk = getRisk(totalScore(p.scores), MAX_SCORE);
    const days = Math.floor((new Date() - new Date(p.lastAssessed)) / 86400000);
    const limits = { Critical:14, High:30, Moderate:60, Low:90 };
    return days > (limits[risk.label] || 90);
  });

  // Total incidents
  const totalIncidents = patients.reduce((s,p) => s + p.fallIncidents.length, 0);
  const unactioned = patients.reduce((s,p) => s + p.fallIncidents.filter(i=>!i.actioned).length, 0);

  return (
    <div>
      <div style={{marginBottom:24}}>
        <h2 style={{fontFamily:"'Lora',serif",margin:"0 0 4px",color:C.text,fontSize:22}}>Ward Analytics</h2>
        <p style={{margin:0,color:C.muted,fontSize:13}}>Population-level insights across all patients under your care.</p>
      </div>

      {/* Summary cards */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:12,marginBottom:24}}>
        {[
          {label:"Total Patients",val:patients.length,color:C.accent,icon:"👥"},
          {label:"Critical",val:counts.Critical,color:C.crit,icon:"🚨"},
          {label:"High Risk",val:counts.High,color:C.high,icon:"⚠️"},
          {label:"Incidents Logged",val:totalIncidents,color:C.mod,icon:"📌"},
          {label:"Unactioned",val:unactioned,color:C.high,icon:"🔴"},
          {label:"Overdue Review",val:overdue.length,color:C.mod,icon:"⏰"},
        ].map(s=>(
          <Card key={s.label} style={{padding:"16px 14px",textAlign:"center"}}>
            <div style={{fontSize:22,marginBottom:4}}>{s.icon}</div>
            <div style={{fontSize:30,fontWeight:800,color:s.color,fontFamily:"'Lora',serif",lineHeight:1}}>{s.val}</div>
            <div style={{fontSize:10,color:C.muted,fontWeight:700,marginTop:3,textTransform:"uppercase",letterSpacing:"0.05em"}}>{s.label}</div>
          </Card>
        ))}
      </div>

      {/* Domain burden */}
      <Card style={{marginBottom:20}}>
        <SectionTitle>Domain Risk Burden (Ward Average)</SectionTitle>
        <div style={{display:"grid",gap:10}}>
          {domainAvgs.map(d=>{
            const pct = d.avg / d.max;
            const rc = getRisk(d.avg*10, d.max*10);
            return (
              <div key={d.label} style={{display:"grid",gridTemplateColumns:"28px 1fr 60px 50px",gap:10,alignItems:"center"}}>
                <span style={{fontSize:16}}>{d.icon}</span>
                <div>
                  <div style={{fontSize:12,fontWeight:600,color:C.text,marginBottom:4}}>{d.label}</div>
                  <ProgressBar value={d.avg} max={d.max} color={rc.color}/>
                </div>
                <div style={{textAlign:"right",fontSize:12,color:rc.color,fontWeight:700}}>{d.avg}/{d.max}</div>
                <Badge level={rc.label} small/>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Overdue reassessments */}
      {overdue.length > 0 && (
        <Card style={{marginBottom:20,border:`1px solid ${C.mod}40`}}>
          <SectionTitle>⏰ Overdue Reassessments</SectionTitle>
          {overdue.map(p=>{
            const risk = getRisk(totalScore(p.scores),MAX_SCORE);
            const days = Math.floor((new Date()-new Date(p.lastAssessed))/86400000);
            return (
              <div key={p.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:`1px solid ${C.border}`}}>
                <div>
                  <div style={{fontSize:13,fontWeight:700,color:C.text}}>{p.name}</div>
                  <div style={{fontSize:11,color:C.muted}}>Last assessed {days} days ago · {p.ward}</div>
                </div>
                <Badge level={risk.label} small/>
              </div>
            );
          })}
        </Card>
      )}

      {/* Seasonal alerts */}
      <Card>
        <SectionTitle>🌡️ Seasonal & Circadian Alerts</SectionTitle>
        {getSeasonalAlerts().map((a,i)=>(
          <div key={i} style={{display:"flex",gap:10,alignItems:"flex-start",padding:"10px 12px",borderRadius:10,background:`${a.color}12`,border:`1px solid ${a.color}30`,marginBottom:8}}>
            <span style={{fontSize:18,flexShrink:0}}>{a.icon}</span>
            <span style={{fontSize:12,color:C.text,lineHeight:1.5}}>{a.text}</span>
          </div>
        ))}
      </Card>
    </div>
  );
}

// ── 2. INCIDENT LOG ────────────────────────────────────────────
function IncidentLog({ patients, onUpdate }) {
  const [sel, setSel] = useState(patients[0]?.id);
  const [form, setForm] = useState({ date:"", time:"", location:"", cause:"", injury:"", notes:"" });
  const [adding, setAdding] = useState(false);
  const patient = patients.find(p=>p.id===sel);

  function addIncident() {
    if (!form.date || !form.location) return;
    const updated = { ...patient, fallIncidents:[...patient.fallIncidents, { ...form, actioned:false, id:Date.now() }], fallHistory: patient.fallHistory+1 };
    onUpdate(updated);
    setForm({ date:"", time:"", location:"", cause:"", injury:"", notes:"" });
    setAdding(false);
  }

  function toggleActioned(idx) {
    const incidents = patient.fallIncidents.map((inc,i) => i===idx?{...inc,actioned:!inc.actioned}:inc);
    onUpdate({ ...patient, fallIncidents:incidents });
  }

  return (
    <div>
      <div style={{marginBottom:24}}>
        <h2 style={{fontFamily:"'Lora',serif",margin:"0 0 4px",color:C.text,fontSize:22}}>Fall Incident Log</h2>
        <p style={{margin:0,color:C.muted,fontSize:13}}>Record, review and action fall incidents. Correlates with known risk factors.</p>
      </div>

      {/* Patient selector */}
      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:20}}>
        {patients.map(p=>{
          const r=getRisk(totalScore(p.scores),MAX_SCORE);
          return (
            <button key={p.id} onClick={()=>setSel(p.id)} style={{
              padding:"8px 14px",borderRadius:10,border:`1px solid ${sel===p.id?r.color:C.border}`,
              background:sel===p.id?`${r.color}18`:C.card,color:sel===p.id?r.color:C.muted,
              cursor:"pointer",fontFamily:"inherit",fontSize:12,fontWeight:700,transition:"all 0.2s",
            }}>
              {p.name.split(" ")[0]}
              {p.fallIncidents.filter(i=>!i.actioned).length>0&&<span style={{marginLeft:5,background:C.high,color:"#fff",borderRadius:"50%",width:16,height:16,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:800}}>{p.fallIncidents.filter(i=>!i.actioned).length}</span>}
            </button>
          );
        })}
      </div>

      {patient && (
        <>
          {/* Patient risk context */}
          <Card style={{marginBottom:16,border:`1px solid ${getRisk(totalScore(patient.scores),MAX_SCORE).color}40`}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}}>
              <div>
                <div style={{fontWeight:700,fontSize:15,color:C.text}}>{patient.name}</div>
                <div style={{fontSize:12,color:C.muted}}>Age {patient.age} · {patient.ward} · {patient.fallHistory} falls in 12 months</div>
              </div>
              <div style={{display:"flex",gap:8,alignItems:"center"}}>
                <Badge level={getRisk(totalScore(patient.scores),MAX_SCORE).label}/>
                <button onClick={()=>setAdding(a=>!a)} style={{
                  background:C.accent,color:"#fff",border:"none",borderRadius:8,
                  padding:"7px 14px",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit",
                }}>+ Log Incident</button>
              </div>
            </div>
          </Card>

          {/* Add form */}
          {adding && (
            <Card style={{marginBottom:16,border:`1px solid ${C.accent}40`}}>
              <SectionTitle>New Fall Incident</SectionTitle>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:12}}>
                {[
                  {label:"Date",key:"date",type:"date"},
                  {label:"Time",key:"time",type:"time"},
                  {label:"Location",key:"location",type:"text",ph:"e.g. Bedroom"},
                  {label:"Likely Cause",key:"cause",type:"text",ph:"e.g. Nocturia, wet floor"},
                  {label:"Injury Sustained",key:"injury",type:"text",ph:"e.g. Bruised hip, none"},
                  {label:"Notes",key:"notes",type:"text",ph:"Additional context"},
                ].map(f=>(
                  <div key={f.key}>
                    <label style={{fontSize:11,fontWeight:700,color:C.muted,display:"block",marginBottom:3}}>{f.label}</label>
                    <input type={f.type} value={form[f.key]} placeholder={f.ph||""}
                      onChange={e=>setForm(x=>({...x,[f.key]:e.target.value}))}
                      style={{width:"100%",padding:"8px 12px",background:C.panel,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,fontFamily:"inherit",outline:"none",boxSizing:"border-box"}}
                    />
                  </div>
                ))}
              </div>
              <div style={{display:"flex",gap:8}}>
                <button onClick={addIncident} style={{background:C.high,color:"#fff",border:"none",borderRadius:8,padding:"8px 18px",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Save Incident</button>
                <button onClick={()=>setAdding(false)} style={{background:C.border,color:C.muted,border:"none",borderRadius:8,padding:"8px 14px",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Cancel</button>
              </div>
            </Card>
          )}

          {/* Incident list */}
          {patient.fallIncidents.length===0 ? (
            <Card style={{textAlign:"center",padding:40,color:C.muted,fontSize:13}}>
              <div style={{fontSize:32,marginBottom:8}}>📋</div>
              No incidents recorded for this patient.
            </Card>
          ) : (
            <div style={{display:"grid",gap:10}}>
              {patient.fallIncidents.map((inc,idx)=>{
                // Correlate with risk domains
                const causeLC = (inc.cause||"").toLowerCase();
                const correlations = [];
                if (causeLC.includes("night")||causeLC.includes("nocturia")) correlations.push("Night Vision","Continence/Urgency","Lighting");
                if (causeLC.includes("wet")||causeLC.includes("bathroom")) correlations.push("Bathroom Safety");
                if (causeLC.includes("stand")||causeLC.includes("rising")) correlations.push("Chair Rise","Orthostatic Hypotension");
                if (causeLC.includes("dizz")) correlations.push("Dizziness/Vertigo","Orthostatic Hypotension");
                return (
                  <Card key={idx} style={{border:`1px solid ${inc.actioned?C.border:C.high+"60"}`}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:8,flexWrap:"wrap"}}>
                      <div>
                        <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:4}}>
                          <span style={{fontWeight:700,fontSize:14,color:C.text}}>{inc.date}</span>
                          {inc.time&&<span style={{fontSize:12,color:C.muted}}>{inc.time}</span>}
                          <Pill color={inc.actioned?C.low:C.high} small>{inc.actioned?"✓ Actioned":"⚠ Needs Action"}</Pill>
                        </div>
                        <div style={{fontSize:12,color:C.muted,marginBottom:3}}>📍 {inc.location}</div>
                        {inc.cause&&<div style={{fontSize:12,color:C.text,marginBottom:3}}>Cause: {inc.cause}</div>}
                        {inc.injury&&<div style={{fontSize:12,color:C.text,marginBottom:6}}>Injury: {inc.injury}</div>}
                        {correlations.length>0&&(
                          <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
                            <span style={{fontSize:10,color:C.muted}}>Linked risks:</span>
                            {correlations.map(c=><Pill key={c} color={C.mod} small>{c}</Pill>)}
                          </div>
                        )}
                      </div>
                      <button onClick={()=>toggleActioned(idx)} style={{
                        background:inc.actioned?C.border:`${C.low}20`,color:inc.actioned?C.muted:C.low,
                        border:`1px solid ${inc.actioned?C.border:C.low+"60"}`,borderRadius:8,
                        padding:"6px 12px",fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap",
                      }}>{inc.actioned?"Mark Unactioned":"Mark Actioned"}</button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── 3. TASKS BOARD ────────────────────────────────────────────
function TasksBoard({ patients, onUpdate }) {
  const [newTask, setNewTask] = useState({ patientId:"", text:"", assignee:"", due:"", priority:"mod" });
  const priorityConfig = { crit:{label:"Critical",color:C.crit}, high:{label:"High",color:C.high}, mod:{label:"Moderate",color:C.mod} };

  const allTasks = patients.flatMap(p => p.tasks.map(t => ({ ...t, patientName:p.name, patientId:p.id, riskColor:getRisk(totalScore(p.scores),MAX_SCORE).color })));
  const pending = allTasks.filter(t=>!t.done).sort((a,b)=>{ const o={crit:0,high:1,mod:2}; return (o[a.priority]||2)-(o[b.priority]||2); });
  const done = allTasks.filter(t=>t.done);

  function toggleTask(patientId, taskId) {
    const p = patients.find(p=>p.id===patientId);
    const tasks = p.tasks.map(t=>t.id===taskId?{...t,done:!t.done}:t);
    onUpdate({ ...p, tasks });
  }

  function addTask() {
    if (!newTask.patientId || !newTask.text) return;
    const p = patients.find(p=>p.id===+newTask.patientId);
    const tasks = [...p.tasks, { id:Date.now(), text:newTask.text, assignee:newTask.assignee, due:newTask.due, priority:newTask.priority, done:false }];
    onUpdate({ ...p, tasks });
    setNewTask({ patientId:"", text:"", assignee:"", due:"", priority:"mod" });
  }

  return (
    <div>
      <div style={{marginBottom:24}}>
        <h2 style={{fontFamily:"'Lora',serif",margin:"0 0 4px",color:C.text,fontSize:22}}>Task Board</h2>
        <p style={{margin:0,color:C.muted,fontSize:13}}>Assign and track clinical actions across your team.</p>
      </div>

      {/* Add task */}
      <Card style={{marginBottom:20}}>
        <SectionTitle>Assign New Task</SectionTitle>
        <div style={{display:"grid",gridTemplateColumns:"1fr 2fr 1fr 1fr",gap:10,marginBottom:10}}>
          <select value={newTask.patientId} onChange={e=>setNewTask(t=>({...t,patientId:e.target.value}))}
            style={{padding:"8px 12px",background:C.panel,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:12,fontFamily:"inherit",outline:"none"}}>
            <option value="">Select patient…</option>
            {patients.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input value={newTask.text} onChange={e=>setNewTask(t=>({...t,text:e.target.value}))} placeholder="Task description…"
            style={{padding:"8px 12px",background:C.panel,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:12,fontFamily:"inherit",outline:"none"}}/>
          <input value={newTask.assignee} onChange={e=>setNewTask(t=>({...t,assignee:e.target.value}))} placeholder="Assigned to…"
            style={{padding:"8px 12px",background:C.panel,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:12,fontFamily:"inherit",outline:"none"}}/>
          <input type="date" value={newTask.due} onChange={e=>setNewTask(t=>({...t,due:e.target.value}))}
            style={{padding:"8px 12px",background:C.panel,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:12,fontFamily:"inherit",outline:"none"}}/>
        </div>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          {Object.entries(priorityConfig).map(([k,v])=>(
            <button key={k} onClick={()=>setNewTask(t=>({...t,priority:k}))} style={{
              padding:"5px 12px",borderRadius:8,border:`1px solid ${newTask.priority===k?v.color:C.border}`,
              background:newTask.priority===k?`${v.color}20`:C.panel,color:newTask.priority===k?v.color:C.muted,
              cursor:"pointer",fontFamily:"inherit",fontSize:11,fontWeight:700,
            }}>{v.label}</button>
          ))}
          <button onClick={addTask} style={{marginLeft:"auto",background:C.accent,color:"#fff",border:"none",borderRadius:8,padding:"8px 18px",fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>Add Task</button>
        </div>
      </Card>

      {/* Pending tasks */}
      <div style={{marginBottom:20}}>
        <SectionTitle>Pending ({pending.length})</SectionTitle>
        {pending.length===0?<div style={{color:C.muted,fontSize:13,padding:"20px 0",textAlign:"center"}}>No pending tasks. 🎉</div>:
        pending.map(t=>{
          const pc = priorityConfig[t.priority]||priorityConfig.mod;
          const overdue = t.due && new Date(t.due) < new Date();
          return (
            <Card key={`${t.patientId}-${t.id}`} style={{marginBottom:8,border:`1px solid ${overdue?C.high+"60":C.border}`}}>
              <div style={{display:"flex",gap:10,alignItems:"center"}}>
                <input type="checkbox" checked={false} onChange={()=>toggleTask(t.patientId,t.id)} style={{accentColor:C.accent,width:16,height:16,flexShrink:0,cursor:"pointer"}}/>
                <div style={{flex:1}}>
                  <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap",marginBottom:2}}>
                    <span style={{fontSize:13,fontWeight:600,color:C.text}}>{t.text}</span>
                    <Pill color={pc.color} small>{pc.label}</Pill>
                    {overdue&&<Pill color={C.high} small>Overdue</Pill>}
                  </div>
                  <div style={{fontSize:11,color:C.muted}}>
                    <span style={{color:t.riskColor,fontWeight:600}}>{t.patientName}</span>
                    {t.assignee&&<span> · {t.assignee}</span>}
                    {t.due&&<span> · Due {t.due}</span>}
                  </div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {done.length>0&&(
        <div>
          <SectionTitle>Completed ({done.length})</SectionTitle>
          {done.map(t=>(
            <div key={`${t.patientId}-${t.id}`} style={{display:"flex",gap:10,alignItems:"center",padding:"8px 0",borderBottom:`1px solid ${C.border}`,opacity:0.5}}>
              <input type="checkbox" checked={true} onChange={()=>toggleTask(t.patientId,t.id)} style={{accentColor:C.low,width:16,height:16,cursor:"pointer"}}/>
              <span style={{fontSize:12,color:C.muted,textDecoration:"line-through"}}>{t.text}</span>
              <span style={{marginLeft:"auto",fontSize:11,color:C.muted}}>{t.patientName}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── 4. AI TOOLS (Handover / Referral / Education) ─────────────
function AITools({ patients }) {
  const [tool, setTool] = useState("handover");
  const [selId, setSelId] = useState(patients[0]?.id);
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [refType, setRefType] = useState("Physiotherapy");
  const patient = patients.find(p=>p.id===selId);

  async function generate() {
    if (!patient) return;
    setLoading(true); setOutput("");
    const risk = getRisk(totalScore(patient.scores),MAX_SCORE);
    const domSummary = DOMAINS.map(d=>`${d.label}: ${domainScore(d,patient.scores)}/${domainMax(d)}`).join(", ");

    let prompt = "";
    if (tool==="handover") {
      prompt = `Write a concise clinical shift handover note for nursing/medical staff about ${patient.name}, age ${patient.age}, ${patient.ward}. Risk level: ${risk.label} (${totalScore(patient.scores)}/${MAX_SCORE}). Conditions: ${patient.conditions.join(", ")}. Medications: ${patient.medications.join(", ")}. Falls in 12 months: ${patient.fallHistory}. Domain scores: ${domSummary}. Notes: ${patient.notes}. Include: key concerns, overnight risks, immediate actions needed, and what to monitor. Professional clinical tone. Max 300 words.`;
    } else if (tool==="referral") {
      prompt = `Write a professional referral letter to ${refType} for ${patient.name}, DOB age ${patient.age}, ${patient.ward}. Referring clinician: Dr. A. Clarke, Geriatrics. Patient conditions: ${patient.conditions.join(", ")}. Current medications: ${patient.medications.join(", ")}. Fall risk level: ${risk.label}. Previous falls: ${patient.fallHistory}. Relevant domain scores: ${domSummary}. Notes: ${patient.notes}. Purpose: fall prevention assessment and intervention. Include clinical justification and specific concerns relevant to ${refType}. Formal letter format.`;
    } else if (tool==="education") {
      prompt = `Write a plain-English personalised patient and carer education leaflet for ${patient.name}, age ${patient.age}. Do not use jargon. Their main risk areas are: ${DOMAINS.filter(d=>domainScore(d,patient.scores)/domainMax(d)>0.4).map(d=>d.label).join(", ")}. Medications of concern: ${analyseMeds(patient.medications).found.map(f=>f.med).join(", ")||"none"}. Include: 3-5 practical daily safety tips specific to their risks, when to call for help, and an encouraging closing message. Friendly warm tone. Use simple headings and short paragraphs.`;
    } else if (tool==="carercard") {
      prompt = `Create a concise carer action card for the daily care of ${patient.name}, age ${patient.age}. Risk level: ${risk.label}. Top 5 most critical daily safety actions based on: ${DOMAINS.sort((a,b)=>domainScore(b,patient.scores)/domainMax(b)-domainScore(a,patient.scores)/domainMax(a)).slice(0,4).map(d=>d.label).join(", ")}. Format as a numbered list of 5 clear, specific, actionable instructions a carer would follow each day. Each item max 2 sentences. Include one red-flag emergency sign to watch for.`;
    }

    try { setOutput(await callAI(prompt)); } catch { setOutput("Error generating content. Please try again."); }
    setLoading(false);
  }

  const tools = [
    { id:"handover", label:"Shift Handover", icon:"📋" },
    { id:"referral", label:"Referral Letter", icon:"📨" },
    { id:"education", label:"Patient Education", icon:"📖" },
    { id:"carercard", label:"Carer Action Card", icon:"🃏" },
  ];

  return (
    <div>
      <div style={{marginBottom:24}}>
        <h2 style={{fontFamily:"'Lora',serif",margin:"0 0 4px",color:C.text,fontSize:22}}>AI Clinical Tools</h2>
        <p style={{margin:0,color:C.muted,fontSize:13}}>Generate clinical documents instantly, tailored to each patient's specific risk profile.</p>
      </div>

      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:20}}>
        {tools.map(t=>(
          <button key={t.id} onClick={()=>{setTool(t.id);setOutput("");}} style={{
            padding:"10px 16px",borderRadius:10,border:`1px solid ${tool===t.id?C.accent:C.border}`,
            background:tool===t.id?C.accentDim:C.card,color:tool===t.id?C.accent:C.muted,
            cursor:"pointer",fontFamily:"inherit",fontSize:12,fontWeight:700,transition:"all 0.2s",
            display:"flex",alignItems:"center",gap:6,
          }}>
            <span>{t.icon}</span>{t.label}
          </button>
        ))}
      </div>

      <Card style={{marginBottom:16}}>
        <div style={{display:"flex",gap:12,alignItems:"center",flexWrap:"wrap"}}>
          <div>
            <label style={{fontSize:11,fontWeight:700,color:C.muted,display:"block",marginBottom:3}}>Patient</label>
            <select value={selId} onChange={e=>{ setSelId(+e.target.value); setOutput(""); }}
              style={{padding:"8px 12px",background:C.panel,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,fontFamily:"inherit",outline:"none"}}>
              {patients.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          {tool==="referral"&&(
            <div>
              <label style={{fontSize:11,fontWeight:700,color:C.muted,display:"block",marginBottom:3}}>Refer to</label>
              <select value={refType} onChange={e=>setRefType(e.target.value)}
                style={{padding:"8px 12px",background:C.panel,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,fontFamily:"inherit",outline:"none"}}>
                {["Physiotherapy","Occupational Therapy","Ophthalmology","Podiatry","Cardiology","Neurology","Psychiatry / Psychology","Falls Prevention Clinic","Pharmacy / Clinical Pharmacology","Dietetics","Diabetology","Orthopaedics","Vestibular Rehabilitation"].map(r=><option key={r}>{r}</option>)}
              </select>
            </div>
          )}
          <div style={{marginLeft:"auto",paddingTop:16}}>
            <AIBtn onClick={generate} loading={loading} label={`Generate ${tools.find(t2=>t2.id===tool)?.label}`}/>
          </div>
        </div>
      </Card>

      {output && (
        <Card>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
            <SectionTitle>{tools.find(t2=>t2.id===tool)?.icon} {tools.find(t2=>t2.id===tool)?.label} — {patient?.name}</SectionTitle>
            <button onClick={()=>navigator.clipboard?.writeText(output)} style={{background:C.border,color:C.muted,border:"none",borderRadius:6,padding:"5px 10px",fontSize:11,cursor:"pointer",fontFamily:"inherit"}}>Copy</button>
          </div>
          <div style={{fontSize:13,lineHeight:1.8,color:C.text,whiteSpace:"pre-wrap",fontFamily:"'Sora',sans-serif"}}>{output}</div>
          <div style={{marginTop:12,fontSize:10,color:C.muted,fontStyle:"italic"}}>⚠️ AI-generated — review and edit before clinical use.</div>
        </Card>
      )}
    </div>
  );
}

// ── 5. ASSESSMENT VIEW ────────────────────────────────────────
function AssessmentView({ patient, onBack, onSave }) {
  const [scores, setScores] = useState({ ...patient.scores });
  const [openDomain, setOpenDomain] = useState(null);
  const [tab, setTab] = useState("assess");
  const [aiSummary, setAiSummary] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const total = totalScore(scores);
  const risk = getRisk(total, MAX_SCORE);
  const medAnalysis = analyseMeds(patient.medications);

  const allRecs = [];
  DOMAINS.forEach(d => {
    const ds = domainScore(d, scores);
    const tier = Math.floor(ds / domainMax(d) * 3);
    if (tier >= 1 && d.recs[tier+1]) {
      d.recs[tier+1].forEach(r => allRecs.push({ domain:d.label, icon:d.icon, color:d.color, text:r, tier }));
    }
    d.subs.forEach(i => {
      const v = scores[i.id] || 0;
      if (v >= 2) {
        // item-level recs would appear in domain expansion
      }
    });
  });

  async function generateSummary() {
    setAiLoading(true); setAiSummary("");
    const domSummary = DOMAINS.map(d => {
      const ds = domainScore(d, scores);
      const dr = getRisk(ds, domainMax(d));
      const flags = d.subs.filter(i => scores[i.id] >= 2).map(i => `${i.label}(${scores[i.id]})`);
      return `${d.label} [${dr.label} ${ds}/${domainMax(d)}]${flags.length?": "+flags.join(", "):""}`;
    }).join("\n");
    const prompt = `You are a senior geriatrician. Write a concise professional clinical fall risk summary for ${patient.name}, age ${patient.age}, ${patient.ward}. Overall risk: ${risk.label} (${total}/${MAX_SCORE}). Conditions: ${patient.conditions.join(", ")}. Medications (${patient.medications.length}): ${patient.medications.join(", ")}. Med interaction burden: ${medAnalysis.level} (score ${medAnalysis.burden}). High-risk meds: ${medAnalysis.found.map(f=>`${f.med} [${f.risk}]`).join(", ")||"none"}. Previous falls: ${patient.fallHistory}. Notes: ${patient.notes}.\n\nDomain scores:\n${domSummary}\n\nProvide: (1) 2-3 sentence clinical impression; (2) Top 5 prioritised actions numbered list; (3) One sentence on the most dangerous single risk combination. Be specific, clinical, actionable. Do not use markdown headers.`;
    try { setAiSummary(await callAI(prompt)); } catch { setAiSummary("Unable to generate summary."); }
    setAiLoading(false);
  }

  function save() {
    onSave({ ...patient, scores, riskLevel:risk.label, lastAssessed:new Date().toISOString().slice(0,10), scoreHistory:[...(patient.scoreHistory||[]), { date:new Date().toISOString().slice(0,10), score:total }] });
    setSaved(true); setTimeout(()=>setSaved(false), 2500);
  }

  return (
    <div style={{paddingBottom:60}}>
      <button onClick={onBack} style={{background:"none",border:"none",cursor:"pointer",color:C.accent,fontSize:12,fontWeight:700,marginBottom:16,padding:0}}>← Dashboard</button>

      {/* Patient header */}
      <Card style={{marginBottom:18,border:`1.5px solid ${risk.color}40`}}>
        <div style={{display:"flex",justifyContent:"space-between",flexWrap:"wrap",gap:16,alignItems:"flex-start"}}>
          <div style={{flex:1}}>
            <h2 style={{margin:"0 0 3px",fontFamily:"'Lora',serif",fontSize:22,color:C.text}}>{patient.name}</h2>
            <div style={{color:C.muted,fontSize:12,marginBottom:8}}>Age {patient.age} · {patient.ward} Rm {patient.room} · Last assessed: {patient.lastAssessed}</div>
            <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:6}}>
              {patient.conditions.map(c=><Pill key={c} color={C.accent} small>{c}</Pill>)}
            </div>
            <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
              {patient.medications.map(m=>{
                const hr = medAnalysis.found.find(f=>f.med===m);
                return <Pill key={m} color={hr?C.mod:C.dim} bg={hr?C.modDim:"#1c2540"} small title={hr?hr.risk:""}>{m}</Pill>;
              })}
            </div>
            {medAnalysis.found.length>0&&<div style={{marginTop:6,fontSize:11,color:C.mod,fontWeight:600}}>⚠️ Medication burden: {medAnalysis.level} (combined risk score {medAnalysis.burden})</div>}
          </div>
          <div style={{textAlign:"right",flexShrink:0}}>
            <div style={{fontSize:40,fontWeight:800,color:risk.color,fontFamily:"'Lora',serif",lineHeight:1}}>{total}</div>
            <div style={{fontSize:11,color:C.muted}}>/ {MAX_SCORE}</div>
            <Badge level={risk.label}/>
            {patient.scoreHistory?.length>1&&(
              <div style={{marginTop:8}}>
                <Sparkline data={patient.scoreHistory} color={risk.color}/>
              </div>
            )}
          </div>
        </div>
        {patient.notes&&<div style={{marginTop:12,fontSize:12,color:C.muted,background:C.panel,padding:"8px 12px",borderRadius:8,borderLeft:`3px solid ${C.accent}`}}><strong style={{color:C.text}}>Notes:</strong> {patient.notes}</div>}
      </Card>

      {/* Drug interaction alert */}
      {medAnalysis.found.length>0&&(
        <Card style={{marginBottom:16,border:`1px solid ${C.mod}40`}}>
          <SectionTitle>💊 Drug Interaction & Falls Risk Analysis</SectionTitle>
          <div style={{display:"grid",gap:8}}>
            {medAnalysis.found.map(f=>(
              <div key={f.med} style={{display:"flex",gap:10,alignItems:"center",padding:"8px 12px",borderRadius:8,background:`${C.modDim}`}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,fontWeight:700,color:C.text}}>{f.med}</div>
                  <div style={{fontSize:11,color:C.muted}}>{f.category} · {f.risk}</div>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:4}}>
                  {[1,2,3,4].map(i=><div key={i} style={{width:8,height:8,borderRadius:2,background:i<=f.score?C.mod:C.border}}/>)}
                </div>
              </div>
            ))}
          </div>
          <div style={{marginTop:10,fontSize:11,color:C.muted}}>Combined sedation/hypotension burden score: <strong style={{color:C.mod}}>{medAnalysis.burden}</strong> — <strong style={{color:medAnalysis.level==="High"||medAnalysis.level==="Critical"?C.high:C.mod}}>{medAnalysis.level} risk</strong></div>
        </Card>
      )}

      {/* Domain overview */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(130px,1fr))",gap:8,marginBottom:18}}>
        {DOMAINS.map(d=>{
          const ds = domainScore(d,scores);
          const dr = getRisk(ds,domainMax(d));
          return (
            <div key={d.id} onClick={()=>setOpenDomain(openDomain===d.id?null:d.id)}
              style={{ background:openDomain===d.id?`${d.color}15`:C.card, borderRadius:12, padding:"12px", cursor:"pointer", border:`1px solid ${openDomain===d.id?d.color:C.border}`, transition:"all 0.2s" }}>
              <div style={{fontSize:18,marginBottom:4}}>{d.icon}</div>
              <div style={{fontSize:10,fontWeight:700,color:C.text,marginBottom:3,lineHeight:1.3}}>{d.label}</div>
              <div style={{fontSize:18,fontWeight:800,color:dr.color,fontFamily:"'Lora',serif"}}>{ds}<span style={{fontSize:10,color:C.muted,fontWeight:400}}>/{domainMax(d)}</span></div>
              <ProgressBar value={ds} max={domainMax(d)} color={dr.color} height={4}/>
            </div>
          );
        })}
      </div>

      {/* Tabs */}
      <div style={{display:"flex",gap:6,marginBottom:18}}>
        {[{id:"assess",label:"📝 Assessment"},{id:"summary",label:"📋 Summary & Recs"},{id:"trajectory",label:"📈 Trajectory"}].map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)} style={{
            padding:"9px 18px",borderRadius:9,border:"none",cursor:"pointer",
            fontSize:12,fontWeight:700,fontFamily:"inherit",transition:"all 0.2s",
            background:tab===t.id?C.accent:C.card,color:tab===t.id?"#fff":C.muted,
          }}>{t.label}</button>
        ))}
      </div>

      {/* Assessment tab */}
      {tab==="assess"&&(
        <div style={{display:"grid",gap:10}}>
          {DOMAINS.map(d=>{
            const isOpen = openDomain===d.id;
            const ds = domainScore(d, scores);
            const dr = getRisk(ds, domainMax(d));
            return (
              <div key={d.id} style={{background:C.card,borderRadius:16,border:`1px solid ${isOpen?d.color:C.border}`,overflow:"hidden",transition:"border-color 0.2s"}}>
                <div onClick={()=>setOpenDomain(isOpen?null:d.id)} style={{padding:"14px 18px",cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center",background:isOpen?`${d.color}0a`:C.card}}>
                  <div style={{display:"flex",alignItems:"center",gap:10}}>
                    <span style={{fontSize:20}}>{d.icon}</span>
                    <div>
                      <div style={{fontWeight:700,fontSize:13,color:C.text}}>{d.label}</div>
                      <div style={{fontSize:10,color:C.muted}}>{d.subs.length} sub-assessments · {d.subs.filter(i=>scores[i.id]>=2).length} flagged</div>
                    </div>
                  </div>
                  <div style={{textAlign:"right",display:"flex",alignItems:"center",gap:10}}>
                    <Badge level={dr.label} small/>
                    <div style={{fontSize:18,fontWeight:800,color:dr.color,fontFamily:"'Lora',serif"}}>{ds}/{domainMax(d)}</div>
                    <span style={{color:C.muted,fontSize:14}}>{isOpen?"▲":"▼"}</span>
                  </div>
                </div>
                {isOpen&&(
                  <div style={{borderTop:`1px solid ${C.border}`}}>
                    {d.subs.map((item,idx)=>{
                      const val = scores[item.id]||0;
                      const itemColors = ["#6b7fa8","#22d3a0","#f5a623","#f7604f","#c471f5"];
                      return (
                        <div key={item.id} style={{padding:"14px 18px",borderBottom:idx<d.subs.length-1?`1px solid ${C.border}`:"none",background:val>=3?`${d.color}05`:C.card}}>
                          <div style={{fontWeight:700,fontSize:12,color:C.text,marginBottom:8}}>{item.label}</div>
                          <div style={{display:"flex",flexDirection:"column",gap:5}}>
                            {item.opts.map((opt,vi)=>(
                              <label key={vi} style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",padding:"7px 10px",borderRadius:8,fontSize:12,background:val===vi?`${d.color}18`:C.panel,border:`1px solid ${val===vi?d.color:C.border}`,color:val===vi?C.text:C.muted,transition:"all 0.15s",fontWeight:val===vi?700:400}}>
                                <input type="radio" name={item.id} value={vi} checked={val===vi} onChange={()=>setScores(s=>({...s,[item.id]:vi}))} style={{accentColor:d.color,flexShrink:0}}/>
                                <span style={{width:8,height:8,borderRadius:2,background:itemColors[vi],flexShrink:0}}/>
                                {opt}
                              </label>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                    {/* Domain recs */}
                    {(() => {
                      const ds2 = domainScore(d, scores);
                      const tier = Math.round(ds2/domainMax(d)*3);
                      const recs = d.recs[tier]||[];
                      return recs.length>0?(
                        <div style={{padding:"12px 18px",background:`${d.color}08`,borderTop:`1px solid ${d.color}20`}}>
                          <div style={{fontSize:10,fontWeight:800,color:d.color,textTransform:"uppercase",letterSpacing:"0.08em",marginBottom:6}}>Domain Recommendations</div>
                          {recs.map((r,i)=><div key={i} style={{fontSize:12,color:C.text,display:"flex",gap:6,marginBottom:4}}><span style={{color:d.color}}>→</span>{r}</div>)}
                        </div>
                      ):null;
                    })()}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Summary tab */}
      {tab==="summary"&&(
        <div>
          {/* AI Summary */}
          <Card style={{marginBottom:16,border:`1px solid ${risk.color}40`}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:aiSummary?12:0}}>
              <SectionTitle>🤖 AI Clinical Summary</SectionTitle>
              <AIBtn onClick={generateSummary} loading={aiLoading} label={aiSummary?"Regenerate":"Generate Summary"}/>
            </div>
            {aiLoading&&<div style={{textAlign:"center",padding:"24px 0",color:C.muted,fontSize:13}}>Analysing {DOMAINS.length} domains across {MAX_SCORE} data points…</div>}
            {aiSummary&&!aiLoading&&(
              <div>
                <div style={{fontSize:13,lineHeight:1.8,color:C.text,whiteSpace:"pre-wrap"}}>{aiSummary}</div>
                <div style={{marginTop:10,fontSize:10,color:C.muted,fontStyle:"italic"}}>AI-generated for clinical decision support. Apply professional judgement.</div>
              </div>
            )}
            {!aiSummary&&!aiLoading&&<div style={{color:C.muted,fontSize:12,paddingTop:8}}>Click to generate a comprehensive AI clinical narrative.</div>}
          </Card>

          {/* Recs by domain */}
          {DOMAINS.map(d=>{
            const ds = domainScore(d, scores);
            const dr = getRisk(ds, domainMax(d));
            if (dr.tier===0) return null;
            const flagged = d.subs.filter(i=>scores[i.id]>=2);
            return (
              <Card key={d.id} style={{marginBottom:10,border:`1px solid ${d.color}30`}}>
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
                  <span style={{fontSize:18}}>{d.icon}</span>
                  <span style={{fontWeight:700,fontSize:13,color:C.text}}>{d.label}</span>
                  <Badge level={dr.label} small/>
                  <span style={{marginLeft:"auto",fontSize:11,color:C.muted}}>{ds}/{domainMax(d)}</span>
                </div>
                <div style={{display:"grid",gap:6}}>
                  {flagged.map(item=>{
                    const v = scores[item.id];
                    const tierColors = [null,"#22d3a0","#f5a623","#f7604f","#c471f5"];
                    return (
                      <div key={item.id} style={{padding:"8px 10px",borderRadius:8,background:`${tierColors[v]||C.border}12`,border:`1px solid ${tierColors[v]||C.border}30`}}>
                        <div style={{fontSize:11,fontWeight:700,color:tierColors[v]||C.muted,marginBottom:2}}>{item.label} — {item.opts[v]}</div>
                      </div>
                    );
                  })}
                </div>
                {d.recs[Math.max(2,Math.round(ds/domainMax(d)*4))]?.map((r,i)=>(
                  <div key={i} style={{fontSize:12,color:C.text,display:"flex",gap:6,marginTop:6}}><span style={{color:d.color,fontWeight:700}}>→</span>{r}</div>
                ))}
              </Card>
            );
          })}
        </div>
      )}

      {/* Trajectory tab */}
      {tab==="trajectory"&&(
        <div>
          <Card style={{marginBottom:16}}>
            <SectionTitle>📈 Risk Score Trajectory</SectionTitle>
            {patient.scoreHistory && patient.scoreHistory.length > 1 ? (
              <div>
                <div style={{display:"flex",gap:16,flexWrap:"wrap",marginBottom:16}}>
                  {[
                    {label:"Current",val:total,color:risk.color},
                    {label:"Previous",val:patient.scoreHistory[patient.scoreHistory.length-2]?.score||"—",color:C.muted},
                    {label:"Trend",val:total-(patient.scoreHistory[0]?.score||0)>0?"Worsening":"Improving",color:total-(patient.scoreHistory[0]?.score||0)>0?C.high:C.low},
                    {label:"Peak",val:Math.max(...patient.scoreHistory.map(h=>h.score)),color:C.crit},
                  ].map(s=>(
                    <div key={s.label} style={{background:C.panel,borderRadius:10,padding:"10px 14px",flex:"1 1 100px",minWidth:80}}>
                      <div style={{fontSize:18,fontWeight:800,color:s.color,fontFamily:"'Lora',serif"}}>{s.val}</div>
                      <div style={{fontSize:10,color:C.muted,fontWeight:700,textTransform:"uppercase"}}>{s.label}</div>
                    </div>
                  ))}
                </div>
                {/* Simple bar chart */}
                <div style={{display:"flex",gap:4,alignItems:"flex-end",height:100,marginBottom:8}}>
                  {patient.scoreHistory.map((h,i)=>{
                    const r2 = getRisk(h.score, MAX_SCORE);
                    const ht = Math.max(4,(h.score/MAX_SCORE)*90);
                    return (
                      <div key={i} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3}}>
                        <div style={{fontSize:8,color:C.muted}}>{h.score}</div>
                        <div style={{width:"100%",height:ht,background:r2.color,borderRadius:"4px 4px 0 0",transition:"height 0.3s",minHeight:4}}/>
                        <div style={{fontSize:8,color:C.muted,transform:"rotate(-45deg)",transformOrigin:"top",whiteSpace:"nowrap"}}>{h.date.slice(5)}</div>
                      </div>
                    );
                  })}
                </div>
                <div style={{fontSize:11,color:C.muted,marginTop:16}}>
                  {(() => {
                    const recent = patient.scoreHistory.slice(-3);
                    const trend = recent.length>1?recent[recent.length-1].score-recent[0].score:0;
                    if (trend>8) return <span style={{color:C.high}}>⚠️ Significant deterioration detected over recent assessments. Urgent clinical review recommended.</span>;
                    if (trend>3) return <span style={{color:C.mod}}>📊 Moderate upward trend. Monitor closely and ensure all actions are completed.</span>;
                    if (trend<-5) return <span style={{color:C.low}}>✅ Notable improvement in recent assessments. Continue current interventions.</span>;
                    return <span style={{color:C.muted}}>📊 Score relatively stable. Continue routine monitoring.</span>;
                  })()}
                </div>
              </div>
            ) : (
              <div style={{color:C.muted,fontSize:13,textAlign:"center",padding:"24px 0"}}>Save at least 2 assessments to view trajectory.</div>
            )}
          </Card>

          {/* Fall incidents timeline */}
          {patient.fallIncidents.length > 0 && (
            <Card>
              <SectionTitle>Fall Incidents Timeline</SectionTitle>
              {patient.fallIncidents.map((inc,i)=>(
                <div key={i} style={{display:"flex",gap:12,alignItems:"flex-start",padding:"10px 0",borderBottom:i<patient.fallIncidents.length-1?`1px solid ${C.border}`:"none"}}>
                  <div style={{width:10,height:10,borderRadius:"50%",background:inc.actioned?C.low:C.high,marginTop:3,flexShrink:0}}/>
                  <div>
                    <div style={{fontWeight:600,fontSize:13,color:C.text}}>{inc.date} {inc.time&&`at ${inc.time}`}</div>
                    <div style={{fontSize:11,color:C.muted}}>{inc.location}{inc.cause&&` · ${inc.cause}`}</div>
                    {inc.injury&&<div style={{fontSize:11,color:C.text}}>Injury: {inc.injury}</div>}
                    <Pill color={inc.actioned?C.low:C.high} small>{inc.actioned?"Actioned":"Needs action"}</Pill>
                  </div>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}

      {/* Save */}
      <div style={{display:"flex",justifyContent:"flex-end",marginTop:20}}>
        <button onClick={save} style={{
          background:saved?C.low:C.accent,color:"#fff",border:"none",borderRadius:10,
          padding:"12px 28px",fontSize:14,fontWeight:700,cursor:"pointer",fontFamily:"inherit",
          transition:"all 0.3s",boxShadow:`0 4px 14px ${saved?C.low:C.accent}40`,
        }}>{saved?"✓ Saved":"Save Assessment"}</button>
      </div>
    </div>
  );
}

// ── 6. DASHBOARD ──────────────────────────────────────────────
function Dashboard({ patients, onSelect }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  const stats = {
    total:patients.length,
    critical:patients.filter(p=>getRisk(totalScore(p.scores),MAX_SCORE).label==="Critical").length,
    high:patients.filter(p=>getRisk(totalScore(p.scores),MAX_SCORE).label==="High").length,
    moderate:patients.filter(p=>getRisk(totalScore(p.scores),MAX_SCORE).label==="Moderate").length,
    low:patients.filter(p=>getRisk(totalScore(p.scores),MAX_SCORE).label==="Low").length,
  };

  const visible = patients.filter(p => {
    const rl = getRisk(totalScore(p.scores),MAX_SCORE).label;
    return (filter==="All"||rl===filter) && (p.name.toLowerCase().includes(search.toLowerCase())||p.ward.toLowerCase().includes(search.toLowerCase()));
  });

  return (
    <div>
      {/* Stats */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(110px,1fr))",gap:10,marginBottom:24}}>
        {[
          {label:"Total",val:stats.total,color:C.accent,icon:"👥",f:"All"},
          {label:"Critical",val:stats.critical,color:C.crit,icon:"🚨",f:"Critical"},
          {label:"High",val:stats.high,color:C.high,icon:"⚠️",f:"High"},
          {label:"Moderate",val:stats.moderate,color:C.mod,icon:"📊",f:"Moderate"},
          {label:"Low",val:stats.low,color:C.low,icon:"✅",f:"Low"},
        ].map(s=>(
          <div key={s.label} onClick={()=>setFilter(s.f)} style={{
            background:filter===s.f?`${s.color}18`:C.card,borderRadius:14,padding:"14px",cursor:"pointer",
            border:`1px solid ${filter===s.f?s.color:C.border}`,transition:"all 0.2s",
          }}>
            <div style={{fontSize:18,marginBottom:4}}>{s.icon}</div>
            <div style={{fontSize:28,fontWeight:800,color:s.color,fontFamily:"'Lora',serif",lineHeight:1}}>{s.val}</div>
            <div style={{fontSize:10,color:C.muted,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.05em",marginTop:3}}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Seasonal alert banner */}
      {getSeasonalAlerts().slice(0,1).map((a,i)=>(
        <div key={i} style={{display:"flex",gap:10,alignItems:"center",padding:"10px 16px",borderRadius:10,background:`${a.color}10`,border:`1px solid ${a.color}30`,marginBottom:16}}>
          <span style={{fontSize:18}}>{a.icon}</span>
          <span style={{fontSize:12,color:C.text}}>{a.text}</span>
        </div>
      ))}

      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search patients or wards…"
        style={{width:"100%",padding:"10px 16px",background:C.card,border:`1px solid ${C.border}`,borderRadius:10,color:C.text,fontSize:13,fontFamily:"inherit",outline:"none",marginBottom:14,boxSizing:"border-box"}}/>

      <div style={{display:"grid",gap:10}}>
        {visible.map(p=>{
          const risk = getRisk(totalScore(p.scores),MAX_SCORE);
          const sc = totalScore(p.scores);
          const medA = analyseMeds(p.medications);
          const unactioned = p.fallIncidents.filter(i=>!i.actioned).length;
          const pendingTasks = p.tasks.filter(t=>!t.done).length;
          return (
            <div key={p.id} onClick={()=>onSelect(p)}
              style={{background:C.card,borderRadius:16,padding:"16px 20px",border:`1px solid ${risk.color}30`,cursor:"pointer",transition:"all 0.2s",boxShadow:"0 2px 8px #00000020"}}
              onMouseEnter={e=>{e.currentTarget.style.border=`1px solid ${risk.color}70`;e.currentTarget.style.boxShadow=`0 6px 24px ${risk.color}20`;}}
              onMouseLeave={e=>{e.currentTarget.style.border=`1px solid ${risk.color}30`;e.currentTarget.style.boxShadow="0 2px 8px #00000020";}}>
              <div style={{display:"grid",gridTemplateColumns:"1fr auto",gap:12,alignItems:"start"}}>
                <div>
                  <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:5}}>
                    <div style={{width:36,height:36,borderRadius:10,background:`${risk.color}20`,color:risk.color,display:"flex",alignItems:"center",justifyContent:"center",fontSize:13,fontWeight:800,fontFamily:"'Lora',serif",flexShrink:0}}>
                      {p.name.split(" ").map(n=>n[0]).join("")}
                    </div>
                    <div>
                      <div style={{fontWeight:700,fontSize:14,color:C.text,fontFamily:"'Lora',serif"}}>{p.name}</div>
                      <div style={{fontSize:11,color:C.muted}}>Age {p.age} · {p.ward} · Rm {p.room}</div>
                    </div>
                  </div>
                  <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
                    <Badge level={risk.label} small/>
                    {medA.found.length>0&&<Pill color={C.mod} small>💊 {medA.found.length} HR meds ({medA.level})</Pill>}
                    {p.fallHistory>0&&<Pill color={C.high} small>🔴 {p.fallHistory} falls</Pill>}
                    {unactioned>0&&<Pill color={C.high} small>⚠ {unactioned} unactioned incidents</Pill>}
                    {pendingTasks>0&&<Pill color={C.accent} small>📌 {pendingTasks} tasks</Pill>}
                    <span style={{fontSize:10,color:C.muted,marginLeft:"auto"}}>Assessed: {p.lastAssessed}</span>
                  </div>
                </div>
                <div style={{textAlign:"right",flexShrink:0}}>
                  <div style={{fontSize:26,fontWeight:800,color:risk.color,fontFamily:"'Lora',serif",lineHeight:1}}>{sc}</div>
                  <div style={{fontSize:9,color:C.muted}}>/{MAX_SCORE}</div>
                  <div style={{marginTop:5,width:80}}>
                    <Sparkline data={p.scoreHistory} color={risk.color} width={80} height={28}/>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── NEW PATIENT ────────────────────────────────────────────────
function NewPatient({ onSave, onCancel }) {
  const [step, setStep] = useState(0);
  const [info, setInfo] = useState({ name:"",age:"",ward:"",room:"",conditions:"",medications:"",notes:"",fallHistory:"0" });
  const [scores, setScores] = useState(emptyScores());
  const [open, setOpen] = useState(null);

  function submit() {
    const total = totalScore(scores);
    const risk = getRisk(total, MAX_SCORE);
    onSave({ id:Date.now(), name:info.name, age:+info.age, ward:info.ward, room:info.room||"—",
      clinician:"Dr. A. Clarke", lastAssessed:new Date().toISOString().slice(0,10),
      riskLevel:risk.label, scores, medications:info.medications.split(",").map(m=>m.trim()).filter(Boolean),
      conditions:info.conditions.split(",").map(c=>c.trim()).filter(Boolean),
      notes:info.notes, fallHistory:+info.fallHistory, fallIncidents:[], tasks:[],
      scoreHistory:[{ date:new Date().toISOString().slice(0,10), score:total }],
    });
  }

  if (step===0) return (
    <div style={{maxWidth:540}}>
      <button onClick={onCancel} style={{background:"none",border:"none",cursor:"pointer",color:C.accent,fontSize:12,fontWeight:700,marginBottom:16,padding:0}}>← Cancel</button>
      <h2 style={{fontFamily:"'Lora',serif",margin:"0 0 20px",color:C.text}}>New Patient</h2>
      {[
        {l:"Full Name *",k:"name",t:"text",p:"e.g. Jean Sutherland"},
        {l:"Age *",k:"age",t:"number",p:""},
        {l:"Ward *",k:"ward",t:"text",p:"e.g. Geriatrics A"},
        {l:"Room",k:"room",t:"text",p:"e.g. 204"},
        {l:"Medical Conditions (comma-separated)",k:"conditions",t:"text",p:"e.g. Osteoporosis, Hypertension"},
        {l:"Medications (comma-separated)",k:"medications",t:"text",p:"e.g. Warfarin, Furosemide"},
        {l:"Falls last 12 months",k:"fallHistory",t:"number",p:"0"},
        {l:"Clinical Notes",k:"notes",t:"text",p:"Optional"},
      ].map(f=>(
        <div key={f.k} style={{marginBottom:12}}>
          <label style={{fontSize:11,fontWeight:700,color:C.muted,display:"block",marginBottom:3}}>{f.l}</label>
          <input type={f.t} value={info[f.k]} placeholder={f.p}
            onChange={e=>setInfo(i=>({...i,[f.k]:e.target.value}))}
            style={{width:"100%",padding:"9px 12px",background:C.panel,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:13,fontFamily:"inherit",outline:"none",boxSizing:"border-box"}}/>
        </div>
      ))}
      <button onClick={()=>setStep(1)} disabled={!info.name||!info.age||!info.ward}
        style={{background:(!info.name||!info.age||!info.ward)?C.border:C.accent,color:(!info.name||!info.age||!info.ward)?C.muted:"#fff",border:"none",borderRadius:10,padding:"11px 24px",fontSize:13,fontWeight:700,cursor:"pointer",width:"100%",marginTop:8,fontFamily:"inherit"}}>
        Proceed to Risk Scoring →
      </button>
    </div>
  );

  return (
    <div>
      <button onClick={()=>setStep(0)} style={{background:"none",border:"none",cursor:"pointer",color:C.accent,fontSize:12,fontWeight:700,marginBottom:16,padding:0}}>← Patient Info</button>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:18,flexWrap:"wrap",gap:10}}>
        <h2 style={{fontFamily:"'Lora',serif",margin:0,color:C.text}}>Risk Scoring — {info.name}</h2>
        <div style={{textAlign:"right"}}>
          <div style={{fontSize:28,fontWeight:800,color:getRisk(totalScore(scores),MAX_SCORE).color,fontFamily:"'Lora',serif",lineHeight:1}}>{totalScore(scores)}/{MAX_SCORE}</div>
          <Badge level={getRisk(totalScore(scores),MAX_SCORE).label}/>
        </div>
      </div>
      <div style={{display:"grid",gap:10,marginBottom:20}}>
        {DOMAINS.map(d=>{
          const isOpen=open===d.id;
          const ds=domainScore(d,scores);
          const dr=getRisk(ds,domainMax(d));
          return (
            <div key={d.id} style={{background:C.card,borderRadius:14,border:`1px solid ${isOpen?d.color:C.border}`,overflow:"hidden"}}>
              <div onClick={()=>setOpen(isOpen?null:d.id)} style={{padding:"12px 16px",cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <span style={{fontSize:18}}>{d.icon}</span>
                  <span style={{fontWeight:700,fontSize:13,color:C.text}}>{d.label}</span>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <Badge level={dr.label} small/>
                  <span style={{fontSize:16,fontWeight:700,color:dr.color,fontFamily:"'Lora',serif"}}>{ds}/{domainMax(d)}</span>
                </div>
              </div>
              {isOpen&&d.subs.map((item,idx)=>{
                const val=scores[item.id]||0;
                return (
                  <div key={item.id} style={{padding:"12px 16px",borderTop:`1px solid ${C.border}`}}>
                    <div style={{fontWeight:700,fontSize:12,color:C.text,marginBottom:6}}>{item.label}</div>
                    <div style={{display:"flex",flexDirection:"column",gap:4}}>
                      {item.opts.map((opt,vi)=>(
                        <label key={vi} style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",padding:"6px 10px",borderRadius:7,fontSize:12,background:val===vi?`${d.color}18`:C.panel,border:`1px solid ${val===vi?d.color:C.border}`,color:val===vi?C.text:C.muted,fontWeight:val===vi?700:400}}>
                          <input type="radio" name={item.id} value={vi} checked={val===vi} onChange={()=>setScores(s=>({...s,[item.id]:vi}))} style={{accentColor:d.color}}/>
                          {opt}
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <button onClick={submit} style={{background:C.accent,color:"#fff",border:"none",borderRadius:10,padding:"12px 28px",fontSize:14,fontWeight:700,cursor:"pointer",fontFamily:"inherit",boxShadow:`0 4px 14px ${C.accent}40`}}>
        Create Patient Record
      </button>
    </div>
  );
}

// ── ROOT APP ──────────────────────────────────────────────────
export default function SafeStep() {
  const [patients, setPatients] = useState(SAMPLE_PATIENTS);
  const [view, setView] = useState("dashboard");
  const [selected, setSelected] = useState(null);

  useEffect(()=>{
    const l=document.createElement("link");l.href=FONT;l.rel="stylesheet";document.head.appendChild(l);
  },[]);

  function updatePatient(updated) {
    setPatients(ps => ps.map(p => p.id===updated.id?updated:p));
    if (selected?.id===updated.id) setSelected(updated);
  }

  function addPatient(p) { setPatients(ps=>[p,...ps]); setView("dashboard"); }

  const NAV = [
    { id:"dashboard", icon:"🏥", label:"Dashboard" },
    { id:"analytics", icon:"📊", label:"Analytics" },
    { id:"incidents", icon:"📌", label:"Incidents" },
    { id:"tasks", icon:"✅", label:"Tasks" },
    { id:"aitools", icon:"🤖", label:"AI Tools" },
    { id:"new", icon:"＋", label:"New Patient" },
  ];

  const pendingTaskCount = patients.reduce((s,p)=>s+p.tasks.filter(t=>!t.done).length,0);
  const unactionedCount = patients.reduce((s,p)=>s+p.fallIncidents.filter(i=>!i.actioned).length,0);

  return (
    <div style={{display:"flex",minHeight:"100vh",background:C.bg,fontFamily:"'Sora',sans-serif",color:C.text}}>
      {/* Sidebar */}
      <div style={{width:200,background:C.panel,borderRight:`1px solid ${C.border}`,display:"flex",flexDirection:"column",flexShrink:0,position:"sticky",top:0,height:"100vh",overflowY:"auto"}}>
        <div style={{padding:"20px 16px 12px",borderBottom:`1px solid ${C.border}`}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <div style={{width:32,height:32,borderRadius:9,background:`linear-gradient(135deg,${C.accent},#7bb3ff)`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>🛡️</div>
            <div>
              <div style={{fontFamily:"'Lora',serif",fontSize:15,fontWeight:700,color:C.text}}>SafeStep</div>
              <div style={{fontSize:9,color:C.muted,fontWeight:600,letterSpacing:"0.07em",textTransform:"uppercase"}}>Fall Prevention</div>
            </div>
          </div>
          <div style={{marginTop:14,padding:"8px 10px",background:C.card,borderRadius:8,fontSize:11}}>
            <div style={{color:C.text,fontWeight:600}}>Dr. A. Clarke</div>
            <div style={{color:C.muted}}>Geriatrics · Ward A & B</div>
          </div>
        </div>
        <nav style={{padding:"10px 8px",flex:1}}>
          {NAV.map(n=>{
            const isActive = view===n.id;
            const badge = n.id==="tasks"?pendingTaskCount:n.id==="incidents"?unactionedCount:0;
            return (
              <button key={n.id} onClick={()=>{ setView(n.id); if(n.id!=="assess") setSelected(null); }}
                style={{
                  display:"flex",alignItems:"center",gap:8,width:"100%",padding:"9px 12px",borderRadius:9,border:"none",
                  background:isActive?C.accentDim:"transparent",color:isActive?C.accent:C.muted,
                  cursor:"pointer",fontFamily:"inherit",fontSize:12,fontWeight:700,marginBottom:2,
                  textAlign:"left",transition:"all 0.15s",position:"relative",
                }}>
                <span style={{fontSize:14}}>{n.icon}</span>{n.label}
                {badge>0&&<span style={{marginLeft:"auto",background:C.high,color:"#fff",borderRadius:"50%",width:18,height:18,display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,fontWeight:800}}>{badge}</span>}
              </button>
            );
          })}
        </nav>
        <div style={{padding:"10px 12px 16px",fontSize:10,color:C.dim}}>
          {patients.length} patients · v2.0
        </div>
      </div>

      {/* Main */}
      <div style={{flex:1,overflowY:"auto",padding:"28px 28px"}}>
        {view==="dashboard"&&(
          <>
            <div style={{marginBottom:22}}>
              <h1 style={{fontFamily:"'Lora',serif",fontSize:24,margin:"0 0 3px",color:C.text}}>Patient Dashboard</h1>
              <p style={{margin:0,color:C.muted,fontSize:12}}>Click any patient to open their comprehensive 9-domain fall risk assessment.</p>
            </div>
            <Dashboard patients={patients} onSelect={p=>{setSelected(p);setView("assess");}}/>
          </>
        )}
        {view==="assess"&&selected&&(
          <AssessmentView patient={selected} onBack={()=>setView("dashboard")} onSave={p=>{updatePatient(p);}} />
        )}
        {view==="analytics"&&<WardAnalytics patients={patients}/>}
        {view==="incidents"&&<IncidentLog patients={patients} onUpdate={updatePatient}/>}
        {view==="tasks"&&<TasksBoard patients={patients} onUpdate={updatePatient}/>}
        {view==="aitools"&&<AITools patients={patients}/>}
        {view==="new"&&<NewPatient onSave={addPatient} onCancel={()=>setView("dashboard")}/>}
      </div>
    </div>
  );
}
