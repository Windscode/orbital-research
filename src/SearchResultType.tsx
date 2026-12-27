import {
  BookOpen,
  Box,
  Camera,
  ChartNoAxesCombined,
  Database,
  FileText,
  FlaskConical,
  Layers,
  Network,
  Newspaper,
  ScrollText,
} from 'lucide-react'
import { assetUrl } from './assetUrl'
import marks from '../research/software-marks.json'
const identities = new Set(marks.map((mark) => mark.id))
const icons: Record<string, typeof BookOpen> = {
  知识库: Network,
  个人项目: Layers,
  交互实验: FlaskConical,
  公开数据研究: Database,
  计算算例: ChartNoAxesCombined,
  研究专题: BookOpen,
  研究方案: ScrollText,
  工具与数据: Layers,
  飞行器档案: Box,
  研究情报: Newspaper,
  情报来源: FileText,
  机构原模: Box,
  'ESA 发布模型': Box,
  工程图版: Layers,
  工程实例: ChartNoAxesCombined,
  影像图鉴: Camera,
}
export default function SearchResultType({
  id,
  label,
  vehicle,
  image,
}: {
  id: string
  label: string
  vehicle?: boolean
  image?: string
}) {
  const src =
    image ||
    (vehicle
      ? assetUrl('/models/' + id + '.webp')
      : label === '工具与数据' && identities.has(id)
        ? assetUrl('/images/software-marks/' + id + '.webp')
        : null)
  const Icon = icons[label] || FileText
  return (
    <span
      className={
        'search-result-type search-result-figure' +
        (label === '工具与数据' ? ' software' : '')
      }
    >
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : (
        <Icon size={19} strokeWidth={1.5} />
      )}
      <span>{label}</span>
    </span>
  )
}
