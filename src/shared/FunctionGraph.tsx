import { memo } from 'react';
import { parseExpression } from './graphExpression';
import './function-graph.css';

const samples = 512;
const colors = ['#8ebfff', '#91f2df', '#ffc58a', '#d1adff'];
const ticks = ['−2π', '−π', '0', 'π', '2π'];

function plot(source: string) {
  const lines = source.trim().split('\n').map(line => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > colors.length) throw new Error('Enter one to four functions, one per line.');
  const series = lines.map((label, index) => {
    try {
      const f = parseExpression(label);
      const values = Array.from({ length: samples + 1 }, (_, i) => f((i / samples - .5) * 4 * Math.PI));
      if (!values.some(Number.isFinite)) throw new Error('No real values between −2π and 2π.');
      return { label, values };
    } catch (error) {
      throw new Error(`Function ${index + 1} · ${(error as Error).message}`);
    }
  });
  // Outliers near a pole should not flatten the entire plot.
  const magnitudes = series.flatMap(s => s.values.filter(Number.isFinite).map(Math.abs)).sort((a, b) => a - b);
  const peak = magnitudes[Math.floor(magnitudes.length * .98)] || magnitudes.at(-1) || 1;
  const unit = 10 ** (Math.floor(Math.log10(peak)) - 1);
  const rounded = Math.ceil(peak / unit) * unit;
  const range = Number.isFinite(rounded) ? rounded : peak;
  const paths = series.map(({ label, values }) => {
    let drawing = false;
    let d = '';
    for (const [i, value] of values.entries()) {
      const y = value / range;
      // Break the path at undefined samples and outside the drawing area.
      if (!Number.isFinite(y) || Math.abs(y) > 1.25) {
        drawing = false;
        continue;
      }
      d += (drawing ? 'L' : 'M') + (i * 400 / samples).toFixed(1) + ' ' + (75 - y * 60).toFixed(2);
      drawing = true;
    }
    if (!d.includes('L')) throw new Error('No continuous curve to draw in this range.');
    return { label, d };
  });
  const scale = Number(range.toPrecision(3));
  return { paths, scale: Number.isFinite(scale) ? scale : range };
}

export const FunctionGraph = memo(function FunctionGraph({ source, illustration = false }: { source: string; illustration?: boolean }) {
  let graph;
  try {
    graph = plot(source);
  } catch (error) {
    return <div className="graph-error" role="status">Graph · {(error as Error).message}
      <pre><code>{source}</code></pre></div>;
  }
  const { paths, scale } = graph;
  return <figure className={illustration ? 'function-graph illustration' : 'function-graph'}>
    <div className="graph-plot">
      <svg viewBox="0 0 400 150" preserveAspectRatio="none" role="img"
        aria-label={`Graph from −2π to 2π. ${paths.map(p => p.label).join(', ')}`}>
        <path stroke="#98bdd82b" fill="none" d="M0 15H400 M0 135H400 M100 0V150 M300 0V150"/>
        <path stroke="#98bdd868" d="M0 75H400 M200 0V150"/>
        {paths.map(({ d }, i) => <path key={i} d={d} stroke={colors[i]} fill="none" strokeWidth="2"
          vectorEffect="non-scaling-stroke" strokeDasharray={i === 0 && paths.length > 1 ? '5 4' : undefined} />)}
      </svg>
      {!illustration && <>
        <span className="graph-high">{scale}</span><span className="graph-low">−{scale}</span>
        {ticks.map((tick, i) => <span className="graph-tick" key={tick} style={{ left: i * 25 + '%' }}>{tick}</span>)}
      </>}
    </div>
    {!illustration && <figcaption>{paths.map(({ label }, i) =>
      <span key={i} style={{ color: colors[i] }}>{label}</span>)}</figcaption>}
  </figure>;
});
