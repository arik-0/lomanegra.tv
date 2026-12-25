import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const root = process.cwd();
const tmpDir = path.join(root, '.tmp-test-build');
const require = createRequire(import.meta.url);

let standingsModule;

test.before(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  const tscBin = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
  execFileSync(
    process.execPath,
    [
      tscBin,
      '--module', 'commonjs',
      '--target', 'es2020',
      '--moduleResolution', 'node',
      '--esModuleInterop',
      '--resolveJsonModule',
      '--skipLibCheck',
      '--outDir', tmpDir,
      path.join(root, 'lib', 'standingsStore.ts'),
    ],
    { stdio: 'pipe' }
  );
  standingsModule = require(path.join(tmpDir, 'standingsStore.js'));
});

test.after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('recalculateZoneStandings preserves bulletin points when fixtures are partial', () => {
  const zone = {
    id: 'zona-a',
    name: 'Zona A',
    teams: [
      { id: 't1', pos: 1, name: 'Club A', pj: 10, pg: 7, pe: 2, pp: 1, gf: 20, gc: 5, dif: 15, pts: 23, form: [], qualified: true },
      { id: 't2', pos: 2, name: 'Club B', pj: 10, pg: 6, pe: 1, pp: 3, gf: 14, gc: 8, dif: 6, pts: 19, form: [], qualified: true },
    ],
    fixtures: [
      // Only 1 fixture (2 team-games) vs 20 existing PJ -> partial fixture guard must keep 23 & 19 pts
      { id: 'f1', roundName: 'Fecha 1', date: '01/01', homeTeamId: 't1', homeTeamName: 'Club A', awayTeamId: 't2', awayTeamName: 'Club B', homeGoals: 1, awayGoals: 0 },
    ],
  };

  const result = standingsModule.recalculateZoneStandings(zone, 4);
  assert.equal(result.teams.find((t) => t.id === 't1').pts, 23);
  assert.equal(result.teams.find((t) => t.id === 't2').pts, 19);
});

test('advancePlayoffWinners prevents duplicate teams and respects single-leg Ida matches', () => {
  const playoffs = [
    {
      id: '8vos-1',
      round: 'octavos',
      title: 'Octavos 1',
      team1: 'Blanco y Negro',
      team2: 'Nuevo Alberdi',
      score1: 2,
      score2: 0,
      status: 'finalizado',
      dateInfo: 'Ida',
      penalties1: null,
      penalties2: null,
      seed1: '',
      seed2: '',
    },
    {
      id: 'cuartos-1',
      round: 'cuartos',
      title: 'Cuartos 1',
      team1: 'Blanco y Negro',
      team2: 'Atl. Acebal',
      score1: null,
      score2: null,
      status: 'programado',
      dateInfo: 'A confirmar',
      penalties1: null,
      penalties2: null,
      seed1: '',
      seed2: '',
    },
  ];

  const updated = standingsModule.advancePlayoffWinners(playoffs);
  const q1 = updated.find((m) => m.id === 'cuartos-1');
  assert.equal(q1.team1, 'Blanco y Negro');
  assert.equal(q1.team2, 'Atl. Acebal');
  assert.notEqual(q1.team1.toLowerCase(), q1.team2.toLowerCase());
});

test('syncPlayoffMatches preserves manually entered clubs when forceResolveSeeds is false', () => {
  const standings = {
    id: 'futbol-cuarta-clausura',
    deporte: 'futbol',
    categoria: 'cuarta',
    torneo: 'clausura',
    zones: [
      {
        id: 'zona-a',
        name: 'Zona A',
        teams: [
          { id: 'c1', pos: 1, name: 'C.A. Argentino', pj: 6, pg: 5, pe: 0, pp: 1, gf: 10, gc: 2, dif: 8, pts: 15, form: [], qualified: true },
          { id: 'c2', pos: 2, name: 'Firmat FBC', pj: 6, pg: 4, pe: 0, pp: 2, gf: 8, gc: 4, dif: 4, pts: 12, form: [], qualified: true },
        ],
        fixtures: [],
      },
    ],
    playoffs: [
      {
        id: 'cuartos-1',
        round: 'cuartos',
        title: 'Cuartos 1',
        team1: 'Blanco y Negro',
        team2: 'Atl. Acebal',
        score1: null,
        score2: null,
        status: 'programado',
        dateInfo: 'A confirmar',
        penalties1: null,
        penalties2: null,
        seed1: '1° A',
        seed2: '2° A',
      },
    ],
    goleadores: [],
  };

  const synced = standingsModule.syncPlayoffMatches(standings, false);
  const q1 = synced.playoffs.find((m) => m.id === 'cuartos-1');
  assert.equal(q1.team1, 'Blanco y Negro');
  assert.equal(q1.team2, 'Atl. Acebal');
});
