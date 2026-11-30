// Validação e normalização do histórico importado (JSON vindo de um arquivo, portanto NÃO confiável).
// Módulo puro: sem DOM e sem armazenamento. Só o que é reconhecido e válido passa; o resto é descartado.
import { TRAIN_ID_PATTERN, isOfficialExamId, isTrainId } from './ids.js';
import { certOfTrainDef, certOfAnyExamId } from './certs.js';

export const MAX_ATTEMPTS_PER_IMPORT = 500;
const MAX_QUESTIONS = 500;
const MAX_DURATION_MS = 24 * 3600 * 1000;

const ATTEMPT_ID = /^[A-Za-z0-9._+-]{1,120}$/;
const KNOWN_CERT = /^[a-z][a-z0-9-]{0,19}$/;

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const isInt = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const isExamId = (value) => isOfficialExamId(value) || isTrainId(value);

// { "3": [0, 2] } -> só chaves numéricas e índices de alternativa 0–4, sem repetição, em ordem.
function cleanAnswers(raw) {
  const answers = {};
  if (!isObject(raw)) return answers;
  for (const [key, value] of Object.entries(raw)) {
    if (!/^\d{1,3}$/.test(key) || !Array.isArray(value)) continue;
    const picked = [...new Set(value.filter((v) => isInt(v, 0, 4)))].sort((a, b) => a - b);
    if (picked.length) answers[key] = picked;
  }
  return answers;
}

export function normalizeAttempt(raw) {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || !ATTEMPT_ID.test(raw.id)) return null;
  if (!isExamId(raw.examId)) return null;
  if (typeof raw.finishedAt !== 'number' || !Number.isFinite(raw.finishedAt) || raw.finishedAt <= 0) return null;
  if (!isInt(raw.total, 1, MAX_QUESTIONS) || !isInt(raw.correct, 0, raw.total)) return null;

  // v3: a tentativa traz a própria certificação. Presente e malformada = inválida; a conferência com o id fica em parseHistory.
  if (raw.cert !== undefined && !(typeof raw.cert === 'string' && KNOWN_CERT.test(raw.cert))) return null;

  const duration = typeof raw.durationMs === 'number' && Number.isFinite(raw.durationMs) ? raw.durationMs : 0;
  return {
    id: raw.id,
    examId: raw.examId,
    finishedAt: raw.finishedAt,
    mode: raw.mode === 'study' ? 'study' : 'exam',
    lang: raw.lang === 'en' ? 'en' : 'pt',
    durationMs: Math.min(Math.max(duration, 0), MAX_DURATION_MS),
    answers: cleanAnswers(raw.answers),
    flags: Array.isArray(raw.flags) ? [...new Set(raw.flags.filter((n) => isInt(n, 1, MAX_QUESTIONS)))].slice(0, MAX_QUESTIONS) : [],
    correct: raw.correct,
    total: raw.total,
    percent: raw.correct / raw.total, // nunca confiar no percentual do arquivo: é recalculado
    ...(raw.cert !== undefined ? { cert: raw.cert } : {}), // só para conferência em parseHistory; sai antes de gravar
  };
}

export function normalizeTrain(raw) {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || !TRAIN_ID_PATTERN.test(raw.id)) return null;
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 80) : '';
  if (!title) return null;
  if (!Array.isArray(raw.refs) || raw.refs.length < 1 || raw.refs.length > MAX_QUESTIONS) return null;
  const refs = [];
  for (const ref of raw.refs) {
    if (!Array.isArray(ref) || ref.length !== 2) return null;
    const [examId, num] = ref;
    if (typeof examId !== 'string' || !isOfficialExamId(examId) || !isInt(num, 1, MAX_QUESTIONS)) return null;
    refs.push([examId, num]);
  }
  const createdAt = typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : Date.now();
  const def = { id: raw.id, title, refs, createdAt };
  // Um treino nunca mistura certificações (a certificação sai das referências); o campo "cert" do arquivo (v3), se vier,
  // precisa concordar com ela. Referências de certificações diferentes ou "cert" que não bate: treino inválido.
  const cert = certOfTrainDef(def);
  if (!cert) return null;
  if (raw.cert !== undefined && raw.cert !== cert) return null;
  return def;
}

// Um item hostil (getter que lança, Proxy...) nunca derruba a importação inteira: vira "inválido".
const safely = (normalize, raw) => {
  try {
    return normalize(raw);
  } catch {
    return null;
  }
};

export const HISTORY_VERSION = 3;

// Aceita o formato antigo (lista de tentativas, v1) e os objetos { version: 2 | 3, attempts, trains }.
// v1 e v2 não trazem certificação: ela é derivada do id (tudo o que existia era CCDV-F). v3 traz "cert" e é conferido.
export function parseHistory(payload) {
  try {
    return parseHistoryUnsafe(payload);
  } catch {
    return { ok: false, attempts: [], trains: [], invalid: 0 }; // payload hostil (ex.: Proxy): recusado inteiro
  }
}

function parseHistoryUnsafe(payload) {
  const list = Array.isArray(payload) ? payload : isObject(payload) && Array.isArray(payload.attempts) ? payload.attempts : null;
  if (!list) return { ok: false, attempts: [], trains: [], invalid: 0 };
  if (isObject(payload) && payload.version !== undefined && !isInt(payload.version, 1, HISTORY_VERSION)) return { ok: false, attempts: [], trains: [], invalid: 0 };

  const rawTrains = isObject(payload) && Array.isArray(payload.trains) ? payload.trains.slice(0, MAX_ATTEMPTS_PER_IMPORT) : [];
  const trains = rawTrains.map((raw) => safely(normalizeTrain, raw)).filter(Boolean);
  const trainsById = new Map(trains.map((def) => [def.id, def]));

  const attempts = [];
  let invalid = Math.max(0, list.length - MAX_ATTEMPTS_PER_IMPORT);
  for (const raw of list.slice(0, MAX_ATTEMPTS_PER_IMPORT)) {
    const attempt = safely(normalizeAttempt, raw);
    if (!attempt) {
      invalid += 1;
      continue;
    }
    const { cert, ...clean } = attempt;
    // v3: "cert" precisa bater com a certificação derivada do id (de um treino, da definição que veio no arquivo).
    // Treino sem definição no arquivo não dá para conferir aqui: a store o recusa se também não houver no navegador.
    const derived = certOfAnyExamId(clean.examId, (id) => trainsById.get(id) ?? null);
    if (cert !== undefined && derived && cert !== derived) invalid += 1;
    else attempts.push(clean);
  }
  return { ok: true, attempts, trains, invalid };
}
