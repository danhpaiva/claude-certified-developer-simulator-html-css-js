// Menu de escolha da prova e a home de cada certificação (jsdom): cartões, "em breve", acessibilidade e isolamento.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!DOCTYPE html><html><body><main id="app"></main></body></html>');
global.document = dom.window.document;
global.Node = dom.window.Node;
global.DocumentFragment = dom.window.DocumentFragment;
global.HTMLElement = dom.window.HTMLElement;
global.Event = dom.window.Event; // os diálogos próprios (dialogs.js) disparam "close" sem <dialog> modal no jsdom
const memory = {};
global.localStorage = {
  getItem: (key) => (key in memory ? memory[key] : null),
  setItem: (key, value) => { memory[key] = String(value); },
  removeItem: (key) => { delete memory[key]; },
  clear: () => { for (const key of Object.keys(memory)) delete memory[key]; },
};

const { setLang } = await import('../assets/js/i18n.js');
const { store } = await import('../assets/js/store.js');
const { renderMenu } = await import('../assets/js/menu.js');
const { renderHome } = await import('../assets/js/home.js');

const certs = JSON.parse(readFileSync(new URL('../data/certs.json', import.meta.url), 'utf8')).certs;
const [CERT_F, CERT_P] = certs;
const MANIFEST_F = { exams: [{ id: 'DIA1-SIM1', day: 1, set: 1, total: 53, minutes: 120 }, { id: 'DIA2-SIM1', day: 2, set: 1, total: 53, minutes: 120 }] };
const MANIFEST_P = { exams: [] };

let root;
beforeEach(() => {
  setLang('pt');
  localStorage.clear();
  document.body.replaceChildren();
  root = document.createElement('main');
  document.body.append(root);
});

const att = (over = {}) => ({ id: 'a1', examId: 'DIA1-SIM1', finishedAt: 1000, mode: 'exam', lang: 'pt', durationMs: 1, answers: {}, flags: [], correct: 40, total: 53, percent: 40 / 53, ...over });
const cards = () => [...root.querySelectorAll('.cert-card')];
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();

// ---------- menu ----------
test('menu: um cartão por certificação, com código, nome, itens, duração e corte', () => {
  const visited = [];
  renderMenu(root, [{ cert: CERT_F, manifest: MANIFEST_F }, { cert: CERT_P, manifest: MANIFEST_P }], (hash) => visited.push(hash));
  assert.equal(cards().length, 2);
  const [f, p] = cards().map(text);
  assert.match(f, /CCDV-F/);
  assert.match(f, /Claude Certified Developer – Foundations/);
  assert.match(f, /70 itens/);
  assert.match(f, /120 min/);
  assert.match(f, /Corte 720 \(escala 100–1000\)/);
  assert.match(f, /Simulados: 2/);
  assert.match(p, /CCDV-P/);
  assert.match(p, /70 itens/);
  assert.match(p, /Professional/);
});

test('menu: CCDV-P sem simulados mostra o selo "Em breve" e ainda abre; a CCDV-F não tem selo', () => {
  const visited = [];
  renderMenu(root, [{ cert: CERT_F, manifest: MANIFEST_F }, { cert: CERT_P, manifest: MANIFEST_P }], (hash) => visited.push(hash));
  const [f, p] = cards();
  assert.equal(f.querySelector('.badge'), null);
  assert.equal(text(p.querySelector('.badge')), 'Em breve');
  assert.match(text(p), /Nenhum simulado ainda/);
  p.querySelector('button').click();
  f.querySelector('button').click();
  assert.deepEqual(visited, ['#/ccdv-p/', '#/ccdv-f/']);
});

test('menu: resumo do histórico só com as tentativas da própria certificação', () => {
  store.addAttempt(att({ id: '1', percent: 0.6, correct: 32, finishedAt: 10 }));
  store.addAttempt(att({ id: '2', examId: 'DIA2-SIM1', percent: 0.9, correct: 48, finishedAt: 20 }));
  store.addAttempt(att({ id: '3', examId: 'P-DIA1-SIM1', percent: 0.3, correct: 18, total: 60, finishedAt: 30 }));
  renderMenu(root, [{ cert: CERT_F, manifest: MANIFEST_F }, { cert: CERT_P, manifest: { exams: [{ id: 'P-DIA1-SIM1' }] } }], () => {});
  const [f, p] = cards().map(text);
  assert.match(f, /Melhor nota: 90%/);
  assert.match(f, /Última tentativa: 90%/);
  assert.match(f, /Simulados feitos: 2/);
  assert.match(p, /Melhor nota: 30%/);
  assert.match(p, /Simulados feitos: 1/);
  assert.doesNotMatch(p, /Em breve/);
});

test('menu: sem histórico diz "Sem histórico ainda"; manifesto que falhou (null) não quebra e vira "em breve"', () => {
  renderMenu(root, [{ cert: CERT_F, manifest: MANIFEST_F }, { cert: CERT_P, manifest: null }], () => {});
  assert.match(text(cards()[0]), /Sem histórico ainda/);
  assert.match(text(cards()[1]), /Em breve/);
});

test('menu: acessível — título de nível 1, cartões nomeados pelo código, botões reais com rótulo', () => {
  renderMenu(root, [{ cert: CERT_F, manifest: MANIFEST_F }, { cert: CERT_P, manifest: MANIFEST_P }], () => {});
  assert.equal(root.querySelectorAll('h1').length, 1);
  assert.match(text(root.querySelector('h1')), /Qual prova/);
  for (const card of cards()) {
    const label = document.getElementById(card.getAttribute('aria-labelledby'));
    assert.ok(label, 'cartão sem rótulo');
    const button = card.querySelector('button');
    assert.equal(button.tagName, 'BUTTON'); // alcançável por teclado (Tab/Enter/Espaço)
    assert.equal(button.getAttribute('type'), 'button');
    assert.match(button.getAttribute('aria-label'), new RegExp(label.textContent));
  }
  assert.equal(new Set(cards().map((c) => c.getAttribute('aria-labelledby'))).size, 2); // ids únicos
});

test('menu em inglês', () => {
  setLang('en');
  renderMenu(root, [{ cert: CERT_F, manifest: MANIFEST_F }, { cert: CERT_P, manifest: MANIFEST_P }], () => {});
  assert.match(text(root.querySelector('h1')), /Which exam/);
  assert.match(text(cards()[1]), /Coming soon/);
  assert.match(text(cards()[0]), /70 items/);
});

test('menu: texto de dados nunca é interpretado como HTML', () => {
  const evil = { ...CERT_F, code: '<img src=x onerror=alert(1)>', name: { pt: '<b>x</b>', en: '<b>x</b>' } };
  renderMenu(root, [{ cert: evil, manifest: MANIFEST_F }], () => {});
  assert.equal(root.querySelector('img'), null);
  assert.equal(root.querySelector('b'), null);
});

// ---------- home por certificação ----------
test('home da CCDV-F: links dos simulados já levam a certificação; blueprint com pesos', () => {
  const visited = [];
  renderHome(root, CERT_F, MANIFEST_F, { go: (hash) => visited.push(hash), rerender: () => {} });
  const buttons = [...root.querySelectorAll('.exam-card button')];
  buttons.find((b) => b.textContent === 'Modo prova').click();
  buttons.find((b) => b.textContent === 'Modo estudo').click();
  assert.deepEqual(visited, ['#/ccdv-f/exam/DIA1-SIM1?mode=exam', '#/ccdv-f/exam/DIA1-SIM1?mode=study']);
  assert.match(text(root.querySelector('h1')), /Foundations/);
  assert.match(text(root.querySelector('.lede')), /120 min/);
  assert.equal(root.querySelectorAll('.blueprint tbody tr').length, 8);
  assert.match(text(root.querySelector('.blueprint')), /20%/); // D2 no guia v1.1 (era 33,1% no v1.0)
  assert.doesNotMatch(text(root.querySelector('.blueprint')), /33\.1%/);
});

test('home da CCDV-F: simulado feito para o guia v1.0 ganha o selo "Guia v1.0"; simulado atual não', () => {
  const manifest = { exams: [{ id: 'DIA1-SIM1', day: 1, set: 1, total: 53, minutes: 120, guide: '1.0' }, { id: 'DIA7-SIM1', day: 7, set: 1, total: 70, minutes: 120 }] };
  renderHome(root, CERT_F, manifest, { go: () => {}, rerender: () => {} });
  const cardsHome = [...root.querySelectorAll('.exam-card')];
  assert.equal(cardsHome.length, 2);
  assert.match(text(cardsHome[0].querySelector('.badge-legacy')), /Guia v1\.0 \(julho de 2026\)/);
  assert.match(cardsHome[0].querySelector('.badge-legacy').getAttribute('title'), /53 itens.*70 itens/);
  assert.equal(cardsHome[1].querySelector('.badge-legacy'), null);
});

test('home da CCDV-P sem simulados: estado "ainda não" com blueprint aberto, formato e skills; sem cartões de prova nem treino', () => {
  renderHome(root, CERT_P, MANIFEST_P, { go: () => {}, rerender: () => {} });
  assert.match(text(root.querySelector('.empty-state')), /Nenhum simulado ainda/);
  assert.match(text(root.querySelector('.empty-state')), /CCDV-P/);
  assert.equal(root.querySelectorAll('.exam-card').length, 0);
  assert.equal(root.querySelector('button.btn-primary'), null); // nada para treinar ainda
  const format = text(root.querySelector('.format-block'));
  assert.match(format, /70 itens: 60 pontuados e 10 não pontuados/);
  assert.match(format, /120 minutos/);
  assert.match(format, /720 numa escala de 100 a 1000/);
  const blueprint = root.querySelector('.blueprint');
  assert.equal(blueprint.open, true);
  assert.equal(blueprint.querySelectorAll('tbody tr').length, 8);
  const rows = text(blueprint);
  assert.match(rows, /17%/);
  assert.match(rows, /20%/);
  assert.match(rows, /Multi-Agent Orchestration/);
  assert.match(rows, /Organization-Wide Coding Agent Configuration/);
  assert.match(rows, /Arquitetura Avançada de Agentes e Orquestração/);
});

test('home da CCDV-P em inglês: nomes dos domínios do guia oficial', () => {
  setLang('en');
  renderHome(root, CERT_P, MANIFEST_P, { go: () => {}, rerender: () => {} });
  assert.match(text(root.querySelector('.blueprint')), /Advanced Agent Architecture and Orchestration/);
  assert.match(text(root.querySelector('.format-block')), /70 items: 60 scored and 10 unscored/);
});

test('home: o histórico mostra só as tentativas da certificação aberta', () => {
  store.addAttempt(att({ id: 'f1', finishedAt: 10 }));
  store.addAttempt(att({ id: 'p1', examId: 'P-DIA1-SIM1', finishedAt: 20, total: 60 }));
  renderHome(root, CERT_F, MANIFEST_F, { go: () => {}, rerender: () => {} });
  const links = [...root.querySelectorAll('.table a')].map((a) => a.getAttribute('href'));
  assert.deepEqual(links, ['#/ccdv-f/result/f1']);
  document.body.replaceChildren(root);
  root.replaceChildren();
  renderHome(root, CERT_P, { exams: [{ id: 'P-DIA1-SIM1', day: 1, set: 1, total: 70, minutes: 120 }] }, { go: () => {}, rerender: () => {} });
  assert.deepEqual([...root.querySelectorAll('.table a')].map((a) => a.getAttribute('href')), ['#/ccdv-p/result/p1']);
});

test('home: sessão em andamento de treino da outra certificação não aparece', () => {
  store.saveTrain({ id: 'TRAIN-pp1', title: 'D1', refs: [['P-DIA1-SIM1', 1]], createdAt: Date.now() });
  store.saveSession('TRAIN-pp1', { mode: 'study', answers: {} });
  renderHome(root, CERT_F, MANIFEST_F, { go: () => {}, rerender: () => {} });
  assert.equal(root.querySelectorAll('.exam-card').length, 2); // só os 2 simulados da CCDV-F
  root.replaceChildren();
  renderHome(root, CERT_P, MANIFEST_P, { go: () => {}, rerender: () => {} });
  assert.equal(root.querySelectorAll('.exam-card').length, 1); // o treino em andamento aparece na CCDV-P (mesmo sem simulados)
});

// ---------- ações da home (descartar, importar, exportar, limpar) isoladas por certificação ----------
const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));
const press = (action) => document.querySelector(`dialog [data-action="${action}"]`).click();
const buttonByText = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent));

test('home: linha de PDFs só aparece quando o simulado tem PDFs', () => {
  const manifest = { exams: [{ id: 'DIA1-SIM1', day: 1, set: 1, total: 53, minutes: 120, pdfs: { pt_exam: 'pdfs/a.pdf', pt_key: 'pdfs/b.pdf', en_exam: 'pdfs/c.pdf', en_key: 'pdfs/d.pdf' } }, { id: 'DIA2-SIM1', day: 2, set: 1, total: 53, minutes: 120 }] };
  renderHome(root, CERT_F, manifest, { go: () => {}, rerender: () => {} });
  const rows = root.querySelectorAll('.pdf-row');
  assert.equal(rows.length, 1);
  assert.deepEqual([...rows[0].querySelectorAll('a')].map((a) => a.getAttribute('href')), ['pdfs/a.pdf', 'pdfs/b.pdf', 'pdfs/c.pdf', 'pdfs/d.pdf']);
});

test('home: sessão em andamento mostra "Continuar" e "Descartar" (que pede confirmação e só então apaga)', async () => {
  store.saveSession('DIA1-SIM1', { mode: 'study', answers: {} });
  let rerenders = 0;
  const visited = [];
  renderHome(root, CERT_F, MANIFEST_F, { go: (hash) => visited.push(hash), rerender: () => { rerenders += 1; } });
  buttonByText(/Continuar/).click();
  assert.deepEqual(visited, ['#/ccdv-f/exam/DIA1-SIM1']);
  buttonByText(/Descartar andamento/).click();
  press('cancel');
  await tick();
  assert.ok(store.session('DIA1-SIM1'), 'cancelar não apaga');
  buttonByText(/Descartar andamento/).click();
  press('confirm');
  await tick();
  assert.equal(store.session('DIA1-SIM1'), null);
  assert.equal(rerenders, 1);
});

test('home: treino em andamento da própria certificação pode ser continuado ou descartado', async () => {
  store.saveTrain({ id: 'TRAIN-ff1', title: 'D2', refs: [['DIA1-SIM1', 1]], createdAt: Date.now() });
  store.saveSession('TRAIN-ff1', { mode: 'study', answers: {} });
  let rerenders = 0;
  const visited = [];
  renderHome(root, CERT_F, MANIFEST_F, { go: (hash) => visited.push(hash), rerender: () => { rerenders += 1; } });
  assert.match(text(root.querySelector('.exam-card:last-child')), /Treino · D2/);
  root.querySelector('.exam-card:last-child .btn-primary').click();
  assert.deepEqual(visited, ['#/ccdv-f/exam/TRAIN-ff1?mode=study']);
  root.querySelector('.exam-card:last-child .btn-quiet').click();
  press('confirm');
  await tick();
  assert.equal(store.session('TRAIN-ff1'), null);
  assert.equal(rerenders, 1);
});

test('home: "Limpar histórico" apaga SÓ a certificação aberta (as tentativas da outra ficam)', async () => {
  store.addAttempt(att({ id: 'f1', finishedAt: 10 }));
  store.addAttempt(att({ id: 'p1', examId: 'P-DIA1-SIM1', finishedAt: 20, total: 60 }));
  let rerenders = 0;
  renderHome(root, CERT_F, MANIFEST_F, { go: () => {}, rerender: () => { rerenders += 1; } });
  buttonByText(/Limpar histórico/).click();
  press('cancel');
  await tick();
  assert.equal(store.attempts().length, 2);
  buttonByText(/Limpar histórico/).click();
  press('confirm');
  await tick();
  assert.deepEqual(store.attempts().map((a) => a.id), ['p1']);
  assert.equal(rerenders, 1);
});

test('home: exportar baixa só a certificação aberta, no formato v3, com nome de arquivo por certificação', () => {
  store.addAttempt(att({ id: 'f1', finishedAt: 10 }));
  store.addAttempt(att({ id: 'p1', examId: 'P-DIA1-SIM1', finishedAt: 20, total: 60 }));
  let blob;
  let filename;
  const realCreate = URL.createObjectURL;
  URL.createObjectURL = (b) => { blob = b; return 'blob:teste'; };
  URL.revokeObjectURL = () => {};
  const realClick = dom.window.HTMLAnchorElement.prototype.click;
  dom.window.HTMLAnchorElement.prototype.click = function () { filename = this.getAttribute('download'); };
  try {
    renderHome(root, CERT_P, { exams: [{ id: 'P-DIA1-SIM1', day: 1, set: 1, total: 70, minutes: 120 }] }, { go: () => {}, rerender: () => {} });
    buttonByText(/Exportar histórico/).click();
  } finally {
    URL.createObjectURL = realCreate;
    dom.window.HTMLAnchorElement.prototype.click = realClick;
  }
  assert.equal(filename, 'ccdv-history-ccdv-p.json');
  return blob.text().then((json) => {
    const file = JSON.parse(json);
    assert.equal(file.version, 3);
    assert.equal(file.cert, 'ccdv-p');
    assert.deepEqual(file.attempts.map((a) => [a.id, a.cert]), [['p1', 'ccdv-p']]);
  });
});

test('home: importar aceita histórico v1 (lista), conta duplicadas/inválidas e atualiza a tela', async () => {
  let rerenders = 0;
  renderHome(root, CERT_F, MANIFEST_F, { go: () => {}, rerender: () => { rerenders += 1; } });
  buttonByText(/Importar histórico/).click();
  const input = document.querySelector('input[type=file]');
  const json = JSON.stringify([att({ id: 'novo' }), att({ id: 'ruim', examId: 'XYZ' })]);
  Object.defineProperty(input, 'files', { value: [{ size: json.length, text: async () => json }] });
  input.dispatchEvent(new dom.window.Event('change'));
  await tick(10);
  assert.match(text(document.querySelector('dialog')), /1 tentativa/);
  press('confirm');
  await tick();
  assert.deepEqual(store.attempts().map((a) => a.id), ['novo']);
  assert.equal(rerenders, 1);
});

test('home: arquivo importado que não é um histórico mostra o erro e não altera nada', async () => {
  renderHome(root, CERT_F, MANIFEST_F, { go: () => {}, rerender: () => {} });
  buttonByText(/Importar histórico/).click();
  const input = document.querySelector('input[type=file]');
  Object.defineProperty(input, 'files', { value: [{ size: 2, text: async () => '{}' }] });
  input.dispatchEvent(new dom.window.Event('change'));
  await tick(10);
  assert.ok(document.querySelector('dialog'));
  press('confirm');
  await tick();
  assert.deepEqual(store.attempts(), []);
});

test('home: atalhos "Treino personalizado" e "Evolução e estatísticas" levam à certificação aberta (estatísticas só com histórico)', () => {
  const visited = [];
  renderHome(root, CERT_F, MANIFEST_F, { go: (hash) => visited.push(hash), rerender: () => {} });
  assert.equal(buttonByText(/Evolução e estatísticas/), undefined);
  buttonByText(/Treino personalizado/).click();
  store.addAttempt(att({ id: 'f1' }));
  root.replaceChildren();
  renderHome(root, CERT_F, MANIFEST_F, { go: (hash) => visited.push(hash), rerender: () => {} });
  buttonByText(/Evolução e estatísticas/).click();
  assert.deepEqual(visited, ['#/ccdv-f/train', '#/ccdv-f/stats']);
});

test('idioma inicial: preferência salva vence; sem ela vale o idioma do navegador (PT por padrão)', async () => {
  const { detectLang } = await import('../assets/js/i18n.js');
  assert.equal(detectLang('en'), 'en');
  assert.equal(detectLang('pt'), 'pt');
  const original = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const withNavigator = (language) => Object.defineProperty(globalThis, 'navigator', { value: { language }, configurable: true });
  try {
    withNavigator('pt-BR');
    assert.equal(detectLang(null), 'pt');
    withNavigator('en-US');
    assert.equal(detectLang(null), 'en');
    withNavigator(undefined);
    assert.equal(detectLang('fr'), 'pt');
  } finally {
    if (original) Object.defineProperty(globalThis, 'navigator', original);
    else delete globalThis.navigator;
  }
});

test('home: tentativa de simulado removido do manifesto aparece rotulada e sem link de revisão', () => {
  const manifest = { exams: [{ id: 'DIA7-SIM1', day: 7, set: 1, total: 70, minutes: 120 }] };
  store.addAttempt(att({ id: 'old', examId: 'DIA1-SIM1' }));
  store.addAttempt(att({ id: 'cur', examId: 'DIA7-SIM1', finishedAt: 2000 }));
  renderHome(root, CERT_F, manifest, { go: () => {}, rerender: () => {} });
  const tables = root.querySelectorAll('.table-wrap .table'); // a última é o histórico
  const rows = [...tables[tables.length - 1].querySelectorAll('tbody tr')];
  assert.equal(rows.length, 2);
  const old = rows.find((r) => /removido/i.test(r.textContent));
  assert.ok(old, 'linha rotulada como removida');
  assert.equal(old.querySelectorAll('a').length, 0);
  assert.equal(rows.find((r) => r !== old).querySelectorAll('a').length, 1);
});
