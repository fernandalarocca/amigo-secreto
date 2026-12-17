import { expect, test } from '@playwright/test'

test.describe('Amigo Secreto - Fluxo completo E2E', () => {
  test('cria evento em 4 etapas, sorteia, revela amigo secreto individual e exclui evento', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])

    await page.goto('/', { waitUntil: 'networkidle' })
    await expect(
      page.getByRole('heading', { name: 'A surpresa começa com um sorteio!' }),
    ).toBeVisible()

    await page.getByRole('link', { name: 'Criar Amigo Secreto' }).first().click()
    await expect(page).toHaveURL(/\/criar/)
    await page.waitForLoadState('networkidle')

    // Etapa 1 — Informações do evento
    await page.getByLabel(/Nome do Amigo Secreto/i).fill('Amigo Secreto E2E')
    await page.getByLabel(/Nome do organizador/i).fill('Ana Paula')
    await page.getByLabel(/Local da revelação/i).fill('Sala Principal')
    await page.getByRole('button', { name: 'Próxima etapa' }).click()

    // Etapa 2 — Participantes
    const addSingle = async (name: string, phone: string) => {
      await page.getByLabel(/Nome completo ou apelido/i).fill(name)
      await page.getByLabel(/Celular com WhatsApp/i).fill(phone)
      await page.getByRole('button', { name: 'Adicionar participante' }).click()
    }

    await addSingle('Ana Paula', '11991111111')
    await addSingle('Bruno Costa', '11992222222')
    await addSingle('Carla Dias', '11993333333')
    await addSingle('Daniel Souza', '11994444444')

    await expect(page.getByText('Participantes cadastrados (4)')).toBeVisible()
    await page.getByRole('button', { name: 'Próxima etapa' }).click()

    // Etapa 3 — Restrições
    await page.getByLabel('Quem sorteia').selectOption({ label: 'Ana Paula' })
    await page.getByLabel('Não pode tirar').selectOption({ label: 'Bruno Costa' })
    await page.getByRole('button', { name: 'Adicionar restrição' }).click()
    await expect(page.getByText('Combinação válida para o sorteio!')).toBeVisible()
    await page.getByRole('button', { name: 'Próxima etapa' }).click()

    // Etapa 4 — Revisão e Sorteio
    await expect(page.getByText('Amigo Secreto E2E')).toBeVisible()
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Realizar sorteio' }).click()

    // Tela comemorativa pós-sorteio
    await expect(page).toHaveURL(/\/sorteio-concluido\//)
    await expect(page.getByRole('heading', { name: 'Sorteio realizado com sucesso!' })).toBeVisible()

    // Vai para o painel do organizador
    await page.getByRole('link', { name: 'Acompanhar envios' }).click()
    await expect(page).toHaveURL(/\/gerenciar\//)
    const managementUrl = page.url()
    await expect(page.getByText('Link privado de gerenciamento')).toBeVisible()
    await expect(page.getByText('Participantes (4)')).toBeVisible()

    // Copia link individual do primeiro participante (Ana Paula) e abre a página de revelação
    await page.getByRole('button', { name: 'Copiar link individual' }).first().click()
    const revealUrl = await page.evaluate(() => navigator.clipboard.readText())
    expect(revealUrl).toContain('/revelar/')

    await page.goto(revealUrl, { waitUntil: 'networkidle' })
    await expect(page.getByRole('heading', { name: 'Amigo Secreto E2E' })).toBeVisible()
    await expect(page.getByText('Ana Paula')).toBeVisible()
    await page.getByRole('button', { name: 'Descobrir meu Amigo Secreto' }).click()

    await expect(page.getByText('Você tirou')).toBeVisible()
    // Ana Paula não pode tirar a si mesma nem Bruno Costa (restrição configurada)
    await expect(page.getByText(/Carla Dias|Daniel Souza/)).toBeVisible()

    // Volta ao painel e exclui o evento permanentemente
    await page.goto(managementUrl, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Excluir evento e dados' }).click()
    await page.getByRole('button', { name: 'Excluir permanentemente' }).click()
    await expect(page).toHaveURL('http://127.0.0.1:3100/')

    // Link de gerenciamento excluído não funciona mais
    await page.goto(managementUrl, { waitUntil: 'networkidle' })
    await expect(page.getByText('Link de gerenciamento inválido ou expirado')).toBeVisible()
  })

  test('exibe erro amigável em link de revelação inválido', async ({ page }) => {
    await page.goto('/revelar/token-totalmente-invalido-000')
    await expect(page.getByRole('heading', { name: 'Link de revelação indisponível' })).toBeVisible()
  })
})
