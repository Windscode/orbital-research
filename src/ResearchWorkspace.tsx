import {
  lazy,
  Suspense,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react'
import { ArrowLeft, ChevronDown } from 'lucide-react'
import type { ResearchCatalog } from './catalog'
import type { ReaderTarget } from './reading'
import { studies } from './studyCatalog'
import { onAddress, readView } from './research/routes'
import './research-navigation.css'

const pages = {
  rpwi: lazy(() => import('./rpwi/ProbeStudy')),
  oem: lazy(() => import('./oem/OemCheck')),
  change3: lazy(() => import('./change3/ChangE3Study')),
  hiric: lazy(() => import('./hiric/HiRicStudy')),
  'k2-drift': lazy(() => import('./k2/K2DriftStudy')),
  'slr-forecast': lazy(() => import('./slrForecast/SlrForecastStudy')),
  momag: lazy(() => import('./momag/MomagObservatory')),
  'iss-power': lazy(() => import('./issPower/IssPowerStudy')),
  roper: lazy(() => import('./roper/RoPeRObservatory')),
  'viking-stereo': lazy(() => import('./viking/StereoStudy')),
  mcsa: lazy(() => import('./mcsa/McsaStudy')),
  insight: lazy(() => import('./insight/InsightStudy')),
  nils: lazy(() => import('./nils/NilsObservatory')),
  submm: lazy(() => import('./submm/SubmillimetreStudy')),
  gaia: lazy(() => import('./gaia/GaiaObservatory')),
  junocam: lazy(() => import('./junocam/JunoCamObservatory')),
  pluto: lazy(() => import('./pluto/PlutoObservatory')),
  hrsc: lazy(() => import('./hrsc/HrscStudy')),
  lucy: lazy(() => import('./lucy/LucyStudy')),
  disr: lazy(() => import('./cassini/DisrStudy')),
  bennu: lazy(() => import('./bennu/BennuStudy')),
  polar: lazy(() => import('./polar/PolarStudy')),
  sharad: lazy(() => import('./sharad/SharadStudy')),
  bepi: lazy(() => import('./bepi/BepiStudy')),
  rings: lazy(() => import('./RingObservatory')),
  soho: lazy(() => import('./SohoStudy')),
  tess: lazy(() => import('./TessStudy')),
  'space-weather': lazy(() => import('./SpaceWeatherStudy')),
  apollo11: lazy(() => import('./ApolloDescentStudy')),
  mission: lazy(() => import('./MissionStudy')),
  landsat: lazy(() => import('./LandsatStudy')),
  estimation: lazy(() => import('./EstimatorStudy')),
  galileo: lazy(() => import('./GalileoStudy')),
  data: lazy(() => import('./DataStudy')),
  aero: lazy(() => import('./AeroStudy')),
  thermal: lazy(() => import('./ThermalCycleStudy')),
  examples: lazy(() => import('./WorkedExamples')),
}
const StudyIndex = lazy(() => import('./StudyIndex'))
const ResearchDossiers = lazy(() => import('./ResearchDossiers'))
const groups = [...new Set(studies.map((s) => s.group))]
function StudyNavigation() {
  return (
    <nav className="ri-jump" aria-label="专题导航">
      <a href="#/research">
        <ArrowLeft size={16} />
        研究专题
      </a>
      <a href="#/research?guide=pixels">按问题连读</a>
      <a href="#/research?view=routes">研究路线</a>
      <label>
        <span>切换专题</span>
        <ChevronDown size={16} />
        <select
          aria-label="切换研究专题"
          value=""
          onChange={(e) => {
            if (e.target.value) location.hash = e.target.value
          }}
        >
          <option value="" disabled>
            切换研究专题
          </option>
          <option value="#/research">全部研究专题</option>
          <option value="#/research?guide=pixels">按问题连读</option>
          <option value="#/research?view=routes">研究路线</option>
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {studies
                .filter((s) => s.group === g)
                .map((s) => (
                  <option key={s.id} value={s.href}>
                    {s.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
    </nav>
  )
}
type Props = {
  saved: string[]
  toggleSaved: (id: string) => void
  catalog: ResearchCatalog
  onRead: (d: ReaderTarget) => void
  completed: string[]
}
export default function ResearchWorkspace(props: Props) {
  const view = useSyncExternalStore(onAddress, readView)
  const prior = useRef(view)
  useLayoutEffect(() => {
    if (prior.current !== view) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      prior.current = view
    }
  }, [view])
  const Page = view !== 'index' && view !== 'routes' ? pages[view] : null
  const hasLocalNav = [
    'index',
    'change3',
    'momag',
    'roper',
    'nils',
    'junocam',
    'pluto',
    'lucy',
    'disr',
    'bennu',
    'polar',
    'sharad',
  ].includes(view)
  return (
    <>
      {!hasLocalNav && <StudyNavigation />}
      <Suspense
        fallback={
          <p role="status" className="ri-wait">
            正在读取研究资料…
          </p>
        }
      >
        {view === 'index' ? (
          <StudyIndex saved={props.saved} toggle={props.toggleSaved} />
        ) : view === 'routes' ? (
          <ResearchDossiers {...props} />
        ) : (
          Page && <Page />
        )}
      </Suspense>
    </>
  )
}
