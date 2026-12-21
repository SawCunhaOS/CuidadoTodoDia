<img src="docs/brand/logo.svg" alt="Cuidado Todo Dia" height="64">

# Cuidado Todo Dia

*Meu cuidado, minha vida.* Registro pessoal de pressão arterial, glicemia, peso e medicamentos, para levar ao médico.

**Site:** https://cuidadotododia.sawcunhaos.com.br

Sem cadastro e sem servidor: os dados ficam só no navegador da pessoa. Funciona em português, inglês e espanhol, no celular e no computador, e pode ser instalado como aplicativo.

> Ferramenta de registro pessoal. Não substitui acompanhamento nem avaliação médica, não faz diagnóstico e não indica conduta.

## O que faz

| Tela | Conteúdo |
|---|---|
| **Hoje** | Primeiro o que falta: doses sem registro, com "Tomei" e "Pulei", o próximo remédio e avisos de uma linha (consulta, estoque, receita e backup). Depois o dia num só organizador: manhã, tarde e noite reúnem pressão, glicemia e doses do turno. No fim, peso, IMC e cintura/altura. |
| **Registrar** | Botão em todas as telas: pressão, glicemia, peso ou remédio. Dose marcada mais de 30 minutos depois do horário pergunta a que horas foi tomada. |
| **Remédios** | Cadastro copiado da receita: nome, concentração, forma, quanto tomar, horários, dias da semana, período e instruções. Não há banco de remédios nem sugestão de dose. Os lembretes ficam em Ajustes, com avisos e agenda do celular (`.ics`). Opcional: estoque ("Restam 12, para cerca de 6 dias"), que baixa a cada dose e volta ao desfazer, e receitas com data, validade e renovação. |
| **Histórico** | Um tipo por vez (pressão, glicemia, peso, remédios): primeiro a média e o gráfico (pressão, glicemia e peso), depois as medidas por dia, 30 por vez. Filtros e, em "Mais números", médias por turno e por sentimento. |
| **Consultas** | Próxima consulta, com arquivo de agenda, e as perguntas para o médico, cada uma com a resposta anotada. As abertas entram no fim do relatório. No celular e no tablet fica dentro de Relatório. |
| **Relatório** | Relatório sem gráficos para a consulta. A página, a impressão e o PDF saem iguais. Também gera um link somente leitura. |
| **Exportar** | CSV, PDF, WhatsApp, link de leitura, backup JSON e envio ao Google Drive. No celular e no tablet fica dentro de Relatório. |

Celular e tablet usam a mesma versão, com cara de app: barra inferior e formulários que sobem de baixo. O computador tem a sua: navegação lateral, os três turnos em grade e formulários num painel à direita.

No primeiro acesso, a tela de boas-vindas explica o app e já pede o perfil. Só o nome é obrigatório; data de nascimento, altura, situação da glicose e estado clínico (a partir de 60 anos) são opcionais e podem ser mudados depois em Perfis.

## Dados

- **Onde ficam:** IndexedDB do navegador (banco `CuidadoTodoDiaDB`). Se o IndexedDB não estiver disponível, o app usa o `localStorage` (chave `cuidado:state`). Nada é enviado a servidor.
- **Perfis:** vários por aparelho (por exemplo, "Mãe" e "Pai"), cada um com os próprios registros.
- **Registros:** pressão (com série de 1 ou 3 medidas), glicemia capilar, peso e medidas, doses de remédio. As chaves gravadas são neutras de idioma (`left`, `sitting`, `calm`...), então trocar o idioma não altera os dados.
- **Entrada não confiável** (backup, link) é limpa campo a campo antes de entrar no perfil.
- **Integridade:** cada registro recebe um código SHA-256 encadeado ao anterior, por tipo. A verificação mostra se algo foi alterado ou apagado fora do app. Não é assinatura digital (ICP-Brasil) e não impede uma falsificação deliberada.
- **Registros não se editam nem se apagam:** são anulados com motivo, saem das médias e continuam na cadeia de integridade.
- **Backup:** arquivo JSON com o perfil inteiro (inclusive estoque, receitas, consultas e perguntas), que pode ser restaurado em outro aparelho mantendo a integridade.
- **Link somente leitura:** os registros do período vão comprimidos na própria URL, com um código de pacote (primeiros 8 caracteres do SHA-256). Os medicamentos só vão se a pessoa marcar a opção; estoque, receitas, consultas e perguntas nunca vão. Com senha (opcional, mínimo de 8 caracteres), o conteúdo vai cifrado (AES-GCM, chave PBKDF2-SHA-256 com 600 mil iterações) e o site pede a senha antes de abrir; a senha deve ir por outro canal.
- **Proteção dos dados:** depois do primeiro registro, o app pede ao navegador para não apagar os dados na limpeza automática (ele pode recusar). Com 10 registros ou mais e sem backup há mais de 30 dias, a tela Hoje lembra de fazer um.
- **Google Drive:** opcional, com o escopo `drive.file` (o app só vê os arquivos que ele mesmo criou).
- **Privacidade (LGPD):** dados de saúde são sensíveis. Como tudo fica no aparelho, quem decide o que compartilhar é a própria pessoa.

## Referências clínicas

As regras ficam em `src/shared/lib` (só números e chaves); os textos estão nos dicionários de idioma.

| Assunto | Regra no app | Fonte |
|---|---|---|
| Classificação da pressão | Faixas de consultório por idade; sem data de nascimento, Adulto 18–64 anos. A nota lembra que, em casa, a SBC considera elevada a partir de 130/80 mmHg. | [Diretriz Brasileira de Hipertensão Arterial 2025 (SBC)](https://www.scielo.br/j/abc/a/BXT7Vk4B9VKQnJFsJhgJ4Hn/?lang=pt) |
| Técnica e série de medidas | Passo a passo antes de medir; com 3 medidas, vale a média das duas últimas; diferença acima de 10 mmHg pede mais uma. | Diretriz SBC 2025 (Fig. 3.1 e Quadro 3.1) |
| MRPA | Dia 0 descartado; manhã 05h–11h59 e noite 17h–04h59; mínimo de medidas válidas; referência ≥ 130/80, sem conclusão. | [Diretrizes Brasileiras de Medidas da PA Dentro e Fora do Consultório 2023](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11186661/) |
| Hipertensão no SUS | Referência complementar. | [PCDT Hipertensão Arterial Sistêmica (CONITEC/MS)](https://www.gov.br/conitec/pt-br/midias/protocolos/pcdt-hipertensao-arterial-sistemica.pdf) |
| Frequência cardíaca | FC máxima = 220 − idade; zona alvo de 50% a 85% só acima de 13 anos. | American Heart Association (AHA) |
| Glicemia | Hipoglicemia (abaixo de 70 e de 54 mg/dL) em qualquer perfil; sem diagnóstico, só o jejum tem referência; em tratamento, metas por grupo. | [SBD: Diagnóstico](https://diretriz.diabetes.org.br/diagnostico-de-diabetes-mellitus/), [SBD: Metas de controle glicêmico](https://diretriz.diabetes.org.br/metas-de-controle-glicemico/), [Caderno de Atenção Básica nº 36](https://bvsms.saude.gov.br/bvs/publicacoes/estrategias_cuidado_pessoa_diabetes_mellitus_cab36.pdf) |
| Peso e IMC | Adulto 20–59 anos e idoso a partir de 60 (≤ 22 / > 22 e < 27 / ≥ 27); sem classificação abaixo de 20 anos. | [SISVAN](https://www.gov.br/saude/pt-br/composicao/saps/vigilancia-alimentar-e-nutricional/sisvan), [Protocolos do SISVAN](https://www.gov.br/saude/pt-br/composicao/saps/vigilancia-alimentar-e-nutricional/arquivos/protocolos-do-sistema-de-vigilancia-alimentar-e-nutricional-sisvan), [OMS: obesidade e sobrepeso](https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight) |
| Cintura/altura | Relação cintura/altura com faixas de risco. | NICE |
| Medicamentos | Texto copiado da receita, sem sugestão de dose; aviso para não dobrar dose esquecida sem orientação. | [Protocolo de segurança no uso de medicamentos (MS)](https://www.gov.br/saude/pt-br/composicao/saes/dahu/seguranca-do-paciente/protocolo-de-seguranca-na-prescricao-uso-e-administracao-de-medicamentos), [Uso racional de medicamentos (MS)](https://www.gov.br/saude/pt-br/composicao/sectics/daf/uso-racional-de-medicamentos), [OMS: Medication Without Harm](https://www.who.int/initiatives/medication-without-harm) |
| Regulação | Registro pessoal, sem diagnóstico nem conduta. | [RDC 657/2022 (ANVISA)](https://antigo.anvisa.gov.br/documents/10181/5141677/RDC_657_2022_COMP.pdf/d2da154d-bd76-40ba-87ee-3d9baadb5dd3), [Perguntas e respostas da RDC 657/2022](https://www.gov.br/anvisa/pt-br/assuntos/noticias-anvisa/2022/software-como-dispositivo-medico-perguntas-e-respostas/perguntas-respostas-rdc-657-de-2022-v1-01-09-2022.pdf/@@download/file) |

Detalhes e justificativas em `docs/plano-melhorias-clinicas.md` e `docs/plano-cuidado-integrado.md`.

## Como foi validado

- **Testes automatizados (Vitest, 162 testes):** limites clínicos de pressão, glicemia, IMC e MRPA; turnos (a noite atravessa a meia-noite); montagem do dia, doses sem registro e hora da dose; lembrete de backup; folhas na URL; estoque, receitas, consultas e perguntas; filtros; doses do dia, próximo remédio e adesão; integridade SHA-256, anulação e restauração de backup; link de leitura; formatos de data nos três idiomas; conteúdo do relatório.
- **Volume:** teste com 10 anos de dados (cerca de 11 mil medições de pressão, 14,5 mil glicemias e 7 mil doses). Filtrar, agrupar, montar o relatório e gerar o CSV levam menos de 1 s; assinar e verificar cerca de 32 mil registros fica abaixo de 10 s.
- **Ids únicos:** teste que cria 100 mil ids de uma vez e exige que nenhum se repita.
- **Tipos e lint:** TypeScript estrito e ESLint com checagem de tipos, sem APIs depreciadas.
- **Interface:** conferida no Chrome, de 320 a 1440 px, com toque e com mouse, em retrato e paisagem, nos modos claro e escuro e nos três idiomas: contraste, alvos de 44 px, teclado, zoom de 200%, impressão e perda de rascunho.
- **Integração contínua:** cada push e cada pull request rodam lint, testes e build no GitHub Actions.

## Desenvolvimento

```bash
npm install
npm run dev     # servidor local (o login do Google exige http/https)
npm test        # testes
npm run lint    # ESLint com checagem de tipos
npm run build   # tsc e build em dist/
```

React 19, TypeScript e Vite; site estático com rotas por hash.

O envio direto ao Google Drive usa o Client ID da variável `VITE_GOOGLE_CLIENT_ID` (no GitHub Actions, `GOOGLE_CLIENT_ID`; localmente, `.env.local`). Sem ela, fica só o compartilhamento do aparelho.

**Publicação:** GitHub Pages pelo GitHub Actions a cada push em `develop`.
