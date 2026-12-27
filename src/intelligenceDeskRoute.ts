import { useEffect, useState } from 'react'
import { intelligenceSources, sourceRoles } from './intelligenceLibrary'
import { readClock } from './journalDates'
const sourceTypes = new Set(intelligenceSources.map((s) => s.type))
const regions = new Set(intelligenceSources.flatMap((s) => s.region))
const views = ['briefings', 'missions', 'sources', 'maintenance']
function fromHash() {
  const p = new URLSearchParams(location.hash.split('?')[1])
  return {
    view: views.includes(p.get('view') || '') ? p.get('view')! : 'briefings',
    q: p.get('q') || '',
    category: p.get('category') || '全部',
    type: sourceTypes.has(p.get('type') || '') ? p.get('type')! : '全部',
    region: regions.has(p.get('region') || '') ? p.get('region')! : '全部地区',
    role: Object.hasOwn(sourceRoles, p.get('role') || '') ? p.get('role')! : '',
    watch: p.get('watch') === '1',
    source: p.get('source') || '',
    order: readClock(p.get('order')),
    period: /^\d{4}(-(0[1-9]|1[0-2]))?$/.test(p.get('period') || '')
      ? p.get('period')!
      : '',
  }
}
const defaults = {
  view: 'briefings',
  q: '',
  category: '全部',
  type: '全部',
  region: '全部地区',
  role: '',
  watch: false,
  source: '',
  order: readClock('published'),
  period: '',
}
export function useIntelligenceDeskRoute() {
  const [filters, set] = useState(fromHash)
  useEffect(() => {
    const sync = () => set(fromHash())
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])
  function update(
    change: Partial<typeof defaults>,
    replace = false,
    reset = false,
  ) {
    const next = { ...(reset ? defaults : filters), ...change },
      p = new URLSearchParams()
    for (const [key, value] of Object.entries(next)) {
      if (value !== defaults[key as keyof typeof defaults])
        p.set(key, key === 'watch' ? '1' : String(value))
    }
    if(!reset && next.view==='briefings'){
      const current=new URLSearchParams(location.hash.split('?')[1])
      for(const field of ['sequence','observation','channel']){
        const value=current.get(field)
        if(value)p.set(field,value)
      }
    }
    const hash = '#/intelligence' + (p.size ? '?' + p : '')
    if (location.hash !== hash) {
      if (replace) history.replaceState(history.state, '', hash)
      else location.hash = hash
    }
    set(next)
  }
  return { filters, update }
}
