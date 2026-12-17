<script setup lang="ts">
useHead({
  title: 'Política de Privacidade (LGPD) — Amigo Secreto',
})
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <UiAppNavbar />
    <main class="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
      <div class="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-10">
        <span class="text-xs font-bold tracking-widest text-[#14532D] uppercase">
          Transparência &amp; LGPD
        </span>
        <h1 class="font-display mt-2 text-3xl font-bold text-[#1F2937]">
          Política de Privacidade
        </h1>
        <p class="mt-2 text-xs text-stone-500">Última atualização: dezembro de 2026</p>

        <div class="mt-8 space-y-6 text-sm leading-relaxed text-stone-700">
          <section>
            <h2 class="text-lg font-bold text-[#1F2937]">1. Quais dados coletamos</h2>
            <p class="mt-2">
              Coletamos exclusivamente os dados necessários para organizar seu sorteio de Amigo
              Secreto e entregar o resultado ao participante: nome do evento, nome do organizador,
              detalhes opcionais da confraternização (data, horário, local e faixa de valor),
              nomes/apelidos dos participantes, números de WhatsApp em formato internacional E.164 e
              o registro do consentimento de envio informado pelo organizador.
            </p>
          </section>

          <section>
            <h2 class="text-lg font-bold text-[#1F2937]">2. Finalidade e base legal (LGPD)</h2>
            <p class="mt-2">
              Os dados são utilizados exclusivamente para: (a) executar o algoritmo de sorteio no
              servidor; (b) disponibilizar a página individual confidencial de revelação; e (c)
              enviar a notificação individual pelo WhatsApp mediante consentimento confirmado para
              este fim. Não utilizamos esses contatos para marketing, spam ou compartilhamento com
              terceiros não envolvidos no envio oficial.
            </p>
          </section>

          <section>
            <h2 class="text-lg font-bold text-[#1F2937]">3. Segurança e sigilo</h2>
            <ul class="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                Links de gerenciamento e revelação utilizam tokens aleatórios de alta entropia (256
                bits) armazenados apenas como hash criptográfico no banco de dados.
              </li>
              <li>
                As páginas privadas bloqueiam indexação por buscadores (<code>noindex, nofollow</code>)
                e aplicam política <code>Referrer-Policy: no-referrer</code> para impedir vazamento
                de tokens em cabeçalhos de navegação.
              </li>
              <li>
                Não armazenamos dados pessoais em <code>localStorage</code> nem expomos chaves de
                servidor ou números completos em logs operacionais.
              </li>
            </ul>
          </section>

          <section>
            <h2 class="text-lg font-bold text-[#1F2937]">4. Retenção e exclusão imediata</h2>
            <p class="mt-2">
              Os eventos e todos os dados vinculados (participantes, restrições, resultados e logs
              de mensagens) são removidos automaticamente após 90 dias da criação. O organizador
              também pode excluir o evento imediatamente a qualquer momento no painel de
              gerenciamento, acionando a exclusão em cascata.
            </p>
          </section>
        </div>
      </div>
    </main>
    <UiAppFooter />
  </div>
</template>
