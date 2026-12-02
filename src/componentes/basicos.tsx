/** Primitivas visuais do sistema Aegea.
 *
 *  Tudo aqui lê dos tokens de `index.css`. Nenhum componente de contexto
 *  escreve hex diretamente — cor nova entra no token, não na tela.
 */

import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, ReactNode, RefObject } from 'react';

import { BaixarPng } from '@/componentes/BaixarPng';

/* -- ajuda ---------------------------------------------------------------- */

/** O "?" que explica um campo quando o rótulo sozinho não basta.
 *
 *  USE POUCO. Um "?" em todo campo vira ruído e ninguém mais o lê; ele existe
 *  para o campo que pode confundir (um valor que vem pronto, uma regra que não
 *  está no rótulo). O que cabe numa linha curta continua sendo `dica`.
 *
 *  É um `span` focável, e NÃO um `button`, de propósito: dentro do `<label>` de
 *  `Campo`, um `button` seria o primeiro controle do rótulo e roubaria o campo
 *  ao qual o rótulo pertence. O clique também não pode chegar ao `<label>`,
 *  senão abrir a ajuda abriria (ou focaria) o campo ao lado.
 *
 *  Aparece enquanto o mouse está por cima e some quando ele sai. Quem navega
 *  pelo teclado também vê o texto enquanto o "?" está em foco.
 */
export function Ajuda({ texto }: { texto: string }) {
  const id = useId();
  const [visivel, definirVisivel] = useState(false);

  return (
    <span style={{ position: 'relative', display: 'inline-flex', marginLeft: 6, verticalAlign: 'middle' }}>
      <span
        role="img"
        tabIndex={0}
        aria-label="Ajuda"
        aria-describedby={visivel ? id : undefined}
        onMouseEnter={() => definirVisivel(true)}
        onMouseLeave={() => definirVisivel(false)}
        onFocus={() => definirVisivel(true)}
        onBlur={() => definirVisivel(false)}
        onClick={(evento) => {
          // NÃO DEIXA O CLIQUE CHEGAR NO `<label>` que envolve o campo.
          evento.preventDefault();
          evento.stopPropagation();
        }}
        onKeyDown={(evento) => {
          if (evento.key === 'Escape') definirVisivel(false);
        }}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 16,
          height: 16,
          borderRadius: '50%',
          border: '1px solid var(--borda-input)',
          background: visivel ? 'var(--bg-trilho)' : 'var(--branco)',
          color: 'var(--cinza-3)',
          fontSize: 11,
          fontWeight: 700,
          lineHeight: 1,
          cursor: 'help',
          userSelect: 'none',
        }}
      >
        ?
      </span>
      {visivel ? (
        <span
          id={id}
          role="tooltip"
          style={{
            position: 'absolute',
            zIndex: 40,
            top: 'calc(100% + 6px)',
            left: -6,
            width: 260,
            maxWidth: '70vw',
            padding: '9px 11px',
            background: 'var(--branco)',
            border: '1px solid var(--borda)',
            borderRadius: 'var(--r-card-int)',
            boxShadow: 'var(--sh-tooltip)',
            color: 'var(--cinza-3)',
            fontSize: 12,
            fontWeight: 400,
            lineHeight: 1.45,
            textAlign: 'left',
            whiteSpace: 'normal',
            // O BALÃO É TEXTO CORRIDO, onde quer que o "?" more. Dentro de um
            // `.kicker` (rótulo em caixa alta, como nos cartões da Jornada) ele
            // herdava a caixa alta e o espaçamento das letras, e um parágrafo
            // inteiro em maiúsculas se lê como grito.
            textTransform: 'none',
            letterSpacing: 'normal',
          }}
        >
          {texto}
        </span>
      ) : null}
    </span>
  );
}

/* -- superfícies ---------------------------------------------------------- */

export function Cartao({
  children,
  estilo,
  aoClicar,
  destaque,
  titulo,
}: {
  children: ReactNode;
  estilo?: CSSProperties;
  aoClicar?: () => void;
  destaque?: boolean;
  titulo?: string;
}) {
  const clicavel = Boolean(aoClicar);
  return (
    <div
      role={clicavel ? 'button' : undefined}
      tabIndex={clicavel ? 0 : undefined}
      title={titulo}
      onClick={aoClicar}
      onKeyDown={(evento) => {
        if (!aoClicar) return;
        if (evento.key === 'Enter' || evento.key === ' ') {
          evento.preventDefault();
          aoClicar();
        }
      }}
      className={clicavel ? 'cartao cartao--clicavel' : 'cartao'}
      style={{
        background: 'var(--branco)',
        border: `1px solid ${destaque ? 'var(--azul-mar)' : 'var(--borda)'}`,
        borderRadius: 'var(--r-card)',
        padding: 20,
        transition: 'border-color .12s, box-shadow .12s',
        cursor: clicavel ? 'pointer' : undefined,
        ...estilo,
      }}
    >
      {children}
    </div>
  );
}

export function Secao({
  titulo,
  subtitulo,
  ajuda,
  acao,
  children,
  estilo,
  estiloDoTitulo,
  nivelDoTitulo = 2,
  semPng = false,
  recolhivel = false,
  comecaAberta = true,
}: {
  titulo: string;
  subtitulo?: string;
  /** Um "?" ao lado do título, para a seção cuja finalidade não é óbvia. */
  ajuda?: string;
  acao?: ReactNode;
  children: ReactNode;
  estilo?: CSSProperties;
  /** Ajuste pontual do título, por cima do padrão da marca abaixo — para o
   *  raro caso em que uma tela precisa de algo diferente do resto do produto. */
  estiloDoTitulo?: CSSProperties;
  /** `1` quando esta seção é o título DA TELA. Leitor de tela navega por
   *  cabeçalho, e uma tela cujo maior título é `h2` parece um pedaço de outra
   *  página. */
  nivelDoTitulo?: 1 | 2;
  /** Esconde o "Baixar PNG" — para a seção que não é um card de conteúdo
   *  (um formulário, por exemplo). O título da tela (`nivelDoTitulo` 1) já não
   *  o mostra. */
  semPng?: boolean;
  /** O TÍTULO VIRA BOTÃO, e o corpo abre e fecha.
   *
   *  PEDIDO DO DONO DO PRODUTO (11/10/2026) para os três blocos do Cadastro
   *  compartilhado: "Esperando conferência", "Possíveis duplicados" e
   *  "Cadastrados" numa tela só, cada um com dezenas de linhas, obrigam a
   *  rolagem para chegar no terceiro.
   *
   *  AQUI, E NÃO EM CADA TELA, pelo mesmo argumento do "Baixar PNG" logo
   *  abaixo: três implementações do mesmo recolher divergiriam no dia em que
   *  uma ganhasse teclado e as outras não.
   *
   *  OPT-IN de propósito: um card de gráfico recolhível por padrão esconderia o
   *  número que a pessoa veio ver. */
  recolhivel?: boolean;
  /** Só com `recolhivel`. Aberta por padrão: um bloco que nasce fechado é um
   *  bloco que a pessoa não sabe que existe — e a fila de conferência nasce
   *  fechada só quando está vazia, o que ela resolve desaparecendo. */
  comecaAberta?: boolean;
}) {
  //: `useState` SEMPRE CHAMADO, mesmo sem `recolhivel`: hook em condicional é
  //: erro de React, e o custo de um estado não usado é nenhum.
  const [aberta, definirAberta] = useState(comecaAberta);
  const mostraOCorpo = !recolhivel || aberta;
  const idDoCorpo = useId();
  //: TODO CARD COM TÍTULO BAIXA EM PNG, por pedido — gráficos, radar, jornada,
  //: painéis do CRM. Fica aqui, e não em cada tela, para o card novo já nascer
  //: com ele.
  const comPng = !semPng && nivelDoTitulo !== 1;
  // O PADRÃO DE TÍTULO DA MARCA: azul-mar, maior que o corpo do texto, e
  // colado ao canto — é a mesma régua para toda `Secao` do produto, de
  // propósito. Um título por tela com um valor diferente faria a mesma
  // etiqueta ("título da seção") significar coisas visualmente diferentes de
  // uma tela para outra.
  const estiloDaMarca: CSSProperties = {
    fontSize: nivelDoTitulo === 1 ? 26 : 21,
    //: `--cor-dos-titulos` é definida por uma tela que tem cor própria (a aba
    //: de uma lente usa a cor da lente); fora dela, o azul da marca de sempre.
    color: 'var(--cor-dos-titulos, var(--azul-mar))',
    marginTop: 4,
  };

  return (
    <Cartao estilo={{ padding: 22, ...estilo }}>
      {/* A LINHA CINZA FECHA O ENQUADRAMENTO: sem ela, o título flutuava
          sobre o conteúdo sem uma borda que dissesse "isto é o cabeçalho do
          cartão, o resto é o corpo". */}
      <div
        style={{
          display: 'flex',
          alignItems: subtitulo ? 'flex-start' : 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 18,
          paddingBottom: 12,
          borderBottom: '1px solid var(--borda)',
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            {/* O TÍTULO DENTRO DE UM `<button>` quando recolhível, e não um
                `onClick` no `<h2>`: um cabeçalho clicável não chega por
                teclado e o leitor de tela não o anuncia como algo que se
                aperta. `aria-expanded` é o que diz se está aberta, e
                `aria-controls` liga o botão ao corpo que ele governa.

                O CABEÇALHO CONTINUA SENDO O `<h1>`/`<h2>` por dentro: quem
                navega por cabeçalho precisa achar a seção, e envolver o título
                num botão não pode custar isso. */}
            {recolhivel ? (
              <button
                type="button"
                onClick={() => definirAberta((antes) => !antes)}
                aria-expanded={aberta}
                aria-controls={idDoCorpo}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: 0,
                  margin: 0,
                  font: 'inherit',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  textAlign: 'left',
                }}
              >
                {/* A SETA GIRA, e é `aria-hidden` porque `aria-expanded` já
                    diz o estado — anunciá-lo duas vezes é ruído. */}
                <span
                  aria-hidden="true"
                  style={{
                    display: 'inline-block',
                    transition: 'transform 120ms',
                    transform: aberta ? 'rotate(90deg)' : 'rotate(0deg)',
                    color: 'var(--cor-dos-titulos, var(--azul-mar))',
                    fontSize: 14,
                  }}
                >
                  ▶
                </span>
                {nivelDoTitulo === 1 ? (
                  <h1 style={{ ...estiloDaMarca, ...estiloDoTitulo, margin: 0 }}>
                    {titulo}
                  </h1>
                ) : (
                  <h2 style={{ ...estiloDaMarca, ...estiloDoTitulo, margin: 0 }}>
                    {titulo}
                  </h2>
                )}
              </button>
            ) : nivelDoTitulo === 1 ? (
              <h1 style={{ ...estiloDaMarca, ...estiloDoTitulo }}>{titulo}</h1>
            ) : (
              <h2 style={{ ...estiloDaMarca, ...estiloDoTitulo }}>{titulo}</h2>
            )}
            {ajuda ? <Ajuda texto={ajuda} /> : null}
          </div>
          {subtitulo ? (
            <div style={{ fontSize: 12, color: 'var(--cinza-2)', marginTop: 3, fontWeight: 400 }}>
              {subtitulo}
            </div>
          ) : null}
        </div>
        {acao || comPng ? (
          <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            {acao}
            {comPng ? <BaixarPng titulo={titulo} /> : null}
          </div>
        ) : null}
      </div>
      {/* DESMONTADO, e não escondido com `display: none`.
          Cada bloco do cadastro tem lista paginada e estado próprio; mantê-los
          vivos atrás de um `hidden` custaria render em toda digitação na busca
          de outro bloco. E `id` no contêiner é o que `aria-controls` aponta. */}
      <div id={idDoCorpo}>{mostraOCorpo ? children : null}</div>
    </Cartao>
  );
}

/** Envolve um `<Secao>`/card com uma faixa de 3px no topo, no mesmo degradê
 *  azul→turquesa da faixa fixa de filtros (`FaixaDeFiltros`) — para o
 *  layout do Painel e da Preparar agenda carregar a identidade da marca, não
 *  só a faixa de filtros lá em cima.
 *
 *  `border` não aceita gradiente como cor, então em vez de um `borderTop`
 *  (que só pinta sólido) isto desenha a faixa como uma barra absoluta colada
 *  no topo, com raio PRÓPRIO nos dois cantos de cima (`var(--r-card)`) — e
 *  não um `overflow: hidden` no contêiner, que cortaria qualquer coisa que
 *  estourasse a borda do card (o balão do "?" de `Ajuda`, por exemplo).
 *
 *  `height: 100%` no contêiner — sem isto, cartões lado a lado numa grade
 *  CSS (Grid já estica o ITEM até a linha inteira por padrão, mas o `Cartao`
 *  por dentro não herdava essa altura) tinham a MESMA largura mas alturas
 *  diferentes, cada um do tamanho do próprio conteúdo. Só faz efeito dentro
 *  de um item de grid esticado — em qualquer outro lugar (um só nesta
 *  linha, fora de grade) equivale a `auto`, sem mudar nada. */
export function ComFaixaDoTopo({ children }: { children: ReactNode }) {
  return (
    <div style={{ position: 'relative', height: '100%' }}>
      <div
        aria-hidden
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 3,
          borderRadius: 'var(--r-card) var(--r-card) 0 0',
          background: 'linear-gradient(90deg, var(--azul-mar) 0%, var(--turquesa-rio) 100%)',
        }}
      />
      {children}
    </div>
  );
}

/* -- rótulos -------------------------------------------------------------- */

export function Chip({
  rotulo,
  fundo = 'var(--bg-trilho)',
  texto = 'var(--cinza-3)',
  ativo,
  aoClicar,
  titulo,
  estilo,
}: {
  rotulo: string;
  fundo?: string;
  texto?: string;
  ativo?: boolean;
  aoClicar?: () => void;
  titulo?: string;
  /** Sobrepõe o tamanho padrão (altura, recuo, fonte) — usado onde um chip
   *  precisa de mais destaque do que o de sempre, ex.: o cadastro. */
  estilo?: CSSProperties;
}) {
  const conteudo = (
    <>
      {rotulo}
      {ativo ? <span aria-hidden style={{ marginLeft: 6, opacity: 0.75 }}>×</span> : null}
    </>
  );
  const estiloBase: CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    height: 24,
    padding: '0 9px',
    borderRadius: 'var(--r-chip)',
    background: fundo,
    color: texto,
    fontSize: 11,
    fontWeight: 700,
    lineHeight: 1,
    border: ativo ? '1px solid var(--cinza-4)' : '1px solid transparent',
    whiteSpace: 'nowrap',
    ...estilo,
  };

  if (!aoClicar) return <span style={estiloBase} title={titulo}>{conteudo}</span>;
  return (
    <button
      type="button"
      onClick={aoClicar}
      title={titulo ?? (ativo ? 'Clique para remover o filtro' : 'Clique para filtrar')}
      style={{ ...estiloBase, cursor: 'pointer' }}
    >
      {conteudo}
    </button>
  );
}

export function Selo({
  rotulo,
  fundo,
  texto,
}: {
  rotulo: string;
  fundo: string;
  texto: string;
}) {
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '3px 8px',
        borderRadius: 'var(--r-chip)',
        background: fundo,
        color: texto,
        fontSize: 11,
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      {rotulo}
    </span>
  );
}

/* -- números -------------------------------------------------------------- */

export function Kpi({
  rotulo,
  valor,
  dica,
  aoClicar,
  cor = 'var(--turquesa-rio)',
  coresCompostas,
}: {
  rotulo: string;
  valor: ReactNode;
  dica?: ReactNode;
  aoClicar?: () => void;
  cor?: string;
  /**
   * Para um KPI que SOMA mais de uma frente (ex.: "institucionais" = governo +
   * parceiros). Duas cores pequenas ao lado do rótulo dizem "isto é uma soma",
   * em vez de pintar a barra de topo com a cor de uma das duas — o que
   * mentiria sobre qual frente o número representa.
   */
  coresCompostas?: readonly [string, string];
}) {
  return (
    <Cartao estilo={{ padding: 0, overflow: 'hidden', background: 'var(--branco)' }} aoClicar={aoClicar}>
      <div
        style={{
          height: 3,
          background: coresCompostas
            ? `linear-gradient(90deg, ${coresCompostas[0]} 50%, ${coresCompostas[1]} 50%)`
            : cor,
        }}
      />
      <div style={{ padding: '16px 18px 18px' }}>
        {/* Os dois pontinhos que indicavam "isto soma duas frentes" saíram:
            sem legenda nenhuma na tela, liam como decoração sem propósito. A
            dica abaixo ("Governo e parceiros") já conta a mesma história em
            palavras — não precisa de dois canais dizendo a mesma coisa. */}
        <div className="kicker">{rotulo}</div>
        {/* Figuras proporcionais: `tabular-nums` num número grande isolado
            deixa "121" frouxo. Tabular só onde dígitos alinham em coluna. */}
        <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-0.03em', marginTop: 6 }}>
          {valor}
        </div>
        <div style={{ fontSize: 12, color: 'var(--cinza-2)', marginTop: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>{dica ?? ''}</span>
          {aoClicar ? <span aria-hidden style={{ color: 'var(--azul-mar)', fontWeight: 700, marginLeft: 4 }}>→</span> : null}
        </div>
      </div>
    </Cartao>
  );
}

/**
 * O KPI-manchete do Painel: um destaque só, com o gradiente do hero de login
 * (`--azul-mar` → `--azul-mar-sombra`) e uma barra de progresso de verdade em
 * vez de uma dica de texto pequena.
 *
 * Existe UM herói porque a ousadia gasta em um lugar só é o que faz o resto da
 * grade parecer disciplinado, e não apagado — dois ou mais competiriam entre
 * si pela mesma atenção. Ver a nota de design em `Painel.tsx`.
 */
export function KpiHero({
  rotulo,
  valor,
  selo,
  progresso,
  aoClicar,
}: {
  rotulo: string;
  valor: ReactNode;
  /** Rótulo curto no canto — hoje sempre a frente que o número representa. */
  selo?: string;
  progresso?: { fracao: number; rotulo: string };
  aoClicar?: () => void;
}) {
  const clicavel = Boolean(aoClicar);
  return (
    <div
      role={clicavel ? 'button' : undefined}
      tabIndex={clicavel ? 0 : undefined}
      onClick={aoClicar}
      onKeyDown={(evento) => {
        if (!aoClicar) return;
        if (evento.key === 'Enter' || evento.key === ' ') {
          evento.preventDefault();
          aoClicar();
        }
      }}
      className={clicavel ? 'kpi-hero kpi-hero--clicavel' : 'kpi-hero'}
      style={{
        borderRadius: 'var(--r-card)',
        padding: '20px 22px 22px',
        background:
          'radial-gradient(120% 140% at 100% 0%, rgba(23,227,203,0.45) 0%, rgba(23,227,203,0) 50%),' +
          'linear-gradient(155deg, var(--azul-mar) 0%, var(--azul-mar-sombra) 100%)',
        color: 'var(--branco)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        overflow: 'hidden',
        cursor: clicavel ? 'pointer' : undefined,
        minHeight: '100%',
        boxShadow: '0 2px 6px rgba(0, 25, 120, 0.12)',
        border: '1px solid rgba(255, 255, 255, 0.12)',
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span
            className="kicker"
            style={{ color: 'rgba(255,255,255,0.85)' }}
          >
            {rotulo}
          </span>
          {selo ? (
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 700,
                padding: '2px 7px',
                borderRadius: 'var(--r-chip)',
                background: 'rgba(255,255,255,0.15)',
                border: '1px solid rgba(255,255,255,0.22)',
                color: '#EFFFFC',
                whiteSpace: 'nowrap',
              }}
            >
              {selo}
            </span>
          ) : null}
        </div>
        <div
          className="tabular"
          style={{ fontSize: 52, fontWeight: 700, letterSpacing: '-0.03em', lineHeight: 1, marginTop: 12 }}
        >
          {valor}
        </div>
      </div>

      {progresso ? (
        <div style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                flex: 1,
                height: 5,
                borderRadius: 2,
                background: 'rgba(255,255,255,0.22)',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.round(Math.min(1, Math.max(0, progresso.fracao)) * 100)}%`,
                  height: '100%',
                  background: 'var(--turquesa-rio)',
                  borderRadius: 2,
                }}
              />
            </div>
            <span
              className="tabular"
              style={{
                fontWeight: 700,
                fontSize: 15,
                whiteSpace: 'nowrap',
              }}
            >
              {Math.round(progresso.fracao * 100)}%
            </span>
          </div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.80)', marginTop: 5 }}>
            {progresso.rotulo}
            {aoClicar ? <span aria-hidden style={{ marginLeft: 5 }}>→</span> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Barra de proporção usada em todos os rankings. */
export function Barra({
  valor,
  maximo,
  cor = 'var(--azul-mar)',
  altura = 7,
}: {
  valor: number;
  maximo: number;
  cor?: string;
  altura?: number;
}) {
  const largura = maximo > 0 ? Math.max(2, (valor / maximo) * 100) : 0;
  return (
    <div
      style={{
        height: altura,
        background: `color-mix(in srgb, ${cor} 12%, var(--branco))`,
        borderRadius: 2,
      }}
    >
      <div
        style={{
          width: `${largura}%`,
          height: '100%',
          background: `linear-gradient(90deg, color-mix(in srgb, ${cor} 78%, var(--branco)), ${cor})`,
          borderRadius: 2,
        }}
      />
    </div>
  );
}

/* -- controles ------------------------------------------------------------ */

export function Botao({
  children,
  aoClicar,
  variante = 'secundario',
  tipo = 'button',
  desabilitado,
  estilo,
  rotuloAcessivel,
  titulo,
}: {
  children: ReactNode;
  aoClicar?: () => void;
  variante?: 'primario' | 'secundario' | 'fantasma';
  tipo?: 'button' | 'submit';
  desabilitado?: boolean;
  estilo?: CSSProperties;
  /** Nome para leitor de tela, quando o texto visível se repete.
   *
   *  Seis botões "Remover" numa lista dizem a mesma coisa em voz alta e não
   *  distinguem o que cada um remove. Aqui vira "Remover a pessoa 2".
   */
  rotuloAcessivel?: string;
  titulo?: string;
}) {
  const variantes: Record<string, CSSProperties> = {
    primario: {
      height: 40,
      // O gradiente turquesa → azul-mar da marca, e não a cor chapada de
      // antes — mesmo par de cores em todo botão primário do produto, do
      // "Nova interação" no cabeçalho ao "Exportar CSV" da Base.
      background: 'linear-gradient(135deg, var(--turquesa-rio) 0%, var(--azul-mar) 100%)',
      color: 'var(--branco)',
      border: 'none',
      fontWeight: 700,
      // Leve de propósito: a versão anterior (0 6px 16px) pesava demais para
      // um botão de 40px de altura.
      boxShadow: '0 2px 6px rgba(0, 39, 189, 0.18)',
    },
    secundario: {
      height: 36,
      background: 'var(--branco)',
      color: 'var(--cinza-3)',
      border: '1px solid var(--borda-input)',
    },
    fantasma: {
      height: 36,
      background: 'transparent',
      color: 'var(--cinza-3)',
      border: 'none',
    },
  };
  return (
    <button
      type={tipo}
      onClick={aoClicar}
      disabled={desabilitado}
      aria-label={rotuloAcessivel}
      title={titulo}
      style={{
        padding: '0 16px',
        borderRadius: 'var(--r-btn)',
        fontSize: 13,
        cursor: desabilitado ? 'not-allowed' : 'pointer',
        opacity: desabilitado ? 0.5 : 1,
        transition: 'border-color .12s, box-shadow .12s, background .12s',
        ...variantes[variante],
        ...estilo,
      }}
    >
      {children}
    </button>
  );
}

export function Campo({
  rotulo,
  children,
  dica,
  erro,
  ajuda,
  aoLadoDoRotulo,
  obrigatorio,
}: {
  rotulo: string;
  children: ReactNode;
  /** Texto curto, sempre visível, embaixo do campo. */
  dica?: string;
  /** PROBLEMA DESTE CAMPO, embaixo dele, em vermelho — e não só no banner do
   *  topo da tela. Achado em produção (02/12/2026): um erro de digitação na
   *  data só avisava lá em cima, e quem preenche um cadastro longo segue o
   *  olhar campo a campo, não volta ao topo a cada tecla. Substitui a `dica`
   *  enquanto presente — o problema é mais urgente que a explicação. */
  erro?: string | null;
  /** Explicação mais longa, num "?" ao lado do rótulo. Só para o campo que
   *  pode confundir; o resto fica só com o rótulo (e, se couber, a `dica`). */
  ajuda?: string;
  /** Um controle próprio ao lado do rótulo — hoje, o "?" da Calibração, que
   *  abre um modal em vez de um balão. `ajuda` continua sendo o caminho de
   *  sempre; isto existe para quem precisa de mais do que uma frase. */
  aoLadoDoRotulo?: ReactNode;
  obrigatorio?: boolean;
}) {
  return (
    <label style={{ display: 'block' }}>
      <span
        style={{
          display: 'block',
          fontSize: 12,
          fontWeight: 500,
          color: 'var(--cinza-3)',
          marginBottom: 5,
        }}
      >
        {rotulo}
        {obrigatorio ? <span style={{ color: 'var(--erro-fg)' }}> *</span> : null}
        {ajuda ? <Ajuda texto={ajuda} /> : null}
        {aoLadoDoRotulo}
      </span>
      {children}
      {erro ? (
        <span
          role="alert"
          style={{ display: 'block', fontSize: 11, color: 'var(--erro-fg)', marginTop: 4 }}
        >
          {erro}
        </span>
      ) : dica ? (
        <span
          style={{ display: 'block', fontSize: 11, color: 'var(--cinza-2)', marginTop: 4 }}
        >
          {dica}
        </span>
      ) : null}
    </label>
  );
}

export const estiloDeEntrada: CSSProperties = {
  width: '100%',
  height: 38,
  padding: '0 11px',
  border: '1px solid var(--borda-input)',
  borderRadius: 'var(--r-btn)',
  background: 'var(--branco)',
  color: 'var(--cinza-4)',
};

/**
 * O seletor de arquivo do sistema — nunca o `<input type="file">` cru.
 *
 * O CONTROLE NATIVO NÃO SE ESTILIZA. O botão e o texto "Nenhum arquivo
 * escolhido" são desenhados pelo sistema operacional; aplicar `estiloDeEntrada`
 * nele só bordava uma caixa ao redor de um controle que continuava com a cara
 * do Windows por dentro — nem o botão nem a fonte respondiam.
 *
 * O `<input>` de verdade continua no DOM, focável e funcional — só fica
 * visualmente do tamanho de 1px (a técnica padrão de "visualmente oculto"),
 * dentro de um `<label>` que É o botão que se vê. Clicar no rótulo abre o
 * seletor nativo, porque é para isso que a associação label→input serve.
 *
 * O anel de foco vai no `<label>`, via `:has(:focus-visible)` no CSS — o
 * input escondido não pode receber o anel diretamente, porque ele é
 * invisível. `:has()` é o que faz a tela navegada por teclado saber onde o
 * foco está sem precisar de estado do React só para isso.
 */
export function CampoDeArquivo({
  valor,
  aoEscolher,
  desabilitado,
  ariaLabel,
  rotuloDoBotao = 'Escolher arquivo',
  textoVazio = 'Nenhum arquivo selecionado',
  aceitar,
  entradaRef,
}: {
  valor: File | null;
  aoEscolher: (arquivo: File | null) => void;
  desabilitado?: boolean;
  ariaLabel?: string;
  rotuloDoBotao?: string;
  textoVazio?: string;
  aceitar?: string;
  /** Para quem precisa limpar o valor do `<input>` nativo depois de salvar —
   *  ele é não controlado, então `aoEscolher(null)` sozinho não apaga a
   *  seleção que o navegador mostraria ao reabrir o seletor. */
  entradaRef?: RefObject<HTMLInputElement | null>;
}) {
  return (
    <label
      className="campo-arquivo"
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        height: 38,
        padding: '0 6px',
        border: '1px solid var(--borda-input)',
        borderRadius: 'var(--r-btn)',
        background: desabilitado ? 'var(--bg-trilho)' : 'var(--branco)',
        cursor: desabilitado ? 'not-allowed' : 'pointer',
        opacity: desabilitado ? 0.6 : 1,
        transition: 'border-color .12s',
      }}
    >
      <input
        ref={entradaRef}
        type="file"
        accept={aceitar}
        disabled={desabilitado}
        aria-label={ariaLabel ?? rotuloDoBotao}
        onChange={(evento) => {
          const escolhido = evento.target.files?.[0] ?? null;
          // LIMPO NA HORA, sempre — o que se vê vem de `valor`, nunca do
          // valor nativo do `<input>` (que fica invisível de qualquer jeito).
          // Sem isto, escolher O MESMO arquivo duas vezes seguidas — para
          // tentar de novo depois de um erro, por exemplo — não dispara
          // `change` na segunda vez, e a tela parece travada.
          evento.target.value = '';
          aoEscolher(escolhido);
        }}
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          padding: 0,
          margin: -1,
          overflow: 'hidden',
          clip: 'rect(0,0,0,0)',
          whiteSpace: 'nowrap',
          border: 0,
        }}
      />

      <span
        aria-hidden
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          height: 26,
          padding: '0 10px',
          borderRadius: 'calc(var(--r-btn) - 2px)',
          background: 'var(--bg-trilho)',
          color: 'var(--cinza-3)',
          fontSize: 12.5,
          fontWeight: 700,
          flexShrink: 0,
          whiteSpace: 'nowrap',
        }}
      >
        <IconeDeAnexo />
        {rotuloDoBotao}
      </span>

      <span
        style={{
          flex: 1,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontSize: 13,
          color: valor ? 'var(--cinza-4)' : 'var(--texto-placeholder)',
        }}
      >
        {valor ? valor.name : textoVazio}
      </span>

      {valor && !desabilitado ? (
        <button
          type="button"
          onClick={(evento) => {
            // NÃO DEIXA O CLIQUE CHEGAR NO `<label>`: sem isto, remover o
            // arquivo reabriria o seletor no mesmo gesto, e a pessoa veria a
            // janela do sistema operacional abrir sozinha depois de "limpar".
            evento.preventDefault();
            evento.stopPropagation();
            aoEscolher(null);
            if (entradaRef?.current) entradaRef.current.value = '';
          }}
          aria-label="Remover arquivo escolhido"
          style={{
            flexShrink: 0,
            width: 22,
            height: 22,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: 'none',
            borderRadius: '50%',
            background: 'transparent',
            color: 'var(--cinza-2)',
            fontSize: 15,
            lineHeight: 1,
            cursor: 'pointer',
          }}
        >
          ×
        </button>
      ) : null}
    </label>
  );
}

/** Seta subindo para uma bandeja — o glifo universal de upload. Três formas
 *  simples, e não um ícone de biblioteca: a única cor que ele veste é
 *  `currentColor`, herdada do texto do botão ao redor. */
function IconeDeAnexo() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden focusable="false">
      <path d="M8 2.2v7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M4.6 5.6 8 2.2l3.4 3.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2.5 10.6v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* -- estados -------------------------------------------------------------- */

export function Vazio({
  mensagem,
  dica,
  acao,
}: {
  mensagem: string;
  dica?: string;
  /** Uma saída direta do estado vazio — "Limpar filtros", por exemplo.
   *  Sem isto, uma tela cujos próprios controles de filtro somem junto com
   *  o conteúdo (como o Painel fazia até aqui) deixa quem filtrou sem
   *  nenhum jeito óbvio de voltar à base completa. */
  acao?: ReactNode;
}) {
  return (
    <div style={{ padding: '32px 20px', textAlign: 'center' }}>
      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--cinza-3)' }}>{mensagem}</div>
      {dica ? (
        <div style={{ fontSize: 13, color: 'var(--cinza-2)', marginTop: 5 }}>{dica}</div>
      ) : null}
      {acao ? <div style={{ marginTop: 14 }}>{acao}</div> : null}
    </div>
  );
}

export function Carregando({ rotulo = 'Carregando…' }: { rotulo?: string }) {
  return (
    <div
      role="status"
      style={{
        padding: '32px 20px',
        textAlign: 'center',
        fontSize: 13,
        color: 'var(--cinza-2)',
      }}
    >
      {rotulo}
    </div>
  );
}

export function FaixaDeErro({ mensagem }: { mensagem: string }) {
  return (
    <div
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 9,
        background: 'var(--erro-bg)',
        color: 'var(--erro-fg)',
        borderRadius: 'var(--r-card-int)',
        padding: '11px 14px',
        fontSize: 13,
      }}
    >
      <span
        aria-hidden
        style={{
          width: 9,
          height: 9,
          background: 'currentColor',
          transform: 'rotate(45deg)',
          flexShrink: 0,
        }}
      />
      {mensagem}
    </div>
  );
}

/** O mesmo desenho da faixa de erro, no tom de atenção: a tela continua
 *  usável, mas o que ela mostra tem uma ressalva que quem lê precisa saber.
 *  `role="status"`, e não `alert`: não interrompe o leitor de tela. */
export function FaixaDeAtencao({ mensagem }: { mensagem: ReactNode }) {
  return (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 9,
        background: 'var(--atencao-bg)',
        color: 'var(--atencao-fg)',
        borderRadius: 'var(--r-card-int)',
        padding: '11px 14px',
        fontSize: 13,
      }}
    >
      <span
        aria-hidden
        style={{
          width: 9,
          height: 9,
          background: 'currentColor',
          transform: 'rotate(45deg)',
          flexShrink: 0,
        }}
      />
      {mensagem}
    </div>
  );
}

/* -- modal ---------------------------------------------------------------- */

//: A PILHA DE DIÁLOGOS ABERTOS, para o teclado saber a quem responder.
//:
//: NASCEU DE UM MODAL DENTRO DE OUTRO: o painel de aprofundamento ganhou um "?"
//: que abre a explicação da conta, e os dois são `Modal`. Com os dois ouvindo
//: `keydown` no documento, um Escape fechava OS DOIS — quem fechava a explicação
//: perdia o recorte que estava lendo. O mesmo valia para o Tab: as duas armadilhas
//: de foco disputavam o cursor.
//:
//: SÓ O DO TOPO AGE. A pilha é de módulo porque a pergunta é global ("quem está em
//: cima na tela?"), e não de um diálogo sobre si mesmo.
const dialogosAbertos: object[] = [];

export function Modal({
  titulo,
  subtitulo,
  aoFechar,
  children,
  rodape,
  largura = 820,
  corpoQueNaoRola = false,
}: {
  titulo: ReactNode;
  subtitulo?: ReactNode;
  aoFechar: () => void;
  children: ReactNode;
  rodape?: ReactNode;
  largura?: number;
  /** O corpo NÃO rola, e quem rola é o conteúdo — em coluna, por dentro.
   *
   *  PARA O DIÁLOGO QUE TEM UMA TABELA LARGA DENTRO. Com o corpo rolando, uma
   *  tabela de altura fixa empurra a própria borda de baixo para fora da tela: a
   *  barra horizontal dela fica no fim da ROLAGEM DO MODAL, e para arrastá-la a
   *  pessoa percorre o diálogo todo. É o defeito que o dono do produto relatou na
   *  conferência da importação, e a mesma classe de problema que o PR #77
   *  resolveu nas tabelas de página.
   *
   *  LIGADO, o corpo vira coluna de altura limitada e NÃO rola; o conteúdo
   *  escolhe quem cresce (`flex: 1` + `minHeight: 0`) e quem rola por dentro.
   *  Assim a borda de baixo da tabela é a borda de baixo do diálogo, e as duas
   *  barras ficam na tela ao mesmo tempo.
   *
   *  OPT-IN de propósito: um diálogo de texto deve continuar rolando inteiro, e
   *  ligar isto nele esconderia o fim do texto sem barra nenhuma. */
  corpoQueNaoRola?: boolean;
}) {
  //: O NOME DO DIALOGO, para quem ouve a tela.
  //:
  //: `role="dialog"` sem `aria-labelledby` abre como "diálogo" e mais nada: o
  //: titulo esta visivel no cabecalho e o leitor de tela nao o recebe como
  //: nome. `useId` porque pode haver mais de um modal montado, e dois `id`
  //: iguais fazem o segundo apontar para o cabecalho do primeiro.
  const idDoTitulo = useId();
  const caixa = useRef<HTMLDivElement>(null);
  //: O FECHAR POR REF, e o efeito de MONTAGEM: antes o efeito dependia de
  //: `aoFechar`, que os chamadores passam como função nova a cada render — então
  //: ele se desmontava e remontava sem parar. Com a pilha isso virou defeito de
  //: verdade: cada remontagem tirava este diálogo da pilha e o punha de volta no
  //: TOPO, e um diálogo de baixo roubava o teclado do de cima.
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;

  //: O TECLADO PRECISA CONSEGUIR SAIR, E NÃO PODE VAZAR.
  //:
  //: Um diálogo que abre e deixa o foco no botão que o abriu é um diálogo que
  //: quem navega por teclado não alcança: a pessoa continua tabulando pela
  //: página ATRÁS do overlay, lendo uma tela que ela não está vendo. Três
  //: coisas resolvem isso, e nenhuma delas é opcional num `aria-modal`:
  //:
  //:   foco entra      no próprio diálogo, ao montar
  //:   foco fica       Tab no último elemento volta ao primeiro, e vice-versa
  //:   foco volta      ao elemento que abriu, ao fechar
  //:
  //: Escape fecha porque é o gesto que todo mundo já tenta primeiro.
  useEffect(() => {
    const meu = {};
    dialogosAbertos.push(meu);
    const quemAbriu = document.activeElement as HTMLElement | null;
    caixa.current?.focus();

    function aoTeclar(evento: KeyboardEvent) {
      //: SÓ O DO TOPO. `stopPropagation` não bastaria: os dois ouvem no MESMO
      //: alvo (o documento), e parar a propagação não cala o vizinho.
      if (dialogosAbertos[dialogosAbertos.length - 1] !== meu) return;
      if (evento.key === 'Escape') {
        evento.stopPropagation();
        fechar.current();
        return;
      }
      if (evento.key !== 'Tab' || !caixa.current) return;

      const focaveis = caixa.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focaveis.length) return;
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      const atual = document.activeElement;

      if (evento.shiftKey && (atual === primeiro || atual === caixa.current)) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && atual === ultimo) {
        evento.preventDefault();
        primeiro.focus();
      }
    }

    document.addEventListener('keydown', aoTeclar, true);
    return () => {
      document.removeEventListener('keydown', aoTeclar, true);
      const onde = dialogosAbertos.indexOf(meu);
      if (onde >= 0) dialogosAbertos.splice(onde, 1);
      // `?.` porque o elemento pode ter saído do DOM junto com o que o abriu.
      quemAbriu?.focus?.();
    };
    //: DE MONTAGEM, E A LISTA VAZIA É DELIBERADA: `aoFechar` entra por `fechar`
    //: (um ref), e é isso que mantém este diálogo no mesmo lugar da pilha
    //: enquanto ele existe. Ver o comentário de `fechar`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={idDoTitulo}
      onClick={aoFechar}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(25,27,35,0.55)',
        zIndex: 60,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 28,
      }}
    >
      <div
        ref={caixa}
        // `-1` e não `0`: o diálogo recebe o foco ao abrir, mas não entra na
        // ordem de tabulação da página — quem tabula passa pelos controles
        // DENTRO dele, não por ele.
        tabIndex={-1}
        onClick={(evento) => evento.stopPropagation()}
        style={{
          background: 'var(--branco)',
          borderRadius: 'var(--r-destaque)',
          outline: 'none',
          width: '100%',
          maxWidth: largura,
          maxHeight: '100%',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: 'var(--sh-modal)',
        }}
      >
        <header
          style={{
            background: 'var(--azul-mar)',
            color: 'var(--branco)',
            padding: '18px 24px',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div>
            {/* O h2 global nasce azul-mar — este cabeçalho JÁ é azul-mar,
                então o título precisa do branco de volta. */}
            <h2 id={idDoTitulo} style={{ fontSize: 21, color: 'var(--branco)' }}>{titulo}</h2>
            {subtitulo ? (
              <div style={{ fontSize: 12, color: 'var(--turquesa-sombra)', marginTop: 4 }}>
                {subtitulo}
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
            style={{
              width: 34,
              height: 34,
              flexShrink: 0,
              borderRadius: 'var(--r-btn)',
              border: '1px solid rgba(255,255,255,0.4)',
              background: 'transparent',
              color: 'var(--branco)',
              fontSize: 17,
              cursor: 'pointer',
            }}
          >
            ×
          </button>
        </header>

        <div
          className={corpoQueNaoRola ? undefined : 'rolagem-interna'}
          style={{
            padding: 24,
            flex: 1,
            //: `minHeight: 0` É O QUE FAZ O LIMITE VALER: sem ele, um item de
            //: flex não encolhe abaixo do próprio conteúdo, e a tabela de dentro
            //: esticaria o diálogo — a barra horizontal voltaria para fora da
            //: tela, pelo mesmo caminho que esta opção fecha.
            ...(corpoQueNaoRola
              ? {
                  minHeight: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                }
              : {}),
          }}
        >
          {children}
        </div>

        {rodape ? (
          <footer
            style={{
              borderTop: '1px solid var(--borda)',
              background: 'var(--bg-rodape-card)',
              padding: '14px 24px',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: 10,
            }}
          >
            {rodape}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
