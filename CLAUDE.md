# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Comandos

- `npm run dev`: servidor local (Vite). O OAuth do Google exige origem HTTP(S), não `file://`.
- `npm run build`: `tsc --noEmit` e build em `dist/`.
- `npm test`: Vitest (regras clínicas, turnos, filtros, integridade, backup, link, desempenho de 10 anos e formatos de data).
- `npm run lint`: ESLint com type-check e `@typescript-eslint/no-deprecated: error`. Não use APIs depreciadas.
- Validação visual: capturas em 320, 390, 844x390, 820x1180 e 1180x820 (toque) e 1024, 1280 e 1440 (mouse), claro e escuro; `node ~/.claude/skills/hallmark/scripts/sloplint.mjs src/shared/styles/*.css --scope app` e `/impeccable audit`.

Respostas em português (pt-BR).

## Arquitetura

- **React 19 + TypeScript + Vite**, estático, publicado no GitHub Pages por GitHub Actions (`.github/workflows/deploy.yml`, push em `release/**`, só quando a versão do `package.json` ainda não tem tag; depois cria a tag `vX.Y.Z` e o GitHub Release; em Settings > Pages, Source = GitHub Actions). Branches: `develop` é a próxima versão cheia (2.0.0, 3.0.0); `release/X.Y.Z` são as versões; publicar = subir a versão no `package.json` da release por PR; todo merge numa `release/` vai sozinho para a `develop` (`sync-develop.yml`; conflito = PR manual; os workflows enviam com a chave de deploy do secret `RELEASE_DEPLOY_KEY`, única que o ruleset deixa passar); publicada, a branch `release/` é apagada pelo workflow e a tag `vX.Y.Z` fica (rollback: Run workflow na tag); o resto entra por PR. A versão do rodapé vem do `package.json`. Sem backend, sem cadastro. `base: './'`.
- **Pastas:** `src/app` (store, rotas, layout), `src/pages` (uma por rota), `src/features/<funcionalidade>` (componentes e `lib/` próprios), `src/shared` (`lib` com as regras puras, `ui`, `styles`, `i18n`). Alias `@/` aponta para `src/`.
- **Duas versões, uma árvore React:** app (celular, tablet nas duas posições, janela estreita) é a base do CSS; `tablet.css` = `min-width: 48rem` e `min-height: 30rem`; `desktop.css` = `min-width: 64rem` com `hover: hover` e `pointer: fine`; `print.css` só no papel. As condições ficam em `styles/index.css` e em nenhum outro lugar. Nunca use `matchMedia` para montar ou desmontar tela: imprimir muda a query e apagaria um formulário aberto. Destinos em `app/navItems.ts` (`NAV_ITEMS`, `REPORT_TABS`).
- **Folhas na URL** (`app/sheet.ts`, `useSheet`, `SheetDialog`): `?registrar=tipo|pressao|glicemia|peso|remedio`, `?painel=perfis|gerenciar|lembretes|ajustes|filtros`, `?remedio=novo|<id>`. Uma por vez; fechar é uma navegação só (`close()`), e rascunho pergunta antes pelo `useBlocker`. Campo que salva sozinho leva `data-autosave`; formulário fora de `<dialog>` leva `data-hold`. Sempre modal: salvar grava no perfil ativo, e lembrete de outro perfil espera o formulário fechar.
- **Rotas por hash:** `/` (Hoje: `Todo` com o que falta e a lista de avisos, depois `DayOrganiser`), `/medicamentos` (cadastro), `/historico?tipo=pressao|glicemia|peso|remedios` (um histórico por tipo, todos em `EntryTable`: 30 linhas na tela, até 200 no papel), `/relatorio` (relatório sem gráficos; com `?d=<LZ-String>` abre o link somente leitura; `?e=` é o link com senha, cifrado em `share.ts` e aberto por `ShareGate` antes da store), `/exportar`. Os filtros vivem na query string e passam entre Histórico e Exportar.
- **Idiomas:** `src/shared/i18n`, dicionários tipados em `messages/` (pt-BR é a fonte do tipo `Messages` e o único no bundle principal; en e es têm as mesmas chaves e carregam sob demanda por `loadLang`, que precisa resolver antes de `makeI18n`). Fontes hospedadas no próprio site (`styles/fonts/`), sem Google Fonts. Datas e horas sempre via `fmt` (`Intl`), nunca montadas à mão. Código fora do React recebe `{ t, f }` por parâmetro.
- **Dados em IndexedDB** (`CuidadoTodoDiaDB`, com fallback em `localStorage` na chave `cuidado:state`), por perfil, com chaves neutras de idioma (`left`, `sitting`, `calm`...). Não há migração: o site começou do zero. Entrada não confiável (backup, link) é `unknown` e passa por `cleanProfile`.
- **Regras clínicas** em `src/shared/lib/clinical.ts`, só com chaves e números; os textos ficam nos dicionários. A idade (data de nascimento) escolhe o esquema; sem data, Adulto 18–64 (SBC 2025) com banner. O esquema alimenta badges, linhas do gráfico, filtro "Faixa de Pressão" e o PDF.
- **Série de medições:** "Registrar medição" guia a técnica (SBC 2025, Fig. 3.1) e oferece 1 ou 3 medições. Em `Reading.series`, `sys`/`dia`/`bpm` são a **média das duas últimas** (Quadro 3.1), recalculada em `cleanRecord`; diferença > 10 mmHg pede uma medida a mais.
- **Classificação:** usa as faixas de consultório como referência; a nota `ref.homeNote` lembra o limiar domiciliar da SBC (≥ 130/80). Nunca escreva texto de diagnóstico ou de conduta (ver `docs/plano-melhorias-clinicas.md`, regras transversais).
- **Nome:** Cuidado Todo Dia (slogan "Meu cuidado, minha vida"). Preferências do aparelho no `localStorage` com prefixo `cuidado:`.
- **Períodos longos (até 10 anos):** gráficos com médias semanais/mensais (`chartUnit`, `bucketAverages`), PDF em lotes com progresso e cancelamento, tabela do Histórico paginada. Teste de desempenho em `exports.perf.test.ts`.
- **MRPA** (`src/shared/lib/mrpa.ts`, Diretriz de Medidas da PA 2023, Parte 4): `Profile.mrpa = { start, days }`, dia 0 fora; manhã 05h–11h59 e noite 17h–04h59; mínimo 14/15/18 válidas; exclui discrepantes. O relatório cita a referência ≥ 130/80 e a ressalva do médico assistente, sem conclusão. Escondido abaixo de 13 anos.
- **Medicamentos** (`Profile.meds`, `shared/lib/meds.ts`): texto copiado da receita; sem banco de remédios nem sugestão de dose. `dosesOn` decide as doses do dia (notificação, agenda, adesão). Vão no backup e nos PDFs; no link, só se a pessoa marcar a caixa (desmarcada por padrão).
- **Dia** (`shared/lib/day.ts`): `buildDay` monta os turnos; a dose da madrugada aparece na noite que começou na véspera, só na exibição (a chave gravada segue a data do calendário). `asksWhen`/`takenAt`: "Tomei" mais de 30 min depois do horário pergunta quando; o escolhido vai em `at`.
- **Backup no aparelho** (`exports/lib/backupStatus.ts`): data do último por perfil em `cuidado:backup:<id>`, fora do perfil; `askPersist` (storage.ts) pede proteção ao navegador uma vez por visita, depois de salvar. Nunca prometa que os dados não serão apagados.
- **Notificações** (`features/reminders/lib/due.ts`): avisam todos os perfis do aparelho, não só o ativo; com mais de um perfil, o título é o nome da pessoa e tocar no aviso abre o app nesse perfil (`?perfil=` ou mensagem do service worker; com formulário aberto, só oferece a troca). Só tocam com o site ou o app aberto: sem backend não há Web Push, e Notification Triggers não existe mais (`reach.ts` diz o que vale para aba, app instalado e iPhone). Com o app fechado, só a agenda `.ics` avisa.
- **Agenda** (`features/reminders/lib/ics.ts`): `.ics` com horário flutuante e UID estável; o nome do remédio só vai se a pessoa marcar.
- **Glicemia** (`shared/lib/glucose.ts`, SBD Ed. 2026): hipoglicemia em qualquer perfil; sem diagnóstico, só o jejum tem referência (os cortes 140/200 de 2 h são do TTGO, nunca de refeição); em tratamento, metas da Tabela 1 por grupo. Nunca escreva conduta ("regra dos 15").
- **Peso e IMC** (`shared/lib/anthro.ts`, SISVAN/MS): adulto 20–59, idoso ≥ 60 (≤ 22 / > 22 e < 27 / ≥ 27), sem classificação abaixo de 20 anos.
- **FC máxima** = 220 − idade; zona alvo (50–85%) só acima de 13 anos.
- **Integridade** (`shared/lib/integrity.ts`, `signing.ts`): SHA-256 encadeado por categoria, assinado em segundo plano pela store. Não é assinatura digital; a UI diz isso. Registros não se editam nem se excluem: são anulados com motivo (`Profile.annulled`), saem das médias e continuam na cadeia.
- **Turnos:** Manhã 05h–11h59, Tarde 12h–17h59, Noite 18h–04h59. A Noite atravessa a meia-noite (`turnDay`).
- **Relatório** (`features/report/lib/report.ts`, `buildReport`): conteúdo único, sem gráficos, desenhado pela página `/relatorio` e pelo PDF (`reportPdf`); a página, a impressão e o PDF saem iguais. Não segue os filtros do Histórico, só o período. Tabelas com mais de 2.000 linhas ficam de fora (estão no CSV).
- **Exportações:** CSV (UTF-8 com BOM), WhatsApp e link partem do conjunto filtrado; o PDF de Exportar é o mesmo relatório; backup JSON é o perfil inteiro.
- **Google Drive:** botão "Conectar ao Google" (OAuth, escopo `drive.file`) com o Client ID do site, lido de `VITE_GOOGLE_CLIENT_ID` no build (variável `GOOGLE_CLIENT_ID` do GitHub Actions; localmente em `.env.local`). Nunca escreva o Client ID no código-fonte. Sem a variável, o envio direto some e fica só o compartilhamento do aparelho (Web Share API).

## Convenções

- Ferramenta de registro pessoal, não substitui avaliação médica. Mantenha o aviso nos relatórios e na UI, nos três idiomas.
- Fontes clínicas: SBC 2025, CONITEC/MS, AHA, NIH/NCBI. Ao mudar um limite, atualize `clinical.ts`, os textos dos três dicionários e a documentação em `docs/`.
