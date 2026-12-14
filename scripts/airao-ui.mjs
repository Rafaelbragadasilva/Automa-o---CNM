/**
 * Passos de UI do tenant Novo Airão, reaproveitados da automação de Borba.
 *
 * É ferramenta de **exploração**: serve para executar as ações pedidas no
 * ambiente novo sem ainda escrever a suíte de testes. Cada função devolve
 * o desfecho e levanta um erro descritivo quando o produto diverge.
 */
import { settle, login } from './session.mjs';

export const BASE = (process.env.SASI_URL ?? 'https://cnm-novo-airao.sasi.net/provider/login').replace(
  /\/provider\/login$/,
  ''
);

export const DOCUMENTOS = [
  'Certidão de nascimento',
  'Cartão de vacinação',
  'Documento de identificação do responsável',
  'Comprovante de residência',
];

/** Navega para uma rota refazendo o login se a sessão cair. */
export async function ir(page, rota, marcador) {
  for (let i = 1; i <= 3; i++) {
    await page.goto(`${BASE}/provider/educacao/${rota}`, { waitUntil: 'domcontentloaded' });
    await settle(page, 2000);
    if (page.url().includes('/login')) {
      console.warn(`[navegar] sessao perdida em ${rota}; refazendo o login`);
      await login(page);
      continue;
    }
    if (marcador) {
      await marcador.waitFor({ state: 'visible', timeout: 20000 });
    }
    return;
  }
  throw new Error(`Nao foi possivel abrir ${rota}`);
}

/** Texto de um dialogo, para diagnostico. */
async function textoDialogo(page) {
  const dlg = page.locator('[role="dialog"]').last();
  return dlg.innerText().catch(() => '(sem dialogo)');
}

/** Escolhe uma opcao de combobox pelo texto exato. */
export async function escolherOpcao(page, cb, filtro) {
  await cb.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const opcoes = await page.locator('[role="option"]').allInnerTexts();
  const alvo = opcoes.map((o) => o.trim()).find((o) => filtro.test(o));
  if (!alvo) {
    throw new Error(`Nenhuma opcao casa com ${filtro}. Opcoes: ${opcoes.join(' | ')}`);
  }
  await page
    .locator('[role="option"]')
    .filter({ hasText: new RegExp(`^${alvo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) })
    .first()
    .click();
  await page.waitForTimeout(500);
  return alvo;
}

/** Le as opcoes de um combobox sem escolher. */
export async function lerOpcoes(page, cb) {
  await cb.click();
  await page
    .locator('[role="option"]')
    .first()
    .waitFor({ state: 'visible', timeout: 5000 })
    .catch(() => undefined);
  const opcoes = (await page.locator('[role="option"]').allInnerTexts()).map((o) => o.trim());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  return opcoes;
}

/**
 * Escolhe a opcao de um combobox "Selecione" pelo conteudo das opcoes.
 *
 * A ordem dos comboboxes muda entre wizards (Sexo, Raça/cor, Parentesco),
 * entao o combobox e localizado pela opcao que ele oferece, e nao pela
 * posicao.
 */
export async function escolherPorOpcao(page, dlg, filtro) {
  const combos = dlg.locator('[role="combobox"]').filter({ hasText: 'Selecione' });
  const total = await combos.count();

  for (let i = 0; i < total; i++) {
    const cb = combos.nth(i);
    const opcoes = await lerOpcoes(page, cb);
    const alvo = opcoes.find((o) => filtro.test(o));
    if (alvo) {
      await escolherOpcao(page, cb, new RegExp(`^${alvo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
      return alvo;
    }
  }
  return null;
}

/** Espera um texto aparecer e devolve o texto. */
export async function esperarToast(page, re, timeout = 30000) {
  const alvo = page.getByText(re).first();
  await alvo.waitFor({ state: 'visible', timeout });
  return (await alvo.innerText()).trim();
}

/**
 * Espera qualquer mensagem de retorno (toast/alert) que case com o filtro.
 *
 * A wording do toast muda entre tenants: em Borba era "Transferência X
 * enviada.", no Novo Airão é "Transferência enviada. Protocolo X gerado…".
 */
export async function esperarMensagem(page, filtro, timeout = 30000) {
  const alvo = page.locator('[role="status"],[role="alert"],[data-radix-toast-viewport]').filter({
    hasText: filtro,
  });
  await alvo.first().waitFor({ state: 'visible', timeout });
  return (await alvo.first().innerText()).trim();
}

// ---------------------------------------------------------------- UNIDADES

export async function criarUnidade(page, dados) {
  await ir(page, 'unidades', page.getByPlaceholder('Buscar unidade').first());
  await page.getByRole('button', { name: 'Adicionar unidade' }).click();
  const dlg = page.locator('[role="dialog"]').last();
  await dlg.waitFor({ state: 'visible' });

  // etapa 1
  await dlg.getByLabel('Nome *').fill(dados.nome);
  await dlg.getByLabel('Código INEP').fill(dados.inep);
  await dlg.getByLabel('Diretor responsável').fill(dados.diretor);
  await dlg.getByLabel('E-mail institucional').fill(dados.email);
  const combos = dlg.locator('[role="combobox"]');
  await escolherOpcao(page, combos.nth(0), new RegExp(`^${dados.tipo}$`));
  await escolherOpcao(page, combos.nth(1), new RegExp(`^${dados.zona}$`));
  await dlg.getByRole('button', { name: 'Próximo' }).click();

  // etapa 2
  await dlg.getByRole('textbox', { name: 'CEP', exact: true }).waitFor({ timeout: 15000 });
  await dlg.getByRole('textbox', { name: 'CEP', exact: true }).fill(dados.cep);
  await page.waitForTimeout(1500);
  await dlg.getByRole('textbox', { name: 'Rua', exact: true }).fill(dados.logradouro);
  await dlg.getByRole('textbox', { name: 'Número', exact: true }).fill(dados.numero);
  await dlg.getByRole('button', { name: 'Próximo' }).click();

  // etapa 3
  await dlg.getByLabel('Ano letivo das turmas *').first().fill(dados.anoMatricula);
  await page.waitForTimeout(400);
  await dlg.getByRole('button', { name: 'Adicionar série' }).click();
  await page.waitForTimeout(900);
  await dlg.getByLabel('Capacidade *').fill(String(dados.capacidade));
  await escolherOpcao(
    page,
    dlg.locator('[role="combobox"]').filter({ hasText: 'Selecione' }).first(),
    new RegExp(`^${dados.serie}$`)
  );
  await escolherOpcao(
    page,
    dlg.locator('[role="combobox"]').filter({ hasText: /Matutino|Vespertino|Integral|Noturno/ }).first(),
    new RegExp(`^${dados.turno}$`)
  );

  await dlg.getByRole('button', { name: 'Concluir' }).click();
  const toast = await esperarToast(page, /Unidade .* cadastrada\./);
  console.log('  [unidade] toast:', toast);
  return toast;
}

/** Abre a ficha da unidade e adiciona uma turma em outro ano letivo. */
export async function adicionarTurma(page, nomeUnidade, { anoLetivo, serie, turno, capacidade }) {
  await ir(page, 'unidades', page.getByPlaceholder('Buscar unidade').first());
  await page.getByText(nomeUnidade, { exact: false }).first().click();
  await page.waitForTimeout(1800);
  await page.locator('button, [role="tab"]').filter({ hasText: 'Turmas e vagas' }).first().click();
  await page.waitForTimeout(1800);

  await page.getByRole('button', { name: 'Nova turma' }).click();
  const form = page.locator('[role="dialog"]').last();
  await form.waitFor({ state: 'visible' });

  await form.getByLabel('Ano letivo *').fill(anoLetivo);
  await form.getByLabel('Capacidade *').fill(String(capacidade));
  await escolherOpcao(
    page,
    form.locator('[role="combobox"]').filter({ hasText: /Matutino|Vespertino|Integral|Noturno/ }).first(),
    new RegExp(`^${turno}$`)
  );
  await escolherOpcao(
    page,
    form.locator('[role="combobox"]').filter({ hasText: 'Selecione' }).first(),
    new RegExp(`^${serie}$`)
  );

  await form.getByRole('button', { name: 'Salvar' }).click();
  await page.waitForTimeout(2500);

  const texto = await page.locator('[role="dialog"]').last().innerText();
  console.log(`  [turma ${anoLetivo}] ficha:\n${texto.slice(0, 400)}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
}

// ------------------------------------------------------------- MATRICULAS

/** Cria uma solicitação de matrícula na Central (4 etapas). */
export async function criarMatricula(page, dados, unidade, serie, turno, anoLetivo) {
  await ir(page, 'matriculas', page.getByRole('button', { name: 'Nova solicitação' }).first());
  await page.getByRole('button', { name: 'Nova solicitação' }).click();
  const dlg = page.locator('[role="dialog"]').first();
  await dlg.waitFor({ state: 'visible' });

  // etapa 1: dados pessoais
  await dlg.getByLabel(/^Nome completo/).fill(dados.nome);
  await dlg.getByLabel(/^CPF do aluno/).fill(dados.cpf);
  await dlg.getByLabel(/^Data de nascimento/).fill(dados.nascimento);
  await dlg.getByLabel(/^Nome do responsável/).fill(dados.responsavel);
  await dlg.getByLabel(/^Telefone/).fill(dados.telefone);

  // os comboboxes da etapa 1 sao localizados pelo conteudo das opcoes:
  // sexo, raca/cor e parentesco
  await escolherPorOpcao(page, dlg, /^Feminino$|^Masculino$/);
  await escolherPorOpcao(page, dlg, /^Parda$|^Branca$|^Preta$|^Indígena$|^Amarela$/);
  await escolherPorOpcao(page, dlg, /^Mãe$|^Pai$|^Avó$|^Avô$|^Tutor legal$/);

  await dlg.getByRole('button', { name: 'Continuar' }).click();

  // etapa 2: endereco
  await dlg.getByLabel(/^Logradouro/).waitFor({ timeout: 15000 });
  await dlg.getByLabel(/^Logradouro/).fill(dados.logradouro);
  await dlg.getByLabel(/^Número/).fill(dados.numero);
  await dlg.getByLabel(/^Bairro/).fill(dados.bairro);
  await dlg.getByLabel(/^CEP$/).fill(dados.cep.replace('-', ''));
  await dlg.getByRole('button', { name: 'Continuar' }).click();

  // etapa 3: documentos (opcionais)
  await page.waitForTimeout(900);
  await dlg.getByRole('button', { name: 'Continuar' }).click();

  // etapa 4: vaga pretendida
  await page.waitForTimeout(900);
  const cbUnidade = dlg.locator('[role="combobox"]').first();
  await cbUnidade.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const opcoesUnidade = (await page.locator('[role="option"]').allInnerTexts()).map((o) => o.trim());
  const alvoUnidade = opcoesUnidade.find((o) => o.startsWith(unidade)) ?? opcoesUnidade[0];
  await page
    .locator('[role="option"]')
    .filter({ hasText: new RegExp(`^${alvoUnidade.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) })
    .first()
    .click();
  await page.waitForTimeout(900);

  const cbSerie = dlg.locator('[role="combobox"]').nth(1);
  await cbSerie.click();
  await page.locator('[role="option"]').first().waitFor({ state: 'visible' });
  const opcoes = (await page.locator('[role="option"]').allInnerTexts()).map((o) => o.trim());
  console.log('  opcoes de serie/turno:', JSON.stringify(opcoes));
  const alvo = opcoes.find((o) => o.includes(serie) && o.includes(turno) && o.includes(anoLetivo));
  if (!alvo) {
    throw new Error(
      `Turma ${serie}/${turno}/${anoLetivo} nao encontrada em ${unidade}. Opcoes: ${opcoes.join(' | ')}`
    );
  }
  await page
    .locator('[role="option"]')
    .filter({ hasText: new RegExp(`^${alvo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) })
    .first()
    .click();
  await page.waitForTimeout(700);

  await dlg.getByRole('button', { name: 'Enviar solicitação' }).click();
  const toast = await esperarToast(page, /Solicitação enviada\. Protocolo (\S+) gerado/i);
  const protocolo = toast.match(/Protocolo (\S+) gerado/i)?.[1] ?? '';
  console.log('  [matricula] toast:', toast);
  return { protocolo, toast };
}

/** Abre o painel de um protocolo pelo nome do aluno. */
export async function abrirProtocolo(page, nome) {
  await ir(page, 'matriculas', page.getByRole('button', { name: 'Nova solicitação' }).first());

  // a listagem da Central tem busca por nome; se nao houver, a linha pode
  // ja estar na pagina atual
  const busca = page.getByPlaceholder('Buscar por nome do aluno');
  if (await busca.count()) {
    await busca.first().fill(nome);
    await page.waitForTimeout(2200);
  }

  const linha = page.locator('table tbody tr').filter({ hasText: nome }).first();
  await linha.waitFor({ state: 'visible', timeout: 20000 });
  await linha.click();
  const painel = page.locator('[role="dialog"]').filter({ hasText: 'Dados e conferência' }).first();
  await painel.waitFor({ state: 'visible', timeout: 20000 });
  return painel;
}

/** Confere todos os campos conferiveis do painel. */
export async function conferirCampos(page, painel) {
  for (let rodada = 1; rodada <= 5; rodada++) {
    const pendentes = await painel.evaluate((root) =>
      Array.from(root.querySelectorAll('button[aria-label^="Conferir campo"]'))
        .filter((b) => b.getAttribute('aria-pressed') !== 'true')
        .filter((b) => !(b).disabled)
        .map((b) => (b.getAttribute('aria-label') || '').replace('Conferir campo ', ''))
    );
    if (!pendentes.length) return;
    for (const campo of pendentes) {
      const btn = painel.locator(`button[aria-label="Conferir campo ${campo}"]`);
      if (await btn.count()) {
        await btn.first().click();
        await page.waitForTimeout(250);
      }
    }
    await page.waitForTimeout(400);
  }
  const restantes = await painel.evaluate((root) =>
    Array.from(root.querySelectorAll('button[aria-label^="Conferir campo"]'))
      .filter((b) => b.getAttribute('aria-pressed') !== 'true')
      .map((b) => (b.getAttribute('aria-label') || '').replace('Conferir campo ', ''))
  );
  if (restantes.length) {
    throw new Error(`Campos nao conferidos: ${restantes.join(', ')}`);
  }
}

/** Valida os documentos do painel. */
export async function validarDocumentos(page, painel) {
  for (const nome of DOCUMENTOS) {
    const aba = painel.locator('button').filter({ hasText: new RegExp(nome, 'i') }).last();
    if (!(await aba.count())) {
      console.log(`  (aba de documento ausente: ${nome})`);
      continue;
    }
    await aba.click();
    await page.waitForTimeout(700);
    const validar = painel.locator('button[aria-label="Validar documento"]');
    if (await validar.count()) {
      const botao = validar.first();
      if (!(await botao.isDisabled())) {
        await botao.click();
        await page.waitForTimeout(900);
      }
    }
  }
}

/** Aprova a matrícula (exige os dois gates). */
export async function aprovarMatricula(page, nome) {
  const painel = await abrirProtocolo(page, nome);
  await conferirCampos(page, painel);
  await validarDocumentos(page, painel);

  const aprovar = painel.getByRole('button', { name: 'Aprovar matrícula' }).first();
  await aprovar.waitFor({ state: 'visible', timeout: 20000 });
  if (await aprovar.isDisabled()) {
    throw new Error(`Aprovacao travada:\n${await textoDialogo(page)}`);
  }
  await aprovar.click();

  const conf = page.locator('[role="dialog"]').last();
  await conf.getByText(/Aprovar a matrícula\?/i).waitFor({ timeout: 15000 });
  await conf.getByRole('button', { name: 'Aprovar matrícula' }).click();

  const toast = await esperarToast(page, /Matrícula \S+ aprovada\./i);
  console.log('  [aprovar] toast:', toast);
  return toast;
}

/** Rejeita a matrícula com motivo. */
export async function rejeitarMatricula(page, nome, motivo) {
  const painel = await abrirProtocolo(page, nome);
  await painel.getByRole('button', { name: 'Rejeitar', exact: true }).first().click();

  const conf = page.locator('[role="dialog"]').last();
  await conf.getByText(/Devolver solicitação/i).waitFor({ timeout: 15000 });
  await conf.getByText(/^Rejeitar solicitação$/).first().click();
  await page.waitForTimeout(600);

  const campoMotivo = conf.getByLabel(/^Motivo/);
  await campoMotivo.waitFor({ timeout: 10000 });
  await campoMotivo.fill(motivo);

  const confirmar = conf.getByRole('button', { name: /Confirmar/ });
  await confirmar.click();

  const toast = await esperarToast(page, /Protocolo \S+ rejeitado\./i);
  console.log('  [rejeitar] toast:', toast);
  return toast;
}

// ------------------------------------------------------------ RESPONSAVEIS

export async function criarResponsavel(page, dados) {
  await ir(page, 'responsaveis', page.getByPlaceholder('Buscar por nome ou CPF').first());
  await page.getByRole('button', { name: 'Cadastrar responsável' }).click();
  const dlg = page.locator('[role="dialog"]').last();
  await dlg.waitFor({ state: 'visible' });

  await dlg.getByLabel('Nome completo *').fill(dados.nome);
  await dlg.getByLabel('CPF *').fill(dados.cpf);
  await dlg.getByLabel('Telefone').fill(dados.telefone);
  await dlg.getByLabel('E-mail').fill(dados.email);
  await dlg.getByRole('textbox', { name: 'Data de nascimento', exact: true }).fill(dados.nascimento);
  await dlg.getByRole('textbox', { name: 'CEP', exact: true }).fill(dados.cep);
  await page.waitForTimeout(1200);
  await dlg.getByRole('textbox', { name: 'Rua', exact: true }).fill(dados.logradouro);
  await dlg.getByRole('textbox', { name: 'Número', exact: true }).fill(dados.numero);
  await dlg.getByLabel('Cidade', { exact: true }).fill(dados.cidade);

  await dlg.getByRole('button', { name: 'Salvar', exact: true }).click();
  const toast = await esperarToast(page, /Responsável .* cadastrado\./);
  console.log('  [responsavel] toast:', toast);
  return toast;
}

/** Vincula um aluno ao responsável, marcando-o como principal. */
export async function vincularAluno(page, nomeResponsavel, nomeAluno, parentesco = 'Mãe') {
  await ir(page, 'responsaveis', page.getByPlaceholder('Buscar por nome ou CPF').first());
  await page.getByPlaceholder('Buscar por nome ou CPF').fill(nomeResponsavel);
  await page.waitForTimeout(2200);
  await page.locator('table tbody tr').first().locator('td').first().click();
  await page.waitForTimeout(2000);

  const ficha = page
    .locator('[role="dialog"]')
    .filter({ hasText: 'Alunos vinculados' })
    .first();
  await ficha.getByRole('tab', { name: 'Alunos vinculados' }).click();
  await page.waitForTimeout(1000);

  await ficha.getByPlaceholder('Buscar aluno pelo nome').first().fill(nomeAluno);
  await page.waitForTimeout(2500);

  // o resultado aparece como <li> neste tenant (em Borba era [role=option])
  const opcao = page
    .locator('[role="option"], li')
    .filter({ hasText: nomeAluno })
    .first();
  if (!(await opcao.count())) {
    throw new Error(`Aluno "${nomeAluno}" nao apareceu na busca de vinculo`);
  }
  await opcao.click();
  await page.waitForTimeout(900);

  await escolherOpcao(page, ficha.locator('[role="combobox"]').first(), new RegExp(`^${parentesco}$`));

  const marcar = ficha.getByRole('checkbox').first();
  if ((await marcar.count()) && (await marcar.getAttribute('aria-checked')) !== 'true') {
    await marcar.click();
    await page.waitForTimeout(400);
  }

  const vincular = ficha.getByRole('button', { name: 'Vincular', exact: true });
  await vincular.click();
  await page.waitForTimeout(2500);

  const painel = await ficha.innerText();
  console.log(`  [vincular ${nomeAluno}] painel:\n${painel.slice(0, 400)}`);
  return painel;
}

// -------------------------------------------------- REMATRICULAS E TRANSFERENCIAS

/** Localiza o aluno no cadastro e confirma a seleção. */
async function localizarAluno(page, dlg, nome) {
  await dlg.getByPlaceholder('Buscar por nome do aluno').fill(nome);
  await page.waitForTimeout(1800);
  const opcoes = dlg.locator('li').filter({ hasText: nome });
  await opcoes.first().waitFor({ state: 'visible', timeout: 15000 });
  await opcoes.first().locator('button').click();
  await page.waitForTimeout(800);
}

/** Cria uma rematrícula para um aluno já matriculado. */
export async function criarRematricula(page, nomeAluno) {
  await ir(page, 'rematriculas', page.getByRole('button', { name: 'Nova rematrícula' }).first());
  await page.getByRole('button', { name: 'Nova rematrícula' }).click();
  const dlg = page.locator('[role="dialog"]').first();
  await dlg.waitFor({ state: 'visible' });

  await localizarAluno(page, dlg, nomeAluno);
  await dlg.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForTimeout(1500);

  // ano letivo: neste tenant o combobox lista a turma inteira
  // ("1º ano · Matutino · 2027 — 25 vagas"), e so habilita se a unidade do
  // aluno tiver turma no proximo ano
  const combo = dlg.locator('[role="combobox"]').first();
  await combo.waitFor({ state: 'visible', timeout: 15000 });
  if ((await combo.getAttribute('aria-disabled')) === 'true') {
    throw new Error(`Sem turma no proximo ano:\n${await textoDialogo(page)}`);
  }
  const turmas = await lerOpcoes(page, combo);
  console.log('  turmas para rematricula:', JSON.stringify(turmas));
  if (!turmas.length) {
    throw new Error(`Sem turma no proximo ano:\n${await textoDialogo(page)}`);
  }
  await escolherOpcao(
    page,
    combo,
    new RegExp(`^${turmas[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)
  );

  await dlg.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForTimeout(1200);

  const enviar = dlg.getByRole('button', { name: /Confirmar rematrícula|Enviar rematrícula/ }).first();
  await enviar.click();
  const toast = await esperarMensagem(page, /rematr/i, 30000);
  console.log('  [rematricula] toast:', toast);
  return toast;
}

/** Cria uma transferência para um aluno já matriculado. */
export async function criarTransferencia(page, nomeAluno, unidadeDestino) {
  await ir(page, 'transferencias', page.getByRole('button', { name: 'Nova transferência' }).first());
  await page.getByRole('button', { name: 'Nova transferência' }).click();
  const dlg = page.locator('[role="dialog"]').first();
  await dlg.waitFor({ state: 'visible' });

  await localizarAluno(page, dlg, nomeAluno);
  await dlg.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForTimeout(1500);

  // etapa 2: unidade de destino, turma e motivo (todos obrigatorios)
  const combos = dlg.locator('[role="combobox"]');

  const cbUnidade = combos.nth(0);
  await cbUnidade.waitFor({ state: 'visible', timeout: 15000 });
  const opcoesUnidade = await lerOpcoes(page, cbUnidade);
  console.log('  unidades de destino:', JSON.stringify(opcoesUnidade));
  const alvo = opcoesUnidade.find((o) => o.startsWith(unidadeDestino)) ?? opcoesUnidade[0];
  if (!alvo) throw new Error('Nenhuma unidade de destino disponivel');
  await escolherOpcao(
    page,
    cbUnidade,
    new RegExp(`^${alvo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)
  );
  await page.waitForTimeout(900);

  // turma na unidade de destino
  const cbTurma = combos.nth(1);
  await cbTurma.waitFor({ state: 'visible', timeout: 15000 });
  const turmas = await lerOpcoes(page, cbTurma);
  console.log('  turmas de destino:', JSON.stringify(turmas));
  if (!turmas.length) throw new Error('Nenhuma turma com vaga na unidade de destino');
  await escolherOpcao(
    page,
    cbTurma,
    new RegExp(`^${turmas[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)
  );
  await page.waitForTimeout(900);

  // motivo (obrigatorio)
  const cbMotivo = combos.nth(2);
  if (await cbMotivo.count()) {
    const motivos = await lerOpcoes(page, cbMotivo);
    console.log('  motivos:', JSON.stringify(motivos));
    if (motivos.length) {
      await escolherOpcao(
        page,
        cbMotivo,
        new RegExp(`^${motivos[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`)
      );
      await page.waitForTimeout(600);
    }
  }

  // observacao (opcional)
  const observacao = dlg.locator('textarea');
  if (await observacao.count()) {
    await observacao.first().fill('Transferencia de teste QA AUTO no tenant Novo Airao.');
  }

  await dlg.getByRole('button', { name: 'Continuar' }).click();
  await page.waitForTimeout(1500);

  await dlg.getByRole('button', { name: /Confirmar transferência|Enviar transferência/ }).first().click();
  const toast = await esperarMensagem(page, /transfer/i, 30000);
  console.log('  [transferencia] toast:', toast);
  return toast;
}
