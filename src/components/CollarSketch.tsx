import { GLITTER_COLORS } from '../lib/glitter'
import type { CatalogItem, CollarDesign } from '../lib/types'
import Swatch from './Swatch'

/**
 * A small, still drawing of the front of the collar as the customer built it:
 * cord colours, the mostacillas in order, and the dije with its name and glitter.
 * Meant as a guide while making it, not a 3D view.
 */
export default function CollarSketch({ design, byId, width = 300 }: { design: CollarDesign; byId: Record<string, CatalogItem>; width?: number }) {
  const beads = design.pattern.map((id) => byId[id]).filter(Boolean).slice(0, 10)
  const feats = design.feature_ids.map((id) => byId[id]).filter(Boolean)
  const mid = Math.ceil(beads.length / 2)
  const pieces = [...beads.slice(0, mid), ...feats, ...beads.slice(mid)]
  const half = Math.ceil(pieces.length / 2)
  const row: (CatalogItem | null)[] = design.dije ? [...pieces.slice(0, half), null, ...pieces.slice(half)] : pieces

  const W = width
  const size = Math.min(24, (W - 40) / Math.max(1, row.length))
  const cx = W / 2
  const y0 = 34
  const k = 0.0016 // gentle curve, like the front of a collar
  const y = (x: number) => y0 + k * (x - cx) ** 2
  const slope = (x: number) => 2 * k * (x - cx)
  const braided = design.style === 'trenzado'
  const [c1, c2] = [design.braid_colors[0] ?? '#D8C3A0', design.braid_colors[1] ?? design.braid_colors[0] ?? '#D8C3A0']
  const path = `M 4 ${y(4)} Q ${cx} ${y0 - (y(4) - y0)} ${W - 4} ${y(W - 4)}`
  const startX = cx - ((row.length - 1) * size) / 2
  const nullAt = row.indexOf(null)
  const dx = nullAt < 0 ? cx : startX + nullAt * size // the dije hangs from its gap in the row

  const letters = (design.engraving || '').trim().toUpperCase().replace(/[^A-ZÑ0-9]/g, '').slice(0, 8)
  const glitter = design.dije_glitter
  const gCols = glitter ? (glitter.colors.length ? glitter.colors : ['holo']).flatMap((c) => (c === 'holo' ? ['#ff7ad9', '#7fd3ff', '#fff27a', '#b8ff8a'] : [GLITTER_COLORS.find((x) => x.k === c)?.hex ?? '#fff'])) : []
  const dy = y0 + 22 // ring bottom
  const tagW = Math.max(70, letters.length * 13 + 26)
  const tagH = design.dije_shape === 'hueso' ? 40 : 62
  const tagTop = dy + 6
  const tcy = tagTop + tagH / 2
  const H = design.dije ? tagTop + tagH + 8 : 64
  const dijeColor = design.dije_color || '#FFFFFF'
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

  return (
    <div className="relative shrink-0 select-none" style={{ width: W, height: H }} aria-label="Dibujo del collar">
      <svg width={W} height={H} className="absolute inset-0">
        {/* cord */}
        <path d={path} fill="none" stroke={c1} strokeWidth={braided ? 13 : 6} strokeLinecap="round" />
        {braided && <path d={path} fill="none" stroke={c2} strokeWidth={13} strokeDasharray="5 5" strokeLinecap="butt" opacity={c1 === c2 ? 0.0 : 1} />}
        {braided && <path d={path} fill="none" stroke="rgba(0,0,0,.18)" strokeWidth={13} strokeDasharray="1 9" />}
        {/* dije */}
        {design.dije && (
          <g>
            <circle cx={dx} cy={y(dx) + 14} r={8} fill="none" stroke="#b9bec6" strokeWidth={2.5} />
            {design.dije_shape === 'circulo' ? (
              <circle cx={dx} cy={tcy} r={tagH / 2} fill={dijeColor} stroke="rgba(43,24,56,.18)" />
            ) : design.dije_shape === 'flor' ? (
              <path
                d={Array.from({ length: 73 }, (_, i) => {
                  const a = (i / 72) * Math.PI * 2
                  const r = (tagH / 2) * (0.72 + 0.28 * Math.abs(Math.cos(a * 3)))
                  return `${i ? 'L' : 'M'} ${dx + Math.sin(a) * r} ${tcy - Math.cos(a) * r}`
                }).join(' ')}
                fill={dijeColor}
                stroke="rgba(43,24,56,.18)"
              />
            ) : (
              <g fill={dijeColor} stroke="rgba(43,24,56,.18)">
                {[-1, 1].map((sx) => [-1, 1].map((sy) => <circle key={`${sx}${sy}`} cx={dx + sx * (tagW / 2 - 11)} cy={tcy + sy * 9} r={11} />))}
                <rect x={dx - tagW / 2 + 8} y={tcy - 11} width={tagW - 16} height={22} stroke="none" />
              </g>
            )}
            {/* glitter */}
            {glitter &&
              Array.from({ length: [10, 22, 60][glitter.amount - 1] }, (_, i) => {
                const a = rnd() * Math.PI * 2
                const rr = Math.sqrt(rnd())
                const x = dx + Math.cos(a) * rr * (design.dije_shape === 'hueso' ? tagW / 2 - 8 : tagH / 2 - 6)
                const yy = tcy + Math.sin(a) * rr * (tagH / 2 - 6)
                const col = gCols[i % gCols.length]
                if (glitter.kind === 'estrellas' || glitter.kind === 'corazones' || glitter.kind === 'petalos')
                  return (
                    <text key={i} x={x} y={yy} fontSize={8} fill={col} textAnchor="middle" dominantBaseline="middle">
                      {glitter.kind === 'estrellas' ? '✦' : glitter.kind === 'corazones' ? '♥' : '❀'}
                    </text>
                  )
                return <circle key={i} cx={x} cy={yy} r={glitter.kind === 'escamas' ? 1.9 : 0.9} fill={col} />
              })}
            {/* letter beads */}
            {[...letters].map((ch, i) => {
              const lx = dx + (i - (letters.length - 1) / 2) * 13
              return (
                <g key={i}>
                  <circle cx={lx} cy={tcy} r={6.2} fill="#fff" stroke="rgba(43,24,56,.25)" />
                  <text x={lx} y={tcy + 0.5} fontSize={8} fontWeight={800} fill="#2b1838" textAnchor="middle" dominantBaseline="middle">
                    {ch}
                  </text>
                </g>
              )
            })}
          </g>
        )}
      </svg>
      {/* the mostacillas, in the order chosen */}
      {row.map((item, i) => {
        if (!item) return null
        const x = startX + i * size
        return (
          <span key={i} className="absolute" style={{ left: x - size / 2, top: y(x) - size / 2, transform: `rotate(${Math.atan(slope(x))}rad)` }}>
            <Swatch item={item} size={size} />
          </span>
        )
      })}
    </div>
  )
}
