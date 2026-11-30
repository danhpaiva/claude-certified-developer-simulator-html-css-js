import { h, mount, downloadJson, uploadJson } from './dom.js';
import { t, getLang } from './i18n.js';
import { store } from './store.js';
import { isTrainId } from './ids.js';
import { attemptsOfCert, trainsOfCert, localizedDomains, certName, guideProfile } from './certs.js';
import { confirmDialog, notify } from './dialogs.js';

const pct = (n) => `${Math.round(n * 100)}%`;

export function renderHome(root, cert, manifest, { go, rerender }) {
  const attempts = attemptsOfCert(store.attempts(), cert.id, store.train);
  const base = `#/${cert.id}`;
  const domains = localizedDomains(cert, getLang());
  const empty = manifest.exams.length === 0;

  const cards = manifest.exams.map((exam) => {
    const session = store.session(exam.id);
    const last = attempts.find((a) => a.examId === exam.id);

    // simulado feito para um guia anterior (ex.: CCDV-F v1.0, 53 itens): continua valendo, mas é identificado
    const legacy = guideProfile(cert, exam.guide);
    const legacyTag = legacy?.legacy
      ? h('span', { class: 'badge badge-legacy', title: t('legacyGuideHint', { items: legacy.items, current: cert.items }) }, legacy.label?.[getLang()] ?? `v${legacy.version}`)
      : null;

    return h(
      'article',
      { class: 'exam-card' },
      h('h3', {}, t('examName', { day: exam.day, set: exam.set }), legacyTag ? [' ', legacyTag] : null),
      h('p', { class: 'meta' }, t('examMeta', { total: exam.total, minutes: exam.minutes })),
      last ? h('p', { class: 'meta last' }, t('lastAttempt', { score: `${last.correct}/${last.total} (${pct(last.percent)})` })) : null,
      h(
        'div',
        { class: 'card-actions' },
        session
          ? h('button', { type: 'button', class: 'btn btn-primary', onclick: () => go(`${base}/exam/${exam.id}`) }, t('resume', { mode: session.mode === 'study' ? t('modeStudy') : t('modeExam') }))
          : [
              h('button', { type: 'button', class: 'btn btn-primary', title: t('modeExamHint'), onclick: () => go(`${base}/exam/${exam.id}?mode=exam`) }, t('startExam')),
              h('button', { type: 'button', class: 'btn', title: t('modeStudyHint'), onclick: () => go(`${base}/exam/${exam.id}?mode=study`) }, t('startStudy')),
            ],
        session
          ? h(
              'button',
              {
                type: 'button',
                class: 'btn btn-quiet',
                onclick: async () => {
                  if (await confirmDialog(t('discardConfirm'), { confirmLabel: t('discard'), danger: true })) {
                    store.clearSession(exam.id);
                    rerender();
                  }
                },
              },
              t('discard'),
            )
          : null,
      ),
      // só renderiza linha de PDFs se existir
      exam.pdfs
        ? h(
            'div',
            { class: 'pdf-row' },
            h('span', { class: 'pdf-label' }, t('pdfs')),
            [
              ['pt_exam', 'pdfPtExam'],
              ['pt_key', 'pdfPtKey'],
              ['en_exam', 'pdfEnExam'],
              ['en_key', 'pdfEnKey'],
            ].map(([key, label]) => h('a', { class: 'pdf-link', href: exam.pdfs[key], target: '_blank', rel: 'noopener' }, t(label))),
          )
        : null,
    );
  });

  // Treinos iniciados e não finalizados: dá para continuar ou descartar
  const trainCards = trainsOfCert(store.trains(), cert.id)
    .filter((def) => store.session(def.id))
    .map((def) =>
      h(
        'article',
        { class: 'exam-card' },
        h('h3', {}, t('trainSessionName', { title: def.title })),
        h('p', { class: 'meta' }, t('trainInProgress')),
        h(
          'div',
          { class: 'card-actions' },
          h('button', { type: 'button', class: 'btn btn-primary', onclick: () => go(`${base}/exam/${def.id}?mode=study`) }, t('resume', { mode: t('modeStudy') })),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-quiet',
              onclick: async () => {
                if (await confirmDialog(t('discardConfirm'), { confirmLabel: t('discard'), danger: true })) {
                  store.clearSession(def.id);
                  store.pruneTrains();
                  rerender();
                }
              },
            },
            t('discard'),
          ),
        ),
      ),
    );

  // Importar: valida o arquivo e conta o que entrou, o que era duplicado e o que foi recusado
  async function runImport(data) {
    const r = store.importAttempts(data);
    const lines = [];
    if (r.imported) lines.push(t('importSuccess', { count: r.imported }));
    if (r.duplicates) lines.push(t('importDuplicate', { count: r.duplicates }));
    if (r.invalid) lines.push(t('importInvalid', { count: r.invalid }));
    if (r.dropped) lines.push(t('importDropped', { count: r.dropped }));
    await notify(r.ok && lines.length ? lines.join('\n') : t('importError'));
    if (r.imported) rerender();
  }

  const importBtn = h('button', { type: 'button', class: 'btn', onclick: () => uploadJson(runImport, notify) }, t('importAll'));

  const blueprint = h(
    'details',
    { class: 'blueprint', open: empty },
    h('summary', {}, t('blueprintTitle')),
    h(
      'table',
      { class: 'table' },
      h('thead', {}, h('tr', {}, h('th', {}, t('blueprintDomain')), h('th', {}, t('blueprintWeight')))),
      h(
        'tbody',
        {},
        Object.entries(domains).map(([d, info]) =>
          h(
            'tr',
            {},
            h(
              'th',
              { scope: 'row' },
              `D${d} · ${info.name}`,
              // sem simulados ainda (ex.: CCDV-P), o blueprint é o conteúdo da página: mostra também as skills
              empty ? h('div', { class: 'skills-line' }, `${t('blueprintSkills')}: ${info.skills.join(' · ')}`) : null,
            ),
            h('td', {}, `${Number.isInteger(info.weight) ? info.weight : info.weight.toFixed(1)}%`),
          ),
        ),
      ),
    ),
  );

  const comingSoon = h(
    'section',
    { class: 'empty-state', 'aria-labelledby': 'no-exams-title' },
    h('h2', { id: 'no-exams-title' }, t('noExamsTitle')),
    h('p', {}, t('noExamsBody', { code: cert.code })),
  );

  const scoredLine = cert.scoredItems < cert.items ? t('formatItemsSplit', { items: cert.items, scored: cert.scoredItems, unscored: cert.items - cert.scoredItems }) : t('formatItemsAll', { items: cert.items });
  const formatBlock = h(
    'section',
    { class: 'format-block' },
    h('h2', {}, t('formatTitle')),
    h(
      'ul',
      { class: 'format-list' },
      h('li', {}, scoredLine),
      h('li', {}, t('formatTypes')),
      h('li', {}, t('formatTime', { minutes: cert.minutes })),
      h('li', {}, t('formatPass', { score: cert.passScaled, min: cert.scaleMin, max: cert.scaleMax })),
    ),
    h('p', { class: 'meta' }, t('guideNote'), cert.guideUrl ? [' ', h('a', { href: cert.guideUrl, target: '_blank', rel: 'noopener' }, t('guideLink'))] : null),
  );

  const examName = (id) => {
    if (isTrainId(id)) return t('trainSessionName', { title: store.train(id)?.title ?? id });
    const e = manifest.exams.find((x) => x.id === id);
    return e ? t('examName', { day: e.day, set: e.set }) : t('examRemoved', { id });
  };
  // Tentativa de um simulado que saiu do manifesto: a revisão não tem como abrir, então a linha fica sem link.
  const reviewable = (a) => isTrainId(a.examId) || manifest.exams.some((x) => x.id === a.examId);

  const history = attempts.length
    ? h(
        'div',
        { class: 'table-wrap' },
        h(
          'table',
          { class: 'table' },
          h('thead', {}, h('tr', {}, [t('colDate'), t('colExam'), t('colMode'), t('colScore'), t('colAction')].map((c) => h('th', {}, c)))),
          h(
            'tbody',
            {},
            attempts.slice(0, 30).map((a) =>
              h(
                'tr',
                {},
                h('td', {}, new Date(a.finishedAt).toLocaleString(getLang() === 'pt' ? 'pt-BR' : 'en-US', { dateStyle: 'short', timeStyle: 'short' })),
                h('td', {}, examName(a.examId)),
                h('td', {}, a.mode === 'study' ? t('modeStudy') : t('modeExam')),
                h('td', {}, `${a.correct}/${a.total} (${pct(a.percent)})`),
                h('td', {}, reviewable(a) ? h('a', { href: `${base}/result/${a.id}` }, t('review')) : '—'),
              ),
            ),
          ),
        ),
      )
    : h('p', { class: 'status' }, t('historyEmpty'));

  mount(
    root,
    h('section', { class: 'hero' }, h('h1', { class: 'page-title' }, t('tagline', { name: certName(cert, getLang()) })), h('p', { class: 'lede' }, t('modeExamHint', { minutes: cert.minutes }) + ' ' + t('modeStudyHint'))),
    empty ? comingSoon : null,
    empty && !trainCards.length
      ? null
      : h(
          'div',
          { class: 'actions', style: 'margin-bottom: 2rem;' },
          empty ? null : h('button', { type: 'button', class: 'btn btn-primary', onclick: () => go(`${base}/train`) }, '🎯 ' + t('trainTitle')),
          attempts.length ? h('button', { type: 'button', class: 'btn', onclick: () => go(`${base}/stats`) }, '📊 ' + t('statsTitle')) : null,
        ),
    empty && !trainCards.length ? null : h('h2', {}, t('examsTitle')),
    empty && !trainCards.length ? null : h('div', { class: 'cards' }, cards, trainCards),
    empty ? formatBlock : null,
    blueprint,
    h('h2', {}, t('historyTitle')),
    history,
    // Importar fica sempre disponível (num navegador novo ainda não há histórico para exportar ou limpar)
    h(
      'div',
      { class: 'actions' },
      attempts.length ? h('button', { type: 'button', class: 'btn', onclick: () => downloadJson(`ccdv-history-${cert.id}.json`, store.exportHistory(cert.id)) }, t('exportAll')) : null,
      importBtn,
      attempts.length
        ? h(
            'button',
            {
              type: 'button',
              class: 'btn btn-quiet',
              onclick: async () => {
                if (await confirmDialog(t('clearHistoryConfirm'), { confirmLabel: t('clearHistory'), danger: true })) {
                  store.clearAttempts(cert.id);
                  rerender();
                }
              },
            },
            t('clearHistory'),
          )
        : null,
    ),
  );
}
