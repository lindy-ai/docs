// Marketing examples only: never used to set a customer's subscription price.
// Run from the repo root with Playwright installed: node .claude/pricing-illustrations.mjs
// Use --check to validate the generated page text without launching a browser.
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'

const plan = { monthlyDollars: 49.99, monthlyCredits: 5000, seats: 5 }
const money = value => `$${value.toFixed(2)}`
const credits = value => value.toLocaleString('en-US')
const price = money(plan.monthlyDollars)
const total = money(plan.monthlyDollars * plan.seats)
const pool = credits(plan.monthlyCredits * plan.seats)
const perSeat = credits(plan.monthlyCredits)
const assets = 'lindy-brand-assets/account-billing/billing'
const examples = [
    {
        name: 'pay-per-seat', width: 1680, height: 944,
        caption: 'Illustrative starting plan. See the pricing page or Billing for current options.',
        alt: `Pay per seat. Share the credits. ${plan.seats} Team seats at ${price} each cost ${total} per month and add ${pool} credits to the shared pool.`,
        body: `<h1>Pay per seat. Share the credits.</h1><article><div class="row"><b>Seats</b><b>${plan.seats}</b></div><div class="row"><span>${plan.seats} seats × ${price}</span><span><b>${total}</b> per month</span></div><div class="row"><span>Monthly credits in your shared pool</span><b>${pool}</b></div></article>`,
    },
    {
        name: 'every-seat-adds-credits', width: 1208, height: 584,
        caption: 'Illustrative starting plan. Every paid seat adds credits to the shared pool.',
        alt: `At ${perSeat} monthly credits per seat, one seat adds ${perSeat} credits, three add ${credits(plan.monthlyCredits * 3)}, and ${plan.seats} add ${pool} to the shared pool.`,
        body: `<article><div class="row"><b>Every paid seat adds monthly credits</b><span>${perSeat} per seat</span></div>${[1, 3, plan.seats].map(n => `<div class="row"><span>${n} ${n === 1 ? 'seat' : 'seats'}</span><div class="track"><div style="width:${n / plan.seats * 100}%"></div></div><span><b>${credits(plan.monthlyCredits * n)}</b> credits</span></div>`).join('')}</article><p>Credits from every seat go into one shared pool for the whole team.</p>`,
    },
    {
        name: 'one-workspace-bill', width: 1857, height: 847,
        caption: 'Illustrative starting plan. All seats appear on one workspace bill.',
        alt: `Example workspace bill for ${plan.seats} Team seats at ${price} each, totaling ${total} for the month.`,
        body: `<article><div class="row"><div><h2>Workspace bill</h2><span>All seats on one bill</span></div><span>Example</span></div><div class="row"><span>Team plan, ${plan.seats} seats × ${price}</span><b>${total}</b></div><div class="row"><b>Total this month</b><b>${total}</b></div></article>`,
    },
]
const page = 'teammate/lindy-teammate-billing.mdx'
const original = await readFile(page, 'utf8')
let updated = original
for (const example of examples) {
    const pattern = new RegExp(`<Frame caption="[^"]*">\\s*<img src="/${assets}/${example.name}\\.png"[^>]* />\\s*</Frame>`)
    assert(pattern.test(updated), `Missing illustration: ${example.name}`)
    const frame = `<Frame caption="${example.caption}">\n  <img src="/${assets}/${example.name}.png" alt="${example.alt}" width="${example.width}" height="${example.height}"${example.name === 'pay-per-seat' ? '' : ' loading="lazy"'} />\n</Frame>`
    updated = updated.replace(pattern, frame)
}
assert(!/29\.99|149\.95|3,000 (monthly )?credits/.test(updated))
if (process.argv.includes('--check')) {
    assert.equal(original, updated, 'Run the generator to update the captions and alt text')
    console.log('Pricing illustration captions and alt text match the shared plan figures.')
} else {
    const { chromium } = await import('playwright')
    const browser = await chromium.launch({ headless: true })
    try {
        for (const example of examples) {
            const tab = await browser.newPage({ viewport: { width: example.width, height: example.height }, deviceScaleFactor: 1 })
            await tab.setContent(`<!doctype html><html lang="en"><meta charset="utf-8"><title>${example.name}</title><style>
                *{box-sizing:border-box}body{margin:0;width:100vw;height:100vh;background:radial-gradient(ellipse at left,#fbefce,transparent 70%),#f9f7f1;color:#201d18;font-family:Arial,sans-serif;display:flex;flex-direction:column;justify-content:center;padding:4.5%;gap:28px}
                h1{font-family:Georgia,serif;font-weight:400;text-align:center;font-size:6.2vw;margin:0 0 28px}h2{font-size:2.6vw;margin:0 0 8px}
                article{width:100%;max-width:1450px;margin:0 auto;background:white;border:2px solid #e5e0d6;border-radius:34px;padding:1.5% 4%;box-shadow:0 22px 44px #362d1710}
                .row{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:2.4vw 0;border-bottom:2px solid #eeebe5;font-size:2.35vw;white-space:nowrap}.row:last-child{border:0}span,p{color:#716b62}b{color:#201d18}p{font-size:2.1vw;text-align:center;margin:0}
                .track{width:36%;height:20px;background:#f0ede6;border-radius:20px;overflow:hidden}.track div{height:100%;background:#dfa933;border-radius:20px}
                </style><body>${example.body}</body></html>`)
            await tab.screenshot({ path: `${assets}/${example.name}.png` })
            await tab.close()
        }
        await writeFile(page, updated)
    } finally {
        await browser.close()
    }
}
