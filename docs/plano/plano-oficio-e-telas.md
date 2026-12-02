# Plano · Ofício e Telas: documentos com tempero, a DLC ao alcance do assistente e o módulo digital

Escrito em 22/11/2026, depois do lote C12. Segue `00-LEIA-PRIMEIRO.md`, os "Limites que não mudam" de `plano-colecao-ampliada.md` e as regras de qualidade da `etapa-16-colecao-modelos.md`.

Quem implementa é outra sessão do Opus. Faça **uma ficha por vez**, e cada ficha vira **um commit** com teste. Ao fechar a ficha, marque ⬜ → ✅, anote os desvios numa linha **Nota:** dentro dela e registre os limites que ficaram na seção "Limites e pendências" no fim deste arquivo. Antes de aceitar um limite, tente resolvê-lo na própria ficha, se for barato. Atualize o `progress.md` a cada frente.

## Por que

O usuário pediu ao assistente (Claude, pela ponte MCP) alguns documentos de RPG. Saíram **genéricos, parecidos entre si e básicos**, e a expansão Arquivos Confidenciais (AC) nunca foi usada. A investigação no código mostrou que o problema não é falta de modelos (a casa tem 188 e o AC tem 525). O problema é o que o assistente **consegue ver e fazer**:

| # | Achado | Onde | Efeito |
|---|---|---|---|
| 1 | O assistente só escolhe um modelo e **preenche campos de texto**. Não troca o papel nem a idade, não envelhece, não acrescenta carimbo, mancha, clipe, foto presa, anotação na margem, marca-texto ou tarja | `src/ponte.js` (`aplicarPedido`) | todo documento é o modelo cru com outro texto |
| 2 | **Sem variação:** o mesmo modelo dá sempre o mesmo resultado (mesmas sementes, mesmas manchas, mesmo ângulo) | `editor.instantiateTemplate` | cinco cartas parecem a mesma carta |
| 3 | **A DLC é invisível.** `atelie_modelos_listar` devolve no máximo 40 itens, com os 188 da casa primeiro. Os itens do AC não têm `era` nem `tom`, então qualquer filtro por época ou tom os descarta | `ponte.js`, `server/routes/library.js` | o assistente nunca chega ao AC |
| 4 | Nos itens do AC, `fields` é um **número** (`2`), não a lista de rótulos. `resumoDoModelo` devolve `campos: []` | `library.json` do AC | o assistente acha que o modelo não tem campos |
| 5 | **493 dos 525** modelos do AC estão `status: 'pending'` (conversão JIT). Não têm `handout`, e `instantiateTemplate` lança "Modelo não encontrado". Só a gaveta, com o diálogo de conversão, consegue usá-los | `editor.js:2507`, `templates-drawer.js:251` | mesmo que o assistente achasse, não conseguiria criar |
| 6 | Há nomes sem sentido no AC: "1", "10", "Bilhetes e Nota 3" | `library.json` do AC | busca por texto não acha nada |
| 7 | O assistente **não vê** o que criou. Não há ferramenta que devolva a imagem do documento (o Atlas tem `atlas_ver_mapa`) | ponte | ele não percebe que ficou ralo |
| 8 | O guia ensina só a "escolher por era e tom e preencher campos". Não diz nada sobre o ofício de fazer um bom handout | `Atlas/docs/assistente/guia/ferramentas-atelie.md`, `documentos-fichas-trilha.md` | a escrita sai genérica |
| 9 | As receitas de envelhecimento, as silhuetas e o kit de montagem existem, mas **só no build** | `scripts/colecao/kit.js`, `silhouettes.js` | o runtime e o assistente não alcançam |
| 10 | O "digital" é uma pilha de retângulos fixos. Na conversa de celular, o texto não reflui, o balão não cresce e não há horário, visto, áudio, foto, resposta citada nem grupo | `modelos/conversa-celular.json` | conversa, e-mail e post são rasos e difíceis de editar |
| 11 | Os modelos da casa ainda são ralos perto das referências: muito vazio, monoespaçada em quase tudo, sem uma segunda mão anotando, sem densidade de cabeçalho, código e rubrica | prévias | mesmo usados à mão, parecem básicos |

As referências do usuário (Call of Cthulhu Handout Generator e bundles 79, 80, 87 e 88 do AC) mostram o que se espera. Cada documento é um **objeto com história**: tipografia de época, ilustração, timbre, ornamento, rubrica, uma segunda pessoa que sublinhou, circulou e escreveu na margem, marca-texto, post-it, polaroide presa por cima, papel com suporte próprio (papelão, recado rosa, frasco, lombada, crachá) e **densidade**.

## O que este plano entrega

1. **Frente D · DLC ao alcance:** o AC inteiro convertido, com metadados úteis, aparecendo na listagem e criável pela ponte.
2. **Frente R · Retoque em tempo de execução:** receitas de acabamento, variação por instância, elementos, a "segunda mão", marcas por trecho de texto (marca-texto, tarja, círculo, risco) e os **olhos** do assistente.
3. **Frente T · Telas (módulo digital):** um tipo de camada `tela`, com dados estruturados que refluem: mensageiro, e-mail, notificações, web, retrô e molduras de aparelho.
4. **Frente N · Acervo novo:** cerca de 90 modelos em 7 lotes, com elementos, papéis e fontes que faltam, mais uma auditoria de "tempero".
5. **Frente G · Guia do ofício:** descrições das ferramentas e uma seção do guia que ensina a fazer um handout memorável.

**Ordem:** D1 e G1 primeiro (ganhos rápidos, sem motor novo), depois R, depois T, depois N (que usa R e T), e G2 no fim, para descrever o que existe.

## Decisões tomadas (o usuário pode vetar)

- **Apps fictícios, nunca clones.** As telas digitais têm identidade própria, do universo da casa (`scripts/colecao/universo.js`): nome, logotipo, cor e ícones originais. Os apps são **inspirados** no gênero (mensageiro verde, mensageiro azul, bolhas, cliente de e-mail, rede de fotos, fórum), mas **não reproduzem** a marca, o logotipo nem a diagramação exata do WhatsApp, Telegram, Gmail, Instagram ou Facebook. O jogador reconhece o gênero na hora; o Ateliê não copia o produto.
- **Inspiração, não cópia.** Das referências (CoC Handout Generator e AC) tiramos **gêneros** de documento e **níveis de acabamento**. Diagramação, texto, imagem e nome de um item específico ficam de fora. Nomes de domínio público do Lovecraft (Arkham, Miskatonic) podem entrar em texto de exemplo, mas a casa prefere o universo próprio.
- **O AC segue privado.** Metadados curados, conversões e relatórios ficam em `data-private/expansoes/arquivos-confidenciais/`. Nada vai para o git (o teste `tests/privacy.test.js` continua valendo).
- **`tela` é um tipo novo de camada, não um gerador de retângulos.** A conversa precisa refluir quando alguém edita uma mensagem no editor ou pela ponte. O Tabletop recebe só PNG assado (`CONTRATO-TABLETOP.md`), então o contrato não muda.
- **O acabamento roda no domínio.** `kit.js` e `silhouettes.js` vão para `src/domain/acabamento/`, e os scripts de build passam a importá-los de lá. Uma só fonte.

---

## Frente D · A DLC ao alcance do assistente

### D1 — Listagem honesta e equilibrada  ✅
Objetivo: o assistente passa a ver os modelos do AC com campos reais e consegue pedir por origem.
Depende de: —.
Ler: `src/ponte.js` (`resumoDoModelo`, `atelie_modelos_listar`); `server/routes/library.js:130`; um item `ac-jit-*` e um `ac-tpl-*` do `library.json` do AC.
Arquivos: mudar `src/ponte.js`; `tests/ponte.test.js` (ou o arquivo de testes da ponte que existir).
Como:
- `resumoDoModelo`: `campos` só quando `fields` for lista. Se for número, devolva `campos: null` e `camposAoCriar: true` (os rótulos vêm de `atelie_documento_ler` depois de criar). Acrescente `origem` (`'casa'` ou o id da expansão), `pendente` (`status === 'pending'`), `descricao` (`m.description ?? m.texto?.slice(0, 160)`) e `frenteVerso` (`Boolean(m.backTemplate)`).
- Novos filtros: `origem` (`'casa'`, `'expansao'` ou o id) e `semPendentes` (padrão `false`, porque D3 torna os pendentes criáveis).
- **Era e tom ausentes não excluem.** Quando a busca pede `era` ou `tom` e o modelo não tem o dado, ele entra **depois** dos que batem, marcado `eraDesconhecida: true`.
- **Ordem equilibrada.** Sem `origem`, intercale casa e expansões (1 da casa, 1 de expansão, e assim por diante) entre os que batem, para que os 40 primeiros não sejam todos da casa. Acrescente `porOrigem: { casa: n, 'arquivos-confidenciais': m }` à resposta.
- Acrescente `pagina` (padrão 1) para passar dos 40.
Não fazer: converter PSDs nem curar nomes (D2 e D3).
Testes: um modelo com `fields: 2` sai com `campos: null`; o filtro de era não descarta o modelo sem era (ele vem depois); a ordem intercala; `origem: 'casa'` filtra; a paginação funciona.
Pronto quando: `atelie_modelos_listar { busca: 'carta' }` devolve itens do AC entre os 10 primeiros.
Commit: `(feature) assistant model listing shows expansion templates with origin and paging`
Nota: a lógica ficou em `listarModelos` (exportada). Pendente e `fields` numérico dão `campos: null` e `camposAoCriar: true`. Sem `era`/`tom` no modelo, ele entra depois dos que batem, com `eraDesconhecida`/`tomDesconhecido`. Páginas de 40; `paginas` e `porOrigem` na resposta.

### D2 — Conversão em lote dos 493 pendentes  ✅
Objetivo: todos os modelos do AC passam a ter `handout` pronto em disco, sem diálogo.
Depende de: —.
Ler: `scripts/library/import-psd.js`, `scripts/library/README.md`, `docs/plano/etapa-25-psd-modelos.md`, `etapa-30-importador-jit-psd.md`; `reports/templates-summary.md` do AC.
Arquivos: mudar `scripts/library/import-psd.js` (modo `--pending`, retomável); talvez `scripts/library/index-all-bundles.js`.
Como:
- `npm run library:psd-import -- --pending` percorre os itens `status: 'pending'` do `library.json` do AC, converte cada PSD com o mesmo conversor da etapa 25 (fusão de fundo, campos, UV, WebP) e grava em `templates/<id>.json` mais a pasta de imagens. No `library.json`, troca o item por um `ac-tpl-*` com `fields` em **lista de rótulos** (não número) e `status` removido.
- **Retomável:** grava `state/import-pending.json` com os feitos e os que falharam; uma segunda execução pula os feitos. Converte um por vez e libera a memória (8 GB de heap já está no script).
- Os que reprovarem na régua (MAE > 8 ou bad > 5 %) ficam com `revisar: true` e aparecem no relatório `reports/templates-pending-<data>.md`, mas continuam criáveis.
- Também corrija os 32 já convertidos: `fields` passa a ser lista de rótulos.
Não fazer: nomes e metadados (D3).
Testes: unitário do passo que monta o item do `library.json` a partir do resultado da conversão (lista de rótulos, sem `status`); a execução real é manual (relatório).
Pronto quando: o `library.json` do AC não tem nenhum `pending` (ou só os que falharam, listados no relatório); o assistente cria um modelo que antes era pendente.
Commit: `(chore) batch-convert pending expansion psd templates with resumable state`
Nota prévia: o processo é longo (493 PSDs, 336 MB). Rode em segundo plano e acompanhe pelo arquivo de estado.
Nota: a conversão por arquivo virou `converterArquivo` (a mesma para `--source` e `--pending`); `--pending` grava o manifesto a cada modelo e usa `--expose-gc` opcional. Falhas são tentadas de novo na execução seguinte. O item novo mantém `source: { bundle, path }` (o servidor o sobrepõe pelo id da expansão). Os nomes continuam os do arquivo ("1", "3"): D3 cura.

### D3 — Curadoria de metadados do AC  ⬜
Objetivo: cada modelo do AC ganha nome legível, era, tom, descrição curta, tags e rótulos de campo claros.
Depende de: D2.
Ler: as prévias em `data-private/expansoes/arquivos-confidenciais/previews/`; `scripts/colecao/modelos/meta.js` (como a casa guarda era e tom).
Arquivos: criar `data-private/expansoes/arquivos-confidenciais/curadoria.json` (**fora do git**); mudar `server/routes/library.js` (sobrepor a curadoria ao ler o manifesto); criar `scripts/library/curadoria.js` (folha de contato por categoria e validação).
Como:
- `curadoria.json`: `{ "<id>": { name, era, tom, description, tags, fieldLabels: { "<rótulo antigo>": "<rótulo novo>" } } }`.
- `library.js` aplica a curadoria ao item quando o arquivo existe. Os rótulos novos valem para a ponte (`camposDoDocumento` usa o rótulo do handout, então troque também em `fields` do JSON do modelo, pelo script, não em tempo de leitura).
- **Quem cura:** o próprio Opus, olhando as prévias em folhas de contato por categoria (`scripts/library/curadoria.js --sheet <categoria>` gera um PNG no scratchpad com id e nome atual). A descrição diz **o que o documento é e o que tem de especial** ("Ficha criminal anos 70 com foto 3×4, digitais e carimbo do DOPS fictício; 9 campos"), não "Documento policial".
- Nomes: "1" → "Bilhete em papel de caderno com fita"; nada de número solto.
Não fazer: mudar PSD nem imagens.
Testes: `library.js` aplica a curadoria (servidor real em `tests/contract-http.test.js` ou num teste novo com pasta temporária); validação da curadoria (era e tom nos vocabulários da casa).
Pronto quando: `atelie_modelos_listar { era: '1920', tom: 'horror' }` devolve modelos do AC com descrição útil.
Commit: `(feature) expansion curation overlay with names, era, tone and field labels`
Nota: a infraestrutura está pronta (`server/curadoria.js`, sobreposição em `library.js`, `scripts/library/curadoria.js` com `--categorias`, `--sheet`, `--validate`, `--apply`). O conteúdo de `curadoria.json` depende de a D2 terminar a conversão; a ficha só vira ✅ quando os modelos estiverem curados.

### D4 — Ponte cria modelo pendente (salvaguarda)  ✅
Objetivo: se ainda restar algum `pending` (bundle novo instalado pelo navegador, etapa 30), a ponte converte sem diálogo.
Depende de: D1.
Ler: `templates-drawer.js:251-290` (`openConversionDialog`), `src/editor/client-psd-converter.js`.
Arquivos: mudar `src/editor/editor.js` (`instantiateTemplate` aceita item pendente e chama o conversor direto); `src/editor/templates-drawer.js` (extrair a busca do PSD para uma função reutilizável).
Como: extraia de `templates-drawer.js` uma função `converterPendente(tpl, { api, notify })`, que busca o PSD (IndexedDB, expansão ou servidor) e converte com `client-psd-converter`, sem o diálogo e com um aviso de progresso. O diálogo continua para o clique humano.
Testes: unitário da função extraída com `api` falsa.
Pronto quando: `atelie_documento_criar` com o id de um pendente cria o documento.
Commit: `(feature) instantiate pending jit templates without the dialog`
Nota: novo `src/editor/pending-template.js` com `buscarPsdPendente` (a gaveta ainda a usa antes do diálogo) e `converterPendente`. `instantiateTemplate` converte sozinho quando o item vem `pending` e sem `handout`. O resultado não é gravado de volta no `library.json` (isso é papel da D2); cada criação converte de novo.

---

## Frente R · Retoque em tempo de execução

### R1 — Acabamento no domínio  ✅
Objetivo: receitas de envelhecimento, silhuetas e peças do kit disponíveis no runtime.
Depende de: —.
Ler: `scripts/colecao/kit.js`, `scripts/colecao/silhouettes.js`, `scripts/colecao/modelos/montagem.js` (`T`, `IMG`, `fontRef`, `base`), `src/domain/cut.js`.
Arquivos: criar `src/domain/acabamento/{receitas.js,silhuetas.js,pecas.js,index.js}`; mudar `scripts/colecao/kit.js` e `silhouettes.js` para reexportar de lá; ajustar imports.
Como: mova o código puro sem mudar comportamento. As peças de spec (formato de `modelos/*.js`) precisam virar **camadas do handout**: exporte `camadasDe(spec, page)`, a mesma conversão de `buildHandoutFromSpec` em `templates.js`, extraída para o domínio e usada pelos dois lados.
Não fazer: ferramentas da ponte (R3 e R4).
Testes: `npm run colecao:modelos` gera os JSON **idênticos** (diff 0, como na C2); testes de receitas e silhuetas passam no novo caminho.
Pronto quando: diff 0 nos modelos e testes verdes.
Commit: `(refactor) move aging recipes, silhouettes and kit pieces to the domain`
Nota: `camadasDe(spec, page)` vive em `acabamento/camadas.js` (com `normalizeHex`) e `buildHandoutFromSpec` a usa; `lib` virou export de `pecas.js`. `kit.js` e `silhouettes.js` só reexportam. `npm run colecao:modelos` deu diff 0 (JSON, prévias e folhas). `montagem.js` (`T`, `IMG`) ficou onde estava, pois depende de `measureApprox` e das fontes do build; o Atelie é JS puro, sem `typecheck`.

### R2 — Variação por instância  ✅
Objetivo: dois documentos do mesmo modelo nunca saem idênticos.
Depende de: R1.
Ler: `varyLayer` em `src/domain/handouts.js:136`; `instantiateTemplate`.
Arquivos: criar `src/domain/acabamento/variar.js`; mudar `editor.js` (`instantiateTemplate(…, { variar })`); `src/ponte.js`.
Como: `variarDocumento(handout, { semente, forca = 1 })` troca a semente de todos os `effect` e `cut`; desloca e gira de leve (±1,5°) as camadas de sujeira, mancha, carimbo, fita e clipe (pelo nome ou pela tag do item da biblioteca); troca a variação de textura (`casa-manchas-cafe-1` → `-3`) quando houver irmãs; sorteia a semente da tinta (`ink.seed`). **Texto, campos e papel ficam.** A ponte usa variação por padrão (`variar: false` desliga); a gaveta oferece "Variar" no menu do modelo.
Testes: o determinismo por semente se mantém; duas sementes geram handouts diferentes nos pontos certos e iguais em texto e campos; o resultado é válido (`validateHandout`).
Pronto quando: cinco cartas do mesmo modelo, pela ponte, têm manchas, dobras e ângulos diferentes.
Commit: `(feature) per-instance variation of effects, stains and stamps`
Nota: `variarDocumento(handout, { semente, forca, catalogo })` reconhece as peças soltas pelo id da biblioteca ou pelo nome da camada (expansões) e também gira a tinta de carimbo (`ink.style: 'stamp'`). Desvios: sobreposições de textura que cobrem a página (≥ 85%) são **espelhadas** em vez de movidas, para não deixar faixa limpa na borda; camadas presas a campos só trocam semente; a troca de textura só junta irmãs em `texturas/` com a mesma proporção. As dobras procedurais não dependiam da semente (vincos fixos nos terços): `drawFold` ganhou `params.jitter` opcional, que só a variação liga, então os documentos existentes não mudam. Na gaveta, o "Variar" é um segundo botão no detalhe do modelo (não há menu de contexto ali).

### R3 — `atelie_documento_acabar`  ✅
Objetivo: o assistente escolhe papel, idade, receita de envelhecimento, silhueta e intensidade.
Depende de: R1.
Ler: `AGING_PRESETS`, `AGING_HINTS`, `SILHOUETTES`; `isPaperLayer`, `insertionIndex`.
Arquivos: mudar `src/ponte.js`; criar `src/domain/acabamento/aplicar.js`.
Como: a função pura `acabar(handout, { papel, idade, envelhecimento, intensidade, silhueta, semente })`:
- `papel` troca a imagem da camada de papel (`casa-papel-<slug>-<idade>`); só existe nos modelos com papel da casa, e nos outros fica ignorado e explicado.
- `envelhecimento` **substitui** a pilha de envelhecimento anterior (identificada por um marcador `meta.acabamento: true` nas camadas que ela mesma cria) e a insere logo acima do papel e do texto, conforme a receita. O corte vai sempre por último.
- `AGING_HINTS` aplica `textWear` às camadas de texto.

A ferramenta `atelie_documento_acabar { id, … }` abre, aplica, arquiva e devolve o que mudou. Os mesmos parâmetros entram como opcionais em `atelie_documento_criar` (`acabamento: {...}`).
Testes: aplicar duas vezes não duplica a pilha; o corte fica por último; um papel inexistente dá um erro com a lista.
Pronto quando: "carta da casa → queimada com bordas rasgadas" sai numa chamada.
Commit: `(feature) assistant finishing tool: paper, aging recipe, silhouette`
Nota: `acabar` (em `acabamento/aplicar.js`) também aceita `silhueta: 'nenhuma'` e `envelhecimento: 'nenhum'` para tirar o acabamento. A pilha nova entra no topo do documento (acima do papel e do texto) e o corte por último; o que o modelo já trazia de fábrica (sem `meta.acabamento`) não é removido, então um modelo já envelhecido recebe a receita por cima. `papel` aceita o slug (`kraft`, `oficio-creme`) e valida contra o catálogo (`ctx.catalogo`); sem papel da casa na camada, o pedido de papel/idade é ignorado e explicado. O `textWear` só sobe o desgaste da tinta, nunca o reduz. `semente` é sorteada quando não vem. Em `atelie_documento_criar` o parâmetro é `acabamento: {…}`.

### R4 — Elementos pela ponte  ✅
Objetivo: o assistente acrescenta carimbo, clipe, fita, post-it, foto presa, lacre, alfinete, etiqueta, mancha e qualquer elemento da casa ou do AC.
Depende de: R1.
Ler: `library-search.js` (busca), `imageLayer`, `insertionIndex`; categorias e tags dos elementos em `public/colecao/library.json`.
Arquivos: mudar `src/ponte.js`; criar `src/domain/acabamento/posicionar.js`.
Como:
- `atelie_elementos_listar { busca, categoria, origem, pagina }` devolve `{ id, nome, categoria, tags, origem, proporcao }`.
- `atelie_camadas_acrescentar { id, camadas: [...] }` aceita uma lista de pedidos de alto nível. **O assistente não passa coordenadas em pixels:**
  - `{ tipo: 'elemento', elemento, onde, tamanho, rotacao?, opacidade?, cor? }`, onde `onde` vale `'canto-sup-esq' | 'topo' | 'canto-sup-dir' | 'margem-esq' | 'centro' | 'margem-dir' | 'canto-inf-esq' | 'rodape' | 'canto-inf-dir' | 'sobre:<rótulo do campo>'` e `tamanho` vale `'pequeno' | 'medio' | 'grande'` (fração da largura da página);
  - `{ tipo: 'carimbo', texto, forma: 'retangulo' | 'oval' | 'circulo' | 'data', cor, onde }` monta um carimbo de texto (shape mais texto com tinta `stamp`) quando não há elemento pronto, por exemplo "ARQUIVADO 12 MAR 1958";
  - `{ tipo: 'foto', campo?, imagem: 'casa-foto-…', presa: 'fita' | 'clipe' | 'cantoneiras' | 'alfinete', onde }`;
  - `{ tipo: 'mancha', de: 'cafe' | 'sangue' | 'agua' | 'digital' | 'queimado', onde }`.
- `posicionar(page, onde, tamanho, proporcao, semente)` é puro e aplica um pequeno desvio sorteado, para não ficar centrado em grade.
Testes: `posicionar` (cantos, margens, `sobre:` com campo); um elemento inexistente dá um erro com sugestões; a camada fica acima do texto quando é carimbo ou fita, e abaixo quando é mancha.
Pronto quando: o assistente põe um clipe com polaroide no canto e um carimbo "CONFIDENCIAL" torto numa ficha.
Commit: `(feature) assistant adds library elements, text stamps, pinned photos and stains`
Nota: a montagem das camadas ficou em `acabamento/elementos.js` (`acrescentarCamadas`, `listarElementos`, `acharElemento`), pura e determinística pela semente; a ponte só abre, aplica, valida e arquiva. `posicionar` aceita `tamanho` numérico (0,03 a 1) e mede o **lado maior** em fração do menor lado da página (um clipe pequeno não vira uma barra alta). Além do pedido: `foto` aceita `moldura: 'polaroide' | 'serrilhada'` (a foto cobre a janela medida no SVG) e, com `campo`, troca a imagem do campo de imagem e prende por cima; `cor` aceita nome (`vermelho`, `azul`, `roxo`…) ou hex. O carimbo de texto é uma borda à mão (`path` com pincel seco, traço duplo) mais o texto em Stardos Stencil (Courier Prime na `data`) com tinta `stamp`, ambos girados no mesmo centro; texto com NEGADO, CONFIDENCIAL, SECRETO… sai vermelho. Manchas entram logo acima do papel e abaixo do primeiro texto; o resto, no topo, mas abaixo da pilha de acabamento e do corte. Os padrões vêm de `defaultsFor` (o mesmo da gaveta), e isso revelou um defeito à parte (commit próprio): a tinta dos carimbos da gaveta não tinha `amount`, e o documento não arquivava.

### R5 — Marcas por trecho de texto (motor)  ✅
Objetivo: marca-texto, tarja de censura, risco, sublinhado à mão e círculo sobre **um trecho** do texto, não sobre a camada inteira.
Depende de: —.
Ler: `src/render/handout-text.js` (o `highlight` de camada inteira, em torno da linha 108), `src/domain/handout-text-layout.js` (posição dos glifos), validação de texto em `handouts.js`.
Arquivos: mudar `handouts.js` (`text.marks`), `handout-text.js` (desenho), `handout-text-layout.js` (retângulos por intervalo); `properties-panel.js` (lista simples de marcas); testes.
Como:
- `text.marks: [{ start, end, kind: 'highlight' | 'redact' | 'strike' | 'underline' | 'circle' | 'box', color, seed }]`.
- A diagramação devolve os retângulos do intervalo (podendo quebrar linha).
- O desenho é "à mão":
  - `highlight`: faixa com bordas irregulares, `multiply`, levemente torta;
  - `redact`: barra preta opaca com bordas de pincel; sob UV, pode deixar o texto ler-se (opção `uvRevela`);
  - `strike` e `underline`: traço de caneta com tremor (via `brush.js`);
  - `circle`: elipse aberta à mão, com sobreposição no fim;
  - `box`: retângulo à mão.
- **Marcas acompanham o texto:** ao editar o conteúdo, os intervalos se ajustam pelo diff simples (prefixo e sufixo comuns); a marca que perde todo o seu trecho é removida.
- Na ponte, um auxiliar resolve **por trecho literal**: `marcas: [{ trecho: 'Hanover Street', tipo: 'highlight', cor: 'amarelo' }]` acha a primeira ocorrência (ou a enésima, com `ocorrencia`).
Testes: retângulos de intervalo em uma e duas linhas; ajuste ao editar; validação; desenho determinístico por semente (hash do canvas no Node, como nos testes de efeitos).
Pronto quando: um livro aberto com 3 trechos em marca-texto verde e uma tarja preta num nome sai como nas referências.
Commit: `(feature) per-range text marks: highlight, redaction, strike, underline, circle`
Nota: o domínio fica em `src/domain/text-marks.js` (validação, `adjustMarks`, `findExcerpt`, `markStrokes`, a geometria à mão como pontos) e o render só pinta. A diagramação guarda o `start` de cada palavra e ganhou `rangeRects`/`spacedMeasure`. O ajuste ao editar vive em `updateLayer` e `fillFields`, então editor, edição inline, painel e ponte o recebem juntos. Desvios: o campo da tarja chama `uvReveals` no dado (o resto do modelo é em inglês) e `uvRevela` na ponte; a luz agora desce de `drawLayer` até `drawTextLayer`. A busca de trecho é sempre sem caixa e sem acento, em ordem (misturar busca exata e dobrada embaralhava a contagem de `ocorrencia`). Os traços são polilinhas suaves com tremor, não o pincel texturizado de `brush.js`. A ponte ganhou `atelie_texto_marcar` (com `remover` e `limpar`), e `atelie_documento_ler` lista as marcas. No painel de texto, "Marcar seleção" marca o trecho selecionado no conteúdo, e cada marca tem cor, UV (tarja) e ×.

### R6 — A segunda mão  ✅
Objetivo: anotações de outra pessoa no documento (na margem, entre linhas, setas, "?!", "ELE MENTE"), o maior tempero das referências.
Depende de: R4, R5.
Ler: as fontes manuscritas da casa (`public/colecao/fontes`); `inkJitter`; `brush.js`; `TRACO` em `montagem.js`.
Arquivos: criar `src/domain/acabamento/anotacoes.js`; mudar `src/ponte.js`.
Como:
- `anotar(handout, anotacoes, semente)` aceita `[{ texto, onde: 'margem-dir' | 'margem-esq' | 'topo' | 'rodape' | 'perto:<trecho>' | 'sobre:<campo>', mao: 'caneta-azul' | 'caneta-vermelha' | 'lapis' | 'marcador' | 'giz-de-cera' | 'sangue', inclinacao?, seta?: '<trecho>' }]`.
- Cada mão define a fonte manuscrita (sorteada entre 2 ou 3 da casa por documento, **a mesma para a mesma pessoa**), a tinta (`ink.style` `pen` ou `pencil` com desgaste), a cor e a rotação (−8° a +8°).
- `seta` desenha uma seta à mão (shape `path` com tremor) da anotação até o trecho.
- `perto:<trecho>` ancora pela posição do trecho (R5).

Na ponte, a opção `anotacoes` entra em `atelie_documento_criar`, `editar` e `acabar`.
Testes: posição dentro da página; mesma pessoa, mesma fonte; seta ligando caixa e trecho; validação.
Pronto quando: um relatório policial recebe, numa chamada, "não bate com o depoimento!" em vermelho na margem, com seta até a hora do crime.
Commit: `(feature) second-hand annotations with arrows anchored to text`
Nota: `anotar(handout, anotacoes, { semente, medir, limpar })` em `acabamento/anotacoes.js`. Mãos: `caneta-azul`, `caneta-vermelha`, `caneta-preta` (a mais), `lapis`, `marcador`, `giz-de-cera`, `sangue`; cada uma com 2 a 7 fontes manuscritas da casa e uma escala por fonte (a Reenie Beanie é miúda, a Rock Salt é larga). **Pessoa:** campo `pessoa` (padrão: a mão); a fonte da pessoa fica guardada na camada (`meta: { anotacao, mao, pessoa }`), então a mesma pessoa mantém a letra também numa chamada seguinte, e pessoas diferentes recebem fontes diferentes enquanto houver. Desvios: `ink.style` não tem `pen`/`pencil`; a anotação usa `handwriting` com desgaste por mão e a tinta ganhou **`ink.grain`** (0–1, opcional), uma erosão em pontos finos no render, que dá o lápis, o giz e o sangue seco (documentos antigos não mudam). Margem, topo e rodapé não usam `posicionar`: a anotação é quebrada na largura da faixa livre entre a borda e o texto (mínimo de 15% da página) e desliza pela faixa até o ponto mais perto do trecho da seta que não cobre linhas; os cantos, `centro`, `livre`, `perto:` e `sobre:` vão por `posicionar`. Uma palavra maior que a faixa encolhe a letra até 60% e, se ainda não couber, a caixa alarga (não se quebra "MENTIRA" no meio). A caixa é de ponto (`box: 'point'`, linhas quebradas no texto), para a letra real nunca ser cortada. A seta é uma curva quadrática com tremor e pressão, com a ponta em "V" num segundo traço, na ponta do pincel da mão (caneta lisa, lápis, giz, pincel seco); a caneta lisa vai opaca e sem multiplicar, porque pintava contas nas emendas. `seta: true` com `perto:` aponta para o mesmo trecho; caixas encostadas ficam sem seta (dito no resumo). Na ponte: `anotacoes` em `criar`, `editar` (com `limparAnotacoes`) e `acabar` (que agora aceita só anotações); `atelie_documento_ler` lista `anotacoes` e não as conta em `outrosTextos`. Conferido no navegador num relatório policial e num termo de depoimento da casa.

### R7 — Os olhos do assistente  ✅
Objetivo: o assistente vê o documento que fez, como imagem, e corrige.
Depende de: —.
Ler: `vendor/mesa-core/ponte.js` (`imagem(dataUrl)`); `src/editor/export.js` e `bake.js`; `Atlas/docs/plano/olhos-do-assistente.md` (a decisão equivalente no Atlas).
Arquivos: mudar `src/ponte.js`; o catálogo da ponte no Atlas (`Atlas/scripts/ponte/catalogo-base.json`, `mcp.ts`), se a ferramenta precisar de descrição lá.
Como: `atelie_documento_ver { id, luz: 'normal' | 'uv', lado: 'frente' | 'verso', tamanho: 1024 }` assa (usando o assado guardado da revisão, se existir) e devolve WebP ou PNG de até 1024 px pelo `imagem()`. `atelie_documento_criar` e `acabar` ganham `ver: true`, que devolve a imagem junto com o resultado.
Testes: com `ctx.assar` falso, devolve conteúdo de imagem com MIME certo; o limite de tamanho é respeitado.
Pronto quando: o assistente cria, olha e ajusta na mesma conversa.
Commit: `(feature) assistant can view a document as an image`
Nota: `atelie_documento_ver` desenha o documento na hora com `renderHandout` (`ctx.assar`, WebP), em vez de reaproveitar o assado guardado: o guardado é PNG de 2048 px e só existe depois de arquivar, e assim a imagem sempre bate com a revisão lida. Lado maior de 128 a 1024 px (padrão 1024). `luz: 'uv'` sem camadas UV e `lado: 'verso'` sem verso dão erro legível; o verso é lido pelo `back.handoutId`. `ver: true` em `criar` e `acabar` devolve o resultado e a imagem. Só o `ctx.assar` real depende do navegador e não tem teste automático (conferir à mão com a ponte ligada).

### R8 — Documento livre (composição do zero)  ✅
Objetivo: quando nenhum modelo serve, o assistente monta uma folha nova com peças de alto nível.
Depende de: R1, R4, R5, R6.
Ler: `montagem.js` (`carta`, `formulario`, `tabela`, `base`), `kit.js` (`letterhead`, `formField`, `signature`, `initials`, `photo`).
Arquivos: criar `src/domain/acabamento/compor.js`; mudar `src/ponte.js`.
Como: `atelie_documento_compor { nome, papel, idade, formato: 'A4' | 'carta' | 'bilhete' | 'cartao' | 'recibo' | 'quadrado' | 'tira', blocos: [...], acabamento?, anotacoes?, textoUV? }`. Os blocos são empilhados de cima para baixo, com o fluxo calculado pela diagramação real:
- `timbre` (instituição do universo ou texto livre, mais emblema);
- `titulo`;
- `paragrafos` (com `fonte: 'maquina' | 'manuscrita' | 'impressa-antiga' | 'jornal' | 'gotica' | …`);
- `formulario` (pares rótulo e valor);
- `tabela`;
- `assinatura`;
- `foto`;
- `separador`;
- `rodape-codigo`;
- `ilustracao` (imagem da casa).

Cada bloco vira camadas com nome e campos marcados.
Não fazer: diagramação em colunas de jornal (N3 traz modelos de jornal).
Testes: o fluxo não sobrepõe blocos; a página cresce até o limite e depois reduz a fonte (como o `autofit` de `reforma.js`); o resultado é válido.
Pronto quando: "carta do banco de 1957 ao sr. X, com timbre do BCP, tabela de débitos e assinatura" sai sem modelo.
Commit: `(feature) assistant composes a document from high-level blocks`
Nota: `compor(spec, { catalogo, medir })` em `acabamento/compor.js` (puro; a ponte só abre, aplica e arquiva). Formatos `A4`, `carta`, `bilhete`, `cartao`, `recibo`, `quadrado`, `tira`, cada um com um papel padrão. Fonte por apelido (`maquina`, `manuscrita`, `caligrafia`, `impressa-antiga`, `jornal`, `gotica`, `estencil`, `tela`…), com tinta e corpo por fonte; o bloco herda a do documento. Cada bloco vira camadas nomeadas e campos (`Timbre`, `Título`, `Texto`, o rótulo de cada par do formulário, o título de cada coluna da tabela, `Assinatura`, a legenda da foto); rótulos repetidos ganham número. Fluxo: a altura de cada texto vem de `layoutText` com a medida real (`ctx.medir`); se passa do fim, a folha cresce até 1,6× (teto de 4096 px) e, passando disso, a letra reduz em passos de 6% até 55%; abaixo disso dá erro pedindo para cortar texto. O `rodape-codigo` fica fora do fluxo, ancorado no fim, e o fluxo reserva o espaço. Desvios: o timbre aceita texto livre e `emblema` (id de elemento, como os `casa-emblema-universo-*`), não importa o universo de `scripts/` para o runtime; `foto` e `ilustracao` pedem `imagem` (id do catálogo) e a legenda vira campo; moldura e fixação de foto seguem por `atelie_camadas_acrescentar`. O papel cresce esticado com a folha. A ponte ganhou `atelie_documento_compor` (aceita `acabamento`, `anotacoes`, `textoUV`, `ver`) e o contexto `novoDocumento`.

---

## Frente T · Telas (módulo digital)

### T1 — Camada `tela`: modelo de dados  ✅
Objetivo: um tipo de camada com dados estruturados de interface.
Depende de: —.
Ler: `handouts.js` (fábricas, `validateHandout`, `HANDOUT_LIMITS`), `CONTRATO-TABLETOP.md` (confirmar que o Tabletop só vê PNG).
Arquivos: mudar `src/domain/handouts.js`; criar `src/domain/telas/{esquema.js,index.js}`; testes.
Como:
- `telaLayer({ tela: { tipo, pele, tema: 'claro' | 'escuro', escala, dados } })`.
- `tipo`: `conversa`, `lista-conversas`, `email-leitura`, `email-caixa`, `bloqueio`, `chamadas`, `post`, `perfil`, `comentarios`, `noticia-web`, `forum`, `busca`, `historico`, `localizacao`, `galeria`, `notas-app`, `comprovante`, `sms-retro`, `pager`, `irc`, `terminal`, `janela-retro`, `cctv`.
- Um esquema por tipo em `esquema.js`, com validação, limites (no máximo 80 mensagens) e valores padrão.
- `conversa.dados`: `{ contato: { nome, status, avatar? }, grupo?: { nome, membros: [{ nome, cor }] }, mensagens: [{ de: 'eu' | 'ele' | '<nome>', texto?, hora, estado?: 'enviando' | 'enviada' | 'entregue' | 'lida', tipo?: 'texto' | 'audio' | 'foto' | 'apagada' | 'sistema' | 'chamada-perdida' | 'localizacao' | 'link' | 'figurinha', resposta?: { de, texto }, encaminhada?, duracao?, imagem? }], separadores: auto, digitando?: '<nome>', naoLidas? }`.
- Campos: `fields` aceita uma camada `tela` com rótulo, e a ponte preenche com objeto (T9).
Testes: validação de cada tipo (válido e inválido); limites.
Pronto quando: o handout com camada `tela` valida e passa no `summaryOf` do contrato.
Commit: `(feature) tela layer kind with per-type structured data`
Nota: o esquema é declarativo (`TELA_ESQUEMAS` em `telas/esquema.js`: texto, escolha, número, booleano, hora, duração, imagem, cor, lista e objeto, com regras por item). `normalizarTela` valida e preenche os padrões; `erroTela` devolve `{ caminho, motivo }` (ex.: `dados.mensagens[3].estado`), que o `validateHandout` prefixa com `layers[i].tela.`. Campo desconhecido é erro (pega erro de digitação do assistente). Os 23 tipos têm esquema, e os dados vazios de qualquer tipo são válidos. Desvios: `separadores` é `'auto' | 'nenhum'`; a mensagem ganhou `data` (texto livre, como "Ontem", para o separador saber quando o dia muda), `editada`, `link: { url, titulo, dominio, imagem }`, e `encaminhada` aceita `false | true | 'frequente'`. `hora` é obrigatória, menos na mensagem de sistema; `texto` e `sistema` pedem texto; `audio` pede `duracao` (M:SS); `link` pede texto ou `link.url`. Imagens são `null | { library } | { upload }`, como o `src` da camada de imagem, e entram no `libraryRefs`. As peles valem por id conhecido (`TELA_PELES`, 15, com padrão por tipo); a aparência é da T3. A camada nasce com 720 × 1440. `fillFields` aceita objeto numa camada `tela` (substitui os dados). Até a T3, a camada valida mas não desenha nada.

### T2 — Motor de diagramação das telas  ✅
Objetivo: dados viram uma lista de primitivas (retângulos arredondados, texto diagramado, ícones, imagens) com alturas calculadas.
Depende de: T1.
Ler: `handout-text-layout.js` (`layoutText`), `scripts/colecao/audit.js` (`measureApprox`, para testes no Node).
Arquivos: criar `src/domain/telas/{diagramar.js,peles.js,icones.js}`; testes.
Como:
- `diagramarTela(tela, caixa, medir)` devolve `{ primitivas, alturaUsada, cortadas }`. `medir` é injetável (canvas no navegador, aproximação nos testes).
- O balão cresce com o texto e respeita a largura máxima de 75 %. Mensagens seguidas do mesmo remetente agrupam (só a última tem rabinho). Separadores de data entram automáticos quando o dia muda. Hora e visto vão no canto do balão. No grupo, o nome vai colorido.
- **Overflow:** a tela mostra as **últimas** mensagens (como um print rolado até o fim) e devolve `cortadas`.
- `peles.js`: paletas, raios, fontes e métricas das peles fictícias (ver T3).
- `icones.js`: ícones vetoriais **originais** em `path` (visto, duplo visto, microfone, câmera, clipe, bateria, sinal, wi-fi, cadeado, lixeira, seta de resposta, encaminhar, telefone e afins).
Testes: alturas determinísticas com a medida aproximada; agrupamento; separadores; overflow mostra o fim; nenhuma primitiva sai da caixa.
Pronto quando: os testes de diagramação passam para conversa, e-mail e post.
Commit: `(feature) tela layout engine with bubbles, grouping, separators and overflow`
Nota: `diagramarTela(tela, caixa, medir)` valida a tela (T1) e devolve `{ primitivas, alturaUsada, cortadas, suportado }`; primitivas `rect`, `caminho`, `texto`, `icone` e `imagem`, em coordenadas absolutas (o texto traz linhas relativas e a linha de base). Diagramados nesta ficha: `conversa`, `email-leitura` e `post`; os outros tipos devolvem só o fundo com `suportado: false` (entram nas T5 a T8). A conversa já desenha todos os tipos de mensagem com blocos simples (áudio, foto, apagada, sistema, chamada perdida, localização, link, figurinha, resposta, encaminhada, digitando, não lidas); a T5 refina o desenho, não a medida. Mostra as últimas mensagens (`cortadas` conta mensagens); e-mail e post leem de cima para baixo e `cortadas` conta linhas e itens que não couberam. Uma mensagem maior que a tela é cortada com reticências. `peles.js` tem família + ajuste por pele (tucano, correio-azul, bolha, sms, vila-mail, impresso, retrato, mural; as outras caem na família neutra até a T3/T8) e a fonte lógica `tela-ui`, que o render resolve. `icones.js` traz 36 ícones originais em grade 24 (traço ou preenchimento). Desvio: a caixa de um texto tem a largura real da linha mais larga; centrar numa caixa maior é por fora.

### T3 — Render das telas e as peles  ✅  (Opus, visual; aguardando o olho do usuário)
Objetivo: desenhar as primitivas no canvas com acabamento de print real.
Depende de: T2.
Ler: `handout-render.js` (despacho por `kind`, linha 243), `handout-path.js`, `offscreen.js`, `bake.worker.js` (precisa funcionar no worker).
Arquivos: criar `src/render/handout-tela.js`; mudar `handout-render.js`; `layer-thumbs.js`.
Como: o despacho de `kind === 'tela'` chama `diagramarTela` com a medida do canvas e desenha. O render é nítido (sem tinta irregular), com subpixel arredondado e as fontes de interface da casa (a família "tela" da etapa 14; se faltar uma sans de interface livre, como Inter, Roboto ou Noto Sans, ela entra pelo `colecao:fontes`). Peles originais:
- **Tucano** (mensageiro verde-petróleo, papel de parede com padrão próprio de folhas, balões claros e escuros);
- **Correio Azul** (mensageiro azul de canais; evite nomes que colidam com apps reais, como "Sinal");
- **Bolha** (mensageiro de bolhas azul e cinza do celular de maçã fictício);
- **SMS genérico** de Android;
- **Vila Mail** (cliente de e-mail);
- **Retrato** (rede de fotos);
- **Mural** (rede de texto e comentários);
- **Fórum Aurora** (fórum anos 2000);
- **Navegador** (busca e histórico).

Cada pele tem claro e escuro.
Validação: folha de contato `scripts/colecao/contact-sheet.js` com cada pele × tema e uma conversa de 15 mensagens com todos os tipos. Compare com prints reais **do gênero** para medidas e densidade; a identidade continua própria.
Pronto quando: a folha passa pelo olho do usuário (**parada para revisão**).
Commit: `(visual) tela renderer with original messenger, mail and social skins`
Nota: `drawTelaLayer` em `src/render/handout-tela.js`, despachado por `kind === 'tela'`. Mede com o canvas real (`medir(texto, px, peso)`: a diagramação agora aceita o peso; com dois argumentos, segue o fator de 6% do negrito), guarda o diagrama em cache pelo JSON da tela e encaixa as bordas no pixel quando a camada não está girada. A fonte lógica `tela-ui` é a Inter da casa (`casa-font-inter-regular`, variável, carregada com peso `100 900`); `fontsOf` e `imagesOf` em `handout-render.js` listam o que carregar, inclusive as imagens dentro da tela. Peles: Tucano (papel de parede de folhas, rabinho em gancho, sombra de 1 pt), Correio Azul (losangos, rabinho em gota, cantos de grupo), Bolha (rabinho em gota, hora clara no balão azul), SMS (sem rabinho, cantos de grupo), Vila Mail, Impresso (sem barra de status), Retrato (foto de ponta a ponta, legenda depois das curtidas, título "Retrato") e Mural (foto com cantos arredondados). Cada uma com claro e escuro. Desvios: entrou uma **barra de status** (hora do print, sinal, wi-fi, bateria) no alto da conversa, do e-mail e do post (`alturaStatus`, 48), e a conversa mostra **pela metade, sob o cabeçalho,** a mensagem de cima que não cabe inteira (segue contada em `cortadas`). O rect ganhou `cantos` (quatro raios), `sombra` e `padrao` (`folhas`, `losangos`, `mapa`); o cartão de localização desenha ruas. A folha é `scripts/colecao/folha-telas.js` (Playwright sobre o `dist/`, então rode `npm run build` antes), não o `contact-sheet.js`, que só junta prévias prontas; saída em `docs/referencias/telas-peles.png` e `telas-detalhe-*.png`. Worker de assado: ele buscava imagens em `/api/library/…` (rota inexistente) e não carregava fontes, então assava sem as duas; agora o thread principal entrega as imagens decodificadas (ImageBitmap) e as URLs das fontes, e o carregador de fontes usa o `FontFaceSet` do worker. Se algo não puder ser entregue, o assado volta para o thread principal. Fórum Aurora e Navegador ganharam só a paleta (famílias `forum` e `navegador`): fórum, busca e histórico ainda não são diagramados (T6/T7).

### T4 — Molduras de aparelho e "foto da tela"  ✅  (Opus, visual; aguardando o olho do usuário)
Objetivo: o print vira objeto (celular na mão, monitor na mesa) ou foto de tela, como evidência.
Depende de: T3.
Ler: os elementos `casa-interface-*` atuais; efeitos em `handout-effects.js`.
Arquivos: elementos novos em `scripts/colecao/vectors/`; dois efeitos novos em `handout-effects.js`.
Como:
- Elementos: celular moderno (3 cores, com e sem capinha), celular antigo de abrir, celular de teclas com tela monocromática, notebook aberto, monitor CRT bege, tablet, pager; todos com a área da tela marcada (`meta.tela: { x, y, w, h, raio }`) para encaixe automático da camada `tela`.
- Efeitos:
  - `tela-rachada`: rachaduras radiais a partir de um ponto, com semente, brilho nas arestas e `screen`/`multiply`;
  - `foto-de-tela`: moiré, reflexo diagonal, leve desfoque de borda, dedo fora de foco num canto, perspectiva leve.
- Um auxiliar `encaixarTela(handout, elementoAparelho)` posiciona a camada `tela` na área do aparelho.
Testes: os efeitos são determinísticos e válidos; o encaixe usa a área declarada.
Pronto quando: o mesmo chat sai como print limpo, celular com tela rachada sobre a mesa e foto tirada da tela de um notebook.
Commit: `(visual) device frames, cracked screen and photographed-screen effects`
Nota: 12 elementos `casa-aparelho-*` em `vectors/aparelhos.js` (o build passa `meta` ao `library.json`); os celulares e o monitor antigos de `interfaces.js` também ganharam `meta.tela`. Cada cor do celular moderno tem a sua capinha (grafite com verde-musgo, prata com azul-marinho, coral com rosa). `encaixarTela(handout, aparelho, item, { tela, escala })` e `areaDaTela(aparelho, item)` ficam em `src/domain/telas/encaixar.js`: seguem `fit`, `crop`, espelho e giro, põem a tela logo abaixo do aparelho (a moldura cobre os cantos e o entalhe) e ajustam `escala` à largura nova. Os efeitos ficam em `src/render/efeitos-tela.js`, registrados em `EFFECTS`. Desvios: a `tela-rachada` usa mesclagem normal com linha escura e aresta clara juntas, em vez de `screen`/`multiply`, para aparecer em tela clara e escura numa só camada; `raio` recorta os cantos. A `foto-de-tela` não é sobreposição: o `renderHandoutSync` recorta o que está sob a caixa e a fotografa (`EFEITOS_DE_COMPOSICAO`); sozinha, na miniatura, desenha só os véus. O desfoque reduz e amplia em vez de usar `ctx.filter`, que falta em alguns canvas. A folha é `scripts/colecao/folha-aparelhos.js`. O `createHandout` ignora `page`, e o `folha-telas.js` da T3 renderizava em A4; os dois scripts definem a página depois.

### T5 — Conversas completas  ✅  (Opus, visual; aguardando o olho do usuário)
Objetivo: todos os tipos de mensagem da T1 desenhados.
Depende de: T3.
Como:
- áudio com forma de onda sorteada pela semente e duração;
- foto com campo de imagem e legenda;
- "Mensagem apagada" em itálico com ícone;
- mensagem de sistema ("Marcos saiu", "Número alterado", "Mensagens temporárias ativadas");
- chamada perdida;
- cartão de localização com mapa estilizado procedural (ruas e um pino) e endereço;
- prévia de link com título, domínio e imagem;
- resposta citada com barra colorida;
- "Encaminhada" e "Encaminhada com frequência";
- figurinha (elemento da casa);
- "digitando…" animado não, só os três pontos;
- contador de não lidas na barra;
- "visto por último às 03:12".

Testes: diagramação de cada tipo.
Commit: `(feature) messenger message types: audio, photo, deleted, system, location, reply`
Nota: o balão ganhou o modo **justo** (foto, localização e link encostam na borda com 5 pt de folga, `padMidia`; o texto dentro deles se recua sozinho) e a **hora por cima** da mídia sem texto, numa pílula escura. Cada mensagem tem uma semente (índice, remetente, hora, duração e texto): o áudio desenha a onda com ela (barras suavizadas com ataque e cauda; a largura do balão cresce com a duração) e o mapa da localização sorteia ruas, parque e, às vezes, um rio (`semente` no rect). Áudio com avatar e selo de microfone (o "eu" ganha a silhueta `pessoa`), play, bolinha e duração na linha da hora. Localização com duas linhas ou mais põe a primeira em negrito (nome do lugar) e o resto como endereço. Link: domínio tirado da URL se faltar, e a URL entra em cor de link quando não está no texto (a Bolha ganhou `link`/`linkEu`). Chamada perdida em cartão com círculo, título e "Toque para retornar" (do "eu": "não atendida"; com "vídeo" no texto, ícone `video-perdido`). Sistema com ícone pelo assunto (relógio para temporárias, cadeado para criptografia). Resposta citada com a cor de quem foi citado (no grupo, a do membro) e "Você" para o "eu". Encaminhada com uma seta; com frequência, com duas. Figurinha sem balão, com `ajuste: 'conter'` (imagem inteira; serve qualquer elemento da casa) e a hora numa pílula. Digitando com três pontos em opacidades diferentes. Desvio: o "visto por último" virou campo do contato (`visto: '03:12'` ou texto livre, e `online: true`), com precedência digitando > online > visto > `status`. Folha: `telas-detalhe-mensagens*.png` (tela de 4096 px com todos os tipos, em Tucano claro, Correio Azul escuro e Bolha claro).

### T6 — E-mail  ✅  (Opus, visual; aguardando o olho do usuário)
Objetivo: e-mail em leitura, caixa de entrada e corrente encaminhada.
Depende de: T3.
Como:
- `email-leitura`: remetente com avatar de inicial, para/cc, assunto, data, corpo com citação em níveis (`>`), anexos (ícone, nome e tamanho), aviso "Este remetente é externo", rótulo de spam e de phishing.
- `email-caixa`: lista com lidos e não lidos, estrela, prévia do corpo, pastas laterais e busca com termo destacado.
- Pele de desktop e de celular.
- O "e-mail impresso" (modelo atual `email-impresso`) ganha uma versão feita com `tela` e pele `impresso` (cabeçalho de impressão do navegador, data e URL no rodapé, numeração de página).
Commit: `(feature) mail screens: reading view, inbox and printed thread`
Nota: o e-mail saiu de `diagramar.js` para `src/domain/telas/email.js`; os auxiliares comuns (contexto, `bloco`, primitivas, barra de status) foram para `base.js`. A pele de desktop ou de celular não é uma pele: é o campo `formato` (`auto`, `celular`, `desktop`) em `email-leitura` e `email-caixa`; o `auto` escolhe desktop a partir de 1000 pt de largura (na escala da tela), e o desktop encolhe as medidas para 72 %, como uma janela a 1×. Desvios: a corrente é o campo novo `corrente` (da mais antiga para a mais recente, com `encaminhada`), além do `>` no corpo; a resposta cita a anterior com uma barra a mais por nível e a encaminhada não ganha recuo. Também entraram `estrela`, `impressao` (`data`, `titulo`, `url`, `pagina`, `conta`), `imagem` no anexo (miniatura), e na caixa `importante` e `total`. A pele `impresso` tem fundo transparente e só o tema claro (`soClaro`), para ir em `multiply` sobre o papel; por isso o logotipo impresso é contorno com o V na cor da marca (branco sumiria no `multiply` primitiva a primitiva). Sem URL, o rodapé inventa uma do Vila Mail com ids hexadecimais estáveis; a página vira "1/2" quando algo é cortado. O `email-impresso` antigo segue como está (a T10 o refaz mantendo id e campos); a versão com `tela` é o modelo novo `email-corrente-impressa` (lote `scripts/colecao/modelos/lote-t.js`, 10 camadas: papel, envelhecimento, dobras, tela, café, grampo e anotação), com a data de entrada do lote C12 para não esvaziar a prateleira de novidades. O `camadasDe` descartava os dados da camada `tela`; agora os normaliza. Ícones novos: menu, caixa de entrada, estrela cheia, lápis, alerta, quadrado, importante, arquivar, impressora, responder a todos. Folha: `telas-detalhe-email-*.png`.

### T7 — Celular além do chat  ✅  (Opus, visual; aguardando o olho do usuário)
Objetivo: telas do celular que são pistas.
Depende de: T3.
Como:
- `bloqueio`: papel de parede (foto da casa ou gradiente), relógio grande, data, pilha de notificações de apps fictícios (a última diz o que não devia), "14 chamadas perdidas" e bateria a 3 %;
- `chamadas`: registro com perdidas em vermelho, duração e número;
- `localizacao`: linha do tempo do dia com lugares e horários e um mapa procedural com o trajeto;
- `galeria`: grade de fotos com uma apagada ("Excluídos recentemente: 29 dias");
- `notas-app`: lista e nota aberta;
- `comprovante`: comprovante de transferência instantânea de banco fictício, com código, valor, data e chave mascarada.
Commit: `(feature) phone screens: lock screen, call log, location timeline, gallery, notes, receipt`
Nota: os seis tipos ficam em `src/domain/telas/celular.js`, com duas famílias novas em `peles.js`: `sistema` (o celular genérico, com azul de destaque, vermelho de perdida e amarelo das notas) e `banco` (a cor da marca sai do nome do banco, entre seis, por `corDoBanco`). O render ganhou degradê no rect (`gradiente: { cores, angulo }`), traço e tracejado no caminho, opacidade na imagem e sombra no texto; `sementeDe` e `sorteio` foram para `base.js`. 23 ícones novos (lanterna, setas de chamada, meios de transporte, teclado, info, chevrons, check, copiar, vídeo, pasta, nota nova, calendário, grade, escudo). Desvios: no **bloqueio**, as notificações seguem a ordem da lista, de cima para baixo, e `chamadasPerdidas` vira a primeira, do app Telefone; o app ganha um ícone pelo nome (Telefone, Mensagens, Tucano, Vila Mail, banco, Calendário…; o resto, a inicial); sem `papelDeParede`, um degradê de crepúsculo; o que não cabe aparece como bordas empilhadas sob a última e entra em `cortadas`. Nas **chamadas**, com nome, o `numero` vira o rótulo (celular, casa, trabalho); seções pela `data`; `vezes` entre parênteses. Na **localização**, o `modo` de um lugar é como se chegou a ele; o mapa é sorteado pela data e pelos nomes (não é geográfico); o trajeto anda em L pelas ruas, tracejado a pé, com marcadores numerados iguais aos da lista e o último lugar em vermelho; a coluna da esquerda traz chegada e saída, e a permanência e o deslocamento são calculados das horas. Na **galeria**, um `album` com "excluídos", "apagados" ou "lixeira" vira a lixeira: cada item mostra o prazo, contado a partir do número do `aviso` (30, se não houver) e decrescente, ou o da própria foto (`data: '3 dias'`); fora dela, `apagada` esmaece a foto e põe a lixeira e o prazo. Nas **notas**, `aberta` tem precedência no celular; a partir de 1000 pt de largura, lista e nota lado a lado, com a nota marcada na lista. No **comprovante**, `mascararChave` mascara a chave e os documentos (CPF, telefone, e-mail; CNPJ sai inteiro); sem `codigo`, um ID da transação estável é gerado dos dados; o estado é sempre "Concluída". Folha: `telas-detalhe-{bloqueio,bloqueio-foto,chamadas,localizacao,localizacao-escuro,galeria,galeria-excluidos,notas,notas-aberta,notas-tablet,comprovante}.png` e as células novas em `telas-peles.png`.

### T8 — Web, social e retrô  ✅  (Opus, visual; aguardando o olho do usuário)
Objetivo: o resto do repertório digital.
Depende de: T3.
Como:
- `noticia-web` (manchete, linha fina, foto, legenda, "Leia também", cookies, anúncio lateral, comentários);
- `post`, `perfil` e `comentarios` (Retrato e Mural);
- `forum` (tópico antigo com avatar, assinatura e "editado pela última vez");
- `busca` (resultados com o termo inquietante);
- `historico` (histórico do navegador às 3 da manhã);
- retrô:
  - `sms-retro` (tela monocromática verde de celular de teclas, fonte de pixels livre);
  - `pager`;
  - `irc` (canal com nicks e timestamps);
  - `terminal` (já existe como modelo e passa a ser camada `tela`, com cursor e cor de fósforo);
  - `janela-retro` (janela de sistema 90 genérica com erro, explorador de arquivos com arquivo corrompido);
  - `cctv` (quadro de câmera com data e hora queimadas, ruído, "CAM 03", baixa resolução, sobre uma foto da casa).
Commit: `(feature) web, social and retro screens`
Nota: três módulos novos em `src/domain/telas/`: `web.js` (notícia, busca, histórico, fórum), `social.js` (perfil e comentários; o post segue em `diagramar.js`) e `retro.js` (SMS, pager, IRC, terminal, janela e câmera). A notícia, a busca e o histórico têm moldura de navegador própria e dois formatos, como o e-mail: celular (status e endereço em pílula) e desktop (abas, barra de ferramentas e página a 72%), pelo campo novo `formato` ou pela largura (1000 pt). Sites fictícios: a cor da marca sai do nome (`corDaMarca`, clareada no tema escuro), o buscador é o "Farol", e os anúncios da notícia são cinco fictícios sorteados pela manchete. A busca põe o termo em negrito no trecho (`comTermo`, sem acento nem caixa). O fórum mostra a coluna do autor a partir de 900 pt e o cabeçalho empilhado abaixo disso; linhas com `>` viram citação ("Fulano escreveu:" vira rótulo); "Mensagens: N" sai da semente do autor. Perfil: Retrato com anel, números e grade três por linha; Mural com capa, abas e a aba Mídia aberta. O visor do SMS e do pager desenha ícones em pontos (`pontos`), com a grade de cristal líquido por cima; o pager reduz a fonte até a mensagem caber (piso de 36 pt). O terminal quebra na coluna e guarda os espaços (as colunas de um `dir` se alinham); fósforo com brilho, linhas de varredura, vinheta e reflexo. A janela retrô tem um sistema fictício ("Início" ou `sistema`) com selo de losango em quatro cores; no explorador, o primeiro arquivo corrompido vem selecionado e, com `mensagem`, um diálogo de erro abre por cima. A câmera lava a foto no render (`filtro`: cinza, tom, contraste, baixa resolução, ruído) e queima o texto com contorno. Render: fontes lógicas `tela-mono` (Share Tech Mono), `tela-pixel` (VT323), `tela-titulo` (Playfair Display) e `tela-serifa` (Libre Baskerville), carregadas só pelos tipos que as usam (`fontesDaTela`); degradê radial; padrões `linhas`, `lcd` e `ruido`; contorno no texto; filtro na imagem; 11 ícones novos. Correção que vale para todas as telas: o `medirCanvas` tinha valores padrão na assinatura, então `medir.length` era 2 e a diagramação nunca passava o peso; agora passa o peso e a fonte (o negrito é medido de verdade). Desvios do esquema: `formato` em `noticia-web`, `busca` e `historico`; `data` por entrada no histórico (vale para as seguintes); `verificado` e `link` no perfil, e `fotos` até 30. `lista-conversas` segue sem diagramação (fora desta ficha). Folha: `telas-detalhe-{noticia,noticia-desktop,noticia-desktop-escuro,busca,busca-desktop,historico,historico-desktop,forum,forum-celular,perfil-retrato,perfil-mural,comentarios,comentarios-retrato,sms-retro,pager,irc,irc-escuro,terminal,terminal-ambar,janela-erro,janela-aviso,janela-arquivos,cctv}.png` e as células novas em `telas-peles.png`.

### T9 — Editor e ponte das telas  ✅
Objetivo: editar mensagens no editor e criar telas pelo assistente.
Depende de: T1 a T3 (as demais entram conforme ficam prontas).
Ler: `properties-panel.js`, `fill-panel.js` (preencher campos).
Arquivos: criar `src/editor/tela-panel.js`; mudar `properties-panel.js`, `fill-panel.js`, `src/ponte.js`.
Como:
- Painel: lista de mensagens com arrastar para reordenar, alternar remetente, hora, estado, tipo e excluir; contato e grupo; pele e tema. Botão "Mais uma mensagem" herda a hora +2 min.
- Ponte: `atelie_tela_criar { nome, tipo, pele, tema, dados, aparelho?: 'celular-preto' | 'notebook' | … | null, efeitos?: ['tela-rachada', 'foto-de-tela'], textoUV?, ver? }` cria o documento já no tamanho certo. `atelie_documento_editar` ganha `telas: { '<rótulo>': dados }` (substitui os dados, com validação). `atelie_documento_ler` devolve os dados da tela.
Testes: a ponte com `ctx` falso cria e valida; dados inválidos dão um erro legível (qual mensagem e qual campo).
Pronto quando: "conversa de grupo da família às 2h da manhã, com um áudio de 0:47 que ninguém ouviu e a mãe apagando uma mensagem, no celular rachado" sai numa chamada.
Commit: `(feature) tela editor panel and assistant screen tool`
Nota: o que é puro ficou em `src/domain/telas/editar.js` (hora +2 min, remetentes, alternar, mover, trocar o tipo completando o que ele exige, roteiro da conversa, erro legível, `telasDoDocumento`, `tamanhoDaTela`, `acharAparelho`, `montarDocumentoDeTela`, `resumoDoEsquema`). O painel é `src/editor/tela-panel.js`: os controles usam `data-field="tela:…"`, então o painel de propriedades mantém o foco ao redesenhar e cada mudança é validada antes de gravar (o que não valida não grava e aparece numa faixa de erro). Para a conversa: contato (nome, visto, status, online), grupo (nome e membros por vírgula, as cores são mantidas pelo nome), digitando, não lidas e um cartão por mensagem (remetente, tipo, texto, hora, estado só no "eu", duração no áudio, dia, ⇄, ↑, ↓, ×, arrastar pela alça). "Mais uma mensagem" herda a hora +2 min e alterna o remetente (no grupo, roda pelos membros). Todos os tipos têm pele, tema, escala e os dados em JSON (aplicados ao sair do campo). No Preencher, a conversa vira um **roteiro** de texto (`02:04 Mãe: [áudio 0:47]`, `-- aviso`, `== Ontem ==`, `eu` para quem segura o celular); o que o roteiro não mostra (estado, resposta, foto, link) é mantido pela posição; as outras telas, JSON. Ponte: `atelie_tela_criar` (sem aparelho, a página é a tela no tamanho natural do tipo, com tipos largos como terminal e fórum; com aparelho, o aparelho no tamanho dele sobre a madeira da casa, girado até 7°, com 14 % de margem, a tela encaixada pela `encaixarTela` e a escala pela largura da janela, contra 720 pt no celular e 1600 pt quando a janela é larga). Desvios: o aparelho aceita o id, o id sem `casa-aparelho-` e apelidos (`celular`, `celular-preto`, `celular-branco`, `celular-rosa`, `celular-antigo`, `flip`, `monitor`, `crt`); entrou `fundo` (`mesa`, `nenhum` ou `#rrggbb`), `categoria` (padrão "Telas") e `tags`; a camada vira o campo "Tela". Os erros dizem a mensagem e o campo ("Mensagem 3, campo estado: …") e, na criação, trazem os campos do tipo (`resumoDoEsquema`), porque o orçamento de 80 caracteres por descrição não cabe o esquema. `atelie_documento_editar` aceita `telas` por rótulo do campo ou nome da camada; `atelie_documento_ler` devolve `telas: [{ rotulo, tipo, pele, tema, dados }]`. Teste do "pronto quando" em `tests/ponte.test.js` (grupo da família, áudio de 0:47, mensagem apagada, celular rachado numa chamada) e o painel em `tests/e2e/tela-panel.test.js`.

### T10 — Modelos da casa com telas  ✅  (Opus, visual; aguardando o olho do usuário)
Objetivo: substituir os modelos digitais atuais e acrescentar novos, todos com `tela`.
Depende de: T5 a T9.
Como: refaça `conversa-celular*`, `email-celular`, `email-impresso`, `postagem-rede-social`, `tela-computador-anos-90`, `tela-terminal`, `log-servidor` e `monitor-moderno-mesa` com `tela`, mantendo ids e rótulos de campo (documentos já criados continuam abrindo). Novos (cerca de 14): grupo da família, conversa apagada pela metade, tela de bloqueio, linha do tempo de localização, caixa de entrada vazada, corrente de e-mails encaminhada, notícia online, tópico de fórum, histórico do navegador, SMS de celular antigo, página de pager, IRC, quadro de CCTV e comprovante de transferência.
Commit: `(feature) house screen templates rebuilt on the tela layer`
Nota: para manter os rótulos, um campo de modelo pode apontar para **um trecho dos dados** da tela: `{ layerId, label, caminho }` (`src/domain/telas/campos.js`). O trecho é lido e escrito como texto, guiado pelo esquema do tipo: texto e hora como estão, listas de textos uma por linha (ou por vírgula em `para`, `cc`, `nicks`, `botoes`, `sugestoes`), a conversa como o roteiro da T9, SMS retrô, pager e IRC como `HH:MM Nome: texto` (linha sem nome continua com quem falou antes), números com milhar (`1.284`), imagens como `{ library }`. `validateHandout` confere o caminho; `fillFields` aceita a chave `layerId#caminho` e ignora o valor que não valida; `setField` só mexe no campo da camada inteira; a ponte lista esses campos como campos de texto (ou de imagem) e os preenche com erro legível ("Campo \"Mensagens\": Mensagem 1, campo hora: …"); o Preencher mostra um campo por trecho, com o erro embaixo e o texto digitado mantido. O roteiro saiu para `telas/roteiro.js` (o `handouts.js` o usa sem ciclo). Refeitos em `scripts/colecao/modelos/lote-t.js`, mesmos ids e rótulos: `conversa-celular` (Correio Azul escuro, print), `conversa-celular-claro` (Tucano no celular prata com capinha, na madeira), `conversa-celular-escuro` (Bolha no grafite, fundo escuro), `email-celular` (Vila Mail no celular coral, no couro), `email-impresso` (pele `impresso` em ofício com dobras, clipe, café e nota à mão), `postagem-rede-social` (Retrato), `tela-computador-anos-90` (explorador com PORAO.DAT corrompido e o erro), `tela-terminal` (fósforo verde), `log-servidor` (terminal branco com o alerta de monitoramento por cima, campo "Erro" em texto) e `monitor-moderno-mesa` (notícia desktop no monitor, com café, post-it e clipe). Novos (14): `grupo-familia` (celular coral rachado, áudio de 0:47, duas apagadas, post-it e polaroide), `conversa-apagada`, `tela-bloqueio` (no celular grafite sobre tecido), `linha-tempo-localizacao`, `caixa-entrada-vazada` (desktop com busca), `corrente-emails-encaminhada` (no notebook, na mesa), `noticia-online`, `topico-forum`, `historico-navegador`, `sms-celular-antigo` (no celular de teclas), `pagina-pager` (no pager), `canal-irc` (no monitor CRT, escala pela largura natural de 900), `quadro-cctv` e `comprovante-transferencia`; todos contam a mesma história de Vila Aurora (Solar dos Pinhais, B-12). Desvios: (1) **área segura no motor**: a tela ganhou `seguro: { topo, lados }` (pt), declarada pelos celulares modernos em `meta.tela.seguro` e repassada por `areaDaTela`/`encaixarTela` (`seguroEmPt`); a barra de status cresce até abaixo da ilha e a hora e os ícones recuam dos cantos (antes, o cabeçalho do app ficava sob a ilha e a hora era cortada pelo canto); vale também para a ponte (`atelie_tela_criar`); (2) as molduras `casa-interface-*` são opacas, então nelas a tela vai por cima; (3) a auditoria não cobra camadas nem envelhecimento de um **print de tela** (camada `tela` cobrindo a página, sem `multiply`); as cenas na mesa ganharam luz (`damp`) e objetos; (4) a `REFORMA` caiu de 39 para 36 (os 3 de Tecnologia saíram de `tecnologia.js`, que ficou vazio); (5) sem emojis nos dados (a fonte da tela não os tem). O manifesto tem 203 modelos.

---

## Frente N · Acervo novo

Regras de cada modelo, além das da etapa 16:
1. **Densidade:** cabeçalho, código, data, rubrica e ao menos **três camadas de "vida"** (dobra, mancha, carimbo, fita, anotação, marca-texto).
2. **Tipografia de época:** no mínimo duas famílias, e monoespaçada só onde a máquina de escrever faz sentido.
3. **A segunda mão:** pelo menos metade dos modelos de cada lote traz uma anotação de outra pessoa (R6) ou uma marca por trecho (R5).
4. **Suporte próprio:** pelo menos um terço é **objeto** (silhueta, suporte, moldura), não retângulo de papel.
5. **Variações:** limpo e mais uma receita (molhado, ensanguentado, queimado ou arquivo morto) onde fizer sentido.
6. **UV:** um modelo por lote, no mínimo, com segredo sob UV que **conversa** com o texto visível.
7. Textos de exemplo **específicos** (nomes, endereços, números, horários) e em português, no universo da casa.

### N0 — Auditoria de tempero  ⬜
Objetivo: medir o que as regras acima pedem e reprovar o que ficar ralo.
Arquivos: mudar `scripts/colecao/audit.js`; testes.
Como: por modelo, calcule camadas de vida, famílias de fonte, fração da página vazia (assar a 256 px e medir a variância local), presença de segunda mão, silhueta ou suporte, e mesclagens não normais. A auditoria imprime uma tabela por lote e **falha** os modelos novos (os da lista `N*`) abaixo do mínimo; os antigos só avisam.
Commit: `(test) spice audit for house templates`

### N1 — Elementos, papéis e fontes que faltam  ⬜  (Opus, visual)
Objetivo: o material dos lotes N2 a N7.
Como:
- **Papéis:**
  - recado telefônico rosa (bloco "Enquanto você esteve fora"), com 3 idades;
  - papelão ondulado com fita;
  - guardanapo de papel de bar;
  - reboco ou parede descascada;
  - papel vegetal;
  - papel de carta via aérea com borda listrada;
  - cartão de cartolina para ficha de biblioteca;
  - cartão perfurado;
  - papel de bula (fino, com transparência do verso);
  - papel térmico de cupom desbotado;
  - filme de raio-X (escuro, translúcido).
- **Elementos:**
  - capitulares iluminadas (6 letras-tipo com ornamento);
  - vinhetas e gravuras em traço (barco, anjo, crânio, farol, mão apontando);
  - selo pendente com fita;
  - flor prensada;
  - selos postais fictícios (6, de épocas);
  - carimbos postais circulares com data;
  - ex-libris;
  - lombadas (couro, tecido, brochura);
  - etiqueta de bagagem;
  - pulseira de hospital;
  - fita perfurada de telex;
  - furador de bilhete;
  - grampo e marcas de grampo arrancado;
  - círculo de copo;
  - batom no papel;
  - queimadura de cigarro;
  - dobra de orelha;
  - adesivo de evidência numerado;
  - régua forense em L;
  - marcador "X" de lápis-cera para folha de contato;
  - figurinhas e emojis originais para T5.
- **Fontes** (OFL), se faltarem: uma sans de interface, uma de pixels, uma letra de forma infantil, uma de marcador grosso, uma de pulp dos anos 30 e uma de cardápio art déco.

Registre tudo no `LICENCAS.md` como sempre. Orçamento: `public/colecao/` em até 60 MB; se não couber, pare e pergunte.
Commit: um por grupo (papéis, elementos, fontes).

### N2 — Lote "Objetos com história" (14)  ⬜
- capa de revista pulp dos anos 30 (ilustração em campo, preço, chamada);
- sumário de revista com conto circulado;
- lombada de livro (couro gasto, título em dourado);
- folha de rosto com ex-libris e dedicatória à mão;
- rótulo de frasco de botica sobre a silhueta do frasco de vidro;
- recado em papelão com pincel atômico (ameaça);
- recado telefônico rosa preenchido à pressa;
- cartão de estúdio fotográfico (verso de *carte de visite*) com carimbo;
- cardápio de banquete dobrável de 1910;
- placa de latão gravada;
- inscrição riscada na parede;
- etiqueta de bagagem de navio;
- pulseira de hospital;
- ficha de empréstimo de biblioteca com carimbos de datas (o último nome é a pista).

### N3 — Lote "Imprensa e papelada densa" (13)  ⬜
- página de palavras cruzadas de jornal (as respostas formam a pista; o gerador monta a grade por código);
- lista de chamada escolar com um nome circulado;
- página de lista telefônica com um número sublinhado;
- registro de hóspedes de hotel;
- folha de ponto perfurada;
- formulário de registro de arma de fogo (denso, fictício);
- ficha de pessoal militar;
- odontograma (identificação de corpo);
- bula de remédio dobrada, com letra miúda;
- horário de trens com um horário circulado;
- página de anuário de clube;
- santinho de falecimento (lembrança de missa de sétimo dia);
- jornal de bairro com classificado codificado.

### N4 — Lote "Brasil cartorial e financeiro" (12)  ⬜
- boleto bancário fictício;
- nota fiscal de venda ao consumidor;
- comprovante de depósito térmico;
- orçamento de oficina;
- apólice de seguro;
- solicitação de encerramento de conta;
- intimação judicial;
- notificação de despejo;
- multa de trânsito;
- cartão postal brasileiro com selo e carimbo;
- envelope via aérea de órgão público;
- carta de repartição com brasão fictício.

Todos usam as instituições do universo e os carimbos `br-*`.

### N5 — Lote "Antigos e medievais" (12)  ⬜
- carta régia com selo pendente;
- pergaminho com capitular iluminada e margem com drolerias;
- quadrifólio astrológico;
- carta com flor prensada;
- página de livro de horas;
- mapa de cidade gravado (com foto de mapa da casa e anotações);
- bula papal fictícia;
- livro-razão de mercador;
- salvo-conduto;
- carta cifrada com grade de Cardano (a grade é um segundo documento com recortes);
- página de herbário;
- iluminura de bestiário.

### N6 — Lote "Livros abertos e estudo" (10)  ⬜
Páginas duplas como as do bundle 88:
- livro de estudo com marca-texto, post-it e polaroide presa;
- manual técnico com diagrama;
- livro de capa azul com gravura e rabiscos de constelação;
- livro proibido com página arrancada;
- caderno de laboratório quadriculado com cálculos;
- Bíblia de família com árvore genealógica;
- livro de contabilidade;
- partitura com notas cifradas;
- dicionário com palavra marcada;
- livro infantil com desenho a lápis por cima.

### N7 — Lote "Evidência e laboratório" (12)  ⬜
- folha de contato fotográfica com X de lápis-cera;
- radiografia;
- eletrocardiograma em tira;
- relatório de laboratório de química;
- etiqueta de evidência numerada sobre foto;
- croqui de cena de crime;
- decalque de bloco de notas (texto revelado a lápis);
- carta de tarô com anotação no verso;
- bilhete de loteria com números marcados;
- comanda de bar;
- recibo de táxi;
- ingresso de circo.

### N8 — Conjuntos que contam uma história (4)  ⬜
Quatro conjuntos novos (formato `CONJUNTOS` em `modelos/conjuntos.js`), cada um com 5 a 7 documentos de suportes diferentes **sobre o mesmo caso**, misturando papel e tela. Servem de exemplo para o assistente e para o guia:
- o desaparecimento no camping (conversa de grupo, cartaz, recado telefônico, mapa de trilha, notícia online);
- a botica de 1890 (frasco, receita, livro-razão, carta, obituário);
- o farol (planta, diário do faroleiro, telegrama, recorte, carta náutica);
- o servidor que não devia existir (e-mail vazado, log, crachá, CCTV, bilhete no monitor).

---

## Frente G · Guia do ofício (assistente)

Os arquivos do guia e do catálogo vivem no **Atlas** (`Atlas/docs/assistente/guia/`, `Atlas/scripts/ponte/catalogo-base.json`, `mcp.ts`). O commit vai para o repositório do Atlas, com o estilo dele.

### G1 — Ofício de handout (primeira versão)  ✅
Objetivo: o assistente para de fazer documentos genéricos já com o que existe hoje.
Depende de: D1.
Arquivos: criar `Atlas/docs/assistente/guia/oficio-de-documentos.md` (`> resumo:`); mudar `documentos-fichas-trilha.md` (apontar para ela) e `nucleo.md` (incluir na lista de seções).
Conteúdo, curto e prático:
1. **Uma pista, muito contexto.** O documento existe no mundo por um motivo (quem escreveu, para quem, quando, por que foi guardado ou perdido). Escreva isso antes de escolher o modelo.
2. **Específico vence genérico:** nomes completos, endereços, números de protocolo, horários quebrados (03:17, não 03:00), valores em moeda da época, erros de grafia de quem escreve à pressa, abreviações de repartição. Proibido lorem, "[nome]" e "Documento confidencial" como título.
3. **Voz de época e de pessoa:** telegrama com STOP, ofício com "Vimos por meio desta", bilhete com frase cortada, adolescente sem pontuação, médico com letra de receita.
4. **Ruído que esconde o sinal:** a pista mora no meio de texto plausível. Dê ao mestre o trecho exato onde ela está.
5. **Varie o suporte:** numa leva de 4 ou mais documentos, no máximo 2 do mesmo tipo de papel ou modelo. Misture papel, objeto e tela.
6. **Procure nas duas origens:** liste com `origem: 'expansao'` também, e prefira o que tiver descrição mais próxima da cena.
7. **Segredo sob UV** responde ou contradiz o texto visível; não repete o texto.
8. Uma tabela "**cena → suportes que funcionam**" (investigação policial, horror cósmico, fantasia medieval, terror moderno, conspiração corporativa), com 5 ou 6 sugestões cada.
9. **Antes de entregar,** confira: tem nome, data e lugar? Tem algo que o jogador vai querer reler? Parece com o último documento que você fez? Se sim, troque o suporte.
Pronto quando: o `plataforma_guia` lista a seção, e um teste do Atlas que lê o guia (`ponte-presets.test.ts` ou o equivalente que valida o guia) passa.
Commit (Atlas): `(docs) assistant guide on crafting handouts`
Nota: a seção também entrou em `LEIAME.md` e `instrucoes.md` do assistente. `npm test` do Atlas tem 2 falhas de mapas de exemplo (Fase 10), alheias a esta ficha; o `nucleo.md` ficou com 5,2 KB (limite 6 KB).

### G2 — Ferramentas e descrições atualizadas  ⬜
Objetivo: o catálogo e o guia descrevem as ferramentas novas (D, R, T) com exemplos.
Depende de: o fim de R e T.
Arquivos: `Atlas/docs/assistente/guia/ferramentas-atelie.md`, `oficio-de-documentos.md` (acrescentar "como usar acabamento, elementos, segunda mão, marcas e telas", com 3 receitas completas de chamada), `catalogo-base.json`, `mcp.ts` (as descrições curtas no mesmo estilo enxuto, sem estourar o limite do catálogo).
Como:
- As descrições curtas dizem **quando** usar ("Use depois de criar para dar vida: papel, envelhecimento, silhueta").
- O guia ensina a ordem **criar → acabar → acrescentar camadas → anotar → ver → ajustar**.
- Exemplo de chamada `atelie_tela_criar` com 12 mensagens de tipos variados.
Commit (Atlas): `(docs) assistant catalog and guide for finishing, marks and screens`

---

## Validação do conjunto

1. **Teste do pedido real:** numa sessão nova do assistente, peça "5 pistas para uma investigação sobre o desaparecimento de uma estudante em Vila Aurora em 1987" e "4 pistas para um culto em 1923". Faça a folha de contato das 9 e compare com as primeiras do usuário. O esperado: suportes diferentes, ao menos 2 do AC, ao menos 1 tela, todos com segunda mão ou marcas, e nenhum par parecido.
2. `npm test` verde em cada ficha; `npm run test:e2e` nas fichas que mexem no editor (R5, T9).
3. `tests/privacy.test.js` continua passando (nada do AC fora de `data-private/`).
4. Fim de cada frente: `npm --prefix Mesa run desktop:prep`.
5. **Paradas para o usuário:** T3 (peles), N1 (material novo) e o fim de cada lote N (folha de contato).

## Riscos

- **D2 demora e pode falhar em PSDs exóticos.** É retomável, e as falhas ficam listadas. Se mais de 10 % falharem, pare e reporte antes de D3.
- **Medida de texto no worker de assado (T3):** o `OffscreenCanvas` mede no worker; confira que as fontes da tela estão carregadas no worker antes de assar (o mesmo cuidado das fontes da etapa 14).
- **Peles parecidas demais com marcas reais:** na revisão da T3, se algo lembrar o produto real pela identidade (logo, nome, ícone), refaça.
- **Catálogo da ponte:** mais 6 ferramentas no catálogo. Siga o esquema de dois níveis (ferramentas sob demanda) do `ponte-mcp.md`; só `atelie_modelos_listar`, `atelie_documento_criar` e `atelie_documento_ver` ficam carregadas por padrão.

## Limites e pendências

(Preencher ao fechar cada ficha.)

- **R4:** ~~o lugar (`onde`) não sabe onde está o texto do modelo~~ **resolvido depois da R5**: `posicionar` recebe obstáculos (as linhas diagramadas de cada texto, as peças que o modelo já traz, menos as manchas, e as postas na mesma chamada) e procura, perto do lugar pedido, a posição que não os cobre (grade grossa e depois fina). Também ganhou `livre` (o vazio da página, dentro das margens) e `perto:<trecho>`. `sobreTexto: true` volta ao comportamento antigo. A ponte mede com o canvas do navegador; sem ele, uma aproximação pela largura média da letra. Fica: as cantoneiras giram a peça da casa (canto superior esquerdo), então a sombra delas gira junto.
- **R5:** círculo e caixa sobre um trecho de várias linhas envolvem a união das linhas (pegam palavras vizinhas nas pontas). Os traços não usam a ponta texturizada do pincel.
- **R6:** não há "entre linhas" como lugar próprio (o `perto:` acha o vão entre linhas quando ele cabe). A seta é reta-curva e atravessa o texto que estiver no caminho, sem desviar. As anotações não entram na variação por instância (R2) nem são editáveis como grupo no painel: texto e seta são camadas soltas, ligadas só pelo `meta`.
- **T1:** ~~a camada `tela` ainda não aparece no render, nas miniaturas~~ (resolvido na T3); falta o painel de propriedades (T9). Os limites são por lista (80 mensagens, 120 linhas de terminal ou IRC, 60 itens nas demais), sem teto de texto somado na tela.
- **T4:** o moiré, o reflexo e o dedo cobrem a caixa inteira do efeito, não só a tela; para fotografar só o aparelho, a caixa do efeito precisa ser menor. Durante o arraste de uma camada abaixo de uma `foto-de-tela`, o palco redesenha tudo (sem cache de cima), como já faz com os cortes. ~~O celular de teclas e o pager ainda mostram a tela comum~~ (resolvido na T8).
- **T5:** a foto é sempre 4:3 (a diagramação não conhece a proporção da imagem, que só o render carrega). Não há barra "N mensagens não lidas" no meio da conversa (o `naoLidas` é só o contador da barra). A onda do áudio não mostra a parte já ouvida.
- **T6:** a caixa de entrada na pele `impresso` usa a lista do celular, sem cabeçalho nem rodapé de impressão. O rótulo da caixa é texto livre e sempre cinza (sem cor por rótulo). A lateral do desktop mostra as pastas que couberem, sem rolagem nem "Mais". A corrente impressa sai como uma só mensagem com as anteriores citadas, não como "N mensagens" em blocos separados.
- **T7:** os cartões do bloqueio são translúcidos, sem desfoque do fundo. O mapa da linha do tempo não posiciona endereços reais, e lugares demais apertam os marcadores na horizontal. O prazo da lixeira é contado pela ordem, não por datas de exclusão. A nota não tem lista de tarefas nem formatação (negrito, títulos). O comprovante não tem estado de agendado, em análise ou falha. As barras de status dessas telas mostram a bateria cheia, menos a do bloqueio.
- **T8:** `lista-conversas` não é diagramada. Um item que não cabe inteiro some (a notícia, a busca e os comentários não mostram meio resultado no pé; só a foto da notícia e a grade de fotos aparecem cortadas pela borda). O IRC não alinha os nicks numa coluna fixa (cada linha recua até o fim do seu nick) e as cores mIRC no texto não existem. O terminal não tem cores ANSI nem texto invertido além do título. O SMS retrô mostra só mensagens inteiras (a de cima não aparece pela metade). O fórum não tem paginação real (sempre "Página 1 de N") nem BBCode além de `>`. A câmera não tem timestamp piscando nem distorção de lente. Os ícones da área de trabalho da janela retrô são fixos (Meu computador e Lixeira).
- **T9:** o painel estruturado é só da conversa; os outros 22 tipos são editados pelo JSON (no painel e no Preencher). Foto, figurinha, resposta citada, link e avatar só pelo JSON (o cartão não tem seletor de imagem). O guia `ferramentas-atelie` (no Atlas) ainda não descreve `atelie_tela_criar` nem os campos por tipo: fica para a G2; até lá, o erro da criação lista os campos. O roteiro do Preencher não mostra encaminhada, editada e a resposta citada (são mantidas pela posição, e se perdem quando a mensagem muda de lugar ou de remetente).
- **T10:** os campos por trecho cobrem um item de lista pelo índice (`notificacoes[0].texto`, `lugares[3].nome`); listas de objetos fora das conversas (notificações, lugares, e-mails, posts) só pelo JSON da tela. A área segura só existe nos celulares modernos da casa (o celular antigo de interface não declara entalhe). A sombra sob o aparelho é a do próprio SVG. Prévia de `cadeia-custodia` e `cracha-acesso` muda a cada geração (ruído do render), sem mudança no modelo.
- **T3:** o desenho só existe para conversa, e-mail (leitura) e post; Fórum Aurora e Navegador têm só paleta. A figurinha é a imagem inteira, sem recorte do fundo. A medida do negrito vem do canvas, mas os testes seguem com a aproximação.
