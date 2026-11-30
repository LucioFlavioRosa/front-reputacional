/** O nível 3: o modal que abre quando alguém clica num dado.
 *
 *  POR QUE ELE EXISTE, nas palavras do dono do produto: "ao clicar em um dado
 *  temos que abrir um modal com o deep diving, e não como é feito hoje". Antes, o
 *  clique aplicava o recorte na TELA INTEIRA — a nota mudava, os painéis se
 *  refaziam, e quem clicou perdia de vista o mês de onde saiu. É recortar, não
 *  aprofundar. O modal põe o pedaço AO LADO do mês, com a trilha de volta.
 *
 *  CINCO PARTES, na ordem do pacote (FRONTEND §4):
 *
 *    1. a frase com o impacto em pontos
 *    2. a barra de composição do recorte
 *    3. o histórico: o mesmo recorte mês a mês
 *    4. "dentro deste recorte": as dimensões ainda não usadas — clicar EMPILHA
 *    5. os itens do recorte
 *
 *  E TUDO NUM PEDIDO SÓ. Cinco chamadas dariam cinco estados de carregamento
 *  dentro do mesmo painel, cada um aparecendo e sumindo na frente de quem só
 *  clicou numa barra.
 *
 *  O PACOTE PEDE GAVETA À DIREITA; isto é um modal centrado de 600px. A troca é
 *  deliberada: `Modal` já traz o foco que entra, fica e volta, o Escape, o
 *  clique fora e o nome para quem ouve a tela — máquinas que uma gaveta nova
 *  escreveria de novo, e provavelmente pior. A diferença é onde o painel
 *  aparece, não o que ele faz.
 */

import { useEffect, useRef, useState } from 'react';

import type { FiltroDaLente, OpcoesDeFiltroDaLente, RecorteDaLente as Recorte } from '@/api/cliente';
import { obterRecorteDaLente } from '@/api/cliente';
import { Abas, idDeAba } from '@/componentes/Abas';
import { CampoSuspenso } from '@/componentes/CampoSuspenso';
import type { CampoDeFiltro } from '@/componentes/PainelDeFiltros';
import { ordenarValores, rotuloDoValor } from '@/dominio/filtrosDasLentes';
import type { DimensaoDaLente } from '@/dominio/filtrosDasLentes';
import { ColunasEmpilhadas } from '@/graficos/ColunasEmpilhadas';
import { numero as numeroBR } from '@/dominio/formato';
import { Carregando, FaixaDeErro, Modal } from '@/componentes/basicos';
import { BotaoDaConta } from '@/componentes/Procedencia';
import { guiaDoRecorte } from '@/dominio/guiaDoRecorte';
import {
  colunasDaTabela,
  comoNumero,
  comoTexto,
  enderecoDaLinhaDo,
  mesCurto,
  rotuloNaFrase,
} from '@/dominio/dossie';
import { BarrasCemPorCento, TabelaDeLeitura } from '@/graficos/PecasDoDossie';

export function RecorteDaLente({
  codigo,
  mes,
  filtro,
  aoFechar,
  aoDescer,
  aoSubir,
  ultimoDegrau,
  tituloPeloMes = false,
  notaDoMes,
  formula,
  nomeDaLente,
  filtrosRapidos = [],
  opcoes = null,
}: {
  codigo: string;
  /** "Imprensa" — para o cabeçalho do painel dizer de que lente é. */
  nomeDaLente?: string;
  /** OS FILTROS RÁPIDOS DA LENTE (Concessionária, Tier, Sentimento na Imprensa),
   *  oferecidos DENTRO do painel para refinar o recorte, por pedido: a mesma
   *  faixa da tela, na mesma ordem, para quem aprendeu lá filtrar igual aqui. */
  filtrosRapidos?: DimensaoDaLente[];
  /** Os valores de cada filtro no mês da tela (`opcoes-de-filtro`). */
  opcoes?: OpcoesDeFiltroDaLente | null;
  mes: string;
  /** O recorte aberto: o caminho inteiro, não só o último degrau. */
  filtro: FiltroDaLente;
  /** A dimensão que a pessoa ACABOU de abrir, para o título.
   *
   *  ACHADO DE REVISÃO: o título usava o último passo da trilha, e a trilha vem
   *  na ordem do DOMÍNIO (para dois links do mesmo recorte se lerem igual) — não
   *  na ordem da descida. Quem abria "UF: RJ" e descia em "Cidadão" via o título
   *  voltar para "RJ", porque na Sociedade o perfil vem antes da UF. */
  ultimoDegrau?: string;
  /** O painel foi aberto clicando num MÊS (a coluna da Evolução, o ponto da
   *  Jornada), e por isso o título nomeia o mês mesmo havendo recorte na trilha.
   *
   *  ACHADO DE REVISÃO: com um filtro de tela ativo, clicar na coluna de abril
   *  abria o painel certo e o intitulava "Folha" — o degrau herdado do filtro.
   *  A pessoa clicou num MÊS; o título tem de responder ao que ela clicou, e o
   *  recorte herdado continua visível na trilha. */
  tituloPeloMes?: boolean;
  /** A nota OFICIAL da lente em cada mês — a mesma que a Jornada desenha.
   *
   *  OBRIGATÓRIA, E ISSO É CORREÇÃO DE UM BUG QUE PASSOU POR TUDO: ela nasceu
   *  opcional, o script que a ligava na tela falhou no meio, e eu consertei só a
   *  parte que estourou. `tsc` não reclamou (era opcional) e os testes passaram
   *  (eles injetam a prop direto), então o painel real abria SEM nota e caía no
   *  impacto — exatamente o que o dono do produto reportou como "voltou o
   *  comportamento que toma 50 como parâmetro".
   *
   *  OBRIGATÓRIA, o compilador cobra a ligação. Era o que faltava para o erro não
   *  poder acontecer, em vez de depender de eu lembrar.
   *
   *  VEM DE FORA, E NÃO DO PAYLOAD DESTE PAINEL, e isto foi achado de revisão
   *  (duas vezes). Eu havia feito o servidor derivar a nota do impacto
   *  (`50 + impacto`, identidade exata sem recorte); dava divergência de 1 ponto
   *  por arredondamento duplo, e nos meses de nota ESTIMADA o painel dizia "sem
   *  base" onde a lente publica número.
   *
   *  A TELA JÁ TEM O NÚMERO CERTO: `PontoDaSerie.notas_das_lentes`, de onde a
   *  curva é desenhada. Lê-lo de lá é o que garante que o painel e o gráfico
   *  digam o mesmo — por construção, não por coincidência de duas contas. */
  notaDoMes: (mes: string) => number | null;
  /** A fórmula da nota desta lente, como o servidor a escreve
   *  (`DossieSaida.formula`) — ela nomeia a régua em vigor, e por isso não pode
   *  ser texto fixo: muda no primeiro ajuste da calibração. */
  formula: string;
  aoFechar: () => void;
  /** Empilha mais um degrau — descer um nível SEM sair do painel. */
  aoDescer: (chave: string, valor: string) => void;
  /** Remove um degrau da trilha. */
  aoSubir: (chave: string) => void;
}) {
  const [recorte, definirRecorte] = useState<Recorte | null>(null);
  const [erro, definirErro] = useState<string | null>(null);
  const corpo = useRef<HTMLDivElement>(null);

  //: O FILTRO SERIALIZADO É A CHAVE DO EFEITO, e não o objeto: a tela monta um
  //: objeto novo a cada render, e um efeito que dependesse dele recarregaria em
  //: loop. Extraído para uma variável porque a lista de dependências só se
  //: verifica estática — a expressão inline passava sem checagem nenhuma.
  const caminho = JSON.stringify(filtro);

  useEffect(() => {
    let atual = true;
    definirRecorte(null);
    definirErro(null);
    obterRecorteDaLente(codigo, mes, JSON.parse(caminho) as FiltroDaLente)
      .then((vindo) => atual && definirRecorte(vindo))
      .catch((falha) => atual && definirErro(String(falha)));
    return () => {
      atual = false;
    };
  }, [codigo, mes, caminho]);

  //: O FOCO VOLTA PARA O PAINEL quando o conteúdo troca. ACHADO DE REVISÃO: quem
  //: desce por teclado aperta Enter num botão que o recorte novo desmonta — e
  //: `Modal` só move o foco ao montar, não quando o conteúdo interno muda. O Tab
  //: seguinte partia do `body`, ou seja, da página ATRÁS do diálogo.
  //:
  //: SÓ QUANDO O FOCO SE PERDEU: se a pessoa já moveu o foco para outro lugar
  //: dentro do painel, roubá-lo seria pior que o problema.
  useEffect(() => {
    if (!recorte) return;
    const ativo = document.activeElement;
    if (!ativo || ativo === document.body || !corpo.current?.contains(ativo)) {
      corpo.current?.focus();
    }
  }, [recorte]);

  //: O DEGRAU DO TÍTULO: o que a pessoa acabou de abrir, e só então o último da
  //: trilha (que é ordem de domínio, não de descida).
  const ultimo = tituloPeloMes
    ? undefined
    : (recorte?.trilha.find((passo) => passo.chave === ultimoDegrau) ??
      recorte?.trilha.at(-1));

  return (
    <Modal
      //: O MÊS NO TÍTULO QUANDO NÃO HÁ DIMENSÃO, e não "o mês inteiro": desde que
      //: a barra da Evolução abre este painel, o mês dele pode não ser o da tela
      //: — clicar em abril com a tela em junho mostrava um painel sem nada
      //: dizendo de que mês eram aqueles números.
      titulo={ultimo ? ultimo.valor : `Mês inteiro · ${mesCurto(mes)}`}
      //: O CAMINHO SAIU DO SUBTÍTULO e foi para a faixa do recorte, no topo do
      //: corpo, por pedido: "os filtros mais claros em cima, com sequência
      //: lógica". Aqui fica só de que lente e de que mês é o painel.
      subtitulo={`${nomeDaLente ?? 'Lente'} · ${mesCurto(mes)}`}
      aoFechar={aoFechar}
      //: MAIS LARGO QUE OS 600px DA GAVETA DO PACOTE, e o motivo é a tabela de
      //: menções: são sete colunas, e uma delas é o TEXTO da menção — o que se
      //: lê. Em 600px o texto virava uma coluna de três palavras por linha e as
      //: outras seis saíam da borda; o dono do produto foi à tela e disse: "não
      //: estou conseguindo ler todas as colunas".
      //:
      //: `Modal` trata isto como MÁXIMO (`maxWidth` com `width: 100%`), então em
      //: tela estreita o painel encolhe sozinho em vez de cortar.
      largura={1100}
    >
      <div
        ref={corpo}
        //: `-1` e não `0`: o corpo recebe o foco quando o conteúdo troca, mas não
        //: entra na ordem de tabulação — quem tabula passa pelos controles DENTRO
        //: dele. Mesmo contrato da caixa do `Modal`.
        tabIndex={-1}
        style={{ padding: 24, outline: 'none', display: 'flex', flexDirection: 'column', gap: 22 }}
      >
        <FaixaDoRecorte
          mes={mes}
          trilha={recorte?.trilha ?? []}
          filtro={filtro}
          filtrosRapidos={filtrosRapidos}
          opcoes={opcoes}
          aoDescer={aoDescer}
          aoSubir={aoSubir}
        />
        {erro ? <FaixaDeErro mensagem={erro} /> : null}
        {!recorte && !erro ? <Carregando /> : null}
        {recorte ? (
          <Conteudo
            recorte={recorte}
            aoDescer={aoDescer}
            notaDoMes={notaDoMes}
            formula={formula}
          />
        ) : null}
      </div>
    </Modal>
  );
}

/** A FAIXA DO RECORTE, no topo do painel: o que está aplicado e o que dá para
 *  refinar, numa sequência que se lê da esquerda para a direita.
 *
 *  1. O MÊS, fixo — é o ponto de partida (a coluna da Evolução que abriu o
 *     painel), e não se tira.
 *  2. OS DEGRAUS JÁ APLICADOS, na ordem do servidor: a taxonomia primeiro
 *     (N1 Atributo › N2 Tema estratégico › N3 Subtema), depois o resto. Cada
 *     um com ×, e o × tira AQUELE degrau — não todos os de baixo: quem quer
 *     "Governança inteira" de dentro de "Governança › Regulação" está tirando
 *     o tema, e não recomeçando.
 *  3. REFINAR: os filtros rápidos da lente (na Imprensa, Concessionária, Tier e
 *     Sentimento), os mesmos da faixa da tela.
 *
 *  ANTES, O CAMINHO MORAVA NO SUBTÍTULO do cabeçalho, como texto sublinhado:
 *  o dono do produto pediu "os filtros mais claros em cima do popup, com
 *  sequência lógica". */
function FaixaDoRecorte({
  mes,
  trilha,
  filtro,
  filtrosRapidos,
  opcoes,
  aoDescer,
  aoSubir,
}: {
  mes: string;
  trilha: Recorte['trilha'];
  filtro: FiltroDaLente;
  filtrosRapidos: DimensaoDaLente[];
  opcoes: OpcoesDeFiltroDaLente | null;
  aoDescer: (chave: string, valor: string) => void;
  aoSubir: (chave: string) => void;
}) {
  const refinaveis = filtrosRapidos
    .map((dimensao) => ({ dimensao, valores: opcoes?.[dimensao.de] ?? [] }))
    .filter(({ valores }) => valores.length > 0);

  return (
    <div
      className="sem-png"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        padding: '12px 14px',
        background: 'var(--bg-trilho)',
        border: '1px solid var(--borda)',
        borderRadius: 'var(--r-card-int)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span className="kicker" style={{ marginRight: 4 }}>
          Recorte aplicado
        </span>
        <PilulaDoRecorte rotulo="Mês" valor={mesCurto(mes)} />
        {trilha.map((passo) => (
          <span key={passo.chave} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span aria-hidden style={{ color: 'var(--cinza-2)' }}>
              ›
            </span>
            <PilulaDoRecorte
              rotulo={passo.dimensao}
              valor={passo.valor}
              aoRemover={() => aoSubir(passo.chave)}
            />
          </span>
        ))}
        {!trilha.length ? (
          <span style={{ fontSize: 12, color: 'var(--cinza-2)' }}>
            · mês inteiro. Clique numa barra abaixo para descer.
          </span>
        ) : null}
      </div>

      {refinaveis.length ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="kicker" style={{ marginRight: 4 }}>
            Refinar
          </span>
          {refinaveis.map(({ dimensao, valores }) => (
            <CampoSuspenso
              key={dimensao.chave}
              campo={campoDoRefino(dimensao, valores, filtro, aoDescer, aoSubir)}
              aoLimpar={
                (filtro[dimensao.chave]?.length ?? 0) > 0 ? () => aoSubir(dimensao.chave) : undefined
              }
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Um campo de refino: escolher aplica no recorte do painel; escolher de novo
 *  o que já estava aplicado tira — o mesmo gesto da faixa da tela. */
function campoDoRefino(
  dimensao: DimensaoDaLente,
  valores: string[],
  filtro: FiltroDaLente,
  aoDescer: (chave: string, valor: string) => void,
  aoSubir: (chave: string) => void,
): CampoDeFiltro {
  //: UM VALOR SÓ, SEMPRE: dentro do painel de aprofundamento, cada degrau da
  //: trilha é uma dimensão com um único valor (`aoDescer`/`aoSubir` em
  //: `DossieDaLente.tsx` só gravam array de um item ou `undefined`) — o
  //: "Refinar" aqui é escolha única, diferente da barra de filtros da tela.
  const valorAtual = filtro[dimensao.chave]?.[0];
  return {
    chave: dimensao.chave,
    rotulo: dimensao.rotulo,
    itens: ordenarValores(dimensao, valores).map((valor) => ({
      valor,
      rotulo: rotuloDoValor(dimensao, valor),
    })),
    valorAtual,
    destaque: valorAtual ? dimensao.destaques?.[valorAtual] : undefined,
    aoEscolher: (valor) =>
      valorAtual === valor ? aoSubir(dimensao.chave) : aoDescer(dimensao.chave, valor),
  };
}

/** Uma pílula da faixa: "N1 Atributo Reputacional: Governança ×". */
function PilulaDoRecorte({
  rotulo,
  valor,
  aoRemover,
}: {
  rotulo: string;
  valor: string;
  aoRemover?: () => void;
}) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '4px 6px 4px 10px',
        paddingRight: aoRemover ? 6 : 10,
        background: 'var(--branco)',
        border: '1px solid var(--borda-input)',
        borderRadius: 999,
        fontSize: 12,
        lineHeight: 1.3,
      }}
    >
      <span style={{ color: 'var(--cinza-2)' }}>{rotulo}:</span>
      <strong style={{ color: 'var(--cinza-4)' }}>{valor}</strong>
      {aoRemover ? (
        <button
          type="button"
          onClick={aoRemover}
          aria-label={`Remover ${rotulo}: ${valor}`}
          title={`Remover ${rotulo}: ${valor}`}
          style={{
            width: 20,
            height: 20,
            border: 'none',
            borderRadius: '50%',
            background: 'var(--bg-trilho)',
            color: 'var(--cinza-3)',
            fontSize: 13,
            lineHeight: 1,
            cursor: 'pointer',
          }}
        >
          ×
        </button>
      ) : null}
    </span>
  );
}

function Conteudo({
  recorte,
  aoDescer,
  notaDoMes,
  formula,
}: {
  recorte: Recorte;
  aoDescer: (chave: string, valor: string) => void;
  notaDoMes: (mes: string) => number | null;
  formula: string;
}) {
  // SEM ITEM NESTE MÊS, A AUSÊNCIA — MAIS O HISTÓRICO, que é justamente onde ele
  // mais importa. ACHADO DE REVISÃO (alta): o painel "Concessionárias com maior
  // repercussão" agrega a janela inteira de meses, então uma concessionária
  // visível na barra pode ter zero menções no mês aberto. Antes, o clique
  // aplicava o recorte na tela e a pessoa caía num mês vazio sem explicação;
  // agora o painel diz "nenhum item neste mês" E mostra em que meses houve —
  // que é a resposta certa para "por que esta barra existe então".
  //
  // AS OUTRAS TRÊS SEÇÕES SAEM: composição de nada, decomposição de nada e lista
  // vazia, uma embaixo da outra, se leem como tela quebrada.
  if (!recorte.itens) {
    return (
      <>
        <p style={{ margin: 0, fontSize: 14, color: 'var(--cinza-3)' }}>
          {recorte.ausencia ?? recorte.frase}
        </p>
        {recorte.historico.some((celula) => celula.itens) ? (
          <Historico recorte={recorte} notaDoMes={notaDoMes} />
        ) : null}
      </>
    );
  }

  return (
    <>
      {/* 1. O IMPACTO, GRANDE: é o número que responde "quanto isto pesa", e o
             pacote o põe em destaque justamente porque a nota do recorte (a que
             a tela mostrava antes) responde outra pergunta — "como seria o mês
             se fosse só isto". */}
      <div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <strong
            className="tabular"
            //: A ÂNCORA DO NÚMERO GRANDE, no mesmo hábito de `data-marca-do-eixo`
            //: na Jornada: o impacto do mês aparece duas vezes na tela — aqui em
            //: destaque e na célula deste mês no histórico —, e procurar pelo texto
            //: acha os dois.
            data-impacto-do-recorte
            style={{
              fontSize: 34,
              color: recorte.impacto < 0 ? 'var(--erro-fg)' : 'var(--ok-fg)',
            }}
          >
            {recorte.impacto > 0 ? '+' : ''}
            {recorte.impacto.toFixed(1).replace('.', ',')}
          </strong>
          <span style={{ fontSize: 12, color: 'var(--cinza-2)' }}>
            pontos na nota da lente
          </span>
          {/* O "?" AO LADO DO NÚMERO GRANDE, e não no cabeçalho: é este número
              que a pessoa vai ter de explicar numa reunião, e a dúvida nasce
              olhando para ele. */}
          <BotaoDaConta
            titulo={`${recorte.trilha.at(-1)?.valor ?? 'Mês inteiro'} · ${recorte.mes}`}
            trechos={guiaDoRecorte(formula, recorte.trilha.length > 0)}
          />
        </div>
        <p style={{ margin: '8px 0 0', fontSize: 13, lineHeight: 1.6 }}>{recorte.frase}</p>
      </div>

      {/* 2. a composição do recorte */}
      <BarrasCemPorCento
        itens={[
          {
            rotulo: 'Neste recorte',
            positivo: recorte.composicao.positivo,
            neutro: recorte.composicao.neutro,
            negativo: recorte.composicao.negativo,
          },
        ]}
      />

      {/* 3. O HISTÓRICO responde "isto é de agora ou é sempre assim" — a
             pergunta que decide se o pedaço merece ação. */}
      <Historico recorte={recorte} notaDoMes={notaDoMes} />

      {/* 4. DENTRO DESTE RECORTE: clicar empilha mais um degrau. */}
      <DentroDoRecorte recorte={recorte} aoDescer={aoDescer} />

      {/* 5. os itens, que fecham a descida */}
      {recorte.itens_do_recorte.dados.length ? (
        <section>
          <h3 style={{ fontSize: 13, margin: '0 0 10px' }}>
            {recorte.itens_do_recorte.titulo}
          </h3>
          <TabelaDeLeitura
            colunas={colunasDaTabela(recorte.itens_do_recorte)}
            linhas={recorte.itens_do_recorte.dados}
            //: CLICAR NA LINHA ABRE A MENÇÃO NA FONTE — pedido do dono do
            //: produto. O servidor diz qual coluna é o endereço; ver
            //: `coluna_do_link`.
            enderecoDaLinha={enderecoDaLinhaDo(recorte.itens_do_recorte)}
          />
        </section>
      ) : null}
    </>
  );
}

function Historico({
  recorte,
  notaDoMes,
}: {
  recorte: Recorte;
  notaDoMes: (mes: string) => number | null;
}) {
  //: A PONTUAÇÃO É A COLUNA, SEMPRE — pedido do dono do produto: "traga a
  //: pontuação, que é mais fácil de comunicar". Sem nota, a célula mostra "—", e
  //: NÃO o impacto.
  //:
  //: ACHADO DE REVISÃO: a célula decidia por `sem_base`, e nota e base podem
  //: discordar. `serie_da_lente` marca base por menção existente; a nota passa por
  //: `ponderar`, que descarta tier de peso zero — com a calibração `so_tier1` e um
  //: mês de menções só `relevante`, a célula vinha com itens e sem nota, e
  //: mostrava o IMPACTO como número grande dentro de uma seção chamada "A nota,
  //: mês a mês". Um número numa escala dizendo-se de outra.
  //:
  //: DE ONDE A NOTA VEM MUDA, E ISSO É INVISÍVEL NA TELA, de propósito: COM
  //: recorte, a nota do pedaço é medida no servidor (ela não existe em lugar
  //: nenhum senão medindo); SEM recorte, é a da série que desenha a Jornada —
  //: estimativa incluída. Cada uma é o número certo do seu caso.
  const nota = (celula: Recorte['historico'][number]) =>
    celula.nota ?? (recorte.trilha.length ? null : notaDoMes(celula.mes));

  return (
    <section>
      <h3 style={{ fontSize: 13, margin: '0 0 2px' }}>A nota, mês a mês</h3>
      {/* O QUE O NÚMERO É, ESCRITO. O dono do produto leu a coluna como variação
          mês a mês — "-15" ao lado de "-8" e "+29" se lê como salto de um mês
          para o outro. Não é: é a distância até 50, o neutro. Uma coluna de
          números sem unidade nem base deixa quem lê adivinhar, e a leitura mais
          natural era a errada. */}
      <p style={{ margin: '0 0 10px', fontSize: 11, color: 'var(--cinza-2)', lineHeight: 1.5 }}>
        {recorte.trilha.length
          ? 'A nota deste recorte em cada mês, de 0 a 100 — 50 é o neutro. Não é a variação de um mês para o outro.'
          : 'A nota da lente em cada mês, de 0 a 100 — a mesma do gráfico. Não é a variação de um mês para o outro.'}
      </p>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {recorte.historico.map((celula) => {
          //: PELA NOTA, E NÃO POR `sem_base`: os dois podem discordar — ver o
          //: comentário de `nota` acima.
          const daCelula = celula.sem_base ? null : nota(celula);
          //: SEM NOTA, TRAÇO. Mostrar o impacto aqui seria pôr um número de outra
          //: escala debaixo de um título que promete nota.
          const numeroGrande = daCelula !== null ? String(daCelula) : '—';
          return (
          <div
            key={celula.mes}
            //: O IMPACTO VAI PARA A DICA, e não para a célula: ele continua
            //: sendo a conta certa de "quanto este pedaço mexe na nota da lente"
            //: — é o número grande do topo deste painel —, mas numa coluna de oito
            //: meses não se lê. −2,1 ao lado de +1,0 diz que mexeu para baixo e
            //: para cima, e não se o pedaço está bem ou mal.
            title={
              celula.sem_base
                ? 'sem menção desta lente neste mês'
                : daCelula !== null
                  ? `nota ${daCelula} · ${celula.impacto} pontos na nota da lente · ${celula.itens} itens`
                  : `${celula.itens} itens · ${celula.impacto} pontos`
            }
            style={{
              flex: '1 1 56px',
              minWidth: 56,
              padding: '7px 8px',
              borderRadius: 'var(--r-card-int)',
              // SEM BASE EM CINZA, e não como zero: zero se lê como "o mês foi
              // neutro", quando o que houve foi não haver menção nenhuma.
              background: celula.sem_base ? 'var(--cinza-0)' : 'var(--bg-hover)',
              color: celula.sem_base ? 'var(--cinza-2)' : undefined,
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: 10, color: 'var(--cinza-2)' }}>{mesCurto(celula.mes)}</div>
            {/* A NOTA EM DESTAQUE E O IMPACTO ABAIXO, quando há nota: é o número
                do gráfico que abriu este painel, e é por ele que a pessoa liga
                uma coisa à outra. Sem nota (há recorte), o impacto é o número
                principal — ali ele é a resposta, não um intermediário. */}
            <div className="tabular" style={{ fontSize: 15, fontWeight: 700 }}>
              {numeroGrande}
            </div>
            <div style={{ fontSize: 10, color: 'var(--cinza-2)' }}>
              {celula.sem_base ? 'sem base' : `${numeroBR(celula.itens)} itens`}
            </div>
          </div>
          );
        })}
      </div>
    </section>
  );
}

/** As sub-dimensões ainda não usadas, em abas — clicar numa linha desce um
 *  nível SEM sair do painel. É o empilhamento do pacote: "Rio › cidadãos" tem de
 *  ser uma pergunta possível, e ela se faz aqui, não voltando à tela. */
function DentroDoRecorte({
  recorte,
  aoDescer,
}: {
  recorte: Recorte;
  aoDescer: (chave: string, valor: string) => void;
}) {
  const [ativa, definirAtiva] = useState<string>(recorte.dentro[0]?.titulo ?? '');

  if (!recorte.dentro.length) return null;

  const bloco = recorte.dentro.find((candidata) => candidata.titulo === ativa) ?? recorte.dentro[0];

  return (
    <section>
      <h3 style={{ fontSize: 13, margin: '0 0 10px' }}>Dentro deste recorte</h3>
      <Abas
        abas={recorte.dentro.map((candidata) => ({
          id: candidata.titulo,
          rotulo: candidata.titulo,
        }))}
        ativa={bloco.titulo}
        aoTrocar={definirAtiva}
        rotulo="Sub-dimensão do recorte"
        prefixo="dentro"
      />
      <div
        role="tabpanel"
        //: `idDeAba` E NÃO INTERPOLAÇÃO DIRETA: o título tem espaço ("N2 Temas
        //: estratégicos"), e `aria-labelledby` é lista de ids separada por
        //: espaço — a referência quebrava em três que não existem. A régua usa
        //: a mesma função, e é isso que faz as duas pontas casarem.
        id={idDeAba('painel', bloco.titulo)}
        aria-labelledby={idDeAba('dentro', bloco.titulo)}
        style={{ paddingTop: 14 }}
      >
        {/* COLUNAS EMPILHADAS EM QUANTIDADE, do maior para o menor, por pedido:
            a barra de 100% igualava o atributo de 2 menções ao de 200. */}
        <ColunasEmpilhadas
          itens={bloco.dados.map((linha) => ({
            rotulo: comoTexto(linha.rotulo),
            positivo: comoNumero(linha.positivo ?? 0),
            neutro: comoNumero(linha.neutro ?? 0),
            negativo: comoNumero(linha.negativo ?? 0),
          }))}
          legenda={bloco.legenda.length ? bloco.legenda : undefined}
          //: MESMA REGRA DO CARTÃO: as abas são as mesmas em todo recorte, e a
          //: que não tem dado diz que a fonte não classificou aquele campo.
          vazio={`Nenhuma menção deste recorte traz ${rotuloNaFrase(bloco.titulo)}.`}
          aoClicar={
            bloco.recorta ? (rotulo) => aoDescer(bloco.recorta as string, rotulo) : undefined
          }
        />
      </div>
    </section>
  );
}
