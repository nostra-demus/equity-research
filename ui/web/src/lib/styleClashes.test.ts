// One class name, one owner. Every stylesheet lands on the same page, so a name used by two of them mixes
// two designs: the news check popup (.intake in global.css) took the layout of the document dock (.intake in
// IntakeDock.css), and nobody saw why its form stretched the window. This reads every stylesheet and fails
// when a component file styles a bare class that global.css already styles.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const files = (fs.readdirSync(src, { recursive: true }) as string[]).filter((name) => name.endsWith('.css'))
const bareClasses = (css: string) => new Set([...css.matchAll(/^\.([a-zA-Z][\w-]*)\s*\{/gm)].map((match) => match[1]))
const css = (name: string) => fs.readFileSync(path.join(src, name), 'utf8')

// Workspace.css places the shared panes on purpose; mobile.css is a separate page that never loads global.css.
const ON_PURPOSE = new Set([path.join('components', 'Workspace.css'), path.join('mobile', 'styles', 'mobile.css')])
const globalFile = path.join('styles', 'global.css')
const shared = bareClasses(css(globalFile))
assert.ok(shared.size > 500 && files.length > 15, 'the stylesheets were found and read')
for (const name of files) {
  if (name === globalFile || ON_PURPOSE.has(name)) continue
  const clash = [...bareClasses(css(name))].filter((cls) => shared.has(cls))
  assert.deepEqual(clash, [], `${name} styles a class that global.css already owns: rename it`)
}

// A card in a scrolling column keeps its own height. Without this the browser squeezed eight cards into the
// space of three and cut their text in half.
assert.match(css(globalFile), /^\.taskcard \{ flex: none;/m)

console.log('styleClashes: one owner per class name, task cards keep their height')
