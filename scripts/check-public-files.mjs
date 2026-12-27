import { readFileSync, readdirSync, statSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'
import assert from 'node:assert/strict'

// Vite copies the public directory, including files ignored by git.
// Check both the input and actual output. Never log matching secret values.
const dist = process.argv.includes('--dist')
const roots = dist ? ['dist'] : ['public', 'src', 'research', 'docs']
const textual = new Set(
  'md html txt tsx ts js mjs jsx css py json xml svg csv lbl lblx tab crd tf tpc inp ccsds bdf vot adql geo'.split(
    ' ',
  ),
)
const forbiddenName =
  /(^|\/)(?:\.(?:env(?:\..*)?|git|vscode|idea|preview|cache)|__pycache__|node_modules|[Tt]est-[Rr]esults|[Ss]aved|[Ii]ntermediate|[Bb]inaries|[Dd]erived[Dd]ata[Cc]ache|[Tt]humbs\.db|\.DS_Store)(?:\/|$)|\.(?:pyo|pyc|pem|pfx|key|private|uproject|uplugin|uasset|umap|pdb|log|bak|orig|dmp|local|env)$/i
// A quoted prefix in a URL index can be followed by another key starting
// with a slash. Never let that delimiter close an earlier path segment.
// Home names with embedded spaces must still be caught.
const homeDirectory =
  /(?:^|[\s"'(=])\/(?:Users|home|mnt\/[a-z])\/[^/\s"'<>\x00-\x1f][^/"<>\r\n]*\/|(?:^|[\s"'(=])~\/(?:Documents|Desktop)\//m
for (const bad of [
  '/home/research/input',
  '"/Users/Luna Test/Documents"',
  '(/mnt/d/source/)',
  '~/Desktop/sample',
]) {
  assert.ok(homeDirectory.test(bad))
}
assert.ok(!homeDirectory.test('{"/home/":"group","/home/m":"next"}'))
const rules = [
  [
    'local drive',
    /(?:^|[\s"'(=])(?:[a-z]:(?:\/|\\+)(?:[^\s'"<>/\\]+[\/\\]|[^\s'"<>/\\]+?\.[a-z]{2,5})|file:\/\/\/)/im,
  ],
  ['home directory', homeDirectory],
  [
    'credential',
    /-----BEGIN (?:[A-Z0-9]+ )?PRIVATE KEY-----|(?:gh[pousr]_|github_pat_)[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|xox[baprs]-\d{8,}-/,
  ],
  [
    'temporary access URL',
    /[?&](?:X-Amz-(?:Credential|Signature|Security-Token)|AWSAccessKeyId|access_token|auth_token|X-Goog-(?:Credential|Signature)|sig(?:nature)?)=[^&\s"']{10,}/i,
  ],
  ['repository credentials', /https?:\/\/[^/\s:"']+:[^/\s"']+@[^/\s"']+/i],
  [
    'private project source',
    /\bAerospaceSimUE[\\/]+(?:Source|Content|Plugins|Config|Binaries|Saved|Tools)\b|(?:\b(?:Bridge|SimCore)[\\/]+[^\s"'<>]*\.(?:cpp|hpp|uproject|h)\b)/i,
  ],
]
const errors = []
let files = 0,
  bytes = 0,
  textFiles = 0,
  glb = 0
for (const root of roots) {
  for (const item of readdirSync(root, {
    withFileTypes: true,
    recursive: true,
  })) {
    const path = join(item.parentPath, item.name)
    const short = relative(root, path).split(sep).join('/')
    if (item.isSymbolicLink()) errors.push(path + ' symlink')
    if (!item.isFile()) continue
    if (forbiddenName.test(short)) errors.push(path + ' local/build artifact')
    files++
    bytes += statSync(path).size
    const ext = extname(item.name).toLowerCase().slice(1)
    let text
    if (textual.has(ext)) {
      text = readFileSync(path, 'utf8')
      textFiles++
    } else if (ext === 'glb') {
      const b = readFileSync(path)
      assert.equal(b.toString('ascii', 0, 4), 'glTF', path)
      assert.equal(b.toString('ascii', 16, 20), 'JSON', path)
      text = b.toString('utf8', 20, 20 + b.readUInt32LE(12))
      glb++
    } else continue
    for (const [reason, pattern] of rules)
      if (pattern.test(text)) errors.push(path + ' ' + reason)
  }
}
if (errors.length)
  throw Error(
    'Review these files before publishing:\n' + errors.slice(0, 20).join('\n'),
  )
console.log({ publicTree: roots, files, bytes, textFiles, glb })
