// Única fonte da verdade dos formatos de id (simulados oficiais, treinos) e de "a que certificação este id pertence".
// Módulo puro, sem DOM: o navegador, o importador e os scripts de validação importam daqui (nada de regex duplicada).
//
// Simulados oficiais: o prefixo identifica a certificação, o que mantém o id GLOBALMENTE ÚNICO
// (armazenamento, tentativas e arquivos exportados são indexados só pelo id do simulado).
//   CCDV-F: DIA{n}-SIM{m}       (formato original; todo o histórico existente continua válido)
//   CCDV-P: P-DIA{n}-SIM{m}
// Para incluir uma nova certificação: uma linha em CERT_ID_RULES e uma entrada em data/certs.json.

export const DEFAULT_CERT = 'ccdv-f';

export const CERT_ID_RULES = [
  { cert: 'ccdv-f', pattern: /^DIA\d{1,3}-SIM\d{1,3}$/ },
  { cert: 'ccdv-p', pattern: /^P-DIA\d{1,3}-SIM\d{1,3}$/ },
];

export const TRAIN_ID_PATTERN = /^TRAIN-[a-z0-9]+$/;

export const isTrainId = (id) => typeof id === 'string' && TRAIN_ID_PATTERN.test(id);
export const isOfficialExamId = (id) => typeof id === 'string' && CERT_ID_RULES.some((r) => r.pattern.test(id));

// 'DIA1-SIM1' -> 'ccdv-f'; 'P-DIA1-SIM1' -> 'ccdv-p'; qualquer outra coisa (inclusive treino) -> null.
export function certOfExamId(id) {
  if (typeof id !== 'string') return null;
  return CERT_ID_RULES.find((r) => r.pattern.test(id))?.cert ?? null;
}
