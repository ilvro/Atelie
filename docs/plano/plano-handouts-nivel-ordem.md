# Plano: Handouts no Nível de Ordem Paranormal (Editor + MCP)

> **Princípio central:** elevar a qualidade visual do Ateliê ao padrão de handouts editoriais/investigativos de alto nível (referências de Ordem Paranormal) **mantendo o editor fácil e direto de usar** e tornando a criação via **MCP com IA** rica, visualmente conferida, iterável e capaz de gerar ilustrações sob medida.

---

## 1. Diagnóstico (por que os handouts atuais parecem básicos)

Análise feita sobre os documentos `D1 · O Contrato da Sociedade`, `D2 · O Mapa de Yusuf`, `D3 · A Tábua do Sol Negro`, `D11`, `D15`, o log `Atlas/.ponte/uso.json` e o código de `Atelie` e `Atlas`:

1. **Conector MCP (`Atlas/scripts/ponte/mcp.ts` + `Atelie/src/ponte.js`)**
   - **Sem deleção:** não existia `atelie_documento_remover` (o assistente precisava renomear rascunhos para `APAGAR · rascunho`).
   - **Visão bloqueada por bug:** `ehLeitura()` em `mcp.ts` checava `_ver_mapa` mas não `_ver`, fazendo `atelie_documento_ver` cair em `plataforma_executar_destrutiva`. O assistente criou quase tudo às cegas (ex.: deixou um mapa de Londres no D2 e uma bússola genérica no D3).
   - **Sem controle granular de camadas:** impossível listar, ajustar posição/rotação/opacidade/blend ou remover uma peça específica após inspecionar.
   - **Sem canal de arte sob medida:** o assistente só podia escolher SVGs/fotos fixos da biblioteca ou um arquivo já pronto no disco.

2. **Instruções e Guias (`Atlas/docs/assistente/guia/`)**
   - `ferramentas-atelie.md` só documentava 6 ferramentas antigas, omitindo 7 ferramentas já existentes (`compor`, `acabar`, `camadas_acrescentar`, `texto_marcar`, `ver`, `elementos_listar`, `tela_criar`).
   - `oficio-de-documentos.md` cobria apenas escrita de texto, sem direção de arte, sem exigir conferência visual com `atelie_documento_ver` e sem coibir repetição de layout ou placeholders incoerentes.

3. **Motor e Acervo Visual (`Atelie/src/` + `Atelie/public/colecao/`)**
   - **Papéis suaves demais:** os papéis gerados da casa tinham textura lisa demais, com `crumple`/`fold` sutis e sem o contraste físico de papel real amassado/envelhecido.
   - **Tinta desconectada do papel:** `compor.js` criava textos em `blend: 'normal'` e desgaste baixo (`0.10–0.20`), com aparência digital "colada por cima"; manchas de sangue e lacres vetoriais tinham aspecto chapado/clipart.
   - **Composição rígida:** `compor.js` só empilhava blocos em coluna vertical única (cara de formulário/Word), sem página dupla de diário/livro, 2 colunas, canvas de colagem livre, molduras integradas, marca-d'água, texto rico inline ou frente e verso via MCP.
   - **Fusão de ilustrações:** imagens importadas ficavam como retângulos opacos em vez de fundir o traço diretamente nas fibras do papel (`tinta-no-papel`).

---

## 2. Decisões Aprovadas

- **Facilidade de uso na UI + força no MCP:** novas receitas de acabamento, papéis orgânicos, modo "Tinta no papel" (fusão de ilustrações removendo fundo claro), molduras e melhorias de renderização funcionam **tanto no editor do Ateliê quanto via MCP**.
- **Deleção sincronizada com a Mesa:** ao apagar um documento (`atelie_documento_remover` ou remoção pelo editor), a entidade `pista` correspondente na campanha ativa da Mesa (quando `criadaPor === 'atelie'`) também é apagada automaticamente, limpando suas ligações.
- **Arte figurativa sob medida via MCP:** incluir suporte a **desenho vetorial (SVG sanitizado) + traços de pincel** no Ateliê **e** uma ferramenta no conector MCP do Atlas (`atelie_ilustracao_gerar`) que usa API de imagem configurável via `.env` (Gemini/Imagen), salva no disco/upload do Ateliê, aplica fusão "tinta no papel" e permite **recriar/substituir** a arte de qualquer campo ou camada se o resultado não ficar bom.

---

## 3. Fases de Implementação

### Fase 1 — Conector MCP, Deleção Sincronizada, Camadas e Guias (`Atlas` + `Atelie`)
- **1.1** Corrigir `ehLeitura()` em `Atlas/scripts/ponte/mcp.ts` (`_ver`) e declarar `anotacoes: { leitura: true }` nas ferramentas de leitura em `Atelie/src/ponte.js`.
- **1.2** Implementar `removerPista(id)` em `Atelie/src/mesa.js` (remove a entidade `pista` da campanha ativa quando `criadaPor === 'atelie'`, ou limpa a ref quando pertence a outro app) e expor `atelie_documento_remover { id }` em `Atelie/src/ponte.js` (remove handout, fecha aba aberta, desvincula verso se houver e apaga a pista na Mesa). Integrar também à remoção no editor (`Atelie/src/editor/editor.js`).
- **1.3** Expor controle granular de camadas em `Atelie/src/ponte.js`:
  - `atelie_camadas_listar { id }` (leitura);
  - `atelie_camadas_editar { id, alteracoes }` (reposiciona, redimensiona, gira, muda opacidade, blend, visibilidade ou ordem);
  - `atelie_camadas_remover { id, layerIds }`.
- **1.4** Reescrever `Atlas/docs/assistente/guia/ferramentas-atelie.md`, atualizar `oficio-de-documentos.md`, `documentos-fichas-trilha.md` e `Atlas/scripts/ponte/catalogo-base.json` com todas as ferramentas, fluxo visual obrigatório (`ver: true` / `atelie_documento_ver` → criticar → corrigir), receitas de direção de arte e proibição de placeholders incoerentes.

### Fase 2 — Motor de Materialidade, Papéis Orgânicos e Tinta Fundida (`Atelie`)
- **2.1** Enriquecer `Atelie/src/render/handout-effects.js`:
  - `crumple` com micro-relevo de papel amassado (luz + sombra direcional) e contraste orgânico;
  - `fold` com linha de desgaste claro no vinco + sombra de dobra realista;
  - `blood` com manchas orgânicas de borda, escorridos irregulares e spray fino em arco;
  - `paper-grain` / fibras orgânicas e manchas de tinta/umidade com borda seca (`stain` / `damp`).
- **2.2** Melhorar `Atelie/src/render/handout-text.js` e `compor.js`:
  - `blend: 'multiply'` e `opacity: 0.90–0.96` por padrão para textos escuros gerados em `compor.js`;
  - variação orgânica espacial de tinta (falha contínua de pena/fita, não apenas jitter isolado por caractere) e leve ondulação de linha de base em `handwriting`.
- **2.3** Novas receitas em `Atelie/src/domain/acabamento/receitas.js` (disponíveis no editor **e** no MCP):
  - `pergaminho-secular`, `caderno-campo`, `manchado-tinta`, `sangue-borda`, além de refinar `usado`, `antigo`, `ensanguentado` e `destruido`.
- **2.4** Aprimorar assets-chave da coleção da casa (`scripts/colecao/` + `public/colecao/`):
  - textura de fibras/manchas orgânicas nos papéis `pergaminho`, `oficio-creme`, `kraft`, `caderno`, `carta-pautada`, `papel-jornal`;
  - lacres de cera com gradiente/relevo realista em vez de círculos planos.
- **2.5** Expor na UI do editor do Ateliê (painel de acabamento / receitas rápidas) os novos presets de envelhecimento de 1 clique para uso fácil pelo mestre.

### Fase 3 — Composição Editorial Rica e Ergonomia de Editor (`Atelie`)
- **3.1** Evoluir `Atelie/src/domain/acabamento/compor.js` e `ponte.js`:
  - **Modo `pagina-dupla`** (livro/diário aberto com vinco e sombra de lombada central, blocos `esquerda` e `direita`);
  - **Bloco `lado-a-lado`** (2 colunas flexíveis com proporções ajustáveis: texto + ilustração/diagrama/tabela);
  - **Modo `livre` / colagem (`itens` com posição normalizada `x, y, largura`, `rotacao`, `presa`, `moldura` e `setas` ligando itens)**;
  - **Moldura de página (`moldura`)** integrada com ajuste automático de margens internas;
  - **Marca-d'água (`marcaDagua`)** centralizada atrás do texto (`multiply`, baixa opacidade);
  - **Texto rico inline** (`**negrito**`, `==marca-texto==`, `((circulo))`, `__sublinhado__`, `~~riscado~~`, `{vermelho:texto}` / `{azul:texto}` / `{sepia:texto}`) convertido automaticamente em estilos e `marks`;
  - **Tabelas aprimoradas** (`zebrada: true`, alinhamento exato das linhas horizontais, suporte a `colunas` sem cortar texto);
  - **Bloco `assinaturas`** (grade de 2 a 6 signatários com linha, nome, cargo/valor e estilo manuscrito/vazio para assinar em mesa);
  - **Bloco `titulo-circulado`** (título manuscrito com círculo/sublinhado à mão);
  - **Frente e verso via MCP** (`atelie_documento_verso` ou campo `verso` no `compor`/`criar`).
- **3.2** Facilitar na UI do editor do Ateliê:
  - controle de um clique **"Tinta no papel"** nas propriedades de camadas de imagem (remove fundo claro / aplica `multiply` + contraste para fundir esboços/mapas direto no pergaminho);
  - atalhos/presets de moldura e acabamento acessíveis sem precisar montar camadas manualmente.

### Fase 4 — Desenho Vetorial (SVG/Pincel) + Arte Figurativa Sob Medida via MCP (`Atelie` + `Atlas`)
- **4.1** **Modo "Tinta no papel" no renderizador (`Atelie/src/domain/handouts.js` + `src/render/handout-render.js` + `src/domain/handout-pixels.js`):**
  - nova propriedade opcional `image.filter.removeLightBg` (ou `inkOnPaper: true`) que converte fundo branco/claro em transparência suave por luminância e combina com `blend: 'multiply'`, fazendo desenhos a bico de pena, diagramas e mapas se fundirem perfeitamente ao papel.
- **4.2** **SVG sanitizado e traços de pincel no Ateliê (`Atelie/src/domain/acabamento/desenho.js` + `ponte.js`):**
  - `atelie_desenho_acrescentar { id, tipo: 'svg' | 'tracos', ... }` e bloco `desenho` em `atelie_documento_compor`:
    - `svg`: sanitizador estrito (remove `<script>`, `<foreignObject>`, handlers `on*`, URLs externas), renderiza para imagem/upload com estilo `tinta` (`multiply` + `removeLightBg` + tint opcional) ou `limpo`;
    - `tracos`: gera camadas `shape: path` com pontas `pen`, `pencil`, `chalk`, `drybrush` em coordenadas normalizadas `0..1` (ou ancoradas em `perto:<trecho>` / `sobre:<campo>`) para setas, círculos sobre mapas, marcas de contagem e rabiscos.
- **4.3** **Geração e recriação de arte figurativa no conector MCP (`Atlas/scripts/ponte/arte.ts` + `mcp.ts`):**
  - Ferramenta `atelie_ilustracao_gerar`:
    - parâmetros: `id` (documento), `alvo` (`campo` de imagem existente, `layerId` existente para **recriar/substituir**, ou `novaCamada` com `onde`, `tamanho`, `rotacao`, `presa`, `moldura`), `prompt`, `estilo` (`bico-de-pena`, `mapa-pergaminho`, `diagrama-tecnico`, `gravura-antiga`, `foto-antiga`, `rabisco-lapis`, `aquarela-gasta`), `proporcao` (`1:1`, `4:3`, `3:4`, `16:9`, `9:16`), `tintaNoPapel` (padrão `true` para estilos de desenho), `ver` (devolve a imagem atualizada do documento para o assistente conferir e recriar se necessário);
    - lê chave de API de imagem do ambiente (`GEMINI_API_KEY` / `.env` local, nunca commitada; modelo configurável via `ATELIE_IMAGE_MODEL`, padrão Gemini/Imagen), gera a imagem, salva em cache/arquivo local e envia ao Ateliê via `atelie_imagem_receber` (ou `atelie_camada_imagem_inserir`) já configurando `removeLightBg` + `multiply` quando `tintaNoPapel: true`;
    - se a chave não estiver configurada, retorna mensagem clara orientando como configurar `.env` e sugerindo `atelie_desenho_acrescentar` (SVG/traços) como fallback imediato.
  - Evoluir `atelie_imagem_definir` para aceitar também `tintaNoPapel` e `layerId` (substituição/recriação de qualquer camada de imagem).

### Fase 5 — Testes, Validação e Atualização do Desktop (`Atelie` + `Atlas` + `Mesa`)
- Rodar `npm test` em `Atelie` e `npm run typecheck && npm test` em `Atlas` (com testes unitários cobrindo todas as novas ferramentas, sanitização SVG, deleção sincronizada, `ehLeitura`, `removeLightBg`, novos blocos de `compor.js`, novas receitas e `atelie_ilustracao_gerar` com mock HTTP).
- Atualizar `Atelie/progress.md` com o resumo das entregas e validações.
- Atualizar `Atlas/scripts/ponte/catalogo-base.json` e os guias finais.
- Rodar `npm --prefix /home/ilvro/Documents/Projects/Mesa run desktop:prep` para atualizar o app desktop com todos os builds mais recentes.
