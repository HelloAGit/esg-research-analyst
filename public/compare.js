const $ = id => document.getElementById(id)
const STORAGE_KEY = 'canopy-v1'
const LAST_COMPARE_KEY = 'canopy-compare-last'

const topics = [
 ['Environmental','E1-6','Greenhouse gas emissions','Record gross Scope 1, 2 and 3 emissions, total emissions, units and boundaries.'],
 ['Environmental','E1-4','Climate targets','Identify the baseline, target year, emissions scopes and progress.'],
 ['Social','S1-14','Health and safety','Request injury rates, fatalities, workforce coverage and calculation methods.'],
 ['Social','S1-16','Pay metrics','Check the gender pay gap and annual total remuneration ratio with context.'],
 ['Governance','G1-3','Anti-corruption controls','Document prevention procedures, investigations and training for exposed roles.'],
 ['Governance','G1-4','Corruption incidents','Check confirmed cases, convictions, fines and corrective actions.']
]

const FAST_PRESETS = [
 { a: 'Microsoft', b: 'Apple', period: 'FY 2024', tag: 'Big Tech · CDP & ESG reports' },
 { a: 'Unilever', b: 'Nestlé', period: 'FY 2024', tag: 'Consumer Goods · GRI/ESRS' },
 { a: 'NVIDIA', b: 'Intel', period: 'FY 2024', tag: 'Semiconductors · Scope 1–3' },
 { a: 'Schneider Electric', b: 'Ørsted', period: 'FY 2024', tag: 'Energy Transition · EU reporters' },
 { a: 'Salesforce', b: 'SAP', period: 'FY 2024', tag: 'Enterprise Software · CSRD-ready' }
]

const groups = ['All', 'Environmental', 'Social', 'Governance', 'Gaps & Differences']

const esc = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const safe = url => { try { return ['http:','https:'].includes(new URL(url).protocol) } catch { return false } }

let currentComparison = null
let activeFilter = 'All'
let busy = false

function loadSavedReviews() {
 try {
  const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY))
  return Array.isArray(parsed) ? parsed : []
 } catch {
  return []
 }
}

function saveReviewsList(list) {
 try {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  return true
 } catch {
  return false
 }
}

function findCachedReview(company, period) {
 const cNorm = company.trim().toLowerCase()
 const pNorm = period.trim().toLowerCase()
 return loadSavedReviews().find(r =>
  !r.demo &&
  String(r.company || '').trim().toLowerCase() === cNorm &&
  String(r.period || '').trim().toLowerCase() === pNorm
 ) || null
}

function setStatus(text, kind = '') {
 const el = $('compare-status')
 if (!el) return
 el.textContent = text
 el.className = kind
}

function setBusy(state) {
 busy = state
 for (const id of ['company-a', 'company-b', 'compare-period', 'run-compare', 'swap-companies', 'rerun-fresh', 'use-cache', 'fast-mode']) {
  const el = $(id)
  if (el) el.disabled = state
 }
 for (const btn of document.querySelectorAll('.preset-card, .saved-chip')) {
  btn.disabled = state
 }
}

function renderSavedPicks() {
 const el = $('saved-picks')
 if (!el) return
 const saved = loadSavedReviews().filter(r => !r.demo && r.company && r.period)
 if (!saved.length) {
  el.innerHTML = ''
  return
 }

 // Group saved reviews by period to find instant pairs
 const byPeriod = new Map()
 for (const r of saved) {
  const key = r.period.trim().toLowerCase()
  if (!byPeriod.has(key)) byPeriod.set(key, [])
  const arr = byPeriod.get(key)
  if (!arr.some(x => x.company.trim().toLowerCase() === r.company.trim().toLowerCase())) {
   arr.push(r)
  }
 }

 const instantPairs = []
 for (const arr of byPeriod.values()) {
  if (arr.length >= 2) {
   instantPairs.push({ a: arr[0].company, b: arr[1].company, period: arr[0].period })
  }
 }

 el.innerHTML = `<div class="preset-block saved-block">
  <div class="preset-label"><b>Saved in this browser (instant reuse)</b> <span>Already researched reviews load without waiting for a new search</span></div>
  <div class="saved-chips">
   ${instantPairs.map((p, i) => `<button type="button" class="saved-chip instant-pair" data-pair-a="${esc(p.a)}" data-pair-b="${esc(p.b)}" data-pair-period="${esc(p.period)}">⚡ Compare ${esc(p.a)} vs ${esc(p.b)} (${esc(p.period)})</button>`).join('')}
   ${saved.slice(0, 8).map(r => `<button type="button" class="saved-chip" data-fill-company="${esc(r.company)}" data-fill-period="${esc(r.period)}">${esc(r.company)} · ${esc(r.period)}</button>`).join('')}
  </div>
 </div>`
}

function renderPresets() {
 const el = $('preset-pairs')
 if (!el) return
 el.innerHTML = FAST_PRESETS.map((p, i) => {
  const cachedA = findCachedReview(p.a, p.period)
  const cachedB = findCachedReview(p.b, p.period)
  const badge = cachedA && cachedB ? 'Instant (cached)' : cachedA || cachedB ? '1 cached · Fast' : 'Fast parallel'
  return `<button type="button" class="preset-card" data-preset="${i}">
   <span class="preset-title">${esc(p.a)} <small>vs</small> ${esc(p.b)}</span>
   <span class="preset-meta">${esc(p.period)} · ${esc(p.tag)}</span>
   <span class="preset-speed">${badge}</span>
  </button>`
 }).join('')
}

function saveCompanyToReviews(sideData) {
 if (!sideData || !sideData.company) return false
 const list = loadSavedReviews()
 const cNorm = sideData.company.trim().toLowerCase()
 const pNorm = String(sideData.period || '').trim().toLowerCase()
 const nextItem = {
  company: sideData.company,
  period: sideData.period,
  live: true,
  researchedAt: sideData.researchedAt || new Date().toISOString(),
  summary: sideData.summary || '',
  sources: Array.isArray(sideData.sources) ? sideData.sources : [],
  gaps: sideData.gaps && typeof sideData.gaps === 'object' ? sideData.gaps : {},
  records: sideData.records && typeof sideData.records === 'object' ? sideData.records : {}
 }
 const idx = list.findIndex(r => !r.demo && String(r.company || '').trim().toLowerCase() === cNorm && String(r.period || '').trim().toLowerCase() === pNorm)
 if (idx >= 0) {
  list[idx] = nextItem
 } else {
  list.unshift(nextItem)
 }
 const ok = saveReviewsList(list)
 if (ok) {
  renderSavedPicks()
  renderPresets()
 }
 return ok
}

function renderComparison() {
 const container = $('compare-results')
 if (!currentComparison) {
  container.hidden = true
  return
 }
 container.hidden = false

 const { period, elapsedMs, companyA: a, companyB: b, comparison } = currentComparison
 const countA = Object.keys(a.records || {}).length
 const countB = Object.keys(b.records || {}).length
 const sec = elapsedMs ? `${(elapsedMs / 1000).toFixed(1)}s` : ''
 const cacheNote = a.fromCache && b.fromCache
  ? 'Reused both saved reviews'
  : a.fromCache
   ? `Reused saved ${a.company} + live search for ${b.company}`
   : b.fromCache
    ? `Live search for ${a.company} + reused saved ${b.company}`
    : 'Live parallel web search'

 $('save-a').textContent = `Save ${a.company} to Reviews`
 $('save-b').textContent = `Save ${b.company} to Reviews`

 $('compare-hero').innerHTML = `
  <div class="compare-hero-top">
   <div>
    <small>Head-to-head ESG comparison · ${esc(period)}${sec ? ` · ${esc(sec)}` : ''} · ${esc(cacheNote)}</small>
    <h1>${esc(a.company)} <span class="vs-sep">vs</span> ${esc(b.company)}</h1>
    ${comparison?.overview ? `<p class="summary">${esc(comparison.overview)}</p>` : ''}
   </div>
   <div class="score-cards">
    <div class="score-box">
     <span class="score-name">${esc(a.company)}</span>
     <strong>${countA}<span> / 6</span></strong>
     <small>${a.fromCache ? 'Saved review' : 'Live web research'}</small>
    </div>
    <div class="score-box">
     <span class="score-name">${esc(b.company)}</span>
     <strong>${countB}<span> / 6</span></strong>
     <small>${b.fromCache ? 'Saved review' : 'Live web research'}</small>
    </div>
   </div>
  </div>
  <div class="pillar-bars">
   ${['Environmental', 'Social', 'Governance'].map(pillar => {
    const pA = topics.filter(([g], i) => g === pillar && a.records?.[i]).length
    const pB = topics.filter(([g], i) => g === pillar && b.records?.[i]).length
    return `<div class="pillar-bar-group">
     <div class="row"><b>${pillar}</b><span>${esc(a.company)} ${pA}/2 · ${esc(b.company)} ${pB}/2</span></div>
     <div class="dual-tracks">
      <div class="track" title="${esc(a.company)}: ${pA}/2"><div style="width:${50 * pA}%"></div></div>
      <div class="track track-b" title="${esc(b.company)}: ${pB}/2"><div style="width:${50 * pB}%"></div></div>
     </div>
    </div>`
   }).join('')}
  </div>`

 const pillars = Array.isArray(comparison?.pillars) ? comparison.pillars : []
 const diffs = Array.isArray(comparison?.keyDifferences) ? comparison.keyDifferences : []
 $('compare-insights').innerHTML = (pillars.length || diffs.length) ? `
  <div class="insights-card">
   ${pillars.length ? `<div class="pillar-grid">${pillars.map(p => `<div class="pillar-item"><b>${esc(p.pillar)}</b><p>${esc(p.takeaway)}</p></div>`).join('')}</div>` : ''}
   ${diffs.length ? `<div class="diffs-block"><b>Key disclosure differences</b><ul>${diffs.map(d => `<li>${esc(d)}</li>`).join('')}</ul></div>` : ''}
  </div>` : ''

 $('compare-filters').innerHTML = groups.map(g => `<button type="button" class="${activeFilter === g ? 'active' : ''}">${g}</button>`).join('')

 const renderSideCell = (side, i) => {
  const r = side.records?.[i]
  const gap = side.gaps?.[i]
  return `<div class="compare-cell">
   <div class="row"><span class="cell-company">${esc(side.company)}</span><em class="${r ? 'good' : ''}">${r ? (r.live ? 'Web evidence' : 'Saved evidence') : 'Missing evidence'}</em></div>
   ${r ? `<blockquote>${esc(r.quote)}</blockquote>
    ${safe(r.url) ? `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.source)} ↗</a>` : r.source ? `<span class="source-label">${esc(r.source)}</span>` : ''}
    ${r.note ? `<p>${esc(r.note)}</p>` : ''}` : gap ? `<p class="gap-note"><b>Research note</b> &nbsp; ${esc(gap)}</p>` : '<p class="muted-empty">No public disclosure located for this fiscal year.</p>'}
  </div>`
 }

 $('compare-matrix').innerHTML = topics.map(([group, code, title, action], i) => {
  const hasA = Boolean(a.records?.[i])
  const hasB = Boolean(b.records?.[i])
  if (activeFilter !== 'All' && activeFilter !== group && !(activeFilter === 'Gaps & Differences' && (!hasA || !hasB))) return ''
  return `<article class="compare-topic">
   <div class="compare-topic-head">
    <div><b>${group} · ${code}</b><h3>${title}</h3></div>
    <span class="checklist-hint">${action}</span>
   </div>
   <div class="compare-cols">
    ${renderSideCell(a, i)}
    ${renderSideCell(b, i)}
   </div>
  </article>`
 }).join('') || '<p>Both companies have recorded evidence for all six topics. Switch to All to review every disclosure.</p>'

 const sourcesA = (Array.isArray(a.sources) ? a.sources : []).filter(s => s && safe(s.url))
 const sourcesB = (Array.isArray(b.sources) ? b.sources : []).filter(s => s && safe(s.url))
 $('compare-sources').innerHTML = (sourcesA.length || sourcesB.length) ? `
  <div class="sources-card">
   <h3>Grounded web sources</h3>
   <div class="compare-cols">
    <div>
     <b>${esc(a.company)} (${sourcesA.length})</b>
     ${sourcesA.length ? `<ul>${sourcesA.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title || s.url)} ↗</a></li>`).join('')}</ul>` : '<p class="muted-empty">No web citations attached.</p>'}
    </div>
    <div>
     <b>${esc(b.company)} (${sourcesB.length})</b>
     ${sourcesB.length ? `<ul>${sourcesB.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title || s.url)} ↗</a></li>`).join('')}</ul>` : '<p class="muted-empty">No web citations attached.</p>'}
    </div>
   </div>
  </div>` : ''
}

async function runComparison({ companyA, companyB, period, forceFresh = false }) {
 if (busy) return
 const aName = String(companyA ?? '').trim()
 const bName = String(companyB ?? '').trim()
 const fy = String(period ?? '').trim()

 if (!aName || !bName || !fy) {
  setStatus('Enter two company names and a fiscal year to compare.', 'error')
  return
 }
 if (aName.toLowerCase() === bName.toLowerCase()) {
  setStatus('Choose two different companies to compare.', 'error')
  return
 }

 const useCache = !forceFresh && Boolean($('use-cache')?.checked)
 const fast = Boolean($('fast-mode')?.checked)
 const cachedA = useCache ? findCachedReview(aName, fy) : null
 const cachedB = useCache ? findCachedReview(bName, fy) : null

 setBusy(true)
 const startMsg = cachedA && cachedB
  ? `Comparing saved reviews for ${aName} vs ${bName} (${fy})…`
  : cachedA
   ? `Reusing saved ${aName} and researching ${bName} (${fy}) live…`
   : cachedB
    ? `Researching ${aName} live and reusing saved ${bName} (${fy})…`
    : `Searching live web disclosures for ${aName} and ${bName} (${fy}) in parallel…`
 setStatus(startMsg, 'loading')

 const stage1 = setTimeout(() => {
  if (busy) setStatus(`Extracting ESRS metrics across both companies for ${fy}…`, 'loading')
 }, 4500)
 const stage2 = setTimeout(() => {
  if (busy) setStatus(`Synthesizing side-by-side comparison for ${aName} vs ${bName}…`, 'loading')
 }, 10000)

 try {
  const res = await fetch('/api/compare', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({
    companyA: aName,
    companyB: bName,
    period: fy,
    fast,
    ...(cachedA ? { cachedA } : {}),
    ...(cachedB ? { cachedB } : {})
   })
  })
  const data = await res.json().catch(() => ({ error: 'Comparison endpoint unavailable. Check server setup.' }))
  if (!res.ok || data.error) throw Error(data.error || 'Comparison failed.')

  currentComparison = data
  activeFilter = 'All'
  try { sessionStorage.setItem(LAST_COMPARE_KEY, JSON.stringify(data)) } catch {}
  renderComparison()

  const sec = data.elapsedMs ? ` in ${(data.elapsedMs / 1000).toFixed(1)}s` : ''
  setStatus(`Comparison ready for ${data.companyA.company} vs ${data.companyB.company} (${data.period})${sec}.`, 'ok')
 } catch (error) {
  setStatus(error.message || 'Comparison failed.', 'error')
 } finally {
  clearTimeout(stage1)
  clearTimeout(stage2)
  setBusy(false)
 }
}

$('run-compare').onclick = () => runComparison({
 companyA: $('company-a').value,
 companyB: $('company-b').value,
 period: $('compare-period').value
})

$('rerun-fresh').onclick = () => {
 if (!currentComparison) return
 runComparison({
  companyA: currentComparison.companyA.company,
  companyB: currentComparison.companyB.company,
  period: currentComparison.period,
  forceFresh: true
 })
}

$('swap-companies').onclick = () => {
 const tmp = $('company-a').value
 $('company-a').value = $('company-b').value
 $('company-b').value = tmp
}

$('print-compare').onclick = () => {
 activeFilter = 'All'
 renderComparison()
 window.print()
}

$('compare-filters').onclick = e => {
 if (e.target.matches('button')) {
  activeFilter = e.target.textContent
  renderComparison()
 }
}

$('save-a').onclick = () => {
 if (!currentComparison) return
 const ok = saveCompanyToReviews(currentComparison.companyA)
 setStatus(ok ? `Saved ${currentComparison.companyA.company} (${currentComparison.period}) to Reviews.` : 'Could not save to browser storage.', ok ? 'ok' : 'error')
}

$('save-b').onclick = () => {
 if (!currentComparison) return
 const ok = saveCompanyToReviews(currentComparison.companyB)
 setStatus(ok ? `Saved ${currentComparison.companyB.company} (${currentComparison.period}) to Reviews.` : 'Could not save to browser storage.', ok ? 'ok' : 'error')
}

$('preset-pairs').onclick = e => {
 const btn = e.target.closest('.preset-card')
 if (!btn || busy) return
 const preset = FAST_PRESETS[Number(btn.dataset.preset)]
 if (!preset) return
 $('company-a').value = preset.a
 $('company-b').value = preset.b
 $('compare-period').value = preset.period
 runComparison({ companyA: preset.a, companyB: preset.b, period: preset.period })
}

$('saved-picks').onclick = e => {
 const btn = e.target.closest('.saved-chip')
 if (!btn || busy) return
 if (btn.dataset.pairA && btn.dataset.pairB) {
  $('company-a').value = btn.dataset.pairA
  $('company-b').value = btn.dataset.pairB
  $('compare-period').value = btn.dataset.pairPeriod
  runComparison({ companyA: btn.dataset.pairA, companyB: btn.dataset.pairB, period: btn.dataset.pairPeriod })
  return
 }
 const company = btn.dataset.fillCompany
 const period = btn.dataset.fillPeriod
 if (!company) return
 if (!$('company-a').value.trim() || ($('company-a').value.trim() && $('company-b').value.trim())) {
  $('company-a').value = company
 } else if ($('company-a').value.trim().toLowerCase() !== company.toLowerCase()) {
  $('company-b').value = company
 }
 if (period) $('compare-period').value = period
}

for (const id of ['company-a', 'company-b', 'compare-period']) {
 $(id).onkeydown = e => {
  if (e.key === 'Enter') {
   e.preventDefault()
   runComparison({
    companyA: $('company-a').value,
    companyB: $('company-b').value,
    period: $('compare-period').value
   })
  }
 }
}

renderSavedPicks()
renderPresets()

try {
 const last = JSON.parse(sessionStorage.getItem(LAST_COMPARE_KEY))
 if (last && last.companyA && last.companyB) {
  currentComparison = last
  $('company-a').value = last.companyA.company || ''
  $('company-b').value = last.companyB.company || ''
  $('compare-period').value = last.period || 'FY 2024'
  renderComparison()
 }
} catch {}
