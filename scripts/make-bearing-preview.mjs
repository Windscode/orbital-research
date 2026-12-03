import { readFile, writeFile } from 'node:fs/promises'
import { loadTypeScript } from './load-typescript.mjs'
const { crossings } = loadTypeScript('src/ProjectBearingData.ts')
const whole = JSON.parse(
  await readFile(
    new URL('../public/data/project-bearing/histories.json', import.meta.url),
    'utf8',
  ),
).curves.experiment
const samples = whole.filter((r, i) => i % 24 === 0 || i === whole.length - 1)
const loads = [110, 115, 120, 125].map((kN) => ({
  kN,
  pre: crossings(whole, kN, 'pre_peak')[0],
  post: crossings(whole, kN, 'post_peak')[0],
}))
await writeFile(
  new URL('../research/bearing-preview-v25.json', import.meta.url),
  JSON.stringify({ n: whole.length, samples, loads }) + '\n',
)
