# Contrato de dados do CCDV-P

Este documento descreve o que o pipeline de geração de questões precisa produzir para que os simulados do **CCDV-P (Claude Certified Developer – Professional)** entrem no site **sem nenhuma mudança de código**. A fonte das regras é `data/certs.json` (certificação `ccdv-p`), conferida por `npm run validate` e pelo teste de contrato `tests/data-contract.test.mjs`. O blueprint vem do **Exam Guide CCDV-P v1.0** (seções 4 e 5).

> **Nunca** copie para os dados as três questões de exemplo do guia, itens reais de prova nem itens de cursos de terceiros. Só questões originais.

## 1. Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| `data/ccdv-p/exams/P-DIA{n}-SIM{m}.json` | um simulado (formato da seção 3) |
| `data/ccdv-p/exams.json` | manifesto: `{ "exams": [ ...entradas da seção 2... ] }` |
| `pdfs/...` | opcional; só se o manifesto referenciar |

- **Id do simulado:** `P-DIA{n}-SIM{m}` (`n` e `m` de 1 a 3 dígitos). O prefixo `P-` é obrigatório: ele torna o id globalmente único (o armazenamento e os arquivos exportados usam só o id) e o site deriva a certificação dele. O nome do arquivo é `<id>.json`, e `id` dentro do arquivo é igual ao do nome.
- Arquivos em `data/ccdv-p/exams/` que não estejam no manifesto reprovam a validação.

## 2. Entrada do manifesto (`data/ccdv-p/exams.json`)

```json
{
  "id": "P-DIA1-SIM1",
  "day": 1,
  "set": 1,
  "total": 70,
  "minutes": 120,
  "domains": { "1": 12, "2": 14, "3": 8, "4": 7, "5": 8, "6": 6, "7": 8, "8": 7 },
  "pdfs": { "pt_exam": "pdfs/...", "pt_key": "...", "en_exam": "...", "en_key": "..." }
}
```

`total` e `domains` precisam bater com o arquivo do simulado. `pdfs` é opcional (os arquivos citados precisam existir).

## 3. Arquivo do simulado

```json
{ "id": "P-DIA1-SIM1", "day": 1, "set": 1, "minutes": 120, "total": 70, "questions": [ ... ] }
```

### Questão

| Campo | Regra |
| --- | --- |
| `num` | inteiro; **1..70 em ordem** (a posição da questão no arquivo é a numeração) |
| `domain` | `1`..`8` (número) |
| `skill` | exatamente um dos nomes da seção 5, **do domínio informado** |
| `difficulty` | `"easy"`, `"medium"` ou `"hard"` |
| `n` | quantidade de respostas corretas; **igual a `answer.length`** |
| `answer` | índices (0 a 3, ou 0 a 4) das alternativas corretas, sem repetição |
| `scored` | **opcional.** `false` nos 10 itens não pontuados; omitido (ou `true`) nos 60 pontuados. Tipo booleano |
| `source` | URL `https://` da documentação que sustenta a resposta |
| `verified` | opcional, `AAAA-MM` (mês em que a fonte foi conferida) |
| `pt`, `en` | `{ "stem", "options", "explanation" }`, os dois idiomas, com o mesmo nº de alternativas |

- **Alternativas:** **4** nas de resposta única (`n = 1`) e **5** nas de múltipla resposta (`n > 1`, "Selecione N"). Sem alternativa vazia, repetida ou começando por letra ("A) ..."); a tela põe as letras.
- **Embaralhamento:** as letras citadas na explicação (`Correta (C): ...`, `Corretas (B) e (E): ...`, `Correct (A): ...`) precisam bater com `answer` depois do embaralhamento final. Sem marcadores `«»` sobrando.
- **Texto:** sem espaços sobrando nas pontas; blocos de código com cercas ``` que fecham, no mesmo número em PT e EN.
- **Sem viés de tamanho:** nas questões de resposta única, a correta não pode ser a mais longa (nem a mais curta) em mais de 40% delas, e seu tamanho médio fica entre 0,90 e 1,10 da média das alternativas; nas de múltipla resposta, as corretas não podem ser mais longas que as erradas em mais de 65% delas (razão entre 0,85 e 1,15). Vale por idioma.
- **Sem repetição:** nenhum enunciado (em PT ou EN, ignorando caixa e espaços) pode se repetir em dois simulados do CCDV-P. Repetir um enunciado que existe no CCDV-F é permitido.

## 4. Itens não pontuados e distribuição por domínio

O exame real tem **70 itens: 60 pontuados e 10 não pontuados**, mas **os não pontuados não são identificados** para o candidato. Por isso:

- cada simulado tem **70 questões**, das quais **exatamente 10** levam `"scored": false`, espalhadas ao longo da prova (não agrupadas no fim, e sem nenhuma marca visível no texto);
- no site, esses itens aparecem como qualquer outra questão; na correção eles são avaliados e listados na revisão com a etiqueta "não pontuada", mas **não entram na nota, no percentual nem nas estatísticas por domínio** (`assets/js/scoring.js`).

**Distribuição por domínio dos 70 itens** (obrigatória; `itemsPerDomain` em `data/certs.json`):

| Domínio | Peso (itens pontuados) | Itens no simulado | Sugestão: pontuados + não pontuados |
| --- | ---: | ---: | --- |
| D1 Advanced Agent Architecture and Orchestration | 17% | 12 | 10 + 2 |
| D2 Production Integration, Reliability, and Knowledge Grounding | 20% | 14 | 12 + 2 |
| D3 Observability and Production Monitoring | 12% | 8 | 7 + 1 |
| D4 Advanced Debugging and Incident Response | 10% | 7 | 6 + 1 |
| D5 Evaluation Engineering and Quality Assurance | 12% | 8 | 7 + 1 |
| D6 Cost and Latency Optimization at Scale | 8% | 6 | 5 + 1 |
| D7 Runtime Guardrails and Production Security | 11% | 8 | 7 + 1 |
| D8 Agent Fleet Operations for Software Delivery | 10% | 7 | 6 + 1 |
| **Total** | 100% | **70** | **60 + 10** |

A distribuição por domínio dos **70** é validada exatamente. A divisão entre pontuados e não pontuados dentro de cada domínio é livre (a sugestão acima acompanha os pesos do guia); o validador só exige 60 pontuados e 10 não pontuados no total.

## 5. Skills válidas (25)

- **D1:** Multi-Agent Orchestration · Durable Execution and State Management · Architecture Selection at Scale · Context and Memory Architecture
- **D2:** Reliability Engineering for Claude Services · Scale and Throughput Management · Production MCP and Change Management · Retrieval and Knowledge Grounding at Scale
- **D3:** Telemetry and Instrumentation · Production Monitoring and Alerting · Trace Analysis at Scale
- **D4:** Complex Failure Diagnosis · Incident Response and Learning Loops
- **D5:** Evaluation System Design · LLM-as-Judge Engineering · Online Quality Measurement
- **D6:** Cost Architecture at Scale · Latency Engineering
- **D7:** Runtime Guardrail Systems · Threat Defense and Adversarial Testing for Agentic Systems · Identity, Secrets, and Audit at Scale
- **D8:** Parallel Agent Orchestration for Engineering Work · Verification and AI Code Review Operations · Unattended and Event-Driven Agent Operations · Organization-Wide Coding Agent Configuration

A grafia precisa ser idêntica à de `data/certs.json` (uma variante ortográfica reprova a validação).

## 6. Formato do item (do guia)

Itens baseados em cenário, de múltipla escolha e múltipla resposta; **cada item diz quantas respostas selecionar** (escreva isso no enunciado das de múltipla resposta, como nos simulados do CCDV-F). 120 minutos, nota de corte 720 numa escala de 100 a 1.000 (o site mostra só a referência aproximada de 72%, configurável em `passReference`).

## 7. Como entregar e conferir

1. Gere os arquivos da seção 1 (um simulado por vez ou vários).
2. Rode `npm test` (inclui `npm run validate`, os testes de contrato dos dados reais e o `check:js`). A mensagem de erro sempre cita a certificação e o simulado: `[ccdv-p/P-DIA1-SIM1] Q12 ...`.
3. `npm run build && npm run verify:build` confere que os dados entram no pré-cache offline.
4. Faça o commit de `data/ccdv-p/` (e `pdfs/`, se houver). O cartão do CCDV-P no menu deixa de mostrar "em breve" assim que o manifesto tiver um simulado.

> Teste de referência: com um simulado **sintético** de 70 itens (60 + 10, distribuição acima) o validador passa e o site abre, corrige (60 de 60 com os 10 não pontuados errados) e funciona offline. Esse arquivo de teste nunca foi (nem deve ser) commitado.
