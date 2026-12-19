import {test,expect} from '@playwright/test'
import {research,analysis,recommendations,metadata} from './fixtures.mjs'
import {groundedEvidence} from '../lib/engine.mjs'
import {scorePillars} from '../lib/schema.mjs'
const data={stage:'complete',asOf:'2026-12-19',framework:'ISSB',research,analysis:{...analysis,scores:scorePillars(research)},...recommendations,...groundedEvidence(metadata)}
test('real missing-key response, quick select, and mobile layout',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/')
 await expect(page.getByRole('heading',{name:/corporate responsibility/})).toBeVisible()
 await page.getByRole('button',{name:'Microsoft ↗'}).click()
 await expect(page.locator('.error[role=alert]')).toContainText('GOOGLE_GENERATIVE_AI_API_KEY')
 await expect(page.getByRole('button',{name:'Research company →'})).toBeEnabled()
 await page.setViewportSize({width:375,height:810})
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
 expect(errors).toEqual([])
})
test('mocked three-stage progress, report citations, filters, Markdown and complete print',async({page})=>{
 const calls=[]
 await page.route('**/api/*',async route=>{
  const stage=route.request().url().split('/').pop();calls.push(stage)
  await new Promise(resolve=>setTimeout(resolve,100))
  await route.fulfill({status:200,contentType:'application/x-ndjson',body:[{type:'progress',message:'Synthetic test in progress'},{type:'result',data,envelope:stage==='recommend'?undefined:{payload:'synthetic',signature:'synthetic'}}].map(v=>JSON.stringify(v)+'\n').join('')})
 })
 await page.goto('/')
 await page.getByLabel('Company name or stock ticker').fill('Test Company')
 await page.getByRole('button',{name:'Research company →'}).click()
 await expect(page.getByRole('heading',{name:'Test Company',exact:true})).toBeVisible()
 expect(calls).toEqual(['research','analyze','recommend'])
 await expect(page.locator('.citations a').first()).toHaveAttribute('href','https://example.org/report')
 await expect(page.getByTitle('Google Search suggestions')).toBeVisible()
 await page.getByRole('tab',{name:'Gap & Risk Analysis'}).click()
 await expect(page.getByRole('heading',{name:'Disclosure maturity scorecard'})).toBeVisible()
 await expect(page.locator('.scorecards article')).toHaveCount(3)
 await page.getByRole('tab',{name:'Actionable Recommendations'}).click()
 await page.getByLabel('Audience',{exact:true}).selectOption('Institutional Investors')
 await expect(page.getByRole('heading',{name:'Test investor diligence',exact:true})).toBeVisible()
 await page.getByLabel('Time horizon',{exact:true}).selectOption('Long-Term / 18+ Months')
 await expect(page.getByText('No recommendations match these filters.')).toBeVisible()
 const downloadPromise=page.waitForEvent('download')
 await page.getByRole('button',{name:'Download Report (Markdown)'}).click()
 const download=await downloadPromise
 expect(download.suggestedFilename()).toBe('Test-Company-ESG.md')
 await page.emulateMedia({media:'print'})
 await expect(page.getByRole('heading',{name:'Executive summary',exact:true})).toBeVisible()
 await expect(page.getByRole('heading',{name:'Test evidence plan',exact:true})).toBeVisible()
 await expect(page.getByText('e1',{exact:true}).first()).toBeVisible()
 const pdf=await page.pdf()
 expect(pdf.length).toBeGreaterThan(1000)
})
test('cancels a pending run without showing a partial or stale report',async({page})=>{
 await page.route('**/api/research',async route=>{await new Promise(resolve=>setTimeout(resolve,1500));await route.abort()})
 await page.goto('/')
 await page.getByLabel('Company name or stock ticker').fill('Test Company')
 await page.getByRole('button',{name:'Research company →'}).click()
 await page.getByRole('button',{name:'Cancel research'}).click()
 await expect(page.locator('.error[role=alert]')).toContainText('cancelled')
 await expect(page.locator('.dashboard')).toHaveCount(0)
})
