import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import path from 'node:path'
import ts from 'typescript'
import {loadTypeScript} from './load-typescript.mjs'

const base = 'src/engineeringFigures/'
const {engineeringFigureIds: ids} = loadTypeScript(base + 'index.ts')
const {
  projectionExample, relativeExample, referencePeriod, attitudeExample, rotate, rotationGap,
} = loadTypeScript(base + 'kinematics.ts')
const {gridCases, gridExample, nextRows, nextBudget, commonCause} = loadTypeScript(base + 'systems.ts')
const {modalExample, inertiaExample, diskExchange} = loadTypeScript(base + 'mechanics.ts')

let checks = 0
function test(name, callback) {
  callback()
  checks++
  console.log('PASS', name)
}
const close = (a,b,tol = 1e-9) => assert.ok(Number.isFinite(a) && Math.abs(a-b) <= tol, `${a} vs ${b}, tolerance ${tol}`)
const vector = (a,b,tol = 1e-9) => {
  assert.equal(a.length,b.length)
  a.forEach((x,i) => close(x,b[i],tol))
}

test('Projection bands, 95% confidence contours and rank loss', () => {
  for (const angle of [.1,1,45,90]) for (const sigma of [.1,1,2]) for (const opposed of [true,false]) {
    const p = projectionExample(angle,sigma,opposed)
    const rho = Math.cos(angle * Math.PI/180)
    // AAᵀ has unit diagonal and off-diagonal entries cos(angle).
    close(p.largest, Math.sqrt(1+rho)/sigma)
    close(p.smallest, Math.sqrt(1-rho)/sigma)
    close(p.c*p.x+p.s*p.y,p.b1)
    close(p.c*p.x-p.s*p.y,p.b2)
    close(p.residual,0)
    const a = p.ellipse.rx, b = p.ellipse.ry
    close(a*Math.sqrt(1+rho)/sigma,2.44774683,1e-7)
    close(b*Math.sqrt(1-rho)/sigma,2.44774683,1e-7)
    close(p.condition,b/a)
  }
  close(projectionExample(1,1,true).y,114.59301348)
  const rankOne = projectionExample(0,1,true)
  assert.equal(rankOne.ellipse,null)
  assert.equal(rankOne.condition,null)
  close(rankOne.residual,Math.SQRT2)
})

// Independent Cartesian Runge-Kutta integration of an unperturbed plane orbit.
function cartesianReference(kick, turns) {
  const mu = 398600.4418, r = 6778.137
  let state = [r,0,0,Math.sqrt(mu/r) + kick/1000]
  const steps = Math.ceil(3000*turns)
  const dt = turns*referencePeriod / steps
  const rate = ([x,y,vx,vy]) => [vx,vy,-mu*x/Math.hypot(x,y)**3,-mu*y/Math.hypot(x,y)**3]
  const stage = (v,scale) => state.map((x,i) => x + dt*scale*v[i])
  for (let k=0; k<steps; k++) {
    const a = rate(state), b = rate(stage(a,.5)), c = rate(stage(b,.5)), d = rate(stage(c,1))
    state = state.map((x,i) => x + dt * (a[i]+2*b[i]+2*c[i]+d[i])/6)
  }
  const angle = 2*Math.PI*turns
  return [
    state[0]*Math.cos(angle)+state[1]*Math.sin(angle)-r,
    state[1]*Math.cos(angle)-state[0]*Math.sin(angle),
  ]
}

test('Linear relative motion and independent Cartesian propagation separate with range', () => {
  close(referencePeriod,5553.62427125,1e-8)
  for (const u of [.1,1,10]) {
    const start = relativeExample(u,0), lap = relativeExample(u,1)
    close(start.differenceM,0,1e-6)
    close(lap.linear.x,0)
    close(lap.linear.y,-3*u*referencePeriod/1000)
    assert.ok(relativeExample(u,.1).exact.y > 0 && lap.exact.y < 0)
    for (const turns of [.1,.5,1,2]) {
      const {exact} = relativeExample(u,turns)
      vector([exact.x,exact.y],cartesianReference(u,turns),5e-7)
    }
  }
  close(relativeExample(1,1).differenceM,22.2537824,1e-6)
  assert.ok(relativeExample(10,1).differenceM > 90 * relativeExample(1,1).differenceM)
})

test('Fixed-axis rotations, quaternion signs and normalization error', () => {
  const example = attitudeExample(90,90,1)
  vector(example.first,[0,1,0])
  vector(example.second,[0,0,1])
  close(example.gap,120)
  close(example.eulerError,13.707948,1e-6)
  for (const x of [-170,0,75,180]) for (const z of [-135,0,90,180]) {
    const a = attitudeExample(x,z,8), r = x*Math.PI/180, s = z*Math.PI/180
    vector(a.first,[Math.cos(s),Math.sin(s),0])
    vector(a.second,[Math.cos(s),Math.sin(s)*Math.cos(r),Math.sin(s)*Math.sin(r)])
    vector(rotate(a.zThenX.map(v => -v),[1,0,0]),a.second)
    close(rotationGap(a.xThenZ,a.xThenZ.map(v => -v)),0)
    close(Math.hypot(...a.euler),1)
    close(a.eulerError,90 - 16*Math.atan(Math.PI/32)*180/Math.PI)
  }
})

test('NASA NPARC tabulated grid values, ratio convention and stop conditions', () => {
  const {fit} = gridExample(gridCases[0].values)
  close(fit.order,1.786169592)
  close(fit.extrapolated,.971300333)
  close(fit.absolute,.00100041667)
  close(100*fit.gci21,.103082603)
  close(100*fit.gci32,.356249269)
  close(1/fit.diagnostic,.997980,1e-6)
  for (const p of [.3,1,2,4]) for (const coefficient of [-.003,.01]) {
    const synthetic = gridExample([1,2,4].map(h => .76 + coefficient*h**p))
    close(synthetic.fit.extrapolated,.76)
    close(synthetic.fit.order,p)
    close(synthetic.fit.absolute,1.25*Math.abs(coefficient))
  }
  for (const values of [gridCases[1].values,gridCases[2].values,[.5,.5,.6],[1,2,2],[1,2,3]]) {
    assert.equal(gridExample(values).fit,null)
  }
})

test('NASA/TM—2010-216920 paired operating points, same-power trade and duty-cycle scaling', () => {
  const pairs = nextRows.map(r => [r.amps,r.volts,r.powerKW,r.thrustMilliN,r.isp])
  assert.deepEqual(pairs,[
    [3.52,1800,6.8,236,4190],[3.52,1567,6,221,3910],[3.1,1800,6,208,4150],
    [2,1800,4,134,4310],[2.7,1021,3.2,137,3130],[1.6,1800,3.2,107,4190],
    [1.2,1800,2.4,80,4000],[1,275,.5,26,1400],
  ])
  const hi = nextBudget(0,60), lo = nextBudget(7,60)
  close(hi.impulse,12234.24)
  close(hi.mass,.297744,1e-6)
  close(hi.energyKWh,97.92)
  close(hi.efficiency,.713030,1e-6)
  close(lo.impulse,1347.84)
  close(lo.mass,.098172,1e-6)
  close(lo.energyKWh,7.2)
  close(hi.busKW,8.3913,.0001)
  const a = nextBudget(1,60), b = nextBudget(2,60)
  close(a.energyKWh,b.energyKWh)
  assert.ok(a.impulse > b.impulse && a.mass > b.mass)
  for (let i = 0; i < pairs.length; i++) {
    const full = nextBudget(i,100), half = nextBudget(i,50), off = nextBudget(i,0)
    for (const key of ['mass','impulse','energyKWh']) {
      close(half[key]*2,full[key])
      close(off[key],0)
    }
    close(full.impulse/full.mass,9.80665*pairs[i][4])
    close(full.efficiency,full.mass*full.ve**2/(2*full.energyKWh*3.6e6))
  }
})

test('Spring forces balance each slider. Truncation misses the internal force.', () => {
  for (const i of [0,1,2]) for (const force of [.1,1,2]) {
    const {full,truncated,f1,f2} = modalExample(i,force,2)
    close(100*full.u1 + full.compressionN,f1)
    close(100*full.u2 - full.compressionN,f2)
    close(truncated.compressionN,0)
    close(full.u1 + full.u2,truncated.u1 + truncated.u2)
  }
  const m = modalExample(0,1,2)
  vector([m.full.u1,m.full.u2,m.full.compressionN],[1/150,1/300,1/3])
  close(m.amplitude,.0025)
  close(modalExample(1,1,1).amplitude,.005)
})

// Two-point Gaussian quadrature integrates all quadratic mass moments exactly.
function particleInertia(left,right,extra) {
  const nodes = [-1/Math.sqrt(3),1/Math.sqrt(3)], points = []
  for (const i of nodes) for (const j of nodes) {
    for (const k of nodes) points.push([.8*i,.6*j,.4*k,120/8])
    for (const side of [-1,1]) {
      const angle = (side > 0 ? right : left)*Math.PI/180
      const arm = 1.1*(1+i)
      points.push([side*(.85+arm*Math.cos(angle)),arm*Math.sin(angle),.45*j,2*(1 + (side>0 ? extra/100 : 0))])
    }
  }
  const total = points.reduce((sum,p) => sum+p[3],0)
  const [x0,y0] = [0,1].map(i => points.reduce((s,p) => s+p[i]*p[3],0)/total)
  const about = ([u,v,w]) => points.reduce((s,[X,Y,z,m]) => {
    const x = X-x0, y = Y-y0
    return s + m*((v*z-w*y)**2 + (w*x-u*z)**2 + (u*y-v*x)**2)
  },0)
  return {x0,y0,about}
}

test('Distributed box and panels match particle inertia and principal-axis rotation', () => {
  vector(inertiaExample(0,0,0).principal,[21.88,100.3733333333,107.2933333333])
  for (const input of [[0,0,0],[90,90,0],[0,65,10],[45,85,50],[82,21,43]]) {
    const m = inertiaExample(...input), {x0,y0,about} = particleInertia(...input)
    vector([m.cx,m.cy],[x0,y0])
    close(m.ixx,about([1,0,0]))
    close(m.iyy,about([0,1,0]))
    close(m.izz,about([0,0,1]))
    close(m.ixy,(about([1,1,0])-m.ixx-m.iyy)/2)
    const c = Math.cos(m.highAxis), s = Math.sin(m.highAxis)
    close(m.high,about([c,s,0]))
    close(m.low,about([-s,c,0]))
    close(m.principal.reduce((a,b)=>a+b),m.ixx+m.iyy+m.izz)
  }
})

// Direct disk-to-disk integration of cos(theta1)*cos(theta2)/(pi*s^2) dA1 dA2 / A1.
// Simpson in radius and a periodic trapezoidal rule in azimuth, independent of the closed form.
function integratedFactor(a,b,d) {
  const n = 80
  let result = 0
  const cos = Array.from({length:128},(_,k)=>Math.cos(2*Math.PI*k/128))
  const weight = i => i===0 || i===n ? 1 : i%2 ? 4 : 2
  for (let i=1;i<=n;i++) for (let j=1;j<=n;j++) {
    const r = a*i/n, t = b*j/n, s = d*d+r*r+t*t
    let average = 0
    for (const c of cos) average += d*d/(s - 2*r*t*c)**2
    result += weight(i)*weight(j)*r*t*average/cos.length
  }
  return result*4*b/(9*a*n*n)
}

test('Coaxial disk view factors by independent differential-area quadrature, reciprocity and open-boundary balance', () => {
  for (const [r1,r2,d] of [[.25,.4,.3],[.25,.25,.5],[.25,.1,.8]]) {
    const p = diskExchange(r1,r2,d,300,250,0,1)
    close(p.f12,integratedFactor(r1,r2,d),2e-8)
    close(p.a1*p.f12,p.a2*p.f21)
    for (const epsilon of [.8,1]) {
      const a = diskExchange(r1,r2,d,300,250,250,epsilon)
      const b = diskExchange(r2,r1,d,250,300,250,epsilon)
      close(a.q12,-b.q12)
      close(a.q1+a.q2,a.qEnv)
      close(a.qEnv,b.qEnv)
      const equal = diskExchange(r1,r2,d,275,275,275,epsilon)
      vector([equal.q1,equal.q2,equal.q12,equal.qEnv],[0,0,0,0])
    }
  }
  const closePlates = diskExchange(1,1,1e-9,300,250,0,.8)
  close(closePlates.q12/Math.PI,158.534218,1e-6)
  close(diskExchange(.25,.4,.3,300,250,0,1).q12,27.037702,1e-6)
})

test('Common-cause fault tree matches complete truth-table enumeration and the two minimal cut sets', () => {
  for (const q of [0,.01,.05,1]) for (const p of [0,.002,.01,1]) {
    const {rows,top,marginal,independentGuess} = commonCause(q,p)
    assert.equal(rows.length,8)
    close(rows.reduce((s,r)=>s+r.probability,0),1)
    const failed = rows.filter(r => r.failed)
    assert.deepEqual(failed.map(r => [r.c,r.a,r.b].map(Number).join('')),['011','100','101','110','111'])
    close(failed.reduce((s,r)=>s+r.probability,0),top)
    close(rows.filter(r => r.c || r.a).reduce((s,r)=>s+r.probability,0),marginal)
    close(top - independentGuess,p*(1-p)*(1-q)**2)
  }
  close(commonCause(.01,.002).top,.0020998)
  close(commonCause(.01,.002).independentGuess,.0001435204)
})

test('Invalid physical ranges reject before display', () => {
  for (const invalid of [
    () => projectionExample(90,0,true), () => relativeExample(-1,1),
    () => attitudeExample(90,90,0), () => gridExample([NaN,1,2]), () => nextBudget(9,0),
    () => nextBudget(1,101), () => modalExample(1,1,0), () => inertiaExample(-1,0,0),
    () => diskExchange(.2,.1,0,300,250,0,1), () => commonCause(.01,2),
  ]) assert.throws(invalid,RangeError)
})

// Test the lazy entry without a browser or temporary compilation directory.
const nativeRequire = createRequire(import.meta.url), modules = new Map()
function loadComponent(file) {
  const src = path.resolve(file)
  if (modules.has(src)) return modules.get(src)
  const result = {}
  const compiled = ts.transpileModule(readFileSync(src,'utf8'),{
    fileName:src, compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX},
  })
  function requireModule(specifier) {
    if (!specifier.startsWith('.')) return nativeRequire(specifier)
    if (specifier.endsWith('.css')) return {}
    const target = path.resolve(path.dirname(src),specifier)
    return /^[A-Z]/.test(path.basename(target)) ? loadComponent(target+'.tsx') : loadTypeScript(target+'.ts')
  }
  new Function('require','exports',compiled.outputText)(requireModule,result)
  modules.set(src,result)
  return result
}

test('Public lesson IDs, diagrams, named keyboard controls and primary sources survive static rendering', () => {
  const notes = JSON.parse(readFileSync('research/learning.json','utf8'))
  const {default: Figure} = loadComponent(base+'EngineeringFigure.tsx')
  assert.equal(new Set(ids).size,9)
  assert.equal(ids.length,9)
  for (const id of ids) {
    const note = notes.find(n => n.id===id)
    assert.ok(note)
    const html = renderToStaticMarkup(createElement(Figure,{id}))
    assert.match(html,/<figure/)
    assert.match(html,/role="img" aria-label=/)
    assert.match(html,/<details>/)
    assert.match(html,/href="https:/)
    assert.match(html,/aria-pressed=/)
    assert.match(html,/<input type="range"|<input [^>]*type="range"/)
    for (const range of html.matchAll(/<input[^>]*type="range"[^>]+>/g)) {
      assert.match(range[0],/aria-valuetext=/)
      assert.match(range[0],/aria-label=/)
    }
    assert.doesNotMatch(html,/NaN|undefined|Infinity/)
    assert.ok(note.sources.some(s => html.includes(s.url.split('#')[0])),id)
  }
  assert.equal(renderToStaticMarkup(createElement(Figure,{id:'missing'})),'')
})

console.log(`Validated ${checks} engineering figure groups across ${ids.length} existing lessons.`)
