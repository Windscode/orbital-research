import { ArrowRight, ArrowUpRight } from 'lucide-react'
import type { ResearchCatalog } from './catalog'
import { articleHref, routesFor } from './articleLinks'

const kinds = {
  lesson: '原理',
  resource: '工具',
  vehicle: '档案',
  briefing: '情报',
}
export default function ReaderRoutes({
  id,
  references,
}: {
  id: string
  references: ResearchCatalog['references']
}) {
  const routes = routesFor(id)
  if (!routes.length) return null
  return (
    <section className="reader-trails">
      <h2>动手复核</h2>
      {routes.map((row) => (
        <article key={row.id}>
          <h3>{row.title}</h3>
          <a href={row.href} className="trail-start">
            {row.action}
            <ArrowRight size={17} />
          </a>
          <ul>
            {row.records
              .filter((k) => k !== id)
              .map((k) => {
                const ref = references[k]
                return (
                  ref && (
                    <li key={k}>
                      <a href={articleHref(ref)}>
                        <small>{kinds[ref.kind]}</small>
                        <span>{ref.title}</span>
                        <ArrowUpRight size={15} />
                      </a>
                    </li>
                  )
                )
              })}
          </ul>
        </article>
      ))}
    </section>
  )
}
