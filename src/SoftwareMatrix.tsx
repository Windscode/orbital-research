import { accessLabels } from './resourceAccess'
import {
  matrixAccess as accessOrder,
  matrixDomains as categories,
  countSoftwareMatrix,
} from './softwareMatrixData'
import type { DirectoryFilters } from './toolDirectoryRoute'
import type { ToolCard } from './directoryData'

const shortNames = {
  open: '开放',
  source: '限源',
  commercial: '商业',
  restricted: '申请',
  data: '数据',
  standard: '规范',
}
const domainColors = ['#285377', '#5488ac', '#3a777e', '#8e735b', '#546b4e']

export function SoftwareSpectrum({ resources, category, choose }: {
  resources: ToolCard[]
  category: string
  choose: (category: string) => void
}) {
  const counts = countSoftwareMatrix(resources).map((row) => row.reduce((a, n) => a + n, 0))
  return (
    <section className="sw-spectrum" aria-label="按收录条数查看工程领域">
      <div className="sw-spectrum-line" aria-hidden="true">
        {categories.map((c, i) => counts[i] > 0 && (
          <i key={c} style={{ flex: counts[i], background: domainColors[i], opacity: category === '全部' || c === category ? 1 : .22 }} />
        ))}
      </div>
      <div className="sw-spectrum-key" role="group" aria-label="按领域查看工具">
        {categories.map((c, i) => (
          <button
            key={c}
            disabled={!counts[i] && c !== category}
            onClick={() => choose(c === category ? '全部' : c)}
            aria-pressed={c === category}
            aria-label={c + '，匹配 ' + counts[i] + ' 项'}
          >
            <i style={{ background: domainColors[i] }} />{c}<small>{counts[i]}</small>
          </button>
        ))}
      </div>
    </section>
  )
}

export default function SoftwareMatrix({ resources, filters, choose }: {
  resources: ToolCard[]
  filters: DirectoryFilters
  choose: (category: string, access: string) => void
}) {
  const cells = countSoftwareMatrix(resources)
  const max = Math.max(1, ...cells.flat())
  return (
    <div className="sw-matrix">
      <table>
        <caption>选数字可同时筛选领域和使用条件。单选行名或列名可只看一项条件。</caption>
        <thead>
          <tr>
            <th scope="col">领域</th>
            {accessOrder.map((key, j) => {
              const active = filters.access === accessLabels[key] && filters.category === '全部'
              const total = cells.reduce((sum, row) => sum + row[j], 0)
              return (
                <th scope="col" key={key}>
                  <button
                    title={accessLabels[key] + ' · ' + total + ' 项'}
                    aria-label={'筛选' + accessLabels[key] + '，' + total + ' 项'}
                    aria-pressed={active}
                    disabled={!total && !active}
                    onClick={() => choose('全部', active ? '全部许可' : accessLabels[key])}
                  >
                    {shortNames[key]}
                  </button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {categories.map((name, i) => {
            const selected = name === filters.category && filters.access === '全部许可'
            const total = cells[i].reduce((sum, n) => sum + n, 0)
            return (
              <tr key={name}>
                <th scope="row">
                  <button
                    aria-pressed={selected}
                    aria-label={'筛选' + name + '，' + total + ' 项'}
                    disabled={!total && !selected}
                    onClick={() => choose(selected ? '全部' : name, '全部许可')}
                  >
                    {name}
                  </button>
                </th>
                {accessOrder.map((key, j) => {
                  const count = cells[i][j]
                  const active = filters.category === name && filters.access === accessLabels[key]
                  return (
                    <td key={key}>
                      {count || active ? (
                        <button
                          aria-pressed={active}
                          aria-label={name + '，' + accessLabels[key] + '，' + count + '项'}
                          title={name + ' / ' + accessLabels[key] + ' · ' + count + ' 项'}
                          data-level={Math.ceil(4 * Math.sqrt(count / max))}
                          onClick={() => choose(active ? '全部' : name, active ? '全部许可' : accessLabels[key])}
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
            )
          })}
        </tbody>
      </table>
      <p>数字随任务、检索词和资料类型更新。开放含科研工具，限源指源码可见但使用受限。具体授权见各工具档案。</p>
    </div>
  )
}
