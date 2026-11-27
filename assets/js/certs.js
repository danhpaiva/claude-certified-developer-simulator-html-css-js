// Lógica pura (sem DOM e sem rede) sobre certificações: configuração, de qual certificação é cada tentativa/treino,
// resumo para o menu e "qual tela abrir ao iniciar". Tudo que vem de fora (armazenamento) chega por parâmetro.
import { certOfExamId, isTrainId, DEFAULT_CERT } from './ids.js';

// Treino: a certificação sai das referências às questões ([idDoSimulado, nº]); nunca é guardada à parte.
// Referências de certificações diferentes no mesmo treino não existem (a tela de treino nunca mistura).
export function certOfTrainDef(def) {
  if (!def || !Array.isArray(def.refs) || !def.refs.length) return null;
  const certs = new Set(def.refs.map((ref) => certOfExamId(Array.isArray(ref) ? ref[0] : undefined)));
  return certs.size === 1 ? [...certs][0] : null;
}

// Id de simulado oficial ou de treino -> certificação (treino precisa da definição, via getTrainDef).
export function certOfAnyExamId(id, getTrainDef) {
  if (isTrainId(id)) return certOfTrainDef(getTrainDef ? getTrainDef(id) : null);
  return certOfExamId(id);
}

export const certOfAttempt = (attempt, getTrainDef) => certOfAnyExamId(attempt?.examId, getTrainDef);

// Tentativas de uma certificação. Se a certificação não pôde ser derivada (treino sem definição), a tentativa
// legada é tratada como CCDV-F: era a única certificação quando ela foi gravada.
export const attemptsOfCert = (attempts, certId, getTrainDef) => attempts.filter((a) => (certOfAttempt(a, getTrainDef) ?? DEFAULT_CERT) === certId);

// Treinos de uma certificação.
export const trainsOfCert = (trains, certId) => trains.filter((def) => (certOfTrainDef(def) ?? DEFAULT_CERT) === certId);

// Domínios no formato que as telas usam: { '1': { name, weight, skills } } com o nome já no idioma pedido.
export function localizedDomains(cert, lang = 'pt') {
  return Object.fromEntries(
    Object.entries(cert.domains).map(([id, d]) => [id, { name: d.name[lang] ?? d.name.pt ?? d.name.en ?? '', weight: d.weight, skills: d.skills }]),
  );
}

export const certName = (cert, lang = 'pt') => cert.name[lang] ?? cert.name.pt ?? cert.code;

// Questões que valem nota. Em certas provas (CCDV-P) há itens não pontuados, que a prova real não identifica
// para o candidato; no dado eles vêm com scored: false. Todas as outras valem nota.
export const isScored = (question) => question?.scored !== false;

// Resumo de uma certificação para o cartão do menu.
export function summarizeCert(cert, manifest, attempts, getTrainDef) {
  const mine = attemptsOfCert(attempts, cert.id, getTrainDef);
  const official = mine.filter((a) => !isTrainId(a.examId));
  const percents = official.map((a) => a.percent).filter((p) => Number.isFinite(p));
  const last = [...mine].sort((a, b) => b.finishedAt - a.finishedAt)[0] ?? null;
  return {
    examCount: manifest?.exams?.length ?? 0,
    comingSoon: !manifest?.exams?.length,
    attemptCount: mine.length,
    best: percents.length ? Math.max(...percents) : null,
    last: last ? { percent: last.percent, finishedAt: last.finishedAt } : null,
    examsDone: new Set(official.map((a) => a.examId)).size,
  };
}

// Tela inicial ao abrir o site SEM rota (hash vazio ou "#/"): devolve o hash para onde ir, ou null para ficar no menu.
//   1. há uma certificação salva e ela existe  -> a home dela;
//   2. senão, se o histórico só tem tentativas de UMA certificação -> a home dela (quem já usava o site nunca fica preso no menu);
//   3. senão (primeira visita) -> menu.
// menuRequested (o usuário abriu o menu nesta aba, ex.: "Trocar de prova" e depois F5) mantém o menu.
// Um hash explícito (inclusive "#/" digitado pelo usuário depois que o site abriu) nunca é redirecionado: ver main.js.
export function initialHash({ lastCert, certIds, attempts = [], getTrainDef, menuRequested = false }) {
  if (menuRequested) return null;
  if (typeof lastCert === 'string' && certIds.includes(lastCert)) return `#/${lastCert}/`;
  const used = new Set(attempts.map((a) => certOfAttempt(a, getTrainDef) ?? DEFAULT_CERT));
  if (used.size === 1) {
    const [only] = used;
    if (certIds.includes(only)) return `#/${only}/`;
  }
  return null;
}

// Versões do guia oficial. A configuração da certificação (items, scoredItems, itemsPerDomain, pesos e skills dos domínios)
// vale para a versão ATUAL (cert.guideVersion). Simulados feitos para um guia anterior ficam no manifesto com
// "guide": "<versão>" e são validados contra cert.legacyGuides[<versão>] (itens, pontuados, distribuição por domínio).
export function guideProfile(cert, version) {
  if (!version || version === cert.guideVersion) {
    return { version: cert.guideVersion ?? null, legacy: false, items: cert.items, scoredItems: cert.scoredItems, itemsPerDomain: cert.itemsPerDomain, label: null };
  }
  const old = cert.legacyGuides?.[version];
  if (!old) return null; // versão desconhecida: quem chama decide (o validador reprova)
  return { version, legacy: true, items: old.items, scoredItems: old.scoredItems, itemsPerDomain: old.itemsPerDomain, label: old.label ?? null };
}

// Skills aceitas para um domínio num simulado: as do guia atual e, para simulados legados, também as do guia anterior.
export function allowedSkills(cert, domainId, legacy = false) {
  const d = cert.domains?.[String(domainId)];
  if (!d) return [];
  return legacy ? [...d.skills, ...(d.legacySkills ?? [])] : d.skills;
}

// Validação mínima da configuração baixada (data/certs.json): devolve a lista de problemas (vazia = ok).
export function certConfigProblems(cert) {
  const problems = [];
  const where = `[${cert?.id}]`;
  if (!cert || typeof cert.id !== 'string' || !cert.id) return ['certificação sem id'];
  if (!cert.code) problems.push(`${where} sem code`);
  if (!cert.name?.pt || !cert.name?.en) problems.push(`${where} nome PT/EN ausente`);
  for (const key of ['items', 'scoredItems', 'minutes']) if (!Number.isInteger(cert[key]) || cert[key] < 1) problems.push(`${where} ${key} inválido`);
  if (cert.scoredItems > cert.items) problems.push(`${where} scoredItems (${cert.scoredItems}) maior que items (${cert.items})`);
  if (!(cert.passReference > 0 && cert.passReference < 1)) problems.push(`${where} passReference deve estar entre 0 e 1`);
  if (!cert.manifest || !cert.examsDir) problems.push(`${where} sem manifest/examsDir`);
  const ids = Object.keys(cert.domains || {});
  if (ids.length !== 8) problems.push(`${where} esperava 8 domínios, achei ${ids.length}`);
  const sum = Object.values(cert.domains || {}).reduce((s, d) => s + (d.weight || 0), 0);
  if (Math.abs(sum - 100) > 0.11) problems.push(`${where} pesos dos domínios somam ${sum.toFixed(1)}, esperado 100`);
  for (const [id, d] of Object.entries(cert.domains || {})) {
    if (!d.name?.pt || !d.name?.en) problems.push(`${where} D${id}: nome PT/EN ausente`);
    if (!Array.isArray(d.skills) || !d.skills.length) problems.push(`${where} D${id}: sem skills`);
  }
  if (cert.itemsPerDomain) {
    const perDomain = Object.values(cert.itemsPerDomain).reduce((s, n) => s + n, 0);
    if (perDomain !== cert.items) problems.push(`${where} itemsPerDomain soma ${perDomain}, items é ${cert.items}`);
    for (const d of Object.keys(cert.itemsPerDomain)) if (!(d in (cert.domains || {}))) problems.push(`${where} itemsPerDomain cita domínio inexistente D${d}`);
  }
  for (const [version, old] of Object.entries(cert.legacyGuides ?? {})) {
    const at = `${where} legacyGuides["${version}"]`;
    if (version === cert.guideVersion) problems.push(`${at} repete a versão atual`);
    for (const key of ['items', 'scoredItems']) if (!Number.isInteger(old[key]) || old[key] < 1) problems.push(`${at} ${key} inválido`);
    if (old.scoredItems > old.items) problems.push(`${at} scoredItems maior que items`);
    const perDomain = Object.values(old.itemsPerDomain ?? {}).reduce((s, n) => s + n, 0);
    if (perDomain !== old.items) problems.push(`${at} itemsPerDomain soma ${perDomain}, items é ${old.items}`);
    const weights = Object.values(old.weights ?? {}).reduce((s, n) => s + n, 0);
    if (Math.abs(weights - 100) > 0.11) problems.push(`${at} pesos somam ${weights.toFixed(1)}, esperado 100`);
  }
  if (cert.legacyGuides && !cert.guideVersion) problems.push(`${where} legacyGuides exige guideVersion (a versão atual)`);
  return problems;
}
