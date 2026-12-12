import { Curve, rupees, rupeesShort, Zone } from '@keystone/rules';
import { ChartConfiguration, Plugin } from 'chart.js';

/** The old app's graph colours: the line and the "You are here" marker. Bands use the zone colours. */
const LINE = '#0F6E56';
const MARK = '#D95B30';
const ZONE_VAR: Record<Zone, string> = {
  poor: 'poor',
  needs_improvement: 'ni',
  good: 'good',
  excellent: 'excellent',
};
const ZONE_NAME: Record<Zone, string> = {
  poor: 'POOR',
  needs_improvement: 'NEEDS IMPROVEMENT',
  good: 'GOOD',
  excellent: 'EXCELLENT',
};

export interface ChartWords {
  /** "3 points" or "₹1.2L" for the marker label. */
  valueText: string;
  xTitle: string;
  count: boolean;
  bonus: number;
  /** One caption per band, lines split by "\n". */
  captions: string[];
  /** "₹25k more to Target", or empty. */
  arrow: string;
}

/** The "My incentive" graph: the zones behind, the payout steps, the marker and the arrow to the
 *  next step (old app incentive_app.js incRenderTile). */
export function incentiveChart(g: Curve, w: ChartWords): ChartConfiguration<'scatter'> {
  const css = (el: HTMLElement, name: string, fallback: string) =>
    getComputedStyle(el).getPropertyValue(name).trim() || fallback;
  const decor: Plugin<'scatter'> = {
    id: 'ksIncentiveDecor',
    beforeDatasetsDraw(c) {
      const {
        ctx,
        chartArea: ca,
        scales: { x },
      } = c;
      ctx.save();
      g.bands.forEach((b, bandIndex) => {
        const x0 = Math.max(ca.left, x.getPixelForValue(b.from));
        const x1 = Math.min(ca.right, x.getPixelForValue(b.to));
        if (x1 <= x0) return;
        const v = ZONE_VAR[b.zone];
        ctx.fillStyle = css(c.canvas, `--ks-z-${v}-s`, '#f3f4f6');
        ctx.fillRect(x0, ca.top, x1 - x0, ca.bottom - ca.top);
        if (x0 > ca.left + 1) {
          ctx.strokeStyle = 'rgba(0,0,0,.3)';
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(x0, ca.top);
          ctx.lineTo(x0, ca.bottom);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        const room = x1 - x0 - 10;
        ctx.textAlign = 'left';
        ctx.font = '700 11px sans-serif';
        ctx.fillStyle = css(c.canvas, `--ks-z-${v}`, '#555');
        if (ctx.measureText(ZONE_NAME[b.zone]).width <= room)
          ctx.fillText(ZONE_NAME[b.zone], x0 + 8, ca.top + 15);
        ctx.font = '11px sans-serif';
        ctx.fillStyle = '#5d6b7a';
        (w.captions[bandIndex] ?? '').split('\n').forEach((line, i) => {
          if (line && ctx.measureText(line).width <= room)
            ctx.fillText(line, x0 + 8, ca.top + 30 + i * 14);
        });
      });
      ctx.restore();
    },
    afterDatasetsDraw(c) {
      const {
        ctx,
        chartArea: ca,
        scales: { x, y },
      } = c;
      ctx.save();
      for (const s of g.steps) {
        if (!(s.amount > 0)) continue;
        const px = x.getPixelForValue(s.at),
          py = y.getPixelForValue(s.amount);
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, 7);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = LINE;
        ctx.stroke();
        ctx.fillStyle = LINE;
        ctx.font = '700 12px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(rupees(s.amount) + (s.level === 'target' ? ' at Target' : ''), px - 9, py - 8);
      }
      const tg = g.steps.find((s) => s.level === 'target');
      if (tg && w.bonus > 0) {
        const note = `includes +${rupees(w.bonus)} bonus at Target`;
        ctx.fillStyle = '#5d6b7a';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(
          note,
          Math.min(x.getPixelForValue(tg.at) + 8, ca.right - ctx.measureText(note).width - 2),
          ca.bottom - 8,
        );
      }
      // You are here
      const mx = x.getPixelForValue(g.marker.x),
        my = y.getPixelForValue(g.marker.y);
      ctx.strokeStyle = MARK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mx, ca.top);
      ctx.lineTo(mx, ca.bottom);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx, my, 7, 0, 7);
      ctx.fillStyle = MARK;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      const l1 = 'YOU ARE HERE',
        l2 = `${w.valueText} · ${rupees(g.marker.y)}`;
      ctx.font = '700 12px sans-serif';
      const bw = Math.max(ctx.measureText(l1).width, ctx.measureText(l2).width) + 24;
      const bx = Math.min(Math.max(ca.left + 4, mx - bw / 2), ca.right - bw - 4),
        by = ca.top + 58;
      ctx.fillStyle = MARK;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 40, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(l1, bx + bw / 2, by + 16);
      ctx.font = '12px sans-serif';
      ctx.fillText(l2, bx + bw / 2, by + 32);
      // the arrow to the next step
      if (g.next && w.arrow) {
        const ax = x.getPixelForValue(g.next.at),
          ay = y.getPixelForValue(Math.max(0, (y.max as number) * 0.12));
        if (ax > mx + 14) {
          ctx.strokeStyle = MARK;
          ctx.fillStyle = MARK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(mx + 6, ay);
          ctx.lineTo(ax - 8, ay);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(ax - 10, ay - 5);
          ctx.lineTo(ax - 10, ay + 5);
          ctx.fill();
          ctx.font = '700 13px sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(
            w.arrow,
            Math.max(ca.left + 2, Math.min(mx + 10, ca.right - ctx.measureText(w.arrow).width - 2)),
            ay - 8,
          );
        }
      }
      ctx.restore();
    },
  };
  const tick = (v: number) =>
    w.count ? String(v) : v >= 100_000 ? `₹${Math.round(v / 10_000) / 10}L` : `₹${v / 1000}k`;
  return {
    type: 'scatter',
    plugins: [decor],
    data: {
      datasets: [
        {
          label: 'Incentive',
          data: g.points,
          showLine: true,
          borderColor: LINE,
          borderWidth: 3,
          pointRadius: 0,
          fill: 'origin',
          backgroundColor: 'rgba(15,110,86,.13)',
          tension: 0,
        },
        {
          label: w.count ? 'At each point' : 'Every ₹50k',
          data: g.dots,
          showLine: false,
          pointRadius: w.count ? 3 : 2.5,
          pointHoverRadius: 7,
          pointBackgroundColor: LINE,
          borderColor: LINE,
        },
      ],
    },
    options: {
      responsive: true,
      layout: { padding: { top: 4, right: 14 } },
      interaction: { mode: 'nearest', axis: 'x', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          filter: (i) => i.datasetIndex === 1,
          callbacks: {
            label: (i) =>
              w.count
                ? `${i.parsed.x} ${i.parsed.x === 1 ? 'point' : 'points'} → ${rupees(i.parsed.y ?? 0)} incentive`
                : `${rupeesShort(i.parsed.x ?? 0)} · ${rupees(i.parsed.y ?? 0)}`,
          },
        },
      },
      scales: {
        x: {
          type: 'linear',
          min: 0,
          max: g.max,
          title: { display: true, text: w.xTitle },
          grid: { display: false },
          ticks: w.count
            ? { stepSize: 2, callback: (v) => tick(Number(v)) }
            : {
                stepSize: 50_000,
                autoSkip: true,
                maxRotation: 0,
                callback: (v) => tick(Number(v)),
              },
        },
        y: { min: 0, ticks: { maxTicksLimit: 6, callback: (v) => rupees(Number(v)) } },
      },
    },
  };
}
