/** O Score Executivo, como a tela o conhece.
 *
 *  AQUI NÃO SE CALCULA NADA DO ÍNDICE. O NS, o score de cada lente e o ISR
 *  vêm prontos do servidor — é um número que a diretoria cita em reunião, e
 *  ele precisa ser o mesmo para todo mundo, com a régua que a coordenação
 *  gravou. Recalcular no navegador criaria uma segunda verdade, que divergiria
 *  no primeiro deploy que uma aba não recebeu.
 *
 *  O que mora neste arquivo é o que a TELA precisa decidir: a cor de uma
 *  faixa, o rótulo de uma régua, como se lê um delta.
 */

/** AS LISTAS DE VEÍCULOS QUE EXISTEM, pelo nome que o servidor conhece.
 *
 *  O NOME É O CONTRATO, e ele vem do domínio do back (`LISTAS_DE_VEICULOS`): a
 *  mesma lista que a ingestão usa para recortar é a que a tela mantém. Um nome
 *  inventado não viraria lista vazia — o servidor responde 404, de propósito,
 *  para o erro doer em quem o escreveu.
 *
 *  SÃO DUAS, e a segunda é o pedido de 20/10/2026: a lente Institucional
 *  recorta a MESMA Clipei pela subcategoria "Institucional", como a Mercado faz
 *  pela "Econômica e de negócios".
 *
 *  NO DOMÍNIO, E NÃO EM `api/score`: doze arquivos de teste dublam
 *  `@/api/cliente`, e uma CONSTANTE que mora lá precisa ser repetida em cada
 *  dublê — a tela quebraria no teste por um valor que não tem nada de API.
 *  Nome de lista é vocabulário: o endereço que o usa é que é transporte. */
export type ListaDeVeiculos = 'imprensa_economica' | 'imprensa_institucional';

export const LISTA_DO_MERCADO: ListaDeVeiculos = 'imprensa_economica';
export const LISTA_INSTITUCIONAL: ListaDeVeiculos = 'imprensa_institucional';

export interface LenteDoScore {
  codigo: string;
  nome: string;
  /** De quem é a lente — "Formadores de opinião", "Investidores e rating". */
  stakeholder: string;
  /** O peso gravado na calibração. */
  peso: number;
  /** O que ele valeu de fato, em %, depois de as lentes sem dado saírem do
   *  denominador. Com uma lente fora, Imprensa vale 30 de 70 — 43%. */
  peso_efetivo: number;
  /** Nulo quando a lente ficou de fora do cálculo. */
  score: number | null;
  ns: number | null;
  /** Contra o mês anterior. Nulo quando não há os dois meses. */
  delta: number | null;
  fontes: string[];
  /** O número veio do resumo semestral, e não de medição. */
  estimado: boolean;
  /** Por que ficou de fora, quando ficou. */
  ausencia: string | null;
}

export interface FatoDoMes {
  id: string;
  mes: string;
  texto: string;
  /** `sustenta` | `pressiona` | `misto` */
  efeito: string;
}

/** Um corte de detector de sinal, como a Calibração o mostra.
 *
 *  O PADRÃO VEM DO SERVIDOR, e não daqui: guardá-lo na tela seria uma segunda
 *  cópia dos números, que envelheceria na primeira vez que alguém mudasse um
 *  padrão no back. */
export interface LimiteDaCalibracao {
  chave: string;
  rotulo: string;
  /** O que muda quando este número muda, em uma frase. */
  explicacao: string;
  valor: number;
  padrao: number;
  /** `inteiro` não aceita vírgula: "3,5 meses seguidos" não significa nada. */
  formato: 'decimal' | 'inteiro';
  unidade: string | null;
}

export interface Calibracao {
  pesos: Record<string, number>;
  regua_tier: string;
  regua_engajamento: string;
  fontes_desligadas: string[];
  /** Os oito cortes dos detectores de sinal, com o de fábrica ao lado. */
  limites: LimiteDaCalibracao[];
  /** A fatia de cada lente no radial tem a largura do peso efetivo. */
  radial_por_peso: boolean;
  /** Falso quando alguém ajustou a régua — a tela mostra o chip. */
  padrao: boolean;
}

export interface CalibracaoEntrada {
  pesos?: Record<string, number>;
  regua_tier?: string;
  regua_engajamento?: string;
  fontes_desligadas?: string[];
  limites?: Record<string, number>;
  radial_por_peso?: boolean;
}

/** O que desta régua foi mexido, e só isso.
 *
 *  GRAVAR OS OITO SEMPRE faria toda calibração parecer ajustada, e "voltar ao
 *  padrão" deixaria de ser distinguível de "gravei os mesmos números" — o chip
 *  de régua ajustada ficaria aceso para sempre. */
export function limitesAjustados(limites: LimiteDaCalibracao[]): Record<string, number> {
  const ajustados: Record<string, number> = {};
  for (const limite of limites) {
    if (limite.valor !== limite.padrao) ajustados[limite.chave] = limite.valor;
  }
  return ajustados;
}

/** A régua que vai para o servidor depois de mexer num campo.
 *
 *  VOLTAR AO VALOR DE FÁBRICA TIRA A CHAVE, em vez de gravá-la igual ao
 *  padrão: é o que faz "restaurei este limite" e "nunca toquei nele" virarem a
 *  mesma coisa, que é o que a pessoa quis dizer. */
export function comLimiteAjustado(
  limites: LimiteDaCalibracao[],
  chave: string,
  valor: number,
): Record<string, number> {
  const alvo = limites.find((limite) => limite.chave === chave);
  const ajustados = limitesAjustados(limites);
  if (!alvo) return ajustados;
  if (valor === alvo.padrao) delete ajustados[chave];
  else ajustados[chave] = valor;
  return ajustados;
}

/** O que a pessoa digitou, virado número — ou nulo quando não é um.
 *
 *  O CAMPO É DE TEXTO PORQUE ELE PRECISA ACEITAR VÍRGULA: `<input
 *  type="number">` recusa "1,5" em teclado brasileiro e devolve string vazia,
 *  e a pessoa vê o campo apagar sozinho enquanto digita. */
export function comoLimite(texto: string, formato: 'decimal' | 'inteiro'): number | null {
  const limpo = texto.trim().replace(',', '.');
  if (!limpo) return null;
  const bruto = Number(limpo);
  if (!Number.isFinite(bruto)) return null;
  // ARREDONDA ANTES DE RECUSAR O ZERO, e não depois: "0,4" num campo inteiro
  // vira 0, que é um divisor inválido. Validando primeiro, ele passaria daqui
  // como 0,4, seria arredondado para 0, e o servidor o recusaria — deixando o
  // campo preso num erro que a tela tinha como evitar.
  const numero = formato === 'inteiro' ? Math.round(bruto) : bruto;
  if (numero <= 0) return null;
  return numero;
}

export interface IndiceDoScore {
  mes: string;
  isr: number | null;
  faixa: string;
  leitura_da_faixa: string;
  delta_mes: number | null;
  delta_inicio: number | null;
  lentes: LenteDoScore[];
  calibracao: Calibracao;
  fatos: FatoDoMes[];
  /** A frase gerada: o que sustenta e o que corrói. */
  leitura: string;
}

/** O que explica o degrau do mês, na coluna dele. Escrito por gente. */
export interface FatoDoPonto {
  id: string;
  texto: string;
  /** `sustenta` | `pressiona` | `misto` */
  efeito: string;
}

/** Um tema que mexeu no índice do mês — derivado da base, não cadastrado.
 *
 *  A OUTRA METADE DA PERGUNTA. O fato diz o que aconteceu no mundo; este diz
 *  por onde aquilo entrou no número, e quanto custou ou rendeu em pontos. */
export interface TemaDoMes {
  tema: string;
  lente: string;
  /** Pontos do índice, com sinal. */
  pontos: number;
  /** `sustenta` | `pressiona` — o mesmo vocabulário do fato. */
  efeito: string;
  positivas: number;
  negativas: number;
}

/** Quem mais se mexeu no mês — a lente, e quanto.
 *
 *  É A PERGUNTA QUE VEM DEPOIS DE "por que caiu": o fato diz o que aconteceu
 *  no mundo, e este número diz por onde aquilo entrou no índice. */
export interface MovimentoDaLente {
  lente: string;
  delta: number;
}

/** O que sustentou e o que pressionou UMA lente no mês — a mesma pergunta de
 *  `sustentou`/`pressionou` do índice, respondida dentro dela só. Sem
 *  `maior_movimento` equivalente: lá dentro não se compara lente com lente. */
export interface TemasDaLente {
  sustentou: TemaDoMes | null;
  pressionou: TemaDoMes | null;
  pontos_sem_tema: number;
}

export interface PontoDaSerie {
  mes: string;
  isr: number | null;
  /** Quantas das cinco lentes formaram o ponto. */
  lentes: number;
  tem_estimativa: boolean;
  /** Contra o mês anterior da série. Nulo no primeiro ponto — que é ponto de
   *  partida, e não variação zero. */
  delta: number | null;
  /** TODOS os fatos do mês, do mais antigo ao mais novo. */
  fatos: FatoDoPonto[];
  /** O tema que mais segurou o índice, e o que mais puxou. */
  sustentou: TemaDoMes | null;
  pressionou: TemaDoMes | null;
  /** Pontos que NENHUM tema explica — menções sem tema, ou lente estimada.
   *  Dizer isto é o que impede a coluna de afirmar mais do que sabe. */
  pontos_sem_tema: number;
  maior_movimento: MovimentoDaLente | null;
  /** A nota de cada lente medida no mês, por código — é o que desenha a curva
   *  de comparação sem uma segunda chamada por lente. */
  notas_das_lentes: Record<string, number>;
  /** O que sustentou e o que pressionou CADA lente no mês, por código — é o
   *  que a Jornada de uma lente lê para explicar a própria coluna. */
  temas_das_lentes: Record<string, TemasDaLente>;
}

export interface FonteDoScore {
  codigo: string;
  nome: string;
  fornecedor: string;
  lente: string;
  /** Qual export esta fonte lê — `clipei`, `approach`, `bites`.
   *
   *  EXISTE PARA A BASE AGRUPAR. `score_fonte` é a alimentação de uma LENTE,
   *  não um fornecedor: `clipei` alimenta Imprensa (peso 30) e
   *  `clipei_investidores` alimenta Mercado (peso 20), com o MESMO arquivo.
   *  Ninguém sobe pela segunda — ela é alimentada junto —, e oferecer as duas
   *  num seletor de upload seria oferecer uma escolha que não existe. */
  /** OBRIGATÓRIO E NULÁVEL, e não opcional: o back sempre declara o campo
   *  (`arquivo: str | None`), então aceitar a ausência dele faria o tipo
   *  tolerar uma resposta incompleta em silêncio. */
  arquivo: string | null;
  interna: boolean;
  ativo: boolean;
  ligada: boolean;
  observacao: string | null;
  meses_com_dado: number;
  mencoes_no_mes: number;
  /** A última CARGA desta fonte, e quem a fez.
   *
   *  DIZ CARGA E NÃO ATUALIZAÇÃO, e a diferença é real: a reconciliação da lista
   *  de veículos reescreve menções sem arquivo nenhum, e a edição de jornalista e
   *  a fusão de atores alteram menção — nada disso passa pela trilha. Rotular de
   *  "última atualização" faria a tela afirmar o que o back não sabe.
   *
   *  NULO antes da primeira carga registrada: a trilha começa na migration 0115
   *  e não se reconstrói para trás, porque o autor histórico foi apagado junto
   *  com a planilha recebida.
   *
   *  `ultima_carga_por` nulo COM data preenchida é carga feita fora da tela —
   *  comando de linha. Não é dado faltando. */
  ultima_carga_em: string | null;
  ultima_carga_por: string | null;
}

export interface LenteDetalhada {
  codigo: string;
  nome: string;
  stakeholder: string;
  score: number | null;
  ns: number | null;
  peso: number;
  estimado: boolean;
  ausencia: string | null;
  composicao: { positivo: number; neutro: number; negativo: number };
  formula: string;
  fontes: { codigo: string; nome: string; ns: number | null; mencoes: number; ligada: boolean }[];
  temas: { nome: string; positivo: number; negativo: number; tipo: string | null }[];
}

/** O que a importação de uma planilha rendeu.
 *
 *  OS DESCARTES APARECEM NA TELA. Um resumo que diz só "4.973 menções" esconde
 *  que 1.426 posts vieram sem classificação de sentimento — e quem for
 *  conferir o número do mês precisa saber que a diferença entre o que o
 *  fornecedor mandou e o que entrou é recusa declarada, e não perda. */
export interface ImportacaoDoScore {
  fonte: string;
  nome: string;
  linhas: number;
  ingeridas: number;
  /** Quantas menções esta fonte tinha nestes meses ANTES da substituição.
   *  É o que deixa um export parcial — baixado antes do fechamento — aparecer
   *  como o que é: um mês que encolheu. */
  antes: number;
  /** Por motivo: `fora_do_filtro`, `sem_data`, `sem_sentimento`. */
  descartes: Record<string, number>;
  /** O que entrou, mas merece um olhar: `tier_nao_reconhecido`. */
  avisos: Record<string, number>;
  meses: string[];
  /** Quantos veículos nasceram no cadastro nesta subida.
   *
   *  É DA SUBIDA, NÃO DESTA FONTE: os veículos são criados uma vez, antes das
   *  fontes irmãs, porque as duas leem o mesmo arquivo. O número vem repetido
   *  em cada linha da lista, com o mesmo valor — SOMAR A LISTA dá 5.256 onde
   *  nasceram 2.628. A tela mostra uma vez. */
  veiculos_criados?: number;
  /** Quantas menções desta fonte acharam veículo no cadastro. Esta é por
   *  fonte, e é o número que diz o quanto a ponte para o cadastro cobre. */
  mencoes_ligadas?: number;
}

export const ROTULO_DO_DESCARTE: Record<string, string> = {
  fora_do_filtro: 'fora do recorte desta fonte',
  //: MOTIVO PRÓPRIO, e não "fora do recorte": as duas causas se consertam em
  //: lugares diferentes. Filtro de coluna é cadastro da fonte; lista de
  //: veículos é o Cadastro compartilhado — e quem vê este número grande sabe
  //: que o caminho é a aba "Veículos de investidores".
  fora_da_lista_de_veiculos: 'de veículo fora da lista de investidores',
  sem_data: 'sem data',
  sem_sentimento: 'sem classificação de sentimento',
};

export const ROTULO_DO_AVISO: Record<string, string> = {
  tier_nao_reconhecido: 'com relevância que não é da escala da Clipei',
};

/** A aba de Drivers e riscos: o porquê do número.
 *
 *  As três listas vêm das menções uma a uma — não do agregado mensal, que já
 *  perdeu o atributo, o tema e a unidade ao somar. `mencoes_no_mes` distingue
 *  "não houve nada a dizer" de "a planilha ainda não foi importada": duas
 *  situações que dariam a mesma tela vazia. */
export interface DriversDoScore {
  mes: string;
  atributos: AtributoDoScore[];
  unidades: UnidadeDoScore[];
  perpetuacao: TemaEmPerpetuacao[];
  /** Os números que definem "em perpetuação" — ditos por quem aplica a regra,
   *  para a tela não explicar a lista com uma constante que envelheceu. */
  regra_da_perpetuacao: { meses_da_janela: number; meses_para_perpetuar: number };
  mencoes_no_mes: number;
  /** Quantas fontes de planilha estão no cálculo. Zero com menção no banco
   *  significa "você desligou tudo", e não "falta importar". */
  fontes_ligadas: number;
}

export interface AtributoDoScore {
  nome: string;
  positivo: number;
  neutro: number;
  negativo: number;
  score: number;
  ns: number;
}

export interface UnidadeDoScore {
  nome: string;
  negativas: number;
  mencoes: number;
  /** Quanto do negativo do mês inteiro está nesta unidade. */
  participacao: number;
}

export interface TemaEmPerpetuacao {
  tema: string;
  meses: number;
  primeiro_mes: string;
  ultimo_mes: string;
  negativas: number;
  lentes: string[];
}

export interface OpcoesDoScore {
  reguas_de_tier: { codigo: string; pesos: Record<string, number> }[];
  reguas_de_engajamento: string[];
  lentes: { codigo: string; nome: string; stakeholder: string; peso_padrao: number }[];
  meses: string[];
  /** Em que mês abrir — o de mais lentes medidas, e não o último. Nulo quando
   *  não há mês nenhum com dado. */
  mes_sugerido: string | null;
}

/** As faixas do índice, da pior para a melhor.
 *
 *  AS CORES SÃO AS DA PLATAFORMA, e não as do protótipo: o mesmo vermelho que
 *  marca clima Reativo e prazo vencido marca aqui o Crítico. Um verde só desta
 *  tela ensinaria uma segunda escala de cor a quem já aprendeu a primeira. */
/** As cinco faixas, com DUAS CORES CADA — e a diferença não é capricho.
 *
 *  `cor` é para TEXTO: tem de ser legível sobre branco, num número de 56px que
 *  a diretoria lê de longe. `area` é para PREENCHIMENTO: fatia do radial,
 *  quadrado da legenda. São exigências opostas — o turquesa da marca preenche
 *  bem e, escrito, some no fundo.
 *
 *  É POR ISSO QUE SÓLIDO E REFERÊNCIA COMPARTILHAM A COR DE TEXTO e não a de
 *  área: escrever 72 e 91 em dois verdes quase iguais não ajuda ninguém, mas
 *  duas fatias na mesma cor fariam a legenda de cinco faixas mostrar quatro. */
export const FAIXAS: { minimo: number; rotulo: string; cor: string; area: string }[] = [
  { minimo: 85, rotulo: 'Referência', cor: 'var(--ok-fg)', area: 'var(--ok-fg)' },
  { minimo: 70, rotulo: 'Sólido', cor: 'var(--ok-fg)', area: 'var(--turquesa-rio)' },
  { minimo: 55, rotulo: 'Estável', cor: 'var(--azul-mar)', area: 'var(--azul-mar)' },
  { minimo: 40, rotulo: 'Atenção', cor: 'var(--atencao-fg)', area: 'var(--atencao-fg)' },
  { minimo: 0, rotulo: 'Crítico', cor: 'var(--erro-fg)', area: 'var(--erro-fg)' },
];

function faixaDe(score: number) {
  return FAIXAS.find((faixa) => score >= faixa.minimo) ?? FAIXAS[FAIXAS.length - 1];
}

export function corDaFaixa(score: number | null): string {
  if (score === null) return 'var(--cinza-2)';
  return faixaDe(score).cor;
}

/** A cor de PREENCHIMENTO da faixa — fatia do radial, quadrado da legenda. */
export function corDeAreaDaFaixa(score: number | null): string {
  if (score === null) return 'var(--cinza-1)';
  return faixaDe(score).area;
}

/** O nome da faixa em que a nota caiu. */
export function rotuloDaFaixa(score: number | null): string {
  if (score === null) return '—';
  return faixaDe(score).rotulo;
}

/** A cor de cada lente — identidade, não desempenho.
 *
 *  ANTES A FATIA DO RADIAL USAVA `corDeAreaDaFaixa(score)`: duas lentes na
 *  mesma faixa (Sólido, por exemplo) saíam pintadas iguais, e a pessoa não
 *  distinguia Imprensa de Mercado sem ler o rótulo. Cor de desempenho já tem
 *  lugar certo — a nota escrita, via `corDaFaixa` — então a fatia passa a
 *  responder outra pergunta: QUAL lente é esta, não o quão bem ela vai.
 *
 *  Só as cores da paleta oficial da Aegea (ver `feedback-brand-colors-only`
 *  na memória do projeto) — nunca um hex inventado para preencher a quinta
 *  posição. */
export const CORES_DA_LENTE: Record<string, string> = {
  imprensa: '#17E3CB', // Turquesa Rio
  mercado: '#0027BD', // Azul Mar
  sociedade: '#FE952B', // Laranja-da-Baía
  clientes: '#E12379', // Magenta Pitaia
  institucional: '#A11FFF', // Roxo Açaí
};

export function corDaLente(codigo: string): string {
  return CORES_DA_LENTE[codigo] ?? 'var(--cinza-2)';
}

/** A cor da lente para TEXTO e LINHA FINA — título da seção, curva, barra.
 *
 *  POR QUE UMA SEGUNDA PALETA: o turquesa da Imprensa (1,6:1) e o laranja da
 *  Sociedade (2,2:1) somem como texto ou traço fino sobre o branco. A versão
 *  forte é o mesmo matiz, escurecido até passar de 4:1; as outras três já
 *  passavam e ficam iguais. A fatia do radar segue com a cor original, que
 *  como área cheia se lê bem. */
export const CORES_FORTES_DA_LENTE: Record<string, string> = {
  imprensa: '#0B8A7C',
  mercado: '#0027BD',
  sociedade: '#C25E00',
  clientes: '#E12379',
  institucional: '#A11FFF',
};

export function corForteDaLente(codigo: string): string {
  return CORES_FORTES_DA_LENTE[codigo] ?? 'var(--azul-mar)';
}

/** Os rótulos das réguas, em português de gente.
 *
 *  O servidor manda o CÓDIGO (`so_tier1`), porque é ele que se grava; o nome
 *  é decisão de tela, e muda sem migration. */
export const ROTULO_DA_REGUA_DE_TIER: Record<string, string> = {
  aegea: '10 · 5 · 1 — rascunho da Aegea',
  suave: '5 · 3 · 1 — relevância atenuada',
  forte: '20 · 5 · 1 — Tier 1 domina',
  igual: '1 · 1 · 1 — sem ponderação',
  so_tier1: 'só Tier 1 — ignora regionais e locais',
};

export const ROTULO_DA_REGUA_DE_ENGAJAMENTO: Record<string, string> = {
  n: 'contagem — cada menção vale 1',
  log: 'log do engajamento — 1 + log₁₀(1 + interações)',
  bruto: 'engajamento bruto — um viral domina o mês',
  cargo: 'cargo do autor — influência institucional (só Bites)',
};

/** O EFEITO DE UM FATO sobre a reputação, num lugar só.
 *
 *  ESTAVA EM TRÊS. `dossie.ts` tinha uma cópia idêntica deste rótulo, e
 *  `jornadaDoIndice.ts` tinha uma terceira com o cinza do "misto" diferente —
 *  o mesmo conceito pintado de dois cinzas em duas telas, que ninguém
 *  encontraria olhando uma de cada vez.
 *
 *  O CAMPO É O MESMO no banco: `fato_mes.efeito` e `evento_mercado.efeito`,
 *  ambos `sustenta` | `pressiona` | `misto`. Um conceito, uma definição. */
export const ROTULO_DO_EFEITO: Record<string, string> = {
  sustenta: 'Sustenta',
  pressiona: 'Pressiona',
  misto: 'Misto',
};

/** A cor do efeito. Para TEXTO e para filete fino; a de área é outra. */
export const COR_DO_EFEITO: Record<string, string> = {
  sustenta: 'var(--ok-fg)',
  pressiona: 'var(--erro-fg)',
  misto: 'var(--cinza-2)',
};

/** O peso de uma lente como a tela o diz.
 *
 *  UM NÚMERO SÓ QUANDO OS DOIS BATEM, e dois quando não batem: "30%" com as
 *  cinco lentes medidas, "43% (de 30%)" quando uma saiu e as outras
 *  redistribuíram. Dizer sempre os dois viraria ruído; dizer só o nominal
 *  esconderia que a lente pesou mais do que a calibração mandou. */
export function pesoDaLente(lente: LenteDoScore): string {
  if (lente.score === null) return 'fora do cálculo';
  if (lente.peso_efetivo === lente.peso) return `${lente.peso}%`;
  return `${lente.peso_efetivo}% (de ${lente.peso}%)`;
}

/** "+3" / "−2" / "—". O sinal explícito é o que faz o número ser lido como
 *  variação, e não como valor. */
export function comoDelta(delta: number | null): string {
  if (delta === null) return '—';
  if (delta === 0) return 'estável';
  return delta > 0 ? `+${delta}` : `−${Math.abs(delta)}`;
}

export function corDoDelta(delta: number | null): string {
  if (delta === null || delta === 0) return 'var(--cinza-2)';
  return delta > 0 ? 'var(--ok-fg)' : 'var(--erro-fg)';
}

/** As cinco lentes como itens de ranking, da melhor para a pior.
 *
 *  As que ficaram de fora vão para o fim: elas não têm score para comparar, e
 *  no meio da lista pareceriam zero. */
export function lentesOrdenadas(lentes: LenteDoScore[]): LenteDoScore[] {
  const comDado = lentes.filter((lente) => lente.score !== null);
  const sem = lentes.filter((lente) => lente.score === null);
  return [...comDado.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)), ...sem];
}

/** As lentes na ordem de exibição do radar, da lista e da jornada: a mesma
 *  ordem que o back manda, com Clientes sempre por último — por pedido
 *  (2026-11-25), ela ainda não tem fonte de dado própria (lê só os canais
 *  próprios) e atrapalha a leitura no meio das outras quatro. */
export function comClientesNoFim(lentes: LenteDoScore[]): LenteDoScore[] {
  const clientes = lentes.filter((lente) => lente.codigo === 'clientes');
  const outras = lentes.filter((lente) => lente.codigo !== 'clientes');
  return [...outras, ...clientes];
}

