// Roteador com várias certificações: menu, rotas com certificação, links antigos e derivação da certificação pelo id.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRouter } from '../assets/js/router.js';

const CERT_F = { id: 'ccdv-f', code: 'CCDV-F' };
const CERT_P = { id: 'ccdv-p', code: 'CCDV-P' };
const MANIFEST = { exams: [{ id: 'DIA1-SIM1' }] };

function setup(overrides = {}) {
  const log = [];
  const deps = {
    loadCerts: async () => [CERT_F, CERT_P],
    loadManifest: async () => MANIFEST,
    loadExam: async (id) => ({ id, questions: [] }),
    getAttempt: () => null,
    getTrain: () => null,
    showLoading: () => log.push('loading'),
    showError: (kind) => log.push(`error:${kind}`),
    show: () => undefined,
    ...overrides,
  };
  return { router: createRouter(deps), log };
}

test('menu: carrega o manifesto de TODAS as certificações e entrega um cartão por certificação', async () => {
  let received;
  const asked = [];
  const { router } = setup({ loadManifest: async (id) => { asked.push(id); return { exams: [], id }; }, show: (view) => { received = view; } });
  await router.navigate('#/');
  assert.deepEqual(asked, ['ccdv-f', 'ccdv-p']);
  assert.equal(received.name, 'menu');
  assert.deepEqual(received.entries.map((e) => [e.cert.id, e.manifest.id]), [['ccdv-f', 'ccdv-f'], ['ccdv-p', 'ccdv-p']]);
});

test('menu: o manifesto que falha vira null no cartão (um cartão ruim não derruba o menu)', async () => {
  let received;
  const { router, log } = setup({ loadManifest: async (id) => { if (id === 'ccdv-p') throw new Error('500'); return MANIFEST; }, show: (view) => { received = view; } });
  await router.navigate('#/');
  assert.equal(received.entries[1].manifest, null);
  assert.equal(received.entries[0].manifest, MANIFEST);
  assert.equal(log.some((l) => l.startsWith('error')), false);
});

test('home da CCDV-P: pede o manifesto dela e entrega a certificação', async () => {
  let received;
  const asked = [];
  const { router } = setup({ loadManifest: async (id) => { asked.push(id); return { exams: [] }; }, show: (view) => { received = view; } });
  await router.navigate('#/ccdv-p/');
  assert.deepEqual(asked, ['ccdv-p']);
  assert.deepEqual([received.name, received.cert, received.manifest], ['home', CERT_P, { exams: [] }]);
});

test('LINK ANTIGO #/exam/DIA1-SIM1 continua abrindo o simulado da CCDV-F', async () => {
  let received;
  const asked = [];
  const { router } = setup({ loadManifest: async (id) => { asked.push(id); return MANIFEST; }, show: (view) => { received = view; } });
  await router.navigate('#/exam/DIA1-SIM1?mode=study');
  assert.deepEqual([received.name, received.cert, received.exam.id, received.mode], ['exam', CERT_F, 'DIA1-SIM1', 'study']);
  assert.deepEqual(asked, ['ccdv-f']);
});

test('link sem certificação para um simulado da CCDV-P deriva a certificação do id', async () => {
  let received;
  const { router } = setup({ show: (view) => { received = view; } });
  await router.navigate('#/exam/P-DIA1-SIM1');
  assert.deepEqual([received.cert, received.exam.id], [CERT_P, 'P-DIA1-SIM1']);
});

test('certificação da URL que não bate com a do id: "não encontrado" (nada é baixado)', async () => {
  for (const hash of ['#/ccdv-f/exam/P-DIA1-SIM1', '#/ccdv-p/exam/DIA1-SIM1']) {
    const { router, log } = setup();
    await router.navigate(hash);
    assert.deepEqual(log, ['loading', 'error:notFound'], hash);
  }
});

test('id que não é de nenhuma certificação (nem treino): "não encontrado" sem baixar nada', async () => {
  for (const id of ['DIA1', 'x', 'p-dia1-sim1', 'P-DIA1-SIM1-X', '..']) {
    const { router, log } = setup();
    await router.navigate(`#/exam/${id}`);
    assert.deepEqual(log, ['loading', 'error:notFound'], id);
  }
});

test('treino: a certificação vem da definição guardada (refs), inclusive em link antigo sem certificação', async () => {
  const defs = { 'TRAIN-abc': { id: 'TRAIN-abc', refs: [['P-DIA1-SIM1', 3]] }, 'TRAIN-old': { id: 'TRAIN-old', refs: [['DIA1-SIM1', 3]] } };
  let received;
  const { router } = setup({ getTrain: (id) => defs[id] ?? null, show: (view) => { received = view; } });
  await router.navigate('#/exam/TRAIN-abc?mode=study');
  assert.equal(received.cert.id, 'ccdv-p');
  await router.navigate('#/ccdv-f/exam/TRAIN-old?mode=study');
  assert.equal(received.cert.id, 'ccdv-f');
  await router.navigate('#/exam/TRAIN-old?mode=study');
  assert.equal(received.cert.id, 'ccdv-f');
});

test('treino inexistente ou de outra certificação: "não encontrado"', async () => {
  const { router, log } = setup({ getTrain: (id) => (id === 'TRAIN-abc' ? { id, refs: [['P-DIA1-SIM1', 1]] } : null) });
  await router.navigate('#/exam/TRAIN-sumiu');
  await router.navigate('#/ccdv-f/exam/TRAIN-abc');
  assert.deepEqual(log.filter((l) => l.startsWith('error')), ['error:notFound', 'error:notFound']);
});

test('resultado: a certificação vem da tentativa; link antigo e novo abrem o mesmo resultado', async () => {
  const attempts = { a1: { id: 'a1', examId: 'DIA1-SIM1' }, a2: { id: 'a2', examId: 'P-DIA1-SIM1' } };
  const views = [];
  const { router } = setup({ getAttempt: (id) => attempts[id] ?? null, show: (view) => { views.push(view); } });
  await router.navigate('#/result/a1');
  await router.navigate('#/ccdv-f/result/a1');
  await router.navigate('#/result/a2?timeup=1');
  await router.navigate('#/ccdv-p/result/a2');
  assert.deepEqual(views.map((v) => [v.name, v.cert.id, v.attempt.id]), [['result', 'ccdv-f', 'a1'], ['result', 'ccdv-f', 'a1'], ['result', 'ccdv-p', 'a2'], ['result', 'ccdv-p', 'a2']]);
});

test('resultado aberto na certificação errada: "não encontrado"', async () => {
  const { router, log } = setup({ getAttempt: (id) => ({ id, examId: 'P-DIA1-SIM1' }) });
  await router.navigate('#/ccdv-f/result/a2');
  assert.deepEqual(log.filter((l) => l.startsWith('error')), ['error:notFound']);
});

test('falha ao carregar a configuração das certificações vira "falha de carga"', async () => {
  const { router, log } = setup({ loadCerts: async () => { throw new Error('500'); } });
  await router.navigate('#/ccdv-f/');
  assert.deepEqual(log, ['loading', 'error:loadError']);
});

test('rota antiga de treino/estatísticas quando a CCDV-F não existe na configuração: "não encontrado"', async () => {
  const { router, log } = setup({ loadCerts: async () => [CERT_P] });
  await router.navigate('#/train');
  assert.deepEqual(log.filter((l) => l.startsWith('error')), ['error:notFound']);
});
