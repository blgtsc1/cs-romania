'use client';

import React from 'react';
import type { BracketMatch, TournamentTeam } from '@/src/types/domain';

/* 1. Custom SVG Latency Sparkline */
export function LatencySparkline({ data, width = 120, height = 32 }: { data: number[]; width?: number; height?: number }) {
  if (data.length < 2) return null;
  const max = Math.max(...data, 40);
  const min = Math.min(...data, 5);
  const range = Math.max(1, max - min);
  const points = data
    .map((val, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - ((val - min) / range) * (height - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="overflow-visible" aria-label="Grafic latență">
      <polyline
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

/* 2. Custom SVG 90-Cell Uptime Bar */
export function UptimeBar90({ days }: { days: ('up' | 'degraded' | 'down')[] }) {
  const upCount = days.filter((d) => d === 'up').length;
  const pct = ((upCount / Math.max(1, days.length)) * 100).toFixed(2);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
        <span>Acum 90 zile</span>
        <span className="font-mono tabular-nums font-medium text-[var(--text-primary)]">{pct}% uptime</span>
        <span>Astăzi</span>
      </div>
      <svg viewBox="0 0 900 32" className="w-full h-7" role="img" aria-label={`Disponibilitate 90 zile: ${pct}%`}>
        {days.map((state, idx) => {
          const fill =
            state === 'up' ? 'var(--success)' : state === 'degraded' ? 'var(--warning)' : 'var(--danger)';
          return (
            <rect
              key={idx}
              x={idx * 10 + 1}
              y={2}
              width={7.5}
              height={28}
              rx={1.5}
              fill={fill}
              opacity={state === 'up' ? 0.9 : 1}
            >
              <title>{`Ziua ${idx + 1}: ${state === 'up' ? 'Online' : state === 'degraded' ? 'Degradat' : 'Offline'}`}</title>
            </rect>
          );
        })}
      </svg>
    </div>
  );
}

/* 3. Custom SVG 7-Day Activity Heatmap (Day x Hour, Europe/Bucharest) */
const RO_DAYS = ['Lun', 'Mar', 'Mie', 'Joi', 'Vin', 'Sâm', 'Dum'];

export function ActivityHeatmap7d({ matrix }: { matrix: number[][] }) {
  const cellW = 24;
  const cellH = 18;
  const leftPad = 36;
  const topPad = 20;
  const svgW = leftPad + 24 * cellW + 8;
  const svgH = topPad + 7 * cellH + 8;

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[540px]" role="img" aria-label="Hartă termică activitate 7 zile (Europe/Bucharest)">
        {[0, 4, 8, 12, 16, 20, 23].map((h) => (
          <text
            key={h}
            x={leftPad + h * cellW + cellW / 2}
            y={13}
            textAnchor="middle"
            fontSize="10"
            fill="var(--text-muted)"
            className="font-mono"
          >
            {String(h).padStart(2, '0')}
          </text>
        ))}
        {matrix.map((row, dIdx) => (
          <g key={dIdx}>
            <text
              x={0}
              y={topPad + dIdx * cellH + 13}
              fontSize="10"
              fill="var(--text-muted)"
            >
              {RO_DAYS[dIdx]}
            </text>
            {row.map((pct, hIdx) => {
              const alpha = Math.max(0.1, Math.min(1, pct / 100));
              return (
                <rect
                  key={hIdx}
                  x={leftPad + hIdx * cellW + 1}
                  y={topPad + dIdx * cellH + 1}
                  width={cellW - 3}
                  height={cellH - 3}
                  rx={2}
                  fill="var(--accent)"
                  fillOpacity={alpha}
                >
                  <title>{`${RO_DAYS[dIdx]} ${String(hIdx).padStart(2, '0')}:00 (Europe/Bucharest) — Ocupare ${pct}%`}</title>
                </rect>
              );
            })}
          </g>
        ))}
      </svg>
    </div>
  );
}

/* 4. Custom SVG Animated 8-Team Single-Elimination Tournament Bracket */
export function TournamentBracketSvg({
  teams,
  matches,
  onSelectMatch,
}: {
  teams: TournamentTeam[];
  matches: BracketMatch[];
  onSelectMatch?: (match: BracketMatch) => void;
}) {
  const teamById = new Map(teams.map((t) => [t.id, t]));
  const qf = matches.filter((m) => m.round === 1).sort((a, b) => a.slot - b.slot);
  const sf = matches.filter((m) => m.round === 2).sort((a, b) => a.slot - b.slot);
  const fin = matches.filter((m) => m.round === 3);

  const boxW = 210;
  const boxH = 56;
  const qfX = 16;
  const sfX = 310;
  const finX = 604;
  const qfY = [24, 110, 212, 298];
  const sfY = [67, 255];
  const finY = [161];

  const renderMatch = (match: BracketMatch, x: number, y: number) => {
    const teamA = match.teamAId ? teamById.get(match.teamAId) : null;
    const teamB = match.teamBId ? teamById.get(match.teamBId) : null;
    const winA = match.winnerId && match.winnerId === match.teamAId;
    const winB = match.winnerId && match.winnerId === match.teamBId;

    return (
      <g
        key={match.id}
        transform={`translate(${x}, ${y})`}
        onClick={() => onSelectMatch?.(match)}
        className={onSelectMatch ? 'cursor-pointer' : undefined}
      >
        <rect
          width={boxW}
          height={boxH}
          rx={6}
          fill="var(--bg-surface)"
          stroke={match.winnerId ? 'var(--accent)' : 'var(--border-subtle)'}
          strokeWidth={match.winnerId ? 1.5 : 1}
        />
        <line x1={0} y1={boxH / 2} x2={boxW} y2={boxH / 2} stroke="var(--border-subtle)" strokeWidth={1} />
        <text
          x={10}
          y={18}
          fontSize="12"
          fontWeight={winA ? 700 : 500}
          fill={winA ? 'var(--accent)' : 'var(--text-primary)'}
        >
          {teamA ? `[${teamA.tag}] ${teamA.name.slice(0, 16)}` : 'TBD'}
        </text>
        <text
          x={boxW - 12}
          y={18}
          textAnchor="end"
          fontSize="12"
          className="font-mono"
          fontWeight={700}
          fill={winA ? 'var(--accent)' : 'var(--text-muted)'}
        >
          {match.scoreA ?? '—'}
        </text>
        <text
          x={10}
          y={46}
          fontSize="12"
          fontWeight={winB ? 700 : 500}
          fill={winB ? 'var(--accent)' : 'var(--text-primary)'}
        >
          {teamB ? `[${teamB.tag}] ${teamB.name.slice(0, 16)}` : 'TBD'}
        </text>
        <text
          x={boxW - 12}
          y={46}
          textAnchor="end"
          fontSize="12"
          className="font-mono"
          fontWeight={700}
          fill={winB ? 'var(--accent)' : 'var(--text-muted)'}
        >
          {match.scoreB ?? '—'}
        </text>
      </g>
    );
  };

  return (
    <div className="overflow-x-auto pb-2">
      <svg viewBox="0 0 840 380" className="w-full min-w-[740px]" role="img" aria-label="Tablou eliminare directă turneu">
        <text x={qfX} y={14} fontSize="11" fill="var(--text-muted)" fontWeight={600}>Sferturi de finală</text>
        <text x={sfX} y={14} fontSize="11" fill="var(--text-muted)" fontWeight={600}>Semifinale</text>
        <text x={finX} y={14} fontSize="11" fill="var(--accent)" fontWeight={600}>Marea Finală</text>

        {/* SVG Connectors QF -> SF */}
        {[0, 1].map((sfIdx) => {
          const topY = qfY[sfIdx * 2] + boxH / 2;
          const botY = qfY[sfIdx * 2 + 1] + boxH / 2;
          const midX = qfX + boxW + 42;
          const targetY = sfY[sfIdx] + boxH / 2;
          const hasWinner = Boolean(qf[sfIdx * 2]?.winnerId || qf[sfIdx * 2 + 1]?.winnerId);
          return (
            <path
              key={`c-qf-${sfIdx}`}
              d={`M ${qfX + boxW} ${topY} H ${midX} V ${botY} H ${qfX + boxW} M ${midX} ${targetY} H ${sfX}`}
              fill="none"
              stroke={hasWinner ? 'var(--accent)' : 'var(--border-subtle)'}
              strokeWidth={1.5}
            />
          );
        })}

        {/* SVG Connectors SF -> Final */}
        <path
          d={`M ${sfX + boxW} ${sfY[0] + boxH / 2} H ${sfX + boxW + 42} V ${sfY[1] + boxH / 2} H ${sfX + boxW} M ${sfX + boxW + 42} ${finY[0] + boxH / 2} H ${finX}`}
          fill="none"
          stroke={sf.some((m) => m.winnerId) ? 'var(--accent)' : 'var(--border-subtle)'}
          strokeWidth={1.5}
        />

        {qf.map((m, i) => renderMatch(m, qfX, qfY[i]))}
        {sf.map((m, i) => renderMatch(m, sfX, sfY[i]))}
        {fin.map((m, i) => renderMatch(m, finX, finY[i]))}
      </svg>
    </div>
  );
}
