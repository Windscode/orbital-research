import { accessLabels } from './resourceAccess'
import {
  matrixAccess as accessOrder,
  matrixDomains as categories,
  countSoftwareMatrix,
} from './softwareMatrixData'
import type { DirectoryFilters } from './toolDirectoryRoute'
import type { Resource } from './types'

const shortNames = {
  open: '开放',
  source: '限源',
  commercial: '商业',
  restricted: '申请',
  data: '数据',
  standard: '规范',
}
const domainColors = ['#447da1','#927699','#488e8b','#b67a50','#799447']
export function SoftwareSpectrum({resources,category,choose}:{resources:Resource[];category:string;choose:(category:string)=>void}) {
  const counts=countSoftwareMatrix(resources).map(row=>row.reduce((sum,n)=>sum+n,0))
  return <section className="sw-spectrum" aria-label="按收录条数查看工程领域">
    <div className="sw-spectrum-line" aria-hidden="true">{categories.map((c,i)=>counts[i]>0 && <i key={c} style={{flex:counts[i],background:domainColors[i],opacity:category==='全部'||c===category?1:.22}}/>)}</div>
    <div className="sw-spectrum-key" role="group" aria-label="按领域查看工具">{categories.map((c,i)=><button key={c} disabled={!counts[i]} onClick={()=>choose(c===category?'全部':c)} aria-pressed={c===category} aria-label={c+'，收录 '+counts[i]+' 项'}><i style={{background:domainColors[i]}}/>{c}<small>{counts[i]}</small></button>)}</div>
  </section>
}
export default function SoftwareMatrix({
  resources,
  filters,
  choose,
}: {
  resources: Resource[]
  filters: DirectoryFilters
  choose: (category: string, access: string) => void
}) {
  const cells = countSoftwareMatrix(resources)
  const max = Math.max(1, ...cells.flat())
  return (
    <div className="sw-matrix">
      <table>
        <caption>按领域与使用条件统计。选中数字可筛选目录。</caption>
        <thead>
          <tr>
            <th scope="col">领域</th>
            {accessOrder.map((key) => (
              <th scope="col" key={key}>
                <button
                  title={accessLabels[key]}
                  aria-label={'筛选' + accessLabels[key]}
                  aria-pressed={
                    filters.access === accessLabels[key] &&
                    filters.category === '全部'
                  }
                  onClick={() =>
                    choose(
                      '全部',
                      filters.access === accessLabels[key]
                        ? '全部许可'
                        : accessLabels[key],
                    )
                  }
                >
                  {shortNames[key]}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {categories.map((name, i) => (
            <tr key={name}>
              <th scope="row">
                <button
                  aria-pressed={
                    name === filters.category && filters.access === '全部许可'
                  }
                  onClick={() =>
                    choose(
                      name === filters.category ? '全部' : name,
                      '全部许可',
                    )
                  }
                >
                  {name}
                </button>
              </th>
              {accessOrder.map((key, j) => {
                const count = cells[i][j],
                  active =
                    filters.category === name &&
                    filters.access === accessLabels[key]
                return (
                  <td key={key}>
                    {count ? (
                      <button
                        aria-pressed={active}
                        aria-label={
                          name + '，' + accessLabels[key] + '，' + count + '项'
                        }
                        title={
                          name +
                          ' / ' +
                          accessLabels[key] +
                          ' · ' +
                          count +
                          ' 项'
                        }
                        onClick={() =>
                          choose(
                            active ? '全部' : name,
                            active ? '全部许可' : accessLabels[key],
                          )
                        }
                        style={{
                          backgroundColor: active
                            ? '#ed855c'
                            : `hsl(179 32% ${89 - 48 * Math.sqrt(count / max)}%)`,
                          color:
                            !active && count / max > 0.66 ? 'white' : '#163938',
                        }}
                      >
                        {count}
                      </button>
                    ) : (
                      <span aria-label="0 项">·</span>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p>限源为源码可见且使用受限的项目。点领域或列名可单独筛选。</p>
    </div>
  )
}
