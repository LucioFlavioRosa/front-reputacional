/** Todos os agregados do painel, derivados do recorte filtrado.
 *
 *  ESTE É O ÚNICO LUGAR QUE CALCULA AGREGADO NO FRONT.
 *
 *  O painel busca o recorte inteiro em `GET /api/interacoes` e deriva aqui,
 *  com teto de `TETO_DE_DERIVACAO` (5.000) registros.
 *
 *  ⚠ AS ROTAS `GET /api/metricas/*` JÁ EXISTEM E ESTÃO TESTADAS no backend —
 *  este arquivo simplesmente não as consome ainda. As regras estão duplicadas
 *  nos dois lados de propósito enquanto isso, e é dívida conhecida: mudar uma
 *  regra aqui sem mudar em `app/banco/consultas_metricas.py` do `back-reputacional`
 *  faz os dois números divergirem.
 *
 *  Migrar é trocar a origem SÓ NESTE ARQUIVO: nenhuma tela conhece de onde os
 *  números vêm.
 */

import {
  chaveDaSemana,
  chaveDoMes,
  chaveDoSemestre,
  diasDesde,
  tituloDaAgenda,
} from '@/dominio/formato';
import { CORES_DE_FRENTE, ROTULOS_DE_FRENTE, faixaDeRisco } from '@/dominio/frentes';
import type { FaixaDeRisco } from '@/dominio/frentes';
import { FRENTES } from '@/dominio/tipos';
import type {
  Alegacao,
  Dicionarios,
  Frente,
  GrupoDeStatus,
  Instituicao,
  Interacao,
  Interlocutor,
  PessoaAegea,
  Referencia,
} from '@/dominio/tipos';

/** Os diretórios que resolvem chave estrangeira em nome legível. */
export interface Catalogo {
  dicionarios: Dicionarios;
  instituicoes: Map<string, Instituicao>;
  interlocutores: Map<string, Interlocutor>;
  pessoas: Map<string, PessoaAegea>;
  /** A biblioteca inteira, ATIVAS E INATIVAS: a Administração precisa das
   *  duas; quem oferece referência a uma agenda filtra as ativas. Mora no
   *  catálogo pelo mesmo motivo dos outros: é opção de formulário, e opção
   *  cadastrada precisa aparecer em toda tela sem ninguém apertar F5. */
  referencias: Referencia[];
  /** O que está circulando, ATIVAS E INATIVAS — mesma razão das referências:
   *  a Administração precisa das duas, e quem oferece alegação a uma consulta
   *  filtra as ativas. */
  alegacoes: Alegacao[];
}

export function montarCatalogo(
  dicionarios: Dicionarios,
  instituicoes: Instituicao[],
  interlocutores: Interlocutor[],
  pessoas: PessoaAegea[],
  referencias: Referencia[] = [],
  alegacoes: Alegacao[] = [],
): Catalogo {
  return {
    dicionarios,
    instituicoes: new Map(instituicoes.map((i) => [i.id, i])),
    interlocutores: new Map(interlocutores.map((i) => [i.id, i])),
    pessoas: new Map(pessoas.map((p) => [p.id, p])),
    referencias,
    alegacoes,
  };
}

/* -- utilidades ----------------------------------------------------------- */

export interface ItemContado {
  chave: string;
  rotulo: string;
  total: number;
  cor?: string;
}

function contar<T>(itens: T[], chave: (item: T) => string | null | undefined): Map<string, number> {
  const contagem = new Map<string, number>();
  for (const item of itens) {
    const k = chave(item);
    if (k == null || k === '') continue;
    contagem.set(k, (contagem.get(k) ?? 0) + 1);
  }
  return contagem;
}

function ordenarDecrescente(contagem: Map<string, number>): ItemContado[] {
  return [...contagem.entries()]
    .map(([chave, total]) => ({ chave, rotulo: chave, total }))
    .sort((a, b) => b.total - a.total || a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
}

/* -- nomes ---------------------------------------------------------------- */

export function nomeDaInstituicao(catalogo: Catalogo, id: string): string {
  return catalogo.instituicoes.get(id)?.nome ?? '—';
}

export function nomeDoInterlocutor(catalogo: Catalogo, id: string | null): string {
  if (!id) return '—';
  return catalogo.interlocutores.get(id)?.nome ?? '—';
}

export function nomeDaPessoa(catalogo: Catalogo, id: string): string {
  return catalogo.pessoas.get(id)?.nome ?? '—';
}

export function nomeDoFormatoDeInteracao(catalogo: Catalogo, id: number | null): string {
  if (id == null) return '—';
  // RESOLVE PELOS DOIS, ativos e aposentados, pela mesma razão de
  // `nomesDosTemas`: `dicionarios.formatos_interacao` traz só os ativos porque
  // alimenta filtro e formulário, mas uma agenda de 2025 aponta para o tipo com
  // que FOI classificada. A `0060` aposentou `midia`, e sem isto cada uma
  // daquelas agendas mostra '—' — que a tela usa para "não informado", então o
  // dado não só desaparece: ele passa a afirmar outra coisa.
  //
  // `?? []` porque a chave é nova: um back anterior não a manda, e aí a
  // resolução volta a ser só pelos ativos em vez de estourar.
  const todos = [
    ...catalogo.dicionarios.formatos_interacao,
    ...(catalogo.dicionarios.formatos_interacao_inativos ?? []),
  ];
  return todos.find((f) => f.id === id)?.nome ?? '—';
}

export function nomeDaUnidade(catalogo: Catalogo, id: number | null): string {
  if (id == null) return '—';
  return catalogo.dicionarios.unidades_negocio.find((u) => u.id === id)?.nome ?? '—';
}

export function nomeDaEsfera(catalogo: Catalogo, id: number | null): string {
  if (id == null) return '—';
  return catalogo.dicionarios.esferas.find((e) => e.id === id)?.nome ?? '—';
}

export function rotuloDeCodigo(
  catalogo: Catalogo,
  dicionario: keyof Dicionarios,
  codigo: string | null,
): string {
  if (!codigo) return '—';
  const lista = catalogo.dicionarios[dicionario] as { codigo: string; nome: string }[];
  return lista.find((item) => item.codigo === codigo)?.nome ?? codigo;
}

/** O nome do nível de relevância, como está no banco.
 *
 *  NÃO monte `Tier ${n}` na tela. Os nomes vivem em `relevancia` e são
 *  editáveis por `update`: trocar 'Tier 4' por 'Regional' tem de mudar a Base,
 *  a Ficha e o resumo do recorte junto com o filtro. Enquanto quatro telas
 *  montavam o texto sozinhas, renomear mudava só o dropdown, e a mesma
 *  interação aparecia como "Regional" num lugar e "Tier 5" no outro.
 *
 *  O `?? \`Tier ${tier}\`` no fim cobre o registro cujo nível foi desativado:
 *  ele sai do dicionário, mas os registros que já o usavam continuam existindo
 *  e precisam mostrar alguma coisa.
 */
/** O cadastro desta agenda está incompleto? E o que falta nele.
 *
 *  O DESTAQUE PARA REVISAR DEPOIS. A importação de planilha deixou de barrar
 *  nome que não está no cadastro: a instituição nasce com o que houver e fica
 *  incompleta até alguém completá-la na plataforma. Sem um destaque, "fica
 *  incompleta" quer dizer "ninguém nunca mais olha".
 *
 *  É A RELEVÂNCIA DA INSTITUIÇÃO, e a medida é que escolheu. A primeira ideia era
 *  "instituição sem categoria de público", mas das 99 instituições que aparecem
 *  em agendas apenas 58 têm categoria — a ausência é o ESTADO NORMAL, e acenderia
 *  em 250 das 544 agendas. Alerta que acende em metade da Base ensina a ignorar
 *  alerta. Tier, ao contrário, está preenchido em 99 das 99: a ausência dele não
 *  existe hoje, então quando aparecer significa algo.
 *
 *  E SE APAGA SOZINHO, que é a razão de ser derivado em vez de gravado: no
 *  momento em que alguém põe a relevância no Cadastro de instituições, o destaque
 *  desaparece de toda agenda daquela instituição, sem ninguém ter de "marcar como
 *  revisado" uma por uma.
 *
 *  NÃO CONFUNDIR OS DOIS TIERS. `interacao.tier` é a relevância DAQUELA agenda, e
 *  a ficha já a lista entre os campos sem preenchimento. Este é o tier da
 *  INSTITUIÇÃO, que vem do cadastro — e é o que o cadastro automático não tem
 *  como saber a partir de um nome escrito numa célula.
 *
 *  O INTERLOCUTOR NÃO ENTRA: medido, dos 129 cadastrados, e-mail e área estão
 *  vazios em 129 e o cargo em 55. Não há ali nada cuja ausência queira dizer
 *  "incompleto".
 */
export function oQueFaltaNoCadastroDaAgenda(
  catalogo: Catalogo,
  interacao: Interacao,
): { nome: string; falta: string[] } | null {
  const instituicao = catalogo.instituicoes.get(interacao.instituicao_id);
  if (!instituicao) return null;
  const falta: string[] = [];
  if (!instituicao.tier) falta.push('relevância');
  return falta.length ? { nome: instituicao.nome, falta } : null;
}

export function rotuloDeRelevancia(
  catalogo: Catalogo | null,
  tier: number | null,
): string {
  if (!tier) return '—';
  return catalogo?.dicionarios.relevancias.find((n) => n.id === tier)?.nome ?? `Tier ${tier}`;
}

/** Nome de tema por id, ATIVO OU NÃO.
 *
 *  Resolver pelos dois dicionários é o ponto: `dicionarios.temas` traz só os
 *  ativos, porque alimenta filtro e formulário, mas um registro antigo aponta
 *  para o tema com que foi classificado — e esse tema pode ter sido aposentado
 *  desde então. A `0058` desativou 45 de uma vez ao trocar a taxonomia pela v4.
 *
 *  O QUE ACONTECIA SEM ISTO era pior que um nome faltando, e foi achado de
 *  revisão em 08/10/2026: a série mensal vem do servidor, que agrupa por
 *  `Tema.nome` sem filtrar `ativo`, e mostrava "Regulação"; esta função
 *  descartava o mesmo id, então a agenda aparecia sem tema na tela e não entrava
 *  no KPI por tema. O mesmo dado com três respostas no mesmo produto.
 *
 *  `?? []` porque o campo é novo: um back mais antigo não o manda, e aí a
 *  resolução volta a ser só pelos ativos em vez de estourar a tela.
 */
function mapaDeTemas(catalogo: Catalogo): Map<number, string> {
  return new Map(
    [
      ...catalogo.dicionarios.temas,
      ...(catalogo.dicionarios.temas_inativos ?? []),
    ].map((t) => [t.id, t.nome] as [number, string]),
  );
}

export function nomesDosTemas(catalogo: Catalogo, ids: number[]): string[] {
  const porId = mapaDeTemas(catalogo);
  return ids.map((id) => porId.get(id)).filter((n): n is string => Boolean(n));
}

/** Os três níveis da taxonomia de temas v4: o atributo (N1, `blocos_tema`), o
 *  tema estratégico (N2, `macro_temas`) e o tema propriamente dito (N3, os
 *  104 de `temas`). Uma interação guarda só os N3; os de cima se derivam. */
export type NivelDeTema = 'n1' | 'n2' | 'n3';

//: "ATRIBUTO", e não "Pilar" — por pedido (2026-10-16), a palavra sai de toda
//: a aplicação.
export const ROTULO_DO_NIVEL_DE_TEMA: Record<NivelDeTema, string> = {
  n1: 'Atributo (N1)',
  n2: 'Tema estratégico (N2)',
  n3: 'Subtema (N3)',
};

/** Os nomes dos temas de uma interação NO NÍVEL pedido, sem repetir: dois N3
 *  do mesmo pilar contam UMA vez para o pilar — a interação tratou de
 *  Governança, não "duas vezes de Governança".
 *
 *  Tema sem N2 (os aposentados antes da v4) não sobe de nível: ele aparece no
 *  N3, pelo nome, e fica fora de N1/N2 — não há pilar a inventar para ele. */
export function nomesDosTemasNoNivel(
  catalogo: Catalogo,
  ids: number[],
  nivel: NivelDeTema = 'n3',
): string[] {
  if (nivel === 'n3') return nomesDosTemas(catalogo, ids);
  const temas = new Map(
    [...catalogo.dicionarios.temas, ...(catalogo.dicionarios.temas_inativos ?? [])].map(
      (t) => [t.id, t] as const,
    ),
  );
  const macros = new Map((catalogo.dicionarios.macro_temas ?? []).map((m) => [m.id, m] as const));
  const blocos = new Map((catalogo.dicionarios.blocos_tema ?? []).map((b) => [b.id, b] as const));
  const nomes = new Set<string>();
  for (const id of ids) {
    const macro = macros.get(temas.get(id)?.macro_tema_id ?? -1);
    if (!macro) continue;
    const nome = nivel === 'n2' ? macro.nome : blocos.get(macro.bloco_tema_id)?.nome;
    if (nome) nomes.add(nome);
  }
  return [...nomes];
}

/** O id de um N1 ou N2 pelo nome — para o clique num gráfico daquele nível
 *  virar filtro (`temasN1`/`temasN2` no recorte). */
export function idDoTemaNoNivel(
  catalogo: Catalogo,
  nivel: 'n1' | 'n2',
  nome: string,
): number | undefined {
  const lista = nivel === 'n1' ? catalogo.dicionarios.blocos_tema : catalogo.dicionarios.macro_temas;
  return (lista ?? []).find((item) => item.nome === nome)?.id;
}

/** Um id só. Devolve o número como texto quando nem assim resolve — é o que a
 *  Biblioteca e os Documentos da Reunião já faziam, e vale manter: ali o id
 *  aparece sozinho numa coluna, e um branco não diria nada a quem administra.
 */
export function nomeDoTema(catalogo: Catalogo, id: number): string {
  return mapaDeTemas(catalogo).get(id) ?? String(id);
}

export function grupoDoStatus(catalogo: Catalogo, codigo: string): GrupoDeStatus | null {
  return catalogo.dicionarios.status.find((s) => s.codigo === codigo)?.grupo ?? null;
}

/* -- KPIs ----------------------------------------------------------------- */

export interface Kpis {
  institucionais: number;
  imprensa: { total: number; atendidas: number; taxa: number };
  eventos: number;
  investidores: { total: number; internacionais: number };
  legislativo: number;
  tier1: { total: number; percentual: number };
}

export function kpis(interacoes: Interacao[], catalogo: Catalogo): Kpis {
  const porFrente = (frente: Frente) => interacoes.filter((i) => i.frente === frente);

  const imprensa = porFrente('imprensa');
  const atendidas = imprensa.filter((i) => grupoDoStatus(catalogo, i.status) === 'resolvido');
  const investidores = porFrente('investidores');
  const tier1 = interacoes.filter((i) => i.tier === 1);

  return {
    institucionais: porFrente('governo').length + porFrente('parceiros').length,
    imprensa: {
      total: imprensa.length,
      atendidas: atendidas.length,
      taxa: imprensa.length ? atendidas.length / imprensa.length : 0,
    },
    eventos: porFrente('eventos').length,
    investidores: {
      total: investidores.length,
      internacionais: investidores.filter((i) => i.uf === 'IN').length,
    },
    legislativo: porFrente('legislativo').length,
    tier1: {
      total: tier1.length,
      percentual: interacoes.length ? tier1.length / interacoes.length : 0,
    },
  };
}

export interface ResumoDeClima {
  total: number;
  positivas: number;
  negativas: number;
}

/** Total e a quebra positivas/negativas por clima, para uma ou mais frentes
 *  somadas — sobre o recorte inteiro, a mesma base que os outros KPIs do
 *  cabeçalho usam (sem janela de data própria).
 *
 *  Positiva = clima `propositivo`; negativa = `tenso`. Sem clima registrado
 *  ou `neutro` não entram em nenhuma das duas — mesmo critério de
 *  `scorePorTema` e `BarraDivergente`.
 *
 *  Aceita mais de uma frente para o caso de soma (`institucionais` = governo
 *  + parceiros), sem duplicar o filtro em cada card. */
export function resumoDeClimaPorFrente(interacoes: Interacao[], frentes: Frente[]): ResumoDeClima {
  const doGrupo = interacoes.filter((i) => frentes.includes(i.frente));
  return {
    total: doGrupo.length,
    positivas: doGrupo.filter((i) => i.clima === 'propositivo').length,
    negativas: doGrupo.filter((i) => i.clima === 'tenso').length,
  };
}

/* -- painel: tier, área e público ------------------------------------------ */

//: Paleta da rosca de tier e de `temasMaisRecorrentes` — por posição no
//: ranking, não por área: "Temas no tempo" compara várias séries lado a
//: lado, e cor por área (só 3 possíveis) colidia entre temas diferentes.
//: A rosca de área tem a própria paleta, fixa por identidade (`CATEGORIAS_DE_AREA`).
const PALETA_DO_PAINEL = ['#0027BD', '#17E3CB', '#A11FFF', '#FE952B', '#E12379', '#F8DC00'];

export interface CategoriaDeArea {
  rotulo: string;
  nomes: string[];
  cor: string;
}

//: AS QUATRO CATEGORIAS QUE O PAINEL TRATA COMO "área interna" — nomeadas, e
//: não "as N primeiras do dicionário": uma área pode ganhar ou perder linha
//: (migrations 0029/0032/0033) sem que a tela reaja sozinha trocando quais
//: categorias existem. UM LUGAR SÓ: usada tanto pelas 4 tabelas fixas do
//: Painel (`interacoesPorAreaFixa`) quanto pela rosca/histórico de
//: "Interações por áreas" (`porArea`/`climaPorArea`) — antes cada um tinha a
//: própria lista, e podiam divergir sem ninguém perceber.
//:
//: O RÓTULO É DA TELA — o dicionário chama essa linha de "Operações
//: Financeiras" (`codigo: 'operacoes_financeiras'`). Ela foi exibida como
//: "Mercado de Capitais" por um tempo; por pedido voltou a "Operações
//: financeiras". Mudar o rótulo aqui não pede migration no back, mesmo padrão
//: de `governo` → "Entidades" em `dominio/frentes.ts`.
//: ANTES ERAM TRÊS CATEGORIAS: "Relações com Investidores" e "Operações
//: Financeiras" viviam somadas numa só ("RI & Oper. Financeiras"); a pedido,
//: separaram em duas fixas.
//:
//: CORES DA PALETA OFICIAL DA AEGEA, FIXAS POR CATEGORIA — não por posição
//: no ranking: com `PALETA_DE_AREAS[indice]` a cor de "Comunicação" mudava
//: conforme ela subia ou descia de posição entre um recorte e outro. Evita
//: Azul Mar de propósito: já é a cor de Imprensa/Comunicação em outros
//: gráficos do sistema, e repeti-la aqui confundiria as duas coisas.
export const CATEGORIAS_DE_AREA: CategoriaDeArea[] = [
  { rotulo: 'Comunicação', nomes: ['Comunicação'], cor: '#E12379' }, // Magenta Pitaia
  { rotulo: 'Operações financeiras', nomes: ['Operações Financeiras'], cor: '#FE952B' }, // Laranja Baía
  {
    rotulo: 'Relações com Investidores',
    nomes: ['Relações com Investidores'],
    cor: '#A11FFF', // Roxo Açaí
  },
  {
    rotulo: 'Relações Institucionais',
    nomes: ['Relações Institucionais'],
    cor: '#17E3CB', // Turquesa Rio
  },
];

//: Cores para uma área que a Administração acrescentar e que nenhuma das
//: categorias fixas conhece — a área vira categoria própria, com uma cor
//: da paleta oficial que ainda não está em uso acima.
const CORES_PARA_AREAS_NOVAS = ['#FE952B', '#F8DC00', '#0027BD'];

/** AS CATEGORIAS DE ÁREA NASCEM DO DICIONÁRIO. As três fixas acima valem
 *  enquanto os nomes delas existirem em `areas_pessoa`; toda área ativa que
 *  nenhuma delas cobre vira uma categoria própria, com o nome da área. Sem
 *  isto, uma área acrescentada na Administração seria contada em lugar
 *  nenhum do Painel — existiria no cadastro e não no que a plataforma
 *  mostra. UM LUGAR SÓ: todo consumidor passa por aqui, nunca por
 *  `CATEGORIAS_DE_AREA` direto. */
export function categoriasDeArea(catalogo: Catalogo): CategoriaDeArea[] {
  const cobertos = new Set(CATEGORIAS_DE_AREA.flatMap((c) => c.nomes));
  const novas = catalogo.dicionarios.areas_pessoa
    .filter((a) => !cobertos.has(a.nome))
    .map((a, indice) => ({
      rotulo: a.nome,
      nomes: [a.nome],
      cor: CORES_PARA_AREAS_NOVAS[indice % CORES_PARA_AREAS_NOVAS.length],
    }));
  return [...CATEGORIAS_DE_AREA, ...novas];
}

//: Os ids ATIVOS de cada categoria, resolvidos contra o dicionário do
//: momento — uma área desativada nunca entra aqui (o dicionário só traz as
//: ativas), e por isso nunca conta em `porArea`/`climaPorArea`/
//: `interacoesPorAreaFixa`: os dados continuam no banco, só saem da leitura.
export function idsPorCategoriaDeArea(catalogo: Catalogo): Map<string, Set<number>> {
  const mapa = new Map<string, Set<number>>();
  for (const categoria of categoriasDeArea(catalogo)) {
    mapa.set(
      categoria.rotulo,
      new Set(
        catalogo.dicionarios.areas_pessoa
          .filter((a) => categoria.nomes.includes(a.nome))
          .map((a) => a.id),
      ),
    );
  }
  return mapa;
}

//: Reativo na BASE da pilha, propositivo no topo — os códigos de clima não
//: mudam (só o nome exibido), então a ordem não se perde num rename. A pilha
//: desenha o primeiro segmento em cima, por isso a lista vai invertida; um
//: clima novo cai no fim.
const ORDEM_DO_CLIMA = ['propositivo', 'neutro', 'tenso'];

/** As colunas de clima com os segmentos na ordem da pilha. Copia — nunca
 *  reordena o derivado original. */
export function comReativoNaBase(colunas: ColunaMensal[]): ColunaMensal[] {
  const posicao = (chave: string) => {
    const indice = ORDEM_DO_CLIMA.indexOf(chave);
    return indice === -1 ? ORDEM_DO_CLIMA.length : indice;
  };
  return colunas.map((coluna) => ({
    ...coluna,
    segmentos: [...coluna.segmentos].sort((a, b) => posicao(a.chave) - posicao(b.chave)),
  }));
}

/** O que as listas fixas do front dizem e o dicionário não — ou vice-versa.
 *
 *  `FRENTES`, `ROTULOS_DE_FRENTE` e `CORES_DE_FRENTE` são fixas no código
 *  porque `Frente` é um tipo, e o tipo não nasce em tempo de execução. O
 *  dicionário `frentes` (código, nome, cor) é a fonte; esta função é o que
 *  acusa a divergência na carga do catálogo, em vez de deixar o Painel
 *  mostrar um nome ou uma cor que a Administração não reconhece. Devolve
 *  mensagens; vazio é alinhado. */
export function divergenciasDoCatalogo(catalogo: Catalogo): string[] {
  const avisos: string[] = [];
  const noDicionario = new Map(catalogo.dicionarios.frentes.map((f) => [f.codigo, f]));
  for (const codigo of FRENTES) {
    const frente = noDicionario.get(codigo);
    if (!frente) {
      avisos.push(`A frente "${codigo}" existe no código e não no dicionário.`);
      continue;
    }
    if (frente.nome !== ROTULOS_DE_FRENTE[codigo]) {
      avisos.push(
        `A frente "${codigo}" chama-se "${frente.nome}" no dicionário e "${ROTULOS_DE_FRENTE[codigo]}" no código.`,
      );
    }
    if (frente.cor_hex.toLowerCase() !== CORES_DE_FRENTE[codigo].toLowerCase()) {
      avisos.push(
        `A frente "${codigo}" tem a cor ${frente.cor_hex} no dicionário e ${CORES_DE_FRENTE[codigo]} no código.`,
      );
    }
  }
  for (const codigo of noDicionario.keys()) {
    if (!(FRENTES as readonly string[]).includes(codigo)) {
      avisos.push(`A frente "${codigo}" existe no dicionário e não no código.`);
    }
  }
  return avisos;
}

/** Quantas interações em cada nível de relevância — sempre um item por
 *  tier cadastrado (`catalogo.dicionarios.relevancias`), mesmo os com zero
 *  neste recorte: é o que faz a rosca sempre ter o mesmo número de fatias,
 *  em vez de encolher quando um tier fica sem registro. */
export function porTier(interacoes: Interacao[], catalogo: Catalogo): ItemContado[] {
  const contagem = new Map<number, number>();
  for (const interacao of interacoes) {
    if (interacao.tier == null) continue;
    contagem.set(interacao.tier, (contagem.get(interacao.tier) ?? 0) + 1);
  }

  return [...catalogo.dicionarios.relevancias]
    .sort((a, b) => a.ordem - b.ordem)
    .map((nivel, indice) => ({
      chave: String(nivel.id),
      rotulo: nivel.nome,
      total: contagem.get(nivel.id) ?? 0,
      cor: PALETA_DO_PAINEL[indice % PALETA_DO_PAINEL.length],
    }));
}

/** O top instituições de CADA tier, à parte — é o que a rosca mostra no
 *  tooltip ao passar o mouse numa fatia, sem esperar o clique (que troca o
 *  recorte inteiro). Uma chave por tier presente neste recorte; tier sem
 *  nenhuma interação simplesmente não entra no mapa. */
export function topInstituicoesPorTier(
  interacoes: Interacao[],
  catalogo: Catalogo,
  quantos = 5,
): Record<string, ItemContado[]> {
  const porTierLocal = new Map<number, Interacao[]>();
  for (const interacao of interacoes) {
    if (interacao.tier == null) continue;
    const lista = porTierLocal.get(interacao.tier) ?? [];
    lista.push(interacao);
    porTierLocal.set(interacao.tier, lista);
  }

  const resultado: Record<string, ItemContado[]> = {};
  for (const [tier, lista] of porTierLocal.entries()) {
    resultado[String(tier)] = ranking(lista, catalogo, 'entidade', quantos);
  }
  return resultado;
}

/** As quatro categorias de área interna (`CATEGORIAS_DE_AREA`), com quantas
 *  interações cada uma tem neste recorte — MULTIVALORADO: uma interação com
 *  áreas de duas categorias diferentes soma nas duas; dentro de uma mesma
 *  categoria (se algum dia voltar a somar mais de uma área real), conta uma
 *  vez só, mesmo tocando as duas áreas dela — o mesmo critério OR de
 *  `interacoesPorAreaFixa`.
 *
 *  Uma área sem categoria correspondente (desativada depois de a interação
 *  já ter sido gravada com ela) simplesmente não conta em lugar nenhum: os
 *  dados continuam no banco, só saem desta leitura — ver
 *  `idsPorCategoriaDeArea`. */
export function porArea(interacoes: Interacao[], catalogo: Catalogo): ItemContado[] {
  const idsPorRotulo = idsPorCategoriaDeArea(catalogo);

  return categoriasDeArea(catalogo).map((categoria) => {
    const ids = idsPorRotulo.get(categoria.rotulo)!;
    return {
      chave: categoria.rotulo,
      rotulo: categoria.rotulo,
      total: interacoes.filter((i) => i.areas.some((id) => ids.has(id))).length,
      cor: categoria.cor,
    };
  }).sort((a, b) => b.total - a.total);
}

export interface QuebraDeClima {
  propositivo: number;
  neutro: number;
  tenso: number;
}

/** A quebra de clima de cada TEMA — o que o tooltip da rosca "% de Interações
 *  por Temas" mostra ao passar o mouse. Mesma chave de `temasMaisRecorrentes`
 *  (o nome do tema). Sem clima registrado não entra em nenhuma das três
 *  contagens, mesmo critério de `scorePorTema`; uma interação com três temas
 *  conta nos três, mesmo critério de `nomesDosTemas`. */
export function climaPorTema(
  interacoes: Interacao[],
  catalogo: Catalogo,
): Record<string, QuebraDeClima> {
  const porNome = new Map<string, Interacao[]>();
  for (const interacao of interacoes) {
    if (!interacao.clima) continue;
    for (const nome of nomesDosTemas(catalogo, interacao.temas)) {
      const lista = porNome.get(nome) ?? [];
      lista.push(interacao);
      porNome.set(nome, lista);
    }
  }

  const contagem: Record<string, QuebraDeClima> = {};
  for (const [nome, doGrupo] of porNome) {
    contagem[nome] = {
      propositivo: doGrupo.filter((i) => i.clima === 'propositivo').length,
      neutro: doGrupo.filter((i) => i.clima === 'neutro').length,
      tenso: doGrupo.filter((i) => i.clima === 'tenso').length,
    };
  }
  return contagem;
}

export interface ScoreDeInstituicao {
  chave: string;
  rotulo: string;
  total: number;
  positivas: number;
  negativas: number;
  score: number;
}

/** O placar de clima por instituição ("público"): só quem tem clima
 *  registrado entra na conta, o score é (proativas − reativas) ÷ total em
 *  pontos de −100 a 100. Os `quantos` com MAIS interações entram primeiro —
 *  e a ordem final é a mesma, da maior para a menor quantidade: é "com quem
 *  falamos mais, e como está indo", não um ranking de pior para melhor
 *  score (esse já existe em `scorePorTema`/`scorePorArea`). */
export function scorePorInstituicao(
  interacoes: Interacao[],
  catalogo: Catalogo,
  quantos = 5,
): ScoreDeInstituicao[] {
  const contagem = new Map<string, { total: number; positivas: number; negativas: number }>();

  for (const interacao of interacoes) {
    if (!interacao.clima) continue;
    const nome = nomeDaInstituicao(catalogo, interacao.instituicao_id);
    if (nome === '—') continue;
    const atual = contagem.get(nome) ?? { total: 0, positivas: 0, negativas: 0 };
    atual.total += 1;
    if (interacao.clima === 'propositivo') atual.positivas += 1;
    if (interacao.clima === 'tenso') atual.negativas += 1;
    contagem.set(nome, atual);
  }

  const todos: ScoreDeInstituicao[] = [...contagem.entries()].map(([nome, c]) => ({
    chave: nome,
    rotulo: nome,
    total: c.total,
    positivas: c.positivas,
    negativas: c.negativas,
    score: Math.round(((c.positivas - c.negativas) / c.total) * 100),
  }));

  return todos
    .sort((a, b) => b.total - a.total)
    .slice(0, quantos);
}

/* -- séries mensais ------------------------------------------------------- */

export interface Segmento {
  chave: string;
  rotulo: string;
  cor: string;
  total: number;
}

export interface ColunaMensal {
  /** A chave do período agrupado — "2026-05" quando `granularidade` é `mes`
   *  (o caso original), mas também "2026-05-04" (segunda-feira da semana) ou
   *  "2026-S1" quando é `semana` ou `semestre`. O campo continua `mes` de
   *  propósito: renomeá-lo obrigaria a mudar `BarrasEmpilhadas` e a Preparar
   *  agenda (que usa a chave como rótulo "Antes"/"Depois"), e nenhum dos dois
   *  precisa saber COMO a chave foi montada — só que ela ordena por
   *  `localeCompare` e que existe um rótulo pronto para exibir por cima dela. */
  mes: string;
  total: number;
  segmentos: Segmento[];
  /** O período NÃO TEM BASE — e isso não é zero.
   *
   *  Um mês sem export do fornecedor e um mês em que nada aconteceu se
   *  desenhariam iguais: coluna rente ao chão. A barra hachurada e o "—" no
   *  topo separam os dois, e é a diferença entre "o mês foi tranquilo" e "o
   *  dado não chegou". */
  semBase?: boolean;
}

export type Granularidade = 'semana' | 'mes' | 'semestre';

/** Exportada para quem precisa saber a QUE período uma data pertence depois
 *  que a coluna já existe — ex.: `Painel` filtrando as interações de uma
 *  coluna do gráfico para o tooltip. Reusar esta função em vez de comparar
 *  `data_interacao.startsWith(coluna.mes)` é o que faz o filtro funcionar
 *  também em semana e semestre, onde a chave não é um prefixo da data. */
export function chaveDoPeriodo(iso: string, granularidade: Granularidade): string {
  if (granularidade === 'semana') return chaveDaSemana(iso);
  if (granularidade === 'semestre') return chaveDoSemestre(iso);
  return chaveDoMes(iso);
}

/** Série empilhada por período. `categorias` define a ordem e as cores da
 *  pilha; `categoriasDe` diz a que categorias cada interação pertence — uma
 *  só, no caso de frente e clima, várias no caso de tema.
 *
 *  `granularidade` default `'mes'`: é a leitura original, e a chamada de três
 *  argumentos continua valendo para quem não escolhe outra. */
export function serieMensal(
  interacoes: Interacao[],
  categorias: { chave: string; rotulo: string; cor: string }[],
  categoriasDe: (interacao: Interacao) => string[],
  granularidade: Granularidade = 'mes',
): ColunaMensal[] {
  const periodos = new Map<string, Map<string, number>>();

  for (const interacao of interacoes) {
    const periodo = chaveDoPeriodo(interacao.data_interacao, granularidade);
    if (!periodos.has(periodo)) periodos.set(periodo, new Map());
    const contagem = periodos.get(periodo)!;
    for (const categoria of categoriasDe(interacao)) {
      contagem.set(categoria, (contagem.get(categoria) ?? 0) + 1);
    }
  }

  return [...periodos.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mes, contagem]) => {
      const segmentos = categorias
        .map((categoria) => ({ ...categoria, total: contagem.get(categoria.chave) ?? 0 }))
        .filter((segmento) => segmento.total > 0);
      return {
        mes,
        // Em temas o total é a soma das ocorrências de tag, não de registros:
        // uma interação com três temas conta três vezes na pilha.
        total: segmentos.reduce((soma, s) => soma + s.total, 0),
        segmentos,
      };
    });
}

/** Quantos passos de `granularidade` separam duas chaves — "2" entre dois
 *  meses vizinhos, "0" para a mesma chave. Mesma conta de passo que os três
 *  laços de `completarPeriodos` já fazem; existe em separado só para medir a
 *  distância sem precisar percorrê-la. */
function distanciaEntrePeriodos(a: string, b: string, granularidade: Granularidade): number {
  if (granularidade === 'semana') {
    const milissegundosPorSemana = 7 * 24 * 60 * 60 * 1000;
    return Math.round(
      (new Date(`${b}T00:00:00`).getTime() - new Date(`${a}T00:00:00`).getTime()) /
        milissegundosPorSemana,
    );
  }
  if (granularidade === 'semestre') {
    const [anoA, semestreA] = a.split('-S').map(Number);
    const [anoB, semestreB] = b.split('-S').map(Number);
    return (anoB - anoA) * 2 + (semestreB - semestreA);
  }
  const [anoA, mesA] = a.split('-').map(Number);
  const [anoB, mesB] = b.split('-').map(Number);
  return (anoB - anoA) * 12 + (mesB - mesA);
}

//: Em períodos (meses, semanas ou semestres — o que a granularidade atual
//: usa), não em tempo absoluto. Três parece pouco para "isto é um outlier",
//: mas o objetivo não é detectar outlier em geral — é impedir que um vão maior
//: que isto force o eixo inteiro a se esticar para trás. Ajustar aqui é ajustar
//: só o quão longe um buraco pode ir antes de a coluna do outro lado dele
//: deixar de entrar no preenchimento.
const LIMITE_DE_VAO_ANTES_DE_CORTAR = 3;

/** Descarta colunas isoladas do INÍCIO da série quando o vão até a próxima
 *  coluna com dado é maior que `LIMITE_DE_VAO_ANTES_DE_CORTAR` períodos.
 *
 *  SEM ISTO, um único registro muito antigo — um lançamento retroativo, um
 *  dado de teste fora da janela normal — vira o primeiro ponto da série, e
 *  `completarPeriodos` preenche cada período vazio entre ele e o resto: dezenas
 *  de colunas zeradas empurrando os dados de verdade para uma faixa estreita à
 *  direita. O registro em si não é descartado — ele continua contando nos
 *  KPIs e em qualquer tela que não seja este gráfico; só não força o eixo
 *  deste componente a se esticar até ele.
 *
 *  Só corta do INÍCIO: um vão grande no MEIO ou no FIM da série continua
 *  sendo preenchido normalmente — é o comportamento que já existia, e que faz
 *  sentido para atividade que para e recomeça dentro do período em curso.
 *
 *  E SÓ CORTA QUANDO O QUE SOBRA DEPOIS É CLARAMENTE MAIOR que o que está
 *  saindo — achado em produção (02/12/2026, "sem filtros"): dois registros
 *  antigos e próximos ENTRE SI, mas os dois longe da base de verdade,
 *  driblavam a versão anterior desta função (ela só olhava o vão até o
 *  PRÓXIMO ponto — pequeno entre os dois isolados — e parava aí, achando que
 *  a série real já tinha começado). Contar os dois lados do vão resolve isto
 *  sem arriscar cortar um vão genuíno perto do FIM da série: um ponto tardio
 *  sozinho (ver o teste "preenche um vão grande... quando ele NÃO é o
 *  início") deixaria só 1 do lado de cá contra 2 do lado de lá — não é
 *  maioria, e por isso não corta. */
function cortarVaoInicial(
  colunas: ColunaMensal[],
  granularidade: Granularidade,
): ColunaMensal[] {
  let inicio = 0;
  for (let i = inicio; i < colunas.length - 1; i++) {
    const vao = distanciaEntrePeriodos(colunas[i].mes, colunas[i + 1].mes, granularidade);
    if (vao <= LIMITE_DE_VAO_ANTES_DE_CORTAR) continue;
    const cortados = i + 1 - inicio;
    const restantes = colunas.length - (i + 1);
    if (restantes > cortados) inicio = i + 1;
  }
  return colunas.slice(inicio);
}

/** Preenche períodos sem registro, para o eixo não pular buracos — em
 *  qualquer granularidade, cada uma com sua própria forma de "andar um passo"
 *  entre a primeira e a última chave. */
export function completarPeriodos(
  colunas: ColunaMensal[],
  granularidade: Granularidade = 'mes',
): ColunaMensal[] {
  if (colunas.length < 2) return colunas;

  const porChave = new Map(colunas.map((c) => [c.mes, c]));
  const [primeira] = cortarVaoInicial(colunas, granularidade);
  const ultima = colunas[colunas.length - 1];
  const vazia = (chave: string): ColunaMensal => ({ mes: chave, total: 0, segmentos: [] });
  const completas: ColunaMensal[] = [];

  if (granularidade === 'semana') {
    const cursor = new Date(`${primeira.mes}T00:00:00`);
    const fim = new Date(`${ultima.mes}T00:00:00`);
    while (cursor <= fim) {
      const chave = cursor.toISOString().slice(0, 10);
      completas.push(porChave.get(chave) ?? vazia(chave));
      cursor.setDate(cursor.getDate() + 7);
    }
    return completas;
  }

  if (granularidade === 'semestre') {
    let [ano, semestre] = primeira.mes.split('-S').map(Number);
    const [anoFim, semestreFim] = ultima.mes.split('-S').map(Number);
    while (ano < anoFim || (ano === anoFim && semestre <= semestreFim)) {
      const chave = `${ano}-S${semestre}`;
      completas.push(porChave.get(chave) ?? vazia(chave));
      semestre += 1;
      if (semestre > 2) {
        semestre = 1;
        ano += 1;
      }
    }
    return completas;
  }

  const cursor = new Date(`${primeira.mes}-01T00:00:00`);
  const fim = new Date(`${ultima.mes}-01T00:00:00`);
  while (cursor <= fim) {
    const chave = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
    completas.push(porChave.get(chave) ?? vazia(chave));
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return completas;
}

/** Os temas mais recorrentes do recorte, já com a contagem.
 *
 *  Serve tanto como categorias da série empilhada quanto como ranking, e por
 *  isso devolve `total`: jogar a contagem fora obrigaria quem monta o ranking a
 *  recontar, e duas contagens da mesma base são duas chances de divergir.
 *
 *  A COR É POR POSIÇÃO NO RANKING (`PALETA_DO_PAINEL`), não pela área
 *  dominante do tema: "Temas no tempo" compara até `quantos` séries lado a
 *  lado, e a cor é o principal jeito de diferenciar uma da outra — com só 3
 *  cores possíveis (uma por categoria de área) e até 5 temas, duas ou mais
 *  acabavam saindo idênticas, o que atrapalha exatamente a comparação que o
 *  gráfico existe para fazer. Ligar a cor à área É uma ideia com valor (ver
 *  discussão em torno do commit que introduziu isso), mas como um indicador
 *  COMPLEMENTAR ao lado do tema — não substituindo a cor da série. */
export function temasMaisRecorrentes(
  interacoes: Interacao[],
  catalogo: Catalogo,
  quantos = 5,
  nivel: NivelDeTema = 'n3',
): { chave: string; rotulo: string; cor: string; total: number }[] {
  const contagem = new Map<string, number>();

  for (const interacao of interacoes) {
    for (const nome of nomesDosTemasNoNivel(catalogo, interacao.temas, nivel)) {
      contagem.set(nome, (contagem.get(nome) ?? 0) + 1);
    }
  }

  return ordenarDecrescente(contagem)
    .slice(0, quantos)
    .map((item, indice) => ({
      chave: item.chave,
      rotulo: item.rotulo,
      total: item.total,
      cor: PALETA_DO_PAINEL[indice % PALETA_DO_PAINEL.length],
    }));
}

/** As categorias de público mais recorrentes do recorte — MESMA IDEIA de
 *  `temasMaisRecorrentes` (contagem simples, cor por posição no ranking),
 *  para o "Top 5 público" ao lado da rosca em "% de Interações por Temas".
 *
 *  Diferente de `scorePorCategoriaPublico` (que soma positivas/negativas
 *  para o Termômetro por Público): aqui é só volume, a mesma métrica de
 *  "Top 5 temas" — por isso a chave é `String(categoria_publico_id)`, e não
 *  o `score` daquele outro cálculo. `categoria_publico_id` mora na
 *  Instituição, não na Interação — junta pelo catálogo, mesma lógica de
 *  `Recorte.categoriaPublico`. */
export function categoriasPublicoMaisRecorrentes(
  interacoes: Interacao[],
  catalogo: Catalogo,
  quantos = 5,
): { chave: string; rotulo: string; cor: string; total: number }[] {
  const contagem = new Map<number, number>();

  for (const interacao of interacoes) {
    const categoriaId = catalogo.instituicoes.get(interacao.instituicao_id)?.categoria_publico_id;
    if (categoriaId == null) continue;
    contagem.set(categoriaId, (contagem.get(categoriaId) ?? 0) + 1);
  }

  const nomePorId = new Map(catalogo.dicionarios.categorias_publico.map((c) => [c.id, c.nome]));

  return [...contagem.entries()]
    .map(([id, total]) => ({ chave: String(id), rotulo: nomePorId.get(id) ?? '—', total }))
    .sort((a, b) => b.total - a.total || a.rotulo.localeCompare(b.rotulo, 'pt-BR'))
    .slice(0, quantos)
    .map((item, indice) => ({
      ...item,
      cor: PALETA_DO_PAINEL[indice % PALETA_DO_PAINEL.length],
    }));
}

/** Uma linha da lista que abre ao clicar num tema — só o que basta para
 *  reconhecer a agenda e navegar até ela; o resto mora na própria Ficha. */
export interface AgendaDoTema {
  id: string;
  titulo: string;
  data: string;
  clima: string;
}

/** Uma linha de placar de clima — por tema, por área, por qualquer dimensão
 *  que se queira somar positivas/negativas e mostrar numa `BarraDivergente`.
 *  Nasceu como "ScoreDeTema"; o nome mudou quando área passou a usar o mesmo
 *  formato, mas o cálculo é o mesmo de sempre. */
export interface ScoreDivergente {
  chave: string;
  rotulo: string;
  /** Só conta quem tem `clima` registrado — é o denominador do score, e
   *  "8 agendas" ao lado de um score calculado sobre 8 é o que faz o número
   *  fazer sentido. Uma agenda sem clima registrado não entra em lugar
   *  nenhum desta conta, nem no total. */
  total: number;
  positivas: number;
  negativas: number;
  /** (positivas − negativas) ÷ total, em pontos de −100 a 100. POR
   *  OCORRÊNCIA: cada agenda vale um voto, nunca um peso — é a versão mais
   *  barata de calcular (só precisa do clima já registrado) e a mais fácil
   *  de explicar em uma reunião. Uma versão ponderada por tier ou por
   *  recência é conversa para depois que isto provar que serve. */
  score: number;
  /** AS MESMAS agendas que compõem `total` — nunca um recálculo à parte, ou
   *  as duas listas divergem no primeiro filtro novo que uma delas esquecer. */
  agendas: AgendaDoTema[];
}

export interface ScorePorTema {
  itens: ScoreDivergente[];
  /** Quantos temas TINHAM clima suficiente para entrar na conta, antes do
   *  corte de `quantos` — sem isto, a tela não tem como dizer "isto é um
   *  recorte" quando de fato é um. `itens.length < totalDeTemas` é
   *  exatamente a pergunta "sobrou alguém de fora?". */
  totalDeTemas: number;
  /** TODOS os temas com clima registrado, do mais discutido ao menos — não só
   *  os que entraram em `itens`. É desta lista que a tela monta "adicionar
   *  outro tema": sem ela, não haveria como oferecer um tema que ficou de
   *  fora do corte por `quantos` sem recalcular tudo de novo na tela. */
  todos: ScoreDivergente[];
}

/** O tema em palavras já existe (`temasMaisRecorrentes`); o que faltava era
 *  a MESMA contagem separada por clima, para responder "este tema está indo
 *  bem ou mal", não só "quanto se fala dele".
 *
 *  Os `quantos` mais discutidos entram primeiro — um tema com uma agenda só
 *  não deveria disputar o topo do "pior" com um que tem quinze —, e SÓ DEPOIS
 *  a ordenação vira a do score: pior primeiro, porque é a leitura de uma
 *  reunião de diretoria, e quem abre a tela quer ver onde dói antes de ver
 *  onde vai bem.
 *
 *  `temasForcados` ACRESCENTA à lista de `quantos`, e não substitui um deles —
 *  é o que faz o botão "adicionar outro tema" da tela mostrar de fato mais um
 *  tema, em vez de trocar um dos mais discutidos pelo escolhido. Um tema
 *  forçado que já estaria entre os `quantos` por volume não duplica: some da
 *  lista por volume e sobra uma vaga para o próximo. */
export function scorePorTema(
  interacoes: Interacao[],
  catalogo: Catalogo,
  quantos = 8,
  temasForcados: string[] = [],
  nivel: NivelDeTema = 'n3',
): ScorePorTema {
  const contagem = new Map<
    string,
    { total: number; positivas: number; negativas: number; agendas: AgendaDoTema[] }
  >();

  for (const interacao of interacoes) {
    // SEM CLIMA REGISTRADO NÃO CONTA. Contar como neutro inventaria uma
    // opinião que ninguém registrou — e infla o total sem mexer no score,
    // fazendo um tema parecer mais "morno" do que os dados de verdade dizem.
    if (!interacao.clima) continue;

    for (const nome of nomesDosTemasNoNivel(catalogo, interacao.temas, nivel)) {
      const atual = contagem.get(nome) ?? {
        total: 0,
        positivas: 0,
        negativas: 0,
        agendas: [],
      };
      atual.total += 1;
      if (interacao.clima === 'propositivo') atual.positivas += 1;
      if (interacao.clima === 'tenso') atual.negativas += 1;
      atual.agendas.push({
        id: interacao.id,
        titulo: tituloDaAgenda(interacao, (ids) => nomesDosTemas(catalogo, ids)),
        data: interacao.data_interacao,
        clima: interacao.clima,
      });
      contagem.set(nome, atual);
    }
  }

  const todos: ScoreDivergente[] = [...contagem.entries()].map(([nome, c]) => ({
    chave: nome,
    rotulo: nome,
    total: c.total,
    positivas: c.positivas,
    negativas: c.negativas,
    score: Math.round(((c.positivas - c.negativas) / c.total) * 100),
    agendas: c.agendas,
  }));

  const porVolume = [...todos].sort((a, b) => b.total - a.total);

  const forcadosSet = new Set(temasForcados);
  const forcados = porVolume.filter((tema) => forcadosSet.has(tema.chave));
  const resto = porVolume.filter((tema) => !forcadosSet.has(tema.chave));

  const itens = [...forcados, ...resto.slice(0, quantos)].sort((a, b) => a.score - b.score);

  return { itens, totalDeTemas: todos.length, todos: porVolume };
}

export interface ScorePorCategoriaPublico {
  itens: ScoreDivergente[];
  /** Quantas categorias TINHAM clima suficiente para entrar na conta, antes
   *  do corte de `quantos` — mesmo papel de `ScorePorTema.totalDeTemas`. */
  totalDeCategorias: number;
  /** TODAS as categorias com clima registrado, da mais discutida à menos —
   *  fonte do "adicionar outro público" da tela, mesmo papel de
   *  `ScorePorTema.todos`. */
  todos: ScoreDivergente[];
}

/** O placar de clima por categoria da taxonomia de públicos
 *  (`Instituicao.categoria_publico_id`) — mesma lógica de `scorePorTema`: os
 *  `quantos` com mais volume entram primeiro, `categoriasForcadas` acrescenta
 *  mais uma sem tirar do topo, e a lista final ordena do pior score pro
 *  melhor.
 *
 *  A categoria mora na Instituição, não na Interação: agrega juntando pelo
 *  catálogo — o mesmo caminho que o servidor faz para o filtro
 *  `categoriaPublico`. */
export function scorePorCategoriaPublico(
  interacoes: Interacao[],
  catalogo: Catalogo,
  quantos = 5,
  categoriasForcadas: string[] = [],
): ScorePorCategoriaPublico {
  const contagem = new Map<
    number,
    { total: number; positivas: number; negativas: number; agendas: AgendaDoTema[] }
  >();

  for (const interacao of interacoes) {
    // Mesmo critério de scorePorTema: sem clima registrado não entra em
    // lugar nenhum desta conta, nem no total.
    if (!interacao.clima) continue;

    const categoriaId = catalogo.instituicoes.get(interacao.instituicao_id)?.categoria_publico_id;
    if (categoriaId == null) continue;

    const atual = contagem.get(categoriaId) ?? {
      total: 0,
      positivas: 0,
      negativas: 0,
      agendas: [],
    };
    atual.total += 1;
    if (interacao.clima === 'propositivo') atual.positivas += 1;
    if (interacao.clima === 'tenso') atual.negativas += 1;
    atual.agendas.push({
      id: interacao.id,
      titulo: tituloDaAgenda(interacao, (ids) => nomesDosTemas(catalogo, ids)),
      data: interacao.data_interacao,
      clima: interacao.clima,
    });
    contagem.set(categoriaId, atual);
  }

  const nomePorId = new Map(catalogo.dicionarios.categorias_publico.map((c) => [c.id, c.nome]));

  const todos: ScoreDivergente[] = [...contagem.entries()].map(([id, c]) => ({
    chave: String(id),
    rotulo: nomePorId.get(id) ?? '—',
    total: c.total,
    positivas: c.positivas,
    negativas: c.negativas,
    score: Math.round(((c.positivas - c.negativas) / c.total) * 100),
    agendas: c.agendas,
  }));

  const porVolume = [...todos].sort((a, b) => b.total - a.total);

  const forcadasSet = new Set(categoriasForcadas);
  const forcadas = porVolume.filter((categoria) => forcadasSet.has(categoria.chave));
  const resto = porVolume.filter((categoria) => !forcadasSet.has(categoria.chave));

  const itens = [...forcadas, ...resto.slice(0, quantos)].sort((a, b) => a.score - b.score);

  return { itens, totalDeCategorias: todos.length, todos: porVolume };
}

/* -- geografia ------------------------------------------------------------ */

export interface PontoNoMapa {
  uf: string;
  total: number;
}

export function distribuicaoPorUf(interacoes: Interacao[]): PontoNoMapa[] {
  // 'NA' (nacional) e 'IN' (internacional) não têm capital: entram no ranking
  // ao lado, nunca como bolha no mapa.
  const contagem = contar(interacoes, (i) => i.uf);
  return [...contagem.entries()]
    .map(([uf, total]) => ({ uf, total }))
    .sort((a, b) => b.total - a.total);
}

/* -- rankings ------------------------------------------------------------- */

export type DimensaoDeRanking =
  | 'entidade'
  | 'pessoa'
  | 'unidade'
  | 'esfera'
  | 'uf'
  | 'tag'
  | 'status'
  | 'frente';

export function ranking(
  interacoes: Interacao[],
  catalogo: Catalogo,
  dimensao: DimensaoDeRanking,
  limite = 8,
): ItemContado[] {
  const contagem = new Map<string, number>();
  const somar = (chave: string) => contagem.set(chave, (contagem.get(chave) ?? 0) + 1);

  for (const interacao of interacoes) {
    switch (dimensao) {
      case 'entidade':
        somar(nomeDaInstituicao(catalogo, interacao.instituicao_id));
        break;
      case 'pessoa': {
        const nome = nomeDoInterlocutor(catalogo, interacao.interlocutor_id);
        if (nome !== '—') somar(nome);
        break;
      }
      case 'unidade': {
        const nome = nomeDaUnidade(catalogo, interacao.unidade_negocio_id);
        if (nome !== '—') somar(nome);
        break;
      }
      case 'esfera': {
        const nome = nomeDaEsfera(catalogo, interacao.esfera_id);
        if (nome !== '—') somar(nome);
        break;
      }
      case 'uf':
        somar(interacao.uf);
        break;
      case 'tag':
        for (const tema of nomesDosTemas(catalogo, interacao.temas)) somar(tema);
        break;
      case 'status':
        somar(rotuloDeCodigo(catalogo, 'status', interacao.status));
        break;
      case 'frente':
        somar(interacao.frente);
        break;
    }
  }

  return ordenarDecrescente(contagem).slice(0, limite);
}

/* -- status e resolutividade ---------------------------------------------- */

export interface GrupoDeResolucao {
  grupo: GrupoDeStatus;
  total: number;
  percentual: number;
  statusQueCompoem: { codigo: string; nome: string; total: number }[];
}

export interface Resolutividade {
  taxa: number;
  grupos: GrupoDeResolucao[];
  porFrente: {
    frente: Frente;
    total: number;
    /** Total da frente menos os declinados — o mesmo critério da taxa geral. */
    denominador: number;
    resolvidos: number;
    taxa: number;
  }[];
}

export function resolutividade(interacoes: Interacao[], catalogo: Catalogo): Resolutividade {
  const grupos: GrupoDeStatus[] = ['resolvido', 'aberto', 'declinado'];
  const total = interacoes.length;

  const porGrupo = grupos.map((grupo) => {
    const doGrupo = interacoes.filter((i) => grupoDoStatus(catalogo, i.status) === grupo);
    const contagemPorStatus = contar(doGrupo, (i) => i.status);

    return {
      grupo,
      total: doGrupo.length,
      percentual: total ? doGrupo.length / total : 0,
      statusQueCompoem: [...contagemPorStatus.entries()]
        .map(([codigo, quantos]) => ({
          codigo,
          nome: rotuloDeCodigo(catalogo, 'status', codigo),
          total: quantos,
        }))
        .sort((a, b) => b.total - a.total),
    };
  });

  const resolvidos = porGrupo.find((g) => g.grupo === 'resolvido')?.total ?? 0;

  // A taxa exclui os declinados do denominador: recusar uma demanda não é
  // deixá-la pendente, e contá-la como não resolvida distorceria o indicador.
  const declinados = porGrupo.find((g) => g.grupo === 'declinado')?.total ?? 0;
  const denominador = total - declinados;

  const frentes = [...new Set(interacoes.map((i) => i.frente))];

  return {
    taxa: denominador ? resolvidos / denominador : 0,
    grupos: porGrupo,
    porFrente: frentes
      .map((frente) => {
        const daFrente = interacoes.filter((i) => i.frente === frente);
        const resolvidosDaFrente = daFrente.filter(
          (i) => grupoDoStatus(catalogo, i.status) === 'resolvido',
        ).length;
        // Mesmo denominador da taxa geral: sem os declinados. Usar o total da
        // frente aqui faria a barra contradizer o número grande da tela.
        const declinadosDaFrente = daFrente.filter(
          (i) => grupoDoStatus(catalogo, i.status) === 'declinado',
        ).length;
        const denominadorDaFrente = daFrente.length - declinadosDaFrente;

        return {
          frente,
          total: daFrente.length,
          denominador: denominadorDaFrente,
          resolvidos: resolvidosDaFrente,
          taxa: denominadorDaFrente ? resolvidosDaFrente / denominadorDaFrente : 0,
        };
      })
      .sort((a, b) => b.total - a.total),
  };
}

export interface ItemDaFila {
  interacao: Interacao;
  dias: number;
  risco: FaixaDeRisco;
}

export function filaDePendencias(
  interacoes: Interacao[],
  catalogo: Catalogo,
  hoje = new Date(),
): ItemDaFila[] {
  return interacoes
    .filter((i) => grupoDoStatus(catalogo, i.status) === 'aberto')
    .map((interacao) => {
      const dias = diasDesde(interacao.data_interacao, hoje);
      return { interacao, dias, risco: faixaDeRisco(dias) };
    })
    // Agenda futura ainda não está parada: dias negativos vão para o fim.
    .sort((a, b) => b.dias - a.dias);
}

/* -- resultado ------------------------------------------------------------ */

export interface Resultados {
  itens: ItemContado[];
  taxaDeAvanco: number;
  denominador: number;
  porFrente: {
    frente: Frente;
    total: number;
    /** Total da frente menos os sem definição — o mesmo critério da taxa geral. */
    denominador: number;
    avancou: number;
    taxa: number;
  }[];
  recuaram: number;
  semResultado: number;
}

export function resultados(interacoes: Interacao[], catalogo: Catalogo): Resultados {
  const cores: Record<string, string> = {
    avancou: '#17E3CB',
    mantido: '#0027BD',
    recuou: '#FF5C60',
    sem_definicao: '#D5DAEA',
  };

  const codigo = (i: Interacao) => i.resultado ?? 'sem_definicao';
  const contagem = contar(interacoes, codigo);

  const itens = catalogo.dicionarios.resultados.map((resultado) => ({
    chave: resultado.codigo,
    rotulo: resultado.nome,
    total: contagem.get(resultado.codigo) ?? 0,
    cor: cores[resultado.codigo] ?? 'var(--cinza-2)',
  }));

  const avancou = contagem.get('avancou') ?? 0;
  const semDefinicao = contagem.get('sem_definicao') ?? 0;

  // Denominador explícito: só entram os registros com desfecho informado.
  const denominador = interacoes.length - semDefinicao;
  const frentes = [...new Set(interacoes.map((i) => i.frente))];

  return {
    itens,
    taxaDeAvanco: denominador ? avancou / denominador : 0,
    denominador,
    porFrente: frentes
      .map((frente) => {
        const daFrente = interacoes.filter((i) => i.frente === frente);
        const avancouNaFrente = daFrente.filter((i) => i.resultado === 'avancou').length;
        // Mesmo denominador da taxa geral: só os registros com desfecho
        // informado. Incluir os sem definição puniria a frente por falta de
        // preenchimento, e não por resultado ruim.
        const semDefinicaoNaFrente = daFrente.filter(
          (i) => (i.resultado ?? 'sem_definicao') === 'sem_definicao',
        ).length;
        const denominadorDaFrente = daFrente.length - semDefinicaoNaFrente;

        return {
          frente,
          total: daFrente.length,
          denominador: denominadorDaFrente,
          avancou: avancouNaFrente,
          taxa: denominadorDaFrente ? avancouNaFrente / denominadorDaFrente : 0,
        };
      })
      .sort((a, b) => b.total - a.total),
    recuaram: contagem.get('recuou') ?? 0,
    semResultado: semDefinicao,
  };
}

/* -- porta-vozes ---------------------------------------------------------- */

export interface ExposicaoDePortaVoz {
  id: string;
  nome: string;
  cargo: string | null;
  total: number;
  porFrente: ItemContado[];
  temas: string[];
  ultimaAparicao: string | null;
  emTier1: number;
}

export interface Exposicao {
  /** Soma das aparições — maior que o número de registros quando há mais de um
   *  porta-voz na mesma interação. É este o denominador da concentração. */
  aparicoes: number;
  acionados: number;
  concentracaoNoPrimeiro: number;
  mediaPorPortaVoz: number;
  emTier1: number;
  pessoas: ExposicaoDePortaVoz[];
}

export function exposicaoDePortaVozes(
  interacoes: Interacao[],
  catalogo: Catalogo,
): Exposicao {
  const porPessoa = new Map<string, Interacao[]>();

  for (const interacao of interacoes) {
    for (const participacao of interacao.participacoes) {
      if (participacao.papel !== 'porta_voz') continue;
      const lista = porPessoa.get(participacao.pessoa_aegea_id) ?? [];
      lista.push(interacao);
      porPessoa.set(participacao.pessoa_aegea_id, lista);
    }
  }

  const pessoas: ExposicaoDePortaVoz[] = [...porPessoa.entries()]
    .map(([id, registros]) => {
      const cadastro = catalogo.pessoas.get(id);
      const temas = new Set<string>();
      for (const registro of registros) {
        for (const tema of nomesDosTemas(catalogo, registro.temas)) temas.add(tema);
      }
      const datas = registros.map((r) => r.data_interacao).sort();

      return {
        id,
        nome: cadastro?.nome ?? '—',
        cargo: cadastro?.cargo ?? null,
        total: registros.length,
        porFrente: ordenarDecrescente(contar(registros, (r) => r.frente)),
        temas: [...temas].sort((a, b) => a.localeCompare(b, 'pt-BR')),
        ultimaAparicao: datas.length ? datas[datas.length - 1] : null,
        emTier1: registros.filter((r) => r.tier === 1).length,
      };
    })
    .sort((a, b) => b.total - a.total);

  const aparicoes = pessoas.reduce((soma, p) => soma + p.total, 0);

  return {
    aparicoes,
    acionados: pessoas.length,
    concentracaoNoPrimeiro: aparicoes ? (pessoas[0]?.total ?? 0) / aparicoes : 0,
    mediaPorPortaVoz: pessoas.length ? aparicoes / pessoas.length : 0,
    emTier1: pessoas.reduce((soma, p) => soma + p.emTier1, 0),
    pessoas,
  };
}

/** O ranking por porta-voz do Painel — À PARTE de `ranking()` porque a
 *  chave PRECISA SER O ID (`pessoa_aegea_id`), não o nome: é assim que o
 *  filtro por porta-voz existe no backend (`recorte.porta_voz` compara
 *  contra o id da pessoa, diferente de `entidade`/`unidade`, que comparam
 *  contra o nome — ver `app/banco/filtros_sql.py::_teve_porta_voz`).
 *  Chavear pelo nome aqui faria o clique mandar um filtro que nunca bate
 *  com nenhum registro. */
export function rankingDePortaVozes(
  interacoes: Interacao[],
  catalogo: Catalogo,
  limite = 8,
): ItemContado[] {
  const contagem = new Map<string, number>();
  for (const interacao of interacoes) {
    // O registro conta para cada porta-voz: "Radamés e André" soma nos dois.
    for (const participacao of interacao.participacoes) {
      if (participacao.papel !== 'porta_voz') continue;
      const id = participacao.pessoa_aegea_id;
      contagem.set(id, (contagem.get(id) ?? 0) + 1);
    }
  }

  return [...contagem.entries()]
    .map(([id, total]) => ({ chave: id, rotulo: nomeDaPessoa(catalogo, id), total }))
    .sort((a, b) => b.total - a.total || a.rotulo.localeCompare(b.rotulo, 'pt-BR'))
    .slice(0, limite);
}

/** Os temas mais falados por CADA porta-voz — é o que o "Ranking por
 *  porta-voz" do Painel mostra no tooltip ao passar o mouse, sem esperar o
 *  clique. Chaveado pelo MESMO id de `rankingDePortaVozes`, e não pelo nome:
 *  o `chave` que o hover recebe é o que veio do ranking. */
export function temasPorPortaVoz(
  interacoes: Interacao[],
  catalogo: Catalogo,
  quantos = 3,
): Record<string, ItemContado[]> {
  const porPessoa = new Map<string, Interacao[]>();

  for (const interacao of interacoes) {
    for (const participacao of interacao.participacoes) {
      if (participacao.papel !== 'porta_voz') continue;
      const id = participacao.pessoa_aegea_id;
      const lista = porPessoa.get(id) ?? [];
      lista.push(interacao);
      porPessoa.set(id, lista);
    }
  }

  const resultado: Record<string, ItemContado[]> = {};
  for (const [id, registros] of porPessoa.entries()) {
    resultado[id] = temasMaisRecorrentes(registros, catalogo, quantos);
  }
  return resultado;
}

/* -- interlocutores ------------------------------------------------------- */

export interface PanoramaDeInterlocutor {
  id: string;
  nome: string;
  instituicao: string;
  frente: Frente;
  ultima: string;
  total: number;
}

export function panoramaDeInterlocutores(
  interacoes: Interacao[],
  catalogo: Catalogo,
): PanoramaDeInterlocutor[] {
  const porPessoa = new Map<string, Interacao[]>();

  for (const interacao of interacoes) {
    if (!interacao.interlocutor_id) continue;
    const lista = porPessoa.get(interacao.interlocutor_id) ?? [];
    lista.push(interacao);
    porPessoa.set(interacao.interlocutor_id, lista);
  }

  return [...porPessoa.entries()]
    .map(([id, registros]) => {
      const datas = registros.map((r) => r.data_interacao).sort();
      const maisRecente = registros.reduce((a, b) =>
        a.data_interacao > b.data_interacao ? a : b,
      );
      return {
        id,
        nome: nomeDoInterlocutor(catalogo, id),
        instituicao: nomeDaInstituicao(catalogo, maisRecente.instituicao_id),
        frente: maisRecente.frente,
        ultima: datas[datas.length - 1],
        total: registros.length,
      };
    })
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'));
}

/* -- comparativo entre períodos ------------------------------------------- */

export type Janela = 'semestre' | 'trimestre' | '90d';

export interface Comparativo<T> {
  atual: T[];
  anterior: T[];
  inicioAtual: Date;
  inicioAnterior: Date;
}

/** Divide o conjunto em dois períodos consecutivos do mesmo tamanho. */
export function dividirEmJanelas(
  interacoes: Interacao[],
  janela: Janela,
  hoje = new Date(),
): Comparativo<Interacao> {
  const dias = { semestre: 182, trimestre: 91, '90d': 90 }[janela];

  const inicioAtual = new Date(hoje);
  inicioAtual.setDate(inicioAtual.getDate() - dias);
  const inicioAnterior = new Date(inicioAtual);
  inicioAnterior.setDate(inicioAnterior.getDate() - dias);

  const entre = (interacao: Interacao, de: Date, ate: Date) => {
    const data = new Date(`${interacao.data_interacao}T00:00:00`);
    return data >= de && data < ate;
  };

  return {
    atual: interacoes.filter((i) => entre(i, inicioAtual, hoje)),
    anterior: interacoes.filter((i) => entre(i, inicioAnterior, inicioAtual)),
    inicioAtual,
    inicioAnterior,
  };
}

/** Contatos que aparecem no período atual e não apareciam no anterior. */
export function novosContatos(comparativo: Comparativo<Interacao>): number {
  const antes = new Set(comparativo.anterior.map((i) => i.interlocutor_id).filter(Boolean));
  const agora = new Set(comparativo.atual.map((i) => i.interlocutor_id).filter(Boolean));
  return [...agora].filter((id) => !antes.has(id)).length;
}

/** A agenda já aconteceu?
 *
 *  VEM DO RELATO, e não da situação. As três situações — Solicitado, Aceito,
 *  Negado — respondem ao PEDIDO, e nenhuma delas diz se a reunião houve:
 *  "aceito" é a resposta, não o fato.
 *
 *  O relato é o marcador certo porque não depende de alguém lembrar de mudar
 *  um campo depois da reunião: ele aparece quando a pessoa escreve o que
 *  aconteceu, que é o gesto que ela já faz. Só se escreve o relato de uma
 *  reunião que houve.
 *
 *  EXIGE AS DUAS COISAS: relato escrito E situação `Aceito`. A negada fica de
 *  fora mesmo tendo relato — o texto ali conta a recusa, e recusa não é
 *  reunião. A solicitada também: um pedido sem resposta não produziu reunião,
 *  e se tem relato é inconsistência do registro, não um fato a propagar.
 *
 *  Quem usa é o Cadastro, para só oferecer como ORIGEM de uma agenda uma
 *  reunião que houve.
 */
export function jaAconteceu(interacao: Interacao): boolean {
  return interacao.status === 'confirmada' && Boolean((interacao.relato ?? '').trim());
}

/** Uma instituição no Top 10 de um público, no "Termômetro por público". */
export interface InstituicaoDoPublico {
  nome: string;
  /** Interações com ela no recorte — todas, com ou sem termômetro. */
  total: number;
  /** O placar (propositivas − reativas) ÷ com termômetro × 100, ou nulo sem
   *  nenhuma interação com termômetro registrado. */
  score: number | null;
}

/** As instituições de um público com que MAIS se falou no recorte.
 *
 *  POR PEDIDO, no lugar da lista de agendas: clicar num público no
 *  "Termômetro por público" mostra com QUEM se fala nele; e clicar numa
 *  instituição abre a Base filtrada por ela. O volume conta toda interação; o
 *  placar, só as que têm termômetro, como no resto do painel. */
export function instituicoesDoPublico(
  interacoes: Interacao[],
  catalogo: Catalogo,
  categoriaPublicoId: number,
  quantos = 10,
): InstituicaoDoPublico[] {
  const contagem = new Map<string, { total: number; comClima: number; positivas: number; negativas: number }>();
  for (const interacao of interacoes) {
    const instituicao = catalogo.instituicoes.get(interacao.instituicao_id);
    if (!instituicao || instituicao.categoria_publico_id !== categoriaPublicoId) continue;
    const atual = contagem.get(instituicao.nome) ?? { total: 0, comClima: 0, positivas: 0, negativas: 0 };
    atual.total += 1;
    if (interacao.clima) {
      atual.comClima += 1;
      if (interacao.clima === 'propositivo') atual.positivas += 1;
      if (interacao.clima === 'tenso') atual.negativas += 1;
    }
    contagem.set(instituicao.nome, atual);
  }
  return [...contagem.entries()]
    .map(([nome, c]) => ({
      nome,
      total: c.total,
      score: c.comClima ? Math.round(((c.positivas - c.negativas) / c.comClima) * 100) : null,
    }))
    .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'))
    .slice(0, quantos);
}
