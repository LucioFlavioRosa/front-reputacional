// @vitest-environment jsdom

/** O bloco de três painéis que se filtram pela dimensão de veículo.
 *
 *  O QUE ESTE ARQUIVO PRENDE é o que os três cartões de antes NÃO faziam, e que
 *  é a razão de ser do molde: a seleção é local (o dossiê não se move), o clique
 *  não vai ao servidor, e o painel do próprio eixo continua inteiro.
 *
 *  A CONTA TEM TESTE PRÓPRIO (`dominio/exploradorDeVeiculos.test.ts`), incluindo
 *  a regra dos dois eixos. Aqui se prova a TELA: os três painéis desenhados, os
 *  chips, o Limpar, o botão de revelar e as duas guardas que só a tela tem — a
 *  resposta atrasada e o caminho de erro.
 */

import { render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ExploradorDeVeiculos as Dados } from '@/api/cliente';
import { ExploradorDeVeiculos } from '@/paginas/score/ExploradorDeVeiculos';

const obterExploradorDeVeiculos = vi.fn();

vi.mock('@/api/cliente', () => ({
  obterExploradorDeVeiculos: (...argumentos: unknown[]) =>
    obterExploradorDeVeiculos(...argumentos),
}));

/** `quantos` veículos, todos no Tier 1, com volume decrescente — o veículo 1 é
 *  o maior, para a ordenação do painel ser previsível. */
function dados(quantos: number): Dados {
  return {
    lente: 'imprensa',
    mes: '2026-09',
    denominador: 100,
    grupos: Array.from({ length: quantos }, (_, indice) => ({
      tier: 'muito_relevante',
      veiculo: `Veículo ${indice + 1}`,
      positivo: quantos - indice,
      neutro: 0,
      negativo: 0,
      peso_positivo: quantos - indice,
      peso_neutro: 0,
      peso_negativo: 0,
    })),
  };
}

const aoAprofundar = vi.fn();

function montar(mes = '2026-09') {
  return render(
    <ExploradorDeVeiculos
      codigo="imprensa"
      mes={mes}
      filtro={{}}
      aoAprofundar={aoAprofundar}
    />,
  );
}

/** A COLUNA, e não o cartão: as três vivem num cartão só, e "Veículo 5"
 *  aparece nas DUAS colunas de veículo ao mesmo tempo (Top e Termômetro) —
 *  escopar pelo cartão reprovaria por ambiguidade em vez de pela contagem.
 *
 *  O `role="group"` com o nome do cabeçalho existe para o leitor de tela
 *  distinguir as colunas; aqui ele serve de endereço. */
function colunaDe(titulo: string): HTMLElement {
  return screen.getByRole('group', { name: titulo });
}

describe('o Explorador de veículos', () => {
  beforeEach(() => {
    obterExploradorDeVeiculos.mockReset();
    aoAprofundar.mockReset();
  });

  it('clicar no Termômetro ABRE O APROFUNDAMENTO daquele veículo', async () => {
    //: PEDIDO (23/10/2026). Antes, clicar ali alternava a seleção — e como o
    //: Termômetro passou a mostrar SÓ o veículo escolhido, a única linha
    //: visível era sempre a selecionada: o clique só sabia LIMPAR o filtro.
    //:
    //: O GESTO DE CADA COLUNA É OUTRO AGORA: o Top ESCOLHE (e o Termômetro
    //: recorta nele), o Termômetro ABRE o modal daquele veículo — o mesmo da
    //: Evolução, no recorte do veículo. É o princípio que o `RecorteDaLente`
    //: já registra do dono: "ao clicar em um dado temos que abrir um modal com
    //: o deep diving, e não como é feito hoje".
    obterExploradorDeVeiculos.mockResolvedValue(dados(3));
    montar();
    await waitFor(() => expect(screen.getByText('Top veículos')).toBeInTheDocument());

    await userEvent.click(within(colunaDe('Termômetro por Veículos')).getByText('Veículo 2'));

    expect(aoAprofundar).toHaveBeenCalledWith('veiculo', 'Veículo 2', {});
    //: E NÃO MEXEU NA SELEÇÃO: nenhum chip nasceu.
    expect(screen.queryByText('Filtrando por')).toBeNull();
  });

  it('e o modal abre no recorte da BARRA: o tier escolhido aqui viaja junto', async () => {
    //: ACHADO DA REVISÃO DO CODEX (23/10/2026). O Termômetro não se exime de
    //: filtro nenhum: com "Tier 1" escolhido nesta caixa, a barra de um veículo
    //: conta só a fatia Tier 1 dele. Mandar apenas o veículo abria o modal com
    //: o veículo INTEIRO — outro número que o da barra clicada.
    //:
    //: É A MESMA REGRA QUE `aoAprofundarNoMes` JÁ REGISTRA: "abrir o mês
    //: inteiro a partir de uma barra que mostra o Rio contaria outro número do
    //: que a barra que foi clicada". A seleção é local, mas o que ela recorta
    //: tem de chegar ao aprofundamento, senão o modal desmente o clique.
    //:
    //: O MESMO VEÍCULO NOS DOIS TIERS é o caso que separa as duas leituras:
    //: na fatia Tier 1 ele é +3 positivas, e inteiro ele é 3 positivas contra
    //: 5 negativas. Sem o tier, o modal mostraria as oito.
    obterExploradorDeVeiculos.mockResolvedValue({
      lente: 'imprensa',
      mes: '2026-09',
      denominador: 8,
      grupos: [
        {
          tier: 'muito_relevante',
          veiculo: 'Veículo A',
          positivo: 3,
          neutro: 0,
          negativo: 0,
          peso_positivo: 3,
          peso_neutro: 0,
          peso_negativo: 0,
        },
        {
          tier: 'relevante',
          veiculo: 'Veículo A',
          positivo: 0,
          neutro: 0,
          negativo: 5,
          peso_positivo: 0,
          peso_neutro: 0,
          peso_negativo: 5,
        },
      ],
    } satisfies Dados);
    montar();
    await waitFor(() => expect(screen.getByText('Tier 1')).toBeInTheDocument());

    await userEvent.click(within(colunaDe('Tier do veículo × sentimento')).getByText('Tier 1'));
    await userEvent.click(within(colunaDe('Termômetro por Veículos')).getByText('Veículo A'));

    //: A CHAVE DO TIER, e não o rótulo: é o que a rota do recorte recebe, e é
    //: como a seleção já o guarda.
    expect(aoAprofundar).toHaveBeenCalledWith('veiculo', 'Veículo A', {
      tier: ['muito_relevante'],
    });
  });

  it('e o clique no Top continua ESCOLHENDO, sem abrir modal', async () => {
    //: A CONTRAPROVA do gesto de cada coluna: se o Top também abrisse, nada
    //: selecionaria veículo e o recorte do Termômetro ficaria sem gatilho.
    obterExploradorDeVeiculos.mockResolvedValue(dados(3));
    montar();
    await waitFor(() => expect(screen.getByText('Top veículos')).toBeInTheDocument());

    await userEvent.click(within(colunaDe('Top veículos')).getByText('Veículo 2'));

    expect(aoAprofundar).not.toHaveBeenCalled();
    expect(screen.getByText('Filtrando por')).toBeInTheDocument();
  });

  it('desenha os três painéis', async () => {
    obterExploradorDeVeiculos.mockResolvedValue(dados(3));
    montar();
    await waitFor(() =>
      expect(screen.getByText('Tier do veículo × sentimento')).toBeInTheDocument(),
    );
    expect(screen.getByText('Top veículos')).toBeInTheDocument();
    expect(screen.getByText('Termômetro por Veículos')).toBeInTheDocument();
  });

  it('um pedido só por mês e recorte — o clique não vai ao servidor', async () => {
    obterExploradorDeVeiculos.mockResolvedValue(dados(3));
    montar();
    await waitFor(() => expect(screen.getByText('Tier 1')).toBeInTheDocument());
    expect(obterExploradorDeVeiculos).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByText('Tier 1'));

    //: É A PROPRIEDADE CENTRAL DO MOLDE: o cruzamento é soma no navegador, e
    //: nada no dossiê se move porque nada foi pedido de novo.
    expect(obterExploradorDeVeiculos).toHaveBeenCalledTimes(1);
  });

  it('o chip aparece ao escolher, com o RÓTULO do tier, e o Limpar zera', async () => {
    obterExploradorDeVeiculos.mockResolvedValue(dados(3));
    montar();
    await waitFor(() => expect(screen.getByText('Tier 1')).toBeInTheDocument());

    await userEvent.click(screen.getByText('Tier 1'));

    //: O CHIP MOSTRA "Tier 1", e não `muito_relevante`: a seleção guarda a
    //: chave, e quem lê a tela viu o rótulo.
    expect(screen.getByText('Filtrando por')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Tirar o filtro Tier: Tier 1' }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    expect(screen.queryByText('Filtrando por')).toBeNull();
  });

  it('a seleção não sobrevive à troca do filtro da TELA', async () => {
    //: ACHADO DA REVISÃO DO CODEX (23/10/2026): a seleção é local, mas o
    //: recorte vem de fora. Escolher "Tier 1" e trocar o filtro da tela
    //: deixava o chip dizendo "Tier 1" sobre um recorte que podia não ter
    //: Tier 1 nenhum — e as colunas de veículo vazias por filtrar por algo
    //: que não existe mais, com um chip mentindo em cima.
    obterExploradorDeVeiculos.mockResolvedValue(dados(3));
    const { rerender } = render(
      <ExploradorDeVeiculos codigo="imprensa" mes="2026-09" filtro={{}} aoAprofundar={aoAprofundar} />,
    );
    await waitFor(() => expect(screen.getByText('Tier 1')).toBeInTheDocument());
    await userEvent.click(screen.getByText('Tier 1'));
    expect(screen.getByText('Filtrando por')).toBeInTheDocument();

    //: O FILTRO DA TELA MUDA (outro recorte, outro pedido).
    rerender(
      <ExploradorDeVeiculos codigo="imprensa" mes="2026-09" filtro={{ sentimento: ['neg'] }} aoAprofundar={aoAprofundar} />,
    );

    await waitFor(() => expect(screen.queryByText('Filtrando por')).toBeNull());
  });

  it('a seleção dos DOIS eixos ao mesmo tempo: Top inteiro, Termômetro na interseção', async () => {
    //: O CODEX APONTOU QUE FALTAVA este caso: tier e veículo escolhidos
    //: juntos. Cada coluna se exime de um filtro diferente — a de tier do
    //: tier, o Top do veículo, e o Termômetro de NADA, então ele mostra a
    //: interseção dos dois.
    obterExploradorDeVeiculos.mockResolvedValue(dados(3));
    montar();
    await waitFor(() => expect(screen.getByText('Tier 1')).toBeInTheDocument());

    await userEvent.click(screen.getByText('Tier 1'));
    const topo = colunaDe('Top veículos');
    await userEvent.click(within(topo).getByText('Veículo 1'));

    //: OS DOIS CHIPS, e os dois eixos continuam navegáveis.
    expect(screen.getByRole('button', { name: 'Tirar o filtro Tier: Tier 1' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Tirar o filtro Veículo: Veículo 1' }),
    ).toBeInTheDocument();
    //: O TOP CONTINUA INTEIRO: os três seguem clicáveis, senão trocar de
    //: veículo exigiria desfazer o clique antes.
    expect(within(topo).getByText('Veículo 2')).toBeInTheDocument();
    expect(within(topo).getByText('Veículo 3')).toBeInTheDocument();

    //: E O TERMÔMETRO MOSTRA A INTERSEÇÃO — só o Veículo 1, que é do Tier 1.
    //: Lacuna que o Codex apontou: o teste antigo não olhava esta coluna.
    const termometro = colunaDe('Termômetro por Veículos');
    expect(within(termometro).getByText('Veículo 1')).toBeInTheDocument();
    expect(within(termometro).queryByText('Veículo 2')).toBeNull();
    //: E A DE TIER TAMBÉM: as três barras de tier seguem desenhadas.
    const tier = colunaDe('Tier do veículo × sentimento');
    expect(within(tier).getByText('Tier 1')).toBeInTheDocument();
    expect(within(tier).getByText('Tier 2')).toBeInTheDocument();
  });

  it('abre em 5 veículos, e o botão diz quantos há de verdade', async () => {
    //: O N É O TOTAL DO RECORTE, e não o teto de 10 dos blocos antigos: o
    //: servidor passou a mandar o mês agrupado inteiro.
    obterExploradorDeVeiculos.mockResolvedValue(dados(13));
    montar();
    await waitFor(() => expect(screen.getByText('Top veículos')).toBeInTheDocument());

    const topo = colunaDe('Top veículos');
    expect(within(topo).getByText('Veículo 5')).toBeInTheDocument();
    expect(within(topo).queryByText('Veículo 6')).toBeNull();

    await userEvent.click(
      within(topo).getByRole('button', { name: 'Ver todos os 13 veículos' }),
    );
    expect(within(topo).getByText('Veículo 13')).toBeInTheDocument();

    //: E O TERMÔMETRO NÃO ABRIU JUNTO: cada painel tem a lista dele.
    const termometro = colunaDe('Termômetro por Veículos');
    expect(within(termometro).queryByText('Veículo 6')).toBeNull();
  });

  it('as duas colunas de veículo rolam por DENTRO, não pela página', async () => {
    //: PEDIDO (23/10/2026), e era uma assimetria de verdade: a
    //: `ColunasEmpilhadas` do Top veículos tem rolagem interna própria
    //: (`.rolagem-interna`, com teto de altura), e a `BarraDivergentePorItem`
    //: do Termômetro NÃO TEM NENHUMA. Expandir o Termômetro crescia o cartão e
    //: fazia a PÁGINA rolar, enquanto o vizinho rolava por dentro — dois
    //: comportamentos para o mesmo gesto, lado a lado.
    //:
    //: O TETO DE ALTURA É O QUE MANTÉM AS TRÊS COLUNAS ALINHADAS: sem ele, a
    //: coluna aberta empurra o rodapé do cartão e desalinha as outras duas.
    obterExploradorDeVeiculos.mockResolvedValue(dados(13));
    montar();
    await waitFor(() => expect(screen.getByText('Top veículos')).toBeInTheDocument());

    for (const nome of ['Top veículos', 'Termômetro por Veículos']) {
      const coluna = colunaDe(nome);
      const rolante = coluna.querySelector('.rolagem-interna') as HTMLElement | null;
      expect(rolante, `${nome} está sem rolagem própria`).not.toBeNull();
      //: `overflowY` É O COMPORTAMENTO, e `maxHeight` é o que o torna possível
      //: — sem teto não há o que rolar. O Codex apontou que afirmar só a
      //: CLASSE deixaria alguém mantê-la e tirar a rolagem sem o teste ver.
      expect(rolante?.style.overflowY, `${nome} não rola na vertical`).toBe('auto');
      expect(rolante?.style.maxHeight, `${nome} está sem teto de altura`).toBe('360px');
    }

    //: O SCROLLER DO TERMÔMETRO É O ALVO DO `aria-controls`, e não um
    //: descendente qualquer que por acaso tem a classe — era a outra lacuna
    //: que o Codex apontou no `querySelector`.
    const botao = within(colunaDe('Termômetro por Veículos')).getByRole('button', {
      name: 'Ver todos os 13 veículos',
    });
    const alvo = document.getElementById(botao.getAttribute('aria-controls') as string);
    expect(alvo?.classList.contains('rolagem-interna')).toBe(true);

    //: E NÃO ROLA NA HORIZONTAL: as linhas da `BarraDivergentePorItem` têm
    //: `margin: 0 -6px` para o realce sangrar além do texto, e isso transborda
    //: ~2px do padding deste container — com `overflow: auto` aparecia uma
    //: barra HORIZONTAL, inclusive com a lista fechada, que come altura e
    //: desalinha esta coluna das outras duas. Achado da revisão do Codex
    //: (23/10/2026).
    expect(alvo?.style.overflowX, 'o termômetro ganhou barra horizontal').toBe('hidden');
  });

  it('escolher um veículo no Top deixa SÓ ele no Termômetro', async () => {
    //: PEDIDO (23/10/2026), depois de ver na tela: o Termômetro passa a
    //: mostrar apenas o veículo escolhido, em vez de manter todos e só
    //: esmaecer os outros. O TOP CONTINUA INTEIRO, e é por ele que se troca de
    //: veículo — sem isso, trocar exigiria desfazer o clique antes.
    obterExploradorDeVeiculos.mockResolvedValue(dados(3));
    montar();
    await waitFor(() => expect(screen.getByText('Top veículos')).toBeInTheDocument());

    await userEvent.click(within(colunaDe('Top veículos')).getByText('Veículo 2'));

    const termometro = colunaDe('Termômetro por Veículos');
    expect(within(termometro).getByText('Veículo 2')).toBeInTheDocument();
    expect(within(termometro).queryByText('Veículo 1')).toBeNull();
    expect(within(termometro).queryByText('Veículo 3')).toBeNull();
    //: UM ITEM, e o cabeçalho da coluna diz isso.
    expect(within(termometro).getByText('1 item')).toBeInTheDocument();

    //: E O TOP SEGUE COM OS TRÊS, para a troca continuar sendo um clique.
    const topo = colunaDe('Top veículos');
    expect(within(topo).getByText('Veículo 1')).toBeInTheDocument();
    expect(within(topo).getByText('Veículo 3')).toBeInTheDocument();
  });

  it('e a interseção vazia diz o motivo, em vez de um quadro vazio', async () => {
    //: LACUNA QUE O CODEX APONTOU: escolher um veículo e depois um tier em que
    //: ele não publicou deixa o Termômetro sem nada — e o que a pessoa precisa
    //: ver ali é o recado, não um retângulo vazio.
    //:
    //: A ORDEM DOS CLIQUES É O QUE TORNA ISSO ALCANÇÁVEL: o veículo primeiro
    //: (com o Top ainda mostrando todos) e o tier depois. Na ordem inversa, o
    //: Top já estaria estreitado pelo tier e o veículo não estaria lá para
    //: clicar.
    obterExploradorDeVeiculos.mockResolvedValue({
      lente: 'imprensa',
      mes: '2026-09',
      denominador: 100,
      grupos: [
        //: A Folha publica SÓ em Tier 2; o Valor, só em Tier 1.
        {
          tier: 'relevante',
          veiculo: 'Folha',
          positivo: 3,
          neutro: 0,
          negativo: 0,
          peso_positivo: 3,
          peso_neutro: 0,
          peso_negativo: 0,
        },
        {
          tier: 'muito_relevante',
          veiculo: 'Valor',
          positivo: 2,
          neutro: 0,
          negativo: 0,
          peso_positivo: 2,
          peso_neutro: 0,
          peso_negativo: 0,
        },
      ],
    } as never);
    montar();
    await waitFor(() => expect(screen.getByText('Top veículos')).toBeInTheDocument());

    await userEvent.click(within(colunaDe('Top veículos')).getByText('Folha'));
    await userEvent.click(within(colunaDe('Tier do veículo × sentimento')).getByText('Tier 1'));

    const termometro = colunaDe('Termômetro por Veículos');
    expect(
      within(termometro).getByText('Nenhuma matéria com veículo neste recorte.'),
    ).toBeInTheDocument();
    //: E O CABEÇALHO CONCORDA com o que a coluna desenha: zero itens.
    expect(within(termometro).getByText('0 itens')).toBeInTheDocument();
    //: OS DOIS CHIPS SEGUEM ATIVOS, então a saída é visível: tirar um deles.
    expect(screen.getByRole('button', { name: 'Tirar o filtro Tier: Tier 1' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Tirar o filtro Veículo: Folha' }),
    ).toBeInTheDocument();
  });

  it('o Termômetro mostra o SALDO de −100 a +100, e não a nota de 0 a 100', async () => {
    //: ACHADO PELO DONO NO AMBIENTE (23/10/2026): a "Rádio Spaço 100.9 FM"
    //: tinha mais menções NEGATIVAS que positivas no Top veículos, e o
    //: Termômetro mostrava +18 — um número positivo para um veículo que estava
    //: puxando a nota para baixo.
    //:
    //: A CAUSA: `ItemDivergente.score`, do gráfico, é o SALDO de −100 a +100
    //: ((positivas − negativas) ÷ total). O domínio daqui chama esse valor de
    //: `nss` e chama de `score` a NOTA de 0 a 100 ((NS ponderado + 1) ÷ 2).
    //: Eu passei o `score`, que nunca é negativo: um veículo com NS −0,64 virava
    //: nota 18, e o gráfico a desenhava como "+18".
    //:
    //: ESTE CASO: 1 positiva e 3 negativas.
    //:   saldo (o certo)  = (1 − 3) ÷ 4 × 100 = −50
    //:   nota  (o errado) = (−0,5 + 1) ÷ 2 × 100 = 25  →  saía "+25"
    obterExploradorDeVeiculos.mockResolvedValue({
      lente: 'imprensa',
      mes: '2026-09',
      denominador: 100,
      grupos: [
        {
          tier: 'muito_relevante',
          veiculo: 'Rádio Spaço 100.9 FM',
          positivo: 1,
          neutro: 0,
          negativo: 3,
          peso_positivo: 1,
          peso_neutro: 0,
          peso_negativo: 3,
        },
      ],
    } as never);
    montar();
    await waitFor(() => expect(screen.getByText('Top veículos')).toBeInTheDocument());

    const termometro = colunaDe('Termômetro por Veículos');
    expect(within(termometro).getByRole('img', { name: /saldo -50 de/ })).toBeInTheDocument();
    //: E NÃO a nota: "+25" seria o sinal invertido sobre o mesmo veículo.
    expect(within(termometro).queryByRole('img', { name: /saldo \+25 de/ })).toBeNull();
  });

  it('com 5 veículos ou menos não existe botão de revelar', async () => {
    obterExploradorDeVeiculos.mockResolvedValue(dados(4));
    montar();
    await waitFor(() => expect(screen.getByText('Top veículos')).toBeInTheDocument());

    const topo = colunaDe('Top veículos');
    expect(within(topo).queryByRole('button', { name: /Ver todos/ })).toBeNull();
  });

  it('a falha vira recado na tela, e não tela vazia', async () => {
    obterExploradorDeVeiculos.mockRejectedValue(new Error('Não foi possível ler os veículos.'));
    montar();
    await waitFor(() =>
      expect(screen.getByText('Não foi possível ler os veículos.')).toBeInTheDocument(),
    );
  });

  it('a resposta atrasada de um recorte não pousa sobre o atual', async () => {
    //: A GUARDA É A CHAVE DO PEDIDO (`codigo|mes|filtro`): sem ela, trocar de
    //: mês duas vezes rápido deixaria a tela mostrando o mês errado.
    let liberar: ((dado: Dados) => void) | undefined;
    obterExploradorDeVeiculos.mockImplementationOnce(
      () => new Promise<Dados>((resolve) => (liberar = resolve)),
    );
    const { rerender } = montar('2026-09');
    obterExploradorDeVeiculos.mockResolvedValue(dados(2));
    rerender(<ExploradorDeVeiculos codigo="imprensa" mes="2026-10" filtro={{}} aoAprofundar={aoAprofundar} />);
    //: O ESCOPO É O CARTÃO, porque "Veículo 2" aparece nos DOIS painéis de
    //: veículo ao mesmo tempo — uma busca sem escopo reprova por ambiguidade
    //: em vez de pela contagem.
    await waitFor(() => expect(screen.getByText('Top veículos')).toBeInTheDocument());
    const topo = colunaDe('Top veículos');
    await waitFor(() => expect(within(topo).getByText('Veículo 2')).toBeInTheDocument());

    //: A resposta do mês velho chega DEPOIS, com sete veículos.
    liberar?.(dados(7));
    await waitFor(() => expect(within(topo).getByText('Veículo 2')).toBeInTheDocument());
    //: Continua o recorte novo (2 veículos), e não o velho (7).
    expect(within(topo).queryByText('Veículo 3')).toBeNull();
  });
});
