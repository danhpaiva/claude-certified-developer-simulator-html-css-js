// ids.js (regex única + certOfExamId), certs.js (puro) e a configuração REAL data/certs.json.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { certOfExamId, isOfficialExamId, isTrainId, CERT_ID_RULES, DEFAULT_CERT } from '../assets/js/ids.js';
import {
  certOfTrainDef, certOfAnyExamId, certOfAttempt, attemptsOfCert, trainsOfCert, localizedDomains, certName,
  isScored, summarizeCert, initialHash, certConfigProblems, guideProfile, allowedSkills,
} from '../assets/js/certs.js';

const config = JSON.parse(readFileSync(new URL('../data/certs.json', import.meta.url), 'utf8'));
const certs = config.certs;
const byId = Object.fromEntries(certs.map((c) => [c.id, c]));

// ---------- ids.js ----------
test('certOfExamId: CCDV-F sem prefixo, CCDV-P com "P-"', () => {
  assert.equal(certOfExamId('DIA1-SIM1'), 'ccdv-f');
  assert.equal(certOfExamId('DIA12-SIM3'), 'ccdv-f');
  assert.equal(certOfExamId('P-DIA1-SIM1'), 'ccdv-p');
  assert.equal(certOfExamId('P-DIA10-SIM12'), 'ccdv-p');
});

test('certOfExamId: ids malformados, treinos e tipos errados => null', () => {
  const bad = ['', 'DIA1', 'DIA-SIM1', 'DIA1-SIM', 'dia1-sim1', 'p-DIA1-SIM1', 'P-dia1-sim1', 'PP-DIA1-SIM1', 'P-DIA1', 'P-', 'P-DIA1-SIM1 ', ' DIA1-SIM1', 'DIA1-SIM1\n',
    'DIA1-SIM1/../x', '../DIA1-SIM1', 'DIA1-SIM1.json', 'DIA1234-SIM1', 'DIA1-SIM1234', 'TRAIN-abc1', 'Q-DIA1-SIM1', 'P-P-DIA1-SIM1', 'DIA1-SIM1-P'];
  for (const id of bad) assert.equal(certOfExamId(id), null, JSON.stringify(id));
  for (const value of [null, undefined, 42, {}, [], true, Symbol.iterator.toString()]) assert.equal(certOfExamId(value), null, String(value));
});

test('isOfficialExamId e isTrainId: um id nunca é as duas coisas', () => {
  assert.equal(isOfficialExamId('P-DIA1-SIM1'), true);
  assert.equal(isOfficialExamId('TRAIN-abc1'), false);
  assert.equal(isTrainId('TRAIN-abc1'), true);
  assert.equal(isTrainId('TRAIN-ABC'), false);
  assert.equal(isTrainId('DIA1-SIM1'), false);
  assert.equal(isTrainId(null), false);
});

test('os ids de CCDV-F e CCDV-P nunca colidem: nenhum id casa com duas regras', () => {
  for (const id of ['DIA1-SIM1', 'P-DIA1-SIM1', 'DIA2-SIM2', 'P-DIA2-SIM2']) {
    assert.equal(CERT_ID_RULES.filter((r) => r.pattern.test(id)).length, 1, id);
  }
});

test('toda regra de id aponta para uma certificação que existe em data/certs.json', () => {
  for (const rule of CERT_ID_RULES) assert.ok(byId[rule.cert], rule.cert);
  assert.ok(byId[DEFAULT_CERT]);
});

// ---------- configuração real ----------
test('data/certs.json: as certificações são válidas segundo o próprio validador do site', () => {
  for (const cert of certs) assert.deepEqual(certConfigProblems(cert), [], cert.id);
});

test('CCDV-F (guia v1.1, em vigor em 07/12/2026): 70 itens (60 pontuados + 10 não pontuados), 120 min, corte 720, 8 domínios, 24 skills, pesos do guia', () => {
  const f = byId['ccdv-f'];
  assert.deepEqual([f.code, f.items, f.scoredItems, f.minutes, f.passScaled, f.scaleMin, f.scaleMax], ['CCDV-F', 70, 60, 120, 720, 100, 1000]);
  assert.deepEqual([f.guideVersion, f.guideEffective], ['1.1', '2026-12-07']);
  assert.deepEqual(Object.values(f.domains).map((d) => d.weight), [17, 20, 8, 10, 12, 15, 8, 10]);
  assert.deepEqual(Object.values(f.domains).map((d) => d.skills.length), [3, 4, 2, 2, 3, 4, 3, 3]);
  assert.equal(Object.values(f.domains).flatMap((d) => d.skills).length, 24);
  assert.deepEqual(Object.values(f.itemsPerDomain), [12, 14, 6, 7, 8, 10, 6, 7]);
});

test('CCDV-F: o guia v1.0 (53 itens) continua descrito em legacyGuides, com os pesos e a distribuição antigos', () => {
  const old = byId['ccdv-f'].legacyGuides['1.0'];
  assert.deepEqual([old.items, old.scoredItems], [53, 53]);
  assert.deepEqual(Object.values(old.weights), [14.7, 33.1, 3.1, 2.6, 16.8, 11.0, 8.1, 10.6]);
  assert.deepEqual(Object.values(old.itemsPerDomain), [8, 17, 2, 1, 9, 6, 4, 6]);
});

test('CCDV-F: nomes dos domínios continuam os mesmos entre as versões do guia (EN)', () => {
  assert.deepEqual(Object.values(byId['ccdv-f'].domains).map((d) => d.name.en), [
    'Agents & Workflows', 'Applications & Integration', 'Claude Code', 'Eval, Testing & Debugging',
    'Model Selection & Optimization', 'Prompt & Context Engineering', 'Security & Safety', 'Tools & MCPs',
  ]);
});

test('CCDV-P: 70 itens (60 pontuados + 10 não pontuados), 120 min, corte 720, 8 domínios, 25 skills, pesos do guia', () => {
  const p = byId['ccdv-p'];
  assert.deepEqual([p.code, p.items, p.scoredItems, p.minutes, p.passScaled, p.scaleMin, p.scaleMax], ['CCDV-P', 70, 60, 120, 720, 100, 1000]);
  assert.deepEqual(Object.values(p.domains).map((d) => d.weight), [17, 20, 12, 10, 12, 8, 11, 10]);
  assert.deepEqual(Object.values(p.domains).map((d) => d.skills.length), [4, 4, 3, 2, 3, 2, 3, 4]);
  assert.equal(Object.values(p.domains).flatMap((d) => d.skills).length, 25);
  assert.deepEqual(Object.values(p.itemsPerDomain), [12, 14, 8, 7, 8, 6, 8, 7]);
});

test('CCDV-P: nomes dos domínios iguais aos do guia oficial (EN)', () => {
  assert.deepEqual(Object.values(byId['ccdv-p'].domains).map((d) => d.name.en), [
    'Advanced Agent Architecture and Orchestration',
    'Production Integration, Reliability, and Knowledge Grounding',
    'Observability and Production Monitoring',
    'Advanced Debugging and Incident Response',
    'Evaluation Engineering and Quality Assurance',
    'Cost and Latency Optimization at Scale',
    'Runtime Guardrails and Production Security',
    'Agent Fleet Operations for Software Delivery',
  ]);
});

test('certConfigProblems: aponta cada defeito, com a certificação na mensagem', () => {
  const ok = structuredClone(byId['ccdv-p']);
  const cases = [
    [(c) => { delete c.id; }, /sem id/],
    [(c) => { c.items = 0; }, /items inválido/],
    [(c) => { c.scoredItems = 99; }, /scoredItems \(99\) maior que items/],
    [(c) => { c.passReference = 1.5; }, /passReference/],
    [(c) => { delete c.manifest; }, /sem manifest\/examsDir/],
    [(c) => { delete c.domains['8']; }, /esperava 8 domínios, achei 7/],
    [(c) => { c.domains['1'].weight = 50; }, /pesos dos domínios somam/],
    [(c) => { c.domains['2'].skills = []; }, /D2: sem skills/],
    [(c) => { delete c.domains['3'].name.en; }, /D3: nome PT\/EN ausente/],
    [(c) => { c.itemsPerDomain['1'] = 99; }, /itemsPerDomain soma/],
    [(c) => { c.name = { pt: 'x' }; }, /nome PT\/EN ausente/],
  ];
  for (const [mutate, expected] of cases) {
    const cert = structuredClone(ok);
    mutate(cert);
    const problems = certConfigProblems(cert);
    assert.ok(problems.some((p) => expected.test(p)), `${expected}: ${JSON.stringify(problems)}`);
    if (cert.id) assert.ok(problems.every((p) => p.startsWith('[ccdv-p]')));
  }
  assert.deepEqual(certConfigProblems(null), ['certificação sem id']);
});

// ---------- derivação da certificação ----------
const getTrainDef = (map) => (id) => map[id] ?? null;

test('certOfTrainDef: sai das referências; mistura, vazio e lixo => null', () => {
  assert.equal(certOfTrainDef({ refs: [['DIA1-SIM1', 1], ['DIA2-SIM1', 4]] }), 'ccdv-f');
  assert.equal(certOfTrainDef({ refs: [['P-DIA1-SIM1', 1]] }), 'ccdv-p');
  assert.equal(certOfTrainDef({ refs: [['DIA1-SIM1', 1], ['P-DIA1-SIM1', 1]] }), null); // treino nunca mistura certificações
  for (const def of [null, undefined, {}, { refs: [] }, { refs: 'x' }, { refs: [null] }, { refs: [[1, 2]] }, { refs: [['??', 1]] }]) assert.equal(certOfTrainDef(def), null, JSON.stringify(def));
});

test('certOfAnyExamId / certOfAttempt: oficial pelo id; treino pela definição', () => {
  const defs = getTrainDef({ 'TRAIN-p1': { refs: [['P-DIA1-SIM1', 1]] }, 'TRAIN-f1': { refs: [['DIA1-SIM1', 1]] } });
  assert.equal(certOfAnyExamId('DIA1-SIM1', defs), 'ccdv-f');
  assert.equal(certOfAnyExamId('P-DIA1-SIM1', defs), 'ccdv-p');
  assert.equal(certOfAnyExamId('TRAIN-p1', defs), 'ccdv-p');
  assert.equal(certOfAnyExamId('TRAIN-f1', defs), 'ccdv-f');
  assert.equal(certOfAnyExamId('TRAIN-x', defs), null);
  assert.equal(certOfAnyExamId('TRAIN-x'), null); // sem a função: não lança
  assert.equal(certOfAttempt({ examId: 'P-DIA1-SIM1' }, defs), 'ccdv-p');
  assert.equal(certOfAttempt(null, defs), null);
});

const attempt = (id, examId, over = {}) => ({ id, examId, finishedAt: 1000, percent: 0.5, ...over });

test('attemptsOfCert: separa por certificação (oficiais e treinos); treino sem definição conta como CCDV-F (legado)', () => {
  const defs = getTrainDef({ 'TRAIN-p1': { refs: [['P-DIA1-SIM1', 1]] }, 'TRAIN-f1': { refs: [['DIA1-SIM1', 1]] } });
  const all = [attempt('a', 'DIA1-SIM1'), attempt('b', 'P-DIA1-SIM1'), attempt('c', 'TRAIN-p1'), attempt('d', 'TRAIN-f1'), attempt('e', 'TRAIN-orfao')];
  assert.deepEqual(attemptsOfCert(all, 'ccdv-f', defs).map((a) => a.id), ['a', 'd', 'e']);
  assert.deepEqual(attemptsOfCert(all, 'ccdv-p', defs).map((a) => a.id), ['b', 'c']);
  assert.deepEqual(attemptsOfCert(all, 'ccdv-z', defs), []);
});

test('trainsOfCert separa os treinos por certificação', () => {
  const trains = [{ id: 'TRAIN-a', refs: [['DIA1-SIM1', 1]] }, { id: 'TRAIN-b', refs: [['P-DIA1-SIM1', 1]] }];
  assert.deepEqual(trainsOfCert(trains, 'ccdv-p').map((d) => d.id), ['TRAIN-b']);
  assert.deepEqual(trainsOfCert(trains, 'ccdv-f').map((d) => d.id), ['TRAIN-a']);
});

test('localizedDomains e certName: idioma pedido, com recuo para PT', () => {
  const p = byId['ccdv-p'];
  assert.equal(localizedDomains(p, 'en')['1'].name, 'Advanced Agent Architecture and Orchestration');
  assert.equal(localizedDomains(p, 'pt')['6'].name, 'Otimização de Custo e Latência em Escala');
  assert.equal(localizedDomains(p, 'fr')['6'].name, 'Otimização de Custo e Latência em Escala');
  assert.equal(localizedDomains(p, 'pt')['1'].weight, 17);
  assert.equal(certName(p, 'en'), 'Claude Certified Developer – Professional');
  assert.equal(certName({ code: 'X', name: {} }, 'pt'), 'X');
});

test('isScored: só scored === false deixa de valer nota', () => {
  assert.equal(isScored({}), true);
  assert.equal(isScored({ scored: true }), true);
  assert.equal(isScored({ scored: false }), false);
  assert.equal(isScored(null), true);
});

// ---------- resumo do menu ----------
test('summarizeCert: CCDV-P sem simulados => "em breve", sem histórico', () => {
  const s = summarizeCert(byId['ccdv-p'], { exams: [] }, [], () => null);
  assert.deepEqual(s, { examCount: 0, comingSoon: true, attemptCount: 0, best: null, last: null, examsDone: 0 });
  assert.equal(summarizeCert(byId['ccdv-p'], null, [], () => null).comingSoon, true); // manifesto que falhou
});

test('summarizeCert: só enxerga as tentativas da própria certificação; melhor nota só de simulados oficiais', () => {
  const defs = getTrainDef({ 'TRAIN-f1': { refs: [['DIA1-SIM1', 1]] } });
  const all = [
    attempt('1', 'DIA1-SIM1', { percent: 0.6, finishedAt: 10 }),
    attempt('2', 'DIA1-SIM1', { percent: 0.8, finishedAt: 20 }),
    attempt('3', 'DIA2-SIM1', { percent: 0.7, finishedAt: 30 }),
    attempt('4', 'TRAIN-f1', { percent: 0.99, finishedAt: 40 }), // treino: não entra na melhor nota nem em "simulados feitos"
    attempt('5', 'P-DIA1-SIM1', { percent: 0.1, finishedAt: 50 }),
  ];
  const manifest = { exams: [{ id: 'DIA1-SIM1' }, { id: 'DIA2-SIM1' }, { id: 'DIA3-SIM1' }] };
  const f = summarizeCert(byId['ccdv-f'], manifest, all, defs);
  assert.deepEqual([f.examCount, f.comingSoon, f.attemptCount, f.best, f.examsDone], [3, false, 4, 0.8, 2]);
  assert.deepEqual(f.last, { percent: 0.99, finishedAt: 40 });
  const p = summarizeCert(byId['ccdv-p'], { exams: [{ id: 'P-DIA1-SIM1' }] }, all, defs);
  assert.deepEqual([p.attemptCount, p.best, p.examsDone], [1, 0.1, 1]);
});

// ---------- tela inicial ----------
const IDS = ['ccdv-f', 'ccdv-p'];

test('initialHash: certificação salva e válida abre direto nela', () => {
  assert.equal(initialHash({ lastCert: 'ccdv-p', certIds: IDS }), '#/ccdv-p/');
  assert.equal(initialHash({ lastCert: 'ccdv-f', certIds: IDS, attempts: [attempt('a', 'P-DIA1-SIM1')] }), '#/ccdv-f/'); // a preferência vence o histórico
});

test('initialHash: primeira visita (sem preferência nem histórico) fica no menu', () => {
  assert.equal(initialHash({ lastCert: null, certIds: IDS }), null);
  assert.equal(initialHash({ lastCert: undefined, certIds: IDS, attempts: [] }), null);
});

test('initialHash: quem já tinha histórico só da CCDV-F (sem preferência salva) nunca fica preso no menu', () => {
  assert.equal(initialHash({ lastCert: null, certIds: IDS, attempts: [attempt('a', 'DIA1-SIM1'), attempt('b', 'DIA2-SIM1')] }), '#/ccdv-f/');
  const defs = getTrainDef({ 'TRAIN-f1': { refs: [['DIA1-SIM1', 1]] } });
  assert.equal(initialHash({ lastCert: null, certIds: IDS, attempts: [attempt('a', 'TRAIN-f1')], getTrainDef: defs }), '#/ccdv-f/');
});

test('initialHash: histórico nas duas certificações, sem preferência => menu', () => {
  assert.equal(initialHash({ lastCert: null, certIds: IDS, attempts: [attempt('a', 'DIA1-SIM1'), attempt('b', 'P-DIA1-SIM1')] }), null);
});

test('initialHash: preferência inválida (certificação que não existe, tipo errado, lixo) é ignorada', () => {
  for (const lastCert of ['ccdv-z', '', 42, {}, ['ccdv-f'], '../x', '#/ccdv-p/']) {
    assert.equal(initialHash({ lastCert, certIds: IDS }), null, JSON.stringify(lastCert));
  }
  assert.equal(initialHash({ lastCert: 'ccdv-p', certIds: ['ccdv-f'] }), null); // ex.: certificação removida da configuração
});

test('initialHash: menuRequested (menu aberto nesta aba) vence preferência e histórico', () => {
  assert.equal(initialHash({ lastCert: 'ccdv-p', certIds: IDS, menuRequested: true }), null);
  assert.equal(initialHash({ lastCert: null, certIds: IDS, attempts: [attempt('a', 'DIA1-SIM1')], menuRequested: true }), null);
  assert.equal(initialHash({ lastCert: 'ccdv-p', certIds: IDS, menuRequested: false }), '#/ccdv-p/');
});

// ---------- versões do guia (CCDV-F v1.0 legado x v1.1 atual) ----------
test('guideProfile: sem versão ou versão atual => formato atual; versão legada => formato antigo; desconhecida => null', () => {
  const f = byId['ccdv-f'];
  for (const v of [undefined, null, '', '1.1']) {
    const p = guideProfile(f, v);
    assert.deepEqual([p.legacy, p.version, p.items, p.scoredItems], [false, '1.1', 70, 60], String(v));
  }
  const old = guideProfile(f, '1.0');
  assert.deepEqual([old.legacy, old.version, old.items, old.scoredItems], [true, '1.0', 53, 53]);
  assert.equal(old.label.pt, 'Guia v1.0 (julho de 2026)');
  assert.deepEqual(Object.values(old.itemsPerDomain), [8, 17, 2, 1, 9, 6, 4, 6]);
  assert.equal(guideProfile(f, '0.9'), null);
  assert.equal(guideProfile(f, '2.0'), null);
});

test('guideProfile: certificação sem guias legados (CCDV-P) só conhece o formato atual', () => {
  const p = byId['ccdv-p'];
  assert.equal(guideProfile(p, undefined).items, 70);
  assert.equal(guideProfile(p, '0.5'), null);
});

test('allowedSkills: simulado atual aceita só as skills do guia novo; legado aceita também as do guia antigo', () => {
  const f = byId['ccdv-f'];
  assert.ok(allowedSkills(f, 4).includes('Evaluation Design'));
  assert.ok(!allowedSkills(f, 4).includes('Debugging and Error Handling'));
  assert.ok(allowedSkills(f, 4, true).includes('Debugging and Error Handling'));
  assert.ok(allowedSkills(f, 4, true).includes('Evaluation Design'));
  assert.deepEqual(allowedSkills(f, 99), []);
  assert.deepEqual(allowedSkills(f, '3', false), f.domains['3'].skills);
});

test('certConfigProblems: legacyGuides inconsistentes são apontados', () => {
  const base = () => structuredClone(byId['ccdv-f']);
  assert.deepEqual(certConfigProblems(base()), []);
  const a = base(); a.legacyGuides['1.0'].itemsPerDomain['1'] = 9;
  assert.match(certConfigProblems(a).join('|'), /legacyGuides\["1.0"\] itemsPerDomain soma 54, items é 53/);
  const b = base(); b.legacyGuides['1.0'].weights['2'] = 40;
  assert.match(certConfigProblems(b).join('|'), /pesos somam/);
  const c = base(); c.legacyGuides['1.0'].scoredItems = 60;
  assert.match(certConfigProblems(c).join('|'), /scoredItems maior que items/);
  const d = base(); d.legacyGuides['1.1'] = d.legacyGuides['1.0'];
  assert.match(certConfigProblems(d).join('|'), /repete a versão atual/);
  const e = base(); delete e.guideVersion;
  assert.match(certConfigProblems(e).join('|'), /legacyGuides exige guideVersion/);
});

test('data/exams.json: todo simulado do CCDV-F declara um guia conhecido e o total bate com ele (hoje só o v1.1, 70 itens)', () => {
  const manifest = JSON.parse(readFileSync(new URL('../data/exams.json', import.meta.url), 'utf8'));
  for (const e of manifest.exams) {
    const p = guideProfile(byId['ccdv-f'], e.guide);
    assert.ok(p, e.id);
    assert.equal(e.total, p.items, `${e.id}: total ${e.total} deve bater com o guia ${p.version}`);
  }
  assert.ok(manifest.exams.length >= 1);
  assert.ok(manifest.exams.every((e) => e.guide === undefined && e.total === 70), 'sem simulados legados do guia v1.0');
});
