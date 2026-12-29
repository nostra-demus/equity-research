// One class name, one owner. Every stylesheet lands on the same page, so a name used by two of them mixes
// two designs: the news check popup (.intake in global.css) took the layout of the document dock (.intake in
// IntakeDock.css), and nobody saw why its form stretched the window. This reads every stylesheet and fails
// when a component file styles a class that global.css already styles.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const src = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const files = (fs.readdirSync(src, { recursive: true }) as string[]).filter((name) => name.endsWith('.css'))
/** The class each plain rule is about: `.a`, `.a:hover`, `.b.a` and `.a, .c` all style `.a` itself.
 *  `.b .a` styles it only inside something else, and `is-on` style states are shared words by design. */
function ownedClasses(sheet: string): Map<string, string> {
  const owned = new Map<string, string>()
  for (const [, prelude] of sheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{/g)) {
    if (prelude.trim().startsWith('@')) continue
    for (const selector of prelude.split(',').map((part) => part.trim())) {
      if (/[\s>+~]/.test(selector)) continue
      const compound = selector.replace(/:(?:not|is|where|has)\([^)]*\)|\[[^\]]*\]|::?[\w-]+(?:\([^)]*\))?/g, '')
      const last = [...compound.matchAll(/\.([a-zA-Z][\w-]*)/g)].at(-1)?.[1]
      if (last && !last.startsWith('is-') && !owned.has(last)) owned.set(last, selector)
    }
  }
  return owned
}
assert.deepEqual([...ownedClasses('.modal.dock { } .a:hover, .b[data-x] { } .c .d { } @media (x) { .e { } } .f.is-on { }').keys()], ['dock', 'a', 'b', 'e'],
  'the popup that started this was written `.modal.intake`, so a compound selector counts')
const css = (name: string) => fs.readFileSync(path.join(src, name), 'utf8')

// Workspace.css places the shared panes on purpose; mobile.css is a separate page that never loads global.css;
// tokens.css sets the accent variables on the app root.
const ON_PURPOSE = new Set([path.join('components', 'Workspace.css'), path.join('mobile', 'styles', 'mobile.css'), path.join('styles', 'tokens.css')])
const globalFile = path.join('styles', 'global.css')
const shared = ownedClasses(css(globalFile))
assert.ok(shared.size > 500 && files.length > 15, 'the stylesheets were found and read')
for (const name of files) {
  if (name === globalFile || ON_PURPOSE.has(name)) continue
  const clash = [...ownedClasses(css(name))].filter(([cls]) => shared.has(cls)).map(([cls, selector]) => `${selector} and ${shared.get(cls)}`)
  assert.deepEqual(clash, [], `${name} styles a class that global.css already owns: rename it`)
}

// A card in a scrolling column keeps its own height. Without this the browser squeezed eight cards into the
// space of three and cut their text in half.
assert.match(css(globalFile), /^\.taskcard \{ flex: none;/m)

console.log('styleClashes: one owner per class name, task cards keep their height')
