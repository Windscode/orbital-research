import type { Plugin } from 'vite'

// Only modules imported by the four corresponding cachedResource calls.
// Follow the static imports emitted by Rollup, skipping index.html's own CSS.
const views = {
  lessonIndex: ['KnowledgeDirectory', 'ReadingWorkspace', 'StudyArchive'],
  graph: ['KnowledgeMap'],
  toolIndex: ['ResearchHub', 'ResourceDirectory'],
  benchTools: ['ResearchHub', 'SoftwareFieldDesk'],
}

export function directoryStyleIndex(): Plugin {
  return {
    name: 'orbital-directory-style-index',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        if (!bundle) return
        const index: Record<string, string[]> = {}
        for (const [part, names] of Object.entries(views)) {
          const seen = new Set<string>(), styles = new Set<string>()
          function visit(file: string) {
            const item = bundle?.[file]
            if (!item || item.type !== 'chunk' || item.isEntry || seen.has(file)) return
            seen.add(file)
            item.imports.forEach(visit)
            item.viteMetadata?.importedCss.forEach(path => styles.add('./' + path))
          }
          for (const name of names) {
            const targets = Object.values(bundle).filter(
              c => c.type === 'chunk' && c.isDynamicEntry && c.name === name,
            )
            if (targets.length !== 1) throw new Error('Ambiguous dynamic view ' + name)
            visit(targets[0].fileName)
          }
          if (!styles.size) throw new Error('Missing directory CSS for ' + part)
          index[part] = Array.from(styles)
        }
        return [{ tag: 'meta', attrs: {
          name: 'orbital-directory-css', content: JSON.stringify(index),
        }, injectTo: 'head' }]
      },
    },
  }
}
