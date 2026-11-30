// Roteador sem DOM: interpreta o hash da URL, carrega os dados de cada tela e entrega o resultado a quem desenha.
// Tudo que toca em página, rede ou armazenamento chega por parâmetro (injeção), então dá para testar sem navegador.
//
// Rotas (a certificação é o primeiro segmento):
//   #/                        menu de escolha da prova
//   #/<cert>/                 home da certificação          (#/ccdv-f/, #/ccdv-p/)
//   #/<cert>/exam/<id>?mode=study     #/<cert>/result/<id>?timeup=1     #/<cert>/train     #/<cert>/stats
// Rotas antigas, sem certificação (#/exam/DIA1-SIM1, #/result/<id>, #/train, #/stats), continuam valendo: a
// certificação sai do id (de um treino, da definição dele; de um resultado, da tentativa) e, sem pista, é a CCDV-F.
import { certOfAnyExamId, certOfAttempt } from './certs.js';
import { DEFAULT_CERT } from './ids.js';

// "#/ccdv-p/exam/P-DIA1-SIM2?mode=study" -> { parts: ['ccdv-p', 'exam', 'P-DIA1-SIM2'], params: URLSearchParams }
export function parseHash(hash) {
  const raw = String(hash ?? '').replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?'); // um segundo "?" na query é ignorado, como antes
  return { parts: path.split('/').filter(Boolean), params: new URLSearchParams(query) };
}

// Qual tela o hash pede. certIds = certificações existentes. `cert` é null quando a rota não a informa (rota antiga).
// Qualquer coisa desconhecida cai no menu (na home da certificação, se a certificação for válida).
export function resolveRoute(hash, certIds = [DEFAULT_CERT]) {
  const { parts, params } = parseHash(hash);
  const cert = certIds.includes(parts[0]) ? parts[0] : null;
  const [first, id] = cert ? parts.slice(1) : parts;
  const home = cert ? { name: 'home', cert } : { name: 'menu' };
  if (first === 'train') return { name: 'train', cert };
  if (first === 'stats') return { name: 'stats', cert };
  if (first === 'exam' && id) return { name: 'exam', cert, id, mode: params.get('mode') === 'study' ? 'study' : 'exam' };
  if (first === 'result' && id) return { name: 'result', cert, id, timeUp: params.has('timeup') };
  return home;
}

export const certHash = (certId) => `#/${certId}/`;

// deps:
//   loadCerts()                   -> Promise<lista de certificações>
//   loadManifest(certId), loadExam(id) -> Promise  (rejeitam com { notFound: true } quando o recurso não existe)
//   getAttempt(id)                -> tentativa ou null;   getTrain(id) -> definição do treino ou null
//   showLoading(), showError(kind: 'notFound' | 'loadError')
//   show(view)                    -> opcionalmente devolve uma função dispose(), chamada ao sair da tela
// A navegação mais recente sempre vence: respostas atrasadas de navegações antigas são descartadas.
export function createRouter({ loadCerts, loadManifest, loadExam, getAttempt, getTrain = () => null, showLoading, showError, show }) {
  let token = 0;
  let dispose = null;
  const notFound = () => Object.assign(new Error('not found'), { notFound: true });

  // Certificação efetiva de uma rota que a traz (confere com o id) ou que não a traz (deriva do id).
  function effectiveCert(route, derived, certs) {
    if (route.cert) {
      if (derived && derived !== route.cert) throw notFound(); // ex.: #/ccdv-f/exam/P-DIA1-SIM1
      return route.cert;
    }
    const id = derived ?? DEFAULT_CERT; // rotas antigas de treino/estatística: CCDV-F
    if (!certs.some((c) => c.id === id)) throw notFound();
    return id;
  }

  async function navigate(hash) {
    const mine = ++token;
    if (dispose) dispose();
    dispose = null;
    showLoading();
    try {
      const certs = await loadCerts();
      const certById = (id) => certs.find((c) => c.id === id);
      const route = resolveRoute(hash, certs.map((c) => c.id));
      let view;
      if (route.name === 'menu') {
        const manifests = await Promise.all(certs.map((cert) => loadManifest(cert.id).catch(() => null)));
        view = { name: 'menu', entries: certs.map((cert, i) => ({ cert, manifest: manifests[i] })) };
      } else if (route.name === 'exam') {
        const derived = certOfAnyExamId(route.id, getTrain);
        if (!derived) throw notFound(); // id desconhecido (ou treino que não existe mais)
        const certId = effectiveCert(route, derived, certs);
        const [exam, manifest] = await Promise.all([loadExam(route.id), loadManifest(certId)]);
        view = { name: 'exam', cert: certById(certId), exam, manifest, mode: route.mode };
      } else if (route.name === 'result') {
        const attempt = getAttempt(route.id);
        if (!attempt) view = { name: 'missingAttempt' };
        else {
          const certId = effectiveCert(route, certOfAttempt(attempt, getTrain), certs);
          const [exam, manifest] = await Promise.all([loadExam(attempt.examId), loadManifest(certId)]);
          view = { name: 'result', cert: certById(certId), exam, manifest, attempt, timeUp: route.timeUp };
        }
      } else {
        const certId = effectiveCert(route, null, certs); // home, train, stats
        view = { name: route.name, cert: certById(certId), manifest: await loadManifest(certId) };
      }
      if (mine !== token) return; // chegou depois de outra navegação: descarta
      dispose = show(view) || null;
    } catch (error) {
      if (mine !== token) return;
      showError(error && error.notFound ? 'notFound' : 'loadError');
    }
  }

  return { navigate };
}
