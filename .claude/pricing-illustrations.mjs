// Documentation examples only: never used to set subscription terms.
// Run from the repo root with Playwright installed. --check validates captions/alt text only.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'

const plan = { monthlyDollars: 49.99, monthlyCredits: 5000 }
const money = value => `$${value.toFixed(2)}`
const credits = value => value.toLocaleString('en-US')
const price = money(plan.monthlyDollars)
const total = money(plan.monthlyDollars * 5)
const pool = credits(plan.monthlyCredits * 5)
const perSeat = credits(plan.monthlyCredits)
const assets = 'lindy-brand-assets/account-billing/billing'
// Keep the original artwork, including its fonts, logo, icons, stepper and frames.
const artworkCommit = '36eab112e80658a903553b3e028fcc675bab04f7'
// x, y, width, height, text, font size, weight, color, alignment, baseline
const examples = [
    {
        name: 'pay-per-seat', width: 1680, height: 944,
        caption: `Example at ${price} per seat. Your price and credits may differ; see Billing.`,
        alt: `Pay per seat. Share the credits. Five Team seats in this example cost ${price} each, or ${total} per month, and add at least ${pool} credits to the shared pool.`,
        patches: [
            [440, 593, 116, 47, price, 32, 400, '#625d58', 'left', 626],
            [1088, 592, 149, 48, total, 36, 600, '#1b1916', 'right', 626],
            [1157, 710, 222, 47, `From ${pool}`, 36, 600, '#1b1916', 'right', 744],
        ],
    },
    {
        name: 'every-seat-adds-credits', width: 1208, height: 584,
        caption: `Example with ${perSeat} monthly credits per seat. Your plan determines how many credits each seat adds.`,
        alt: `In this example, seats add from ${perSeat} monthly credits each: one adds ${perSeat}, three add ${credits(plan.monthlyCredits * 3)}, and five add at least ${pool} to the shared pool.`,
        patches: [
            [830, 88, 285, 40, `From ${perSeat} per seat`, 27, 400, '#807971', 'right', 119],
            ...[1, 3, 5].map((n, i) => [896, 166 + i * 105, 130, 45, credits(plan.monthlyCredits * n), 30, 600, '#1b1916', 'right', 196 + i * 105]),
        ],
    },
    {
        name: 'one-workspace-bill', width: 1857, height: 847,
        caption: 'Example workspace bill. Your price may differ; see Billing.',
        alt: `Example workspace bill for five Team seats at ${price} each, totaling ${total} for the month. Your price may differ.`,
        patches: [
            [751, 400, 170, 65, price, 46, 400, '#1b1916', 'left', 450],
            [1324, 400, 218, 65, total, 46, 400, '#1b1916', 'right', 450],
            [1324, 548, 218, 65, total, 46, 650, '#1b1916', 'right', 592],
        ],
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
if (process.argv.includes('--check')) {
    assert.equal(original, updated, 'Run the generator to update the captions and alt text')
    console.log('Pricing illustration captions and alt text match the example plan figures.')
} else {
    const fontResponse = await fetch('https://cdn.jsdelivr.net/npm/@fontsource-variable/inter@5.2.6/files/inter-latin-wght-normal.woff2', { signal: AbortSignal.timeout(30000) })
    assert(fontResponse.ok, 'Could not load the pinned Inter font')
    const font = Buffer.from(await fontResponse.arrayBuffer()).toString('base64')
    const { chromium } = await import('playwright')
    const browser = await chromium.launch({ headless: true })
    try {
        const tab = await browser.newPage()
        for (const example of examples) {
            const source = execFileSync('git', ['show', `${artworkCommit}:${assets}/${example.name}.png`], { maxBuffer: 4 * 1024 * 1024 }).toString('base64')
            const png = await tab.evaluate(async ({ example, source, font }) => {
                const face = new FontFace('Inter', `url(data:font/woff2;base64,${font})`, { weight: '100 900' })
                document.fonts.add(await face.load())
                const image = new Image()
                image.src = `data:image/png;base64,${source}`
                await image.decode()
                const canvas = document.createElement('canvas')
                canvas.width = example.width
                canvas.height = example.height
                const ctx = canvas.getContext('2d')
                ctx.drawImage(image, 0, 0)
                for (const [x, y, w, h, text, size, weight, color, align, baseline] of example.patches) {
                    // The row above each label is blank. Extend it over the old text,
                    // retaining the original card's background rather than adding a white box.
                    ctx.clearRect(x, y, w, h)
                    ctx.drawImage(image, x, y - 5, w, 1, x, y, w, h)
                    ctx.font = `${weight} ${size}px Inter`
                    ctx.fillStyle = color
                    ctx.textAlign = align
                    if (ctx.measureText(text).width > w) throw new Error(`Pricing label exceeds its artwork region: ${example.name}`)
                    ctx.fillText(text, align === 'right' ? x + w - 3 : x + 2, baseline)
                }
                return canvas.toDataURL('image/png').split(',')[1]
            }, { example, source, font })
            await writeFile(`${assets}/${example.name}.png`, Buffer.from(png, 'base64'))
        }
        await writeFile(page, updated)
    } finally {
        await browser.close()
    }
}
