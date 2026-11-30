// Menu de entrada: um cartão por certificação. A tela só desenha; o resumo vem de certs.js (puro e testado).
import { h, mount } from './dom.js';
import { t, getLang } from './i18n.js';
import { store } from './store.js';
import { summarizeCert, certName } from './certs.js';
import { certHash } from './router.js';

const pct = (n) => `${Math.round(n * 100)}%`;

export function certCard(cert, manifest, summary, go) {
  const lang = getLang();
  const titleId = `cert-title-${cert.id}`;
  const facts = [
    t('certItems', { items: cert.items }),
    t('certDuration', { minutes: cert.minutes }),
    t('certPass', { score: cert.passScaled, min: cert.scaleMin, max: cert.scaleMax }),
    summary.comingSoon ? t('certExamsNone') : t('certExams', { count: summary.examCount }),
  ];
  const history = summary.attemptCount
    ? [
        summary.best !== null ? t('certBest', { score: pct(summary.best) }) : null,
        summary.last ? t('certLast', { score: pct(summary.last.percent) }) : null,
        t('certDone', { count: summary.examsDone }),
      ].filter(Boolean)
    : [t('certNoHistory')];

  return h(
    'article',
    { class: 'exam-card cert-card', 'aria-labelledby': titleId },
    h('div', { class: 'cert-card-head' }, h('h2', { id: titleId, class: 'cert-code' }, cert.code), summary.comingSoon ? h('span', { class: 'badge badge-flag' }, t('comingSoon')) : null),
    h('p', { class: 'cert-name' }, certName(cert, lang)),
    h('ul', { class: 'cert-facts' }, facts.map((text) => h('li', {}, text))),
    h('ul', { class: 'cert-history' }, history.map((text) => h('li', {}, text))),
    h('div', { class: 'card-actions' }, h('button', { type: 'button', class: 'btn btn-primary', 'aria-label': t('openCert', { code: cert.code }), onclick: () => go(certHash(cert.id)) }, t('openCert', { code: cert.code }))),
  );
}

export function renderMenu(root, entries, go) {
  const attempts = store.attempts();
  mount(
    root,
    h('section', { class: 'hero' }, h('h1', { class: 'page-title' }, t('menuTitle')), h('p', { class: 'lede' }, t('menuIntro'))),
    h('div', { class: 'cards cert-cards' }, entries.map(({ cert, manifest }) => certCard(cert, manifest, summarizeCert(cert, manifest, attempts, store.train), go))),
  );
}
