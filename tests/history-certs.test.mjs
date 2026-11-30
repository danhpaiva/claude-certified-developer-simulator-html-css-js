// Histórico por certificação: importação v1/v2/v3 (arquivo não confiável), exportação v3, round-trip,
// isolamento no store e pontuação com itens não pontuados.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const memory = {};
global.localStorage = {
  getItem: (key) => (key in memory ? memory[key] : null),
  setItem: (key, value) => { memory[key] = String(value); },
  removeItem: (key) => { delete memory[key]; },
  clear: () => { for (const key of Object.keys(memory)) delete memory[key]; },
};

const { parseHistory, normalizeAttempt, normalizeTrain, HISTORY_VERSION } = await import('../assets/js/importer.js');
const { store } = await import('../assets/js/store.js');
const { grade } = await import('../assets/js/scoring.js');
const { domainTotals } = await import('../assets/js/analysis.js');

beforeEach(() => localStorage.clear());

const att = (over = {}) => ({ id: 'a1', examId: 'DIA1-SIM1', finishedAt: 1000, mode: 'exam', lang: 'pt', durationMs: 1, answers: { 1: [0] }, flags: [], correct: 40, total: 53, percent: 0.75, ...over });
const trainF = { id: 'TRAIN-f1', title: 'D2', refs: [['DIA1-SIM1', 1]], createdAt: Date.now() }; // recente: a limpeza de treinos sem uso o preserva
const trainP = { id: 'TRAIN-p1', title: 'D1', refs: [['P-DIA1-SIM1', 1]], createdAt: Date.now() };

// ---------- importação ----------
test('importa v1 (lista pura), v2 e v3: tudo o que é antigo vale como CCDV-F e nada é recusado', () => {
  const v1 = parseHistory([att()]);
  const v2 = parseHistory({ version: 2, attempts: [att()], trains: [trainF] });
  const v3 = parseHistory({ version: 3, attempts: [att({ cert: 'ccdv-f' })], trains: [{ ...trainF, cert: 'ccdv-f' }] });
  for (const r of [v1, v2, v3]) assert.deepEqual([r.ok, r.attempts.length, r.invalid], [true, 1, 0]);
  assert.equal(v2.trains.length, 1);
  assert.equal(v3.trains.length, 1);
});

test('importa tentativa e treino da CCDV-P; o campo "cert" não é gravado (a certificação é derivada do id)', () => {
  const r = parseHistory({ version: 3, attempts: [att({ id: 'p1', examId: 'P-DIA1-SIM1', cert: 'ccdv-p', total: 60, correct: 45 }), att({ id: 'p2', examId: 'TRAIN-p1', cert: 'ccdv-p' })], trains: [{ ...trainP, cert: 'ccdv-p' }] });
  assert.deepEqual([r.attempts.length, r.invalid, r.trains.length], [2, 0, 1]);
  for (const a of r.attempts) assert.equal('cert' in a, false);
  assert.equal('cert' in r.trains[0], false);
});

test('v3: "cert" que não bate com o id da tentativa => tentativa inválida', () => {
  const r = parseHistory({ version: 3, attempts: [att({ id: 'x1', examId: 'P-DIA1-SIM1', cert: 'ccdv-f' }), att({ id: 'x2', examId: 'DIA1-SIM1', cert: 'ccdv-p' }), att({ id: 'ok', examId: 'DIA1-SIM1', cert: 'ccdv-f' })] });
  assert.deepEqual([r.attempts.map((a) => a.id), r.invalid], [['ok'], 2]);
});

test('v3: "cert" de um treino é conferido contra a definição que veio no arquivo', () => {
  const r = parseHistory({ version: 3, attempts: [att({ id: 't1', examId: 'TRAIN-p1', cert: 'ccdv-f' }), att({ id: 't2', examId: 'TRAIN-p1', cert: 'ccdv-p' })], trains: [trainP] });
  assert.deepEqual([r.attempts.map((a) => a.id), r.invalid], [['t2'], 1]);
});

test('"cert" malformado (tipo errado, caracteres perigosos, longo demais) => tentativa inválida', () => {
  for (const cert of [5, null, {}, [], '', 'CCDV-F', 'ccdv f', '<script>', '__proto__', 'x'.repeat(40), '../ccdv-f']) {
    assert.equal(normalizeAttempt(att({ cert })), null, JSON.stringify(cert));
  }
});

test('treino que mistura certificações, ou com "cert" divergente, é inválido', () => {
  assert.equal(normalizeTrain({ ...trainF, refs: [['DIA1-SIM1', 1], ['P-DIA1-SIM1', 1]] }), null);
  assert.equal(normalizeTrain({ ...trainF, cert: 'ccdv-p' }), null);
  assert.ok(normalizeTrain({ ...trainP, cert: 'ccdv-p' }));
  assert.ok(normalizeTrain(trainP)); // sem "cert" (v2): deriva
});

test('versão de arquivo desconhecida (0, 4, texto, objeto) é recusada; sem versão (lista ou objeto antigo) continua aceita', () => {
  for (const version of [0, 4, 99, '3', null, {}, 3.5, -1]) assert.equal(parseHistory({ version, attempts: [att()] }).ok, false, JSON.stringify(version));
  assert.equal(parseHistory({ attempts: [att()] }).ok, true);
  assert.equal(HISTORY_VERSION, 3);
});

test('ids de outras certificações inexistentes ("Q-DIA1-SIM1") não entram', () => {
  assert.equal(normalizeAttempt(att({ examId: 'Q-DIA1-SIM1' })), null);
  assert.equal(normalizeTrain({ ...trainF, refs: [['Q-DIA1-SIM1', 1]] }), null);
});

// ---------- store: exportação e isolamento ----------
test('exportHistory: v3, cada tentativa e treino com a sua certificação (derivada, nada é gravado à parte)', () => {
  store.saveTrain(trainP);
  store.addAttempt(att({ id: 'f' }));
  store.addAttempt(att({ id: 'p', examId: 'P-DIA1-SIM1', finishedAt: 2000 }));
  store.addAttempt(att({ id: 'tp', examId: 'TRAIN-p1', finishedAt: 3000 }));
  const all = store.exportHistory();
  assert.equal(all.version, 3);
  assert.equal('cert' in all, false);
  assert.deepEqual(Object.fromEntries(all.attempts.map((a) => [a.id, a.cert])), { f: 'ccdv-f', p: 'ccdv-p', tp: 'ccdv-p' });
  assert.deepEqual(all.trains.map((d) => [d.id, d.cert]), [['TRAIN-p1', 'ccdv-p']]);
  assert.equal(JSON.stringify(localStorage.getItem('ccdv.attempts')).includes('"cert"'), false); // armazenamento intocado

  const onlyP = store.exportHistory('ccdv-p');
  assert.equal(onlyP.cert, 'ccdv-p');
  assert.deepEqual(onlyP.attempts.map((a) => a.id).sort(), ['p', 'tp']);
  const onlyF = store.exportHistory('ccdv-f');
  assert.deepEqual(onlyF.attempts.map((a) => a.id), ['f']);
  assert.deepEqual(onlyF.trains, []);
});

test('round-trip v3 com as duas certificações: exporta, apaga, importa e tudo volta', () => {
  store.saveTrain(trainF);
  store.saveTrain(trainP);
  store.addAttempt(att({ id: 'f' }));
  store.addAttempt(att({ id: 'tf', examId: 'TRAIN-f1', finishedAt: 1500 }));
  store.addAttempt(att({ id: 'p', examId: 'P-DIA1-SIM1', finishedAt: 2000, total: 60, correct: 50 }));
  store.addAttempt(att({ id: 'tp', examId: 'TRAIN-p1', finishedAt: 3000 }));
  const file = JSON.parse(JSON.stringify(store.exportHistory()));
  localStorage.clear();
  const r = store.importAttempts(file);
  assert.deepEqual([r.ok, r.imported, r.invalid, r.duplicates], [true, 4, 0, 0]);
  assert.deepEqual(store.attempts().map((a) => a.id), ['tp', 'p', 'tf', 'f']);
  assert.deepEqual(store.train('TRAIN-p1').refs, [['P-DIA1-SIM1', 1]]);
  assert.deepEqual(store.train('TRAIN-f1').refs, [['DIA1-SIM1', 1]]);
  assert.equal(store.importAttempts(file).duplicates, 4); // importar de novo não duplica
});

test('histórico v2 gravado ANTES desta versão (sem "cert") importa e cai na CCDV-F', () => {
  const v2 = { version: 2, exportedAt: '2026-10-01T00:00:00Z', attempts: [att({ id: 'velho', examId: 'DIA3-SIM2' }), att({ id: 'tv', examId: 'TRAIN-f1', finishedAt: 2 })], trains: [trainF] };
  const r = store.importAttempts(v2);
  assert.deepEqual([r.ok, r.imported, r.invalid], [true, 2, 0]);
  assert.equal(store.exportHistory('ccdv-f').attempts.length, 2);
  assert.equal(store.exportHistory('ccdv-p').attempts.length, 0);
});

test('clearAttempts(cert): apaga só a certificação pedida; sem argumento apaga tudo', () => {
  store.saveTrain(trainF);
  store.saveTrain(trainP);
  store.addAttempt(att({ id: 'f' }));
  store.addAttempt(att({ id: 'tf', examId: 'TRAIN-f1', finishedAt: 5 }));
  store.addAttempt(att({ id: 'p', examId: 'P-DIA1-SIM1', finishedAt: 6 }));
  store.addAttempt(att({ id: 'tp', examId: 'TRAIN-p1', finishedAt: 7 }));
  store.clearAttempts('ccdv-p');
  assert.deepEqual(store.attempts().map((a) => a.id).sort(), ['f', 'tf']);
  assert.ok(store.train('TRAIN-f1'));
  store.clearAttempts('ccdv-f');
  assert.deepEqual(store.attempts(), []);
  store.addAttempt(att({ id: 'z' }));
  store.addAttempt(att({ id: 'y', examId: 'P-DIA1-SIM1' }));
  store.clearAttempts();
  assert.deepEqual(store.attempts(), []);
});

test('dados antigos no navegador (sem nenhum campo novo) continuam legíveis e valem como CCDV-F', () => {
  localStorage.setItem('ccdv.attempts', JSON.stringify([att({ id: 'antiga' })]));
  localStorage.setItem('ccdv.session.DIA1-SIM1', JSON.stringify({ mode: 'exam', answers: { 1: [0] } }));
  localStorage.setItem('ccdv.pref.lang', JSON.stringify('en'));
  assert.equal(store.attempts().length, 1);
  assert.equal(store.exportHistory('ccdv-f').attempts[0].cert, 'ccdv-f');
  assert.equal(store.session('DIA1-SIM1').mode, 'exam');
  assert.equal(store.getPref('lang', 'pt'), 'en');
  assert.equal(store.getPref('cert', null), null); // sem preferência: initialHash decide pelo histórico
});

// ---------- pontuação com itens não pontuados ----------
const q = (num, domain, answer, extra = {}) => ({ num, domain, skill: 's', answer, ...extra });

test('grade: sem o campo scored todas as questões valem nota (CCDV-F e dados antigos não mudam)', () => {
  const exam = { questions: [q(1, 1, [0]), q(2, 1, [1]), q(3, 2, [0, 2])] };
  const g = grade(exam, { 1: [0], 2: [0], 3: [0, 2] });
  assert.deepEqual([g.correct, g.total, g.unscored], [2, 3, 0]);
  assert.equal(g.percent, 2 / 3);
  assert.deepEqual(g.byDomain, { 1: { correct: 1, total: 2 }, 2: { correct: 1, total: 1 } });
  assert.ok(g.items.every((it) => it.scored === true));
});

test('grade: itens scored:false são corrigidos e listados, mas não entram em acertos, total, percentual nem domínios', () => {
  const exam = { questions: [q(1, 1, [0]), q(2, 1, [1], { scored: false }), q(3, 2, [0], { scored: false }), q(4, 2, [1])] };
  const g = grade(exam, { 1: [0], 2: [1], 3: [1], 4: [0] });
  assert.deepEqual([g.correct, g.total, g.unscored, g.answered], [1, 2, 2, 4]);
  assert.equal(g.percent, 0.5);
  assert.deepEqual(g.byDomain, { 1: { correct: 1, total: 1 }, 2: { correct: 0, total: 1 } });
  assert.equal(g.items.length, 4);
  assert.deepEqual(g.items.map((it) => [it.num, it.ok, it.scored]), [[1, true, true], [2, true, false], [3, false, false], [4, false, true]]);
});

test('grade: prova só com itens não pontuados não divide por zero', () => {
  const g = grade({ questions: [q(1, 1, [0], { scored: false })] }, { 1: [0] });
  assert.deepEqual([g.total, g.percent, g.unscored], [0, 0, 1]);
});

test('estatísticas por domínio ignoram itens não pontuados', () => {
  const exam = { id: 'P-DIA1-SIM1', questions: [q(1, 1, [0]), q(2, 1, [0], { scored: false }), q(3, 2, [0])] };
  const totals = domainTotals([att({ examId: 'P-DIA1-SIM1', answers: { 1: [0], 2: [1], 3: [1] } })], { 'P-DIA1-SIM1': exam }, () => null);
  assert.deepEqual(totals, { 1: { correct: 1, total: 1 }, 2: { correct: 0, total: 1 } });
});
