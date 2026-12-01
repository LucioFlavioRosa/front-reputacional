// @vitest-environment jsdom

/** A mini linha do tempo da Jornada e os cartões da janela. */

import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { CartoesDaJanela } from '@/graficos/CartoesDaJanela';
import { JornadaDoIndice } from '@/graficos/JornadaDoIndice';
import { SeletorDeJanela } from '@/graficos/SeletorDeJanela';
import { janelaDoAtalho, kpisDaJanela } from '@/dominio/janelaDaJornada';
import type { Janela } from '@/dominio/janelaDaJornada';
import type { PontoDaSerie } from '@/dominio/score';

const ponto = (mes: string, isr: number, lentes = 5): PontoDaSerie =>
  ({
    mes,
    isr,
    lentes,
    tem_estimativa: false,
    delta: null,
    fatos: [],
    sustentou: null,
    pressionou: null,
    pontos_sem_tema: 0,
    maior_movimento: null,
    notas_das_lentes: {},
    temas_das_lentes: {},
  }) as PontoDaSerie;

const MESES = Array.from({ length: 8 }, (_, i) => ponto(`2026-0${i + 1}`, 60 + i));

//: O TRILHO PEDE `{ mes, valor }` — ele serve a qualquer série mensal, e não só
//: à do Score (o Risk Tracking usa o mesmo controle com o índice de exposição).
//: A Jornada, nos testes abaixo, continua pedindo a série inteira.
const TRILHO = MESES.map((um) => ({ mes: um.mes, valor: um.isr }));

function ComEstado({ inicial }: { inicial: Janela }) {
  const [janela, definir] = useState(inicial);
  return (
    <>
      <SeletorDeJanela meses={TRILHO} janela={janela} aoMudar={definir} />
      <output data-testid="janela">{`${janela.inicio}-${janela.fim}`}</output>
    </>
  );
}

const janelaAtual = () => screen.getByTestId('janela').textContent;

describe('SeletorDeJanela', () => {
  it('setas deslocam a janela; Shift + setas mudam o fim', () => {
    render(<ComEstado inicial={{ inicio: 2, fim: 5 }} />);
    const bloco = screen.getByRole('slider', { name: /Janela do gráfico/ });
    fireEvent.keyDown(bloco, { key: 'ArrowRight' });
    expect(janelaAtual()).toBe('3-6');
    fireEvent.keyDown(bloco, { key: 'ArrowRight', shiftKey: true });
    expect(janelaAtual()).toBe('3-7');
    fireEvent.keyDown(bloco, { key: 'ArrowLeft', shiftKey: true });
    fireEvent.keyDown(bloco, { key: 'ArrowLeft', shiftKey: true });
    // Mínimo de 3 meses: a terceira redução não passa de 3-5.
    fireEvent.keyDown(bloco, { key: 'ArrowLeft', shiftKey: true });
    expect(janelaAtual()).toBe('3-5');
  });

  it('a alça do início mexe só no início, e diz o mês', () => {
    render(<ComEstado inicial={{ inicio: 2, fim: 5 }} />);
    const alca = screen.getByRole('slider', { name: 'Início da janela' });
    expect(alca.getAttribute('aria-valuetext')).toBe('março de 2026');
    fireEvent.keyDown(alca, { key: 'ArrowLeft' });
    expect(janelaAtual()).toBe('1-5');
  });

  it('os atalhos trocam a janela e o escolhido fica pressionado', async () => {
    render(<ComEstado inicial={janelaDoAtalho('tudo', MESES)} />);
    expect(screen.getByRole('button', { name: 'Tudo' }).getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(screen.getByRole('button', { name: '3M' }));
    expect(janelaAtual()).toBe('5-7');
    expect(screen.getByRole('button', { name: '3M' }).getAttribute('aria-pressed')).toBe('true');
  });

  //: O ARRASTE DE PONTEIRO NÃO TINHA TESTE (só teclado, acima) — e foi
  //: reportado (PPT "Considerações Painel KPIs e Risck", slide 18, 25/11/2026)
  //: que a régua do RiskTracking só arrastava num sentido. A régua de lá e esta
  //: são o MESMO controle (ver o comentário de `TRILHO`, acima); estes testes
  //: provam os dois sentidos, nos dois gestos (mover o bloco e redimensionar
  //: pela alça), pelo ponteiro — não só pelo teclado.
  it('arrasta o bloco pros dois lados', () => {
    render(<ComEstado inicial={{ inicio: 2, fim: 5 }} />);
    const bloco = screen.getByRole('slider', { name: /Janela do gráfico/ });
    const trilho = bloco.parentElement as HTMLElement;
    trilho.getBoundingClientRect = () =>
      ({ width: 800, left: 0, right: 800, top: 0, bottom: 40, height: 40, x: 0, y: 0, toJSON() {} }) as DOMRect;

    //: 8 MESES EM 800px: cada mês vale 100px — os deltas abaixo valem 1 mês.
    fireEvent.pointerDown(bloco, { clientX: 300, pointerId: 1 });
    fireEvent.pointerMove(trilho, { clientX: 400, pointerId: 1 });
    expect(janelaAtual()).toBe('3-6');
    fireEvent.pointerUp(bloco, { pointerId: 1 });

    fireEvent.pointerDown(bloco, { clientX: 300, pointerId: 1 });
    fireEvent.pointerMove(trilho, { clientX: 200, pointerId: 1 });
    expect(janelaAtual()).toBe('2-5');
    fireEvent.pointerUp(bloco, { pointerId: 1 });
  });

  it('arrasta cada alça pros dois lados, sem mexer na outra borda', () => {
    render(<ComEstado inicial={{ inicio: 2, fim: 5 }} />);
    const inicio = screen.getByRole('slider', { name: 'Início da janela' });
    const fim = screen.getByRole('slider', { name: 'Fim da janela' });
    const trilho = inicio.parentElement!.parentElement as HTMLElement;
    trilho.getBoundingClientRect = () =>
      ({ width: 800, left: 0, right: 800, top: 0, bottom: 40, height: 40, x: 0, y: 0, toJSON() {} }) as DOMRect;

    fireEvent.pointerDown(inicio, { clientX: 200, pointerId: 1 });
    fireEvent.pointerMove(trilho, { clientX: 300, pointerId: 1 }); // início +1
    expect(janelaAtual()).toBe('3-5');
    fireEvent.pointerUp(inicio, { pointerId: 1 });

    fireEvent.pointerDown(inicio, { clientX: 300, pointerId: 1 });
    fireEvent.pointerMove(trilho, { clientX: 200, pointerId: 1 }); // início -1
    expect(janelaAtual()).toBe('2-5');
    fireEvent.pointerUp(inicio, { pointerId: 1 });

    fireEvent.pointerDown(fim, { clientX: 500, pointerId: 1 });
    fireEvent.pointerMove(trilho, { clientX: 600, pointerId: 1 }); // fim +1
    expect(janelaAtual()).toBe('2-6');
    fireEvent.pointerUp(fim, { pointerId: 1 });

    fireEvent.pointerDown(fim, { clientX: 600, pointerId: 1 });
    fireEvent.pointerMove(trilho, { clientX: 500, pointerId: 1 }); // fim -1
    expect(janelaAtual()).toBe('2-5');
    fireEvent.pointerUp(fim, { pointerId: 1 });
  });

  it('clicar fora da janela pula pra lá, centralizada no mês clicado', () => {
    render(<ComEstado inicial={{ inicio: 0, fim: 2 }} />);
    const bloco = screen.getByRole('slider', { name: /Janela do gráfico/ });
    const trilho = bloco.parentElement as HTMLElement;
    trilho.getBoundingClientRect = () =>
      ({ width: 800, left: 0, right: 800, top: 0, bottom: 40, height: 40, x: 0, y: 0, toJSON() {} }) as DOMRect;

    fireEvent.pointerDown(trilho, { clientX: 750, pointerId: 1 }); // mês 7 (750/100)
    expect(janelaAtual()).toBe('5-7');
  });
});

describe('CartoesDaJanela', () => {
  it('mostra os quatro cartões; o pico ignora o mês parcial, sem texto de aviso', () => {
    const kpis = kpisDaJanela([ponto('2026-01', 70), ponto('2026-02', 95, 1), ponto('2026-03', 80)]);
    render(<CartoesDaJanela kpis={kpis} />);
    const cartoes = screen.getAllByRole('listitem');
    expect(cartoes).toHaveLength(4);
    expect(within(cartoes[0]).getByText('80')).toBeTruthy();
    expect(within(cartoes[1]).getByText('80')).toBeTruthy(); // o pico considerado
    expect(within(cartoes[1]).queryByText(/não entra/)).toBeNull();
    expect(within(cartoes[3]).getByText('alta')).toBeTruthy();
  });
});

describe('JornadaDoIndice com linha de referência', () => {
  it('desenha as linhas de pico (verde) e vale (vermelho) quando pedidas, e some sem elas', () => {
    const { container, rerender } = render(
      <JornadaDoIndice
        serie={MESES}
        mes="2026-08"
        comparada={null}
        aoEscolherMes={() => {}}
        altura={330}
        linhasDeReferencia={[
          { chave: 'pico', valor: 67, rotulo: 'Pico 67', cor: 'var(--ok-fg)' },
          { chave: 'vale', valor: 60, rotulo: 'Vale 60', cor: 'var(--erro-fg)', abaixo: true },
        ]}
      />,
    );
    const pico = container.querySelector<HTMLElement>('[data-linha-de-referencia="pico"]')!;
    const vale = container.querySelector<HTMLElement>('[data-linha-de-referencia="vale"]')!;
    expect(pico.style.borderTop).toContain('var(--ok-fg)');
    expect(vale.style.borderTop).toContain('var(--erro-fg)');
    expect(screen.getByText('Pico 67')).toBeTruthy();
    expect(screen.getByText('Vale 60')).toBeTruthy();
    // O vale fica mais embaixo que o pico.
    expect(parseFloat(vale.style.top)).toBeGreaterThan(parseFloat(pico.style.top));
    expect((container.querySelector('.jornada') as HTMLElement).style.getPropertyValue('--jornada-altura')).toBe('330px');
    rerender(<JornadaDoIndice serie={MESES} mes="2026-08" comparada={null} aoEscolherMes={() => {}} />);
    expect(container.querySelector('[data-linha-de-referencia]')).toBeNull();
  });
  it('sem o cartão do mês quando pedido; com ele, como na tela da lente', () => {
    const { container, rerender } = render(
      <JornadaDoIndice serie={MESES} mes="2026-08" comparada={null} aoEscolherMes={() => {}} semDetalheDoMes />,
    );
    expect(container.querySelector('.jornada__detalhe')).toBeNull();
    rerender(<JornadaDoIndice serie={MESES} mes="2026-08" comparada={null} aoEscolherMes={() => {}} />);
    expect(container.querySelector('.jornada__detalhe')).toBeTruthy();
  });
});
