<script setup lang="ts">
useHead({
  title: 'Termos de Uso — Amigo Secreto',
})
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <UiAppNavbar />
    <main class="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
      <div class="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-10">
        <span class="text-xs font-bold tracking-widest text-[#B91C1C] uppercase">
          Regras da Plataforma
        </span>
        <h1 class="font-display mt-2 text-3xl font-bold text-[#1F2937]">Termos de Uso</h1>
        <p class="mt-2 text-xs text-stone-500">Última atualização: dezembro de 2026</p>

        <div class="mt-8 space-y-6 text-sm leading-relaxed text-stone-700">
          <section>
            <h2 class="text-lg font-bold text-[#1F2937]">1. Uso gratuito e responsável</h2>
            <p class="mt-2">
              A plataforma Amigo Secreto é gratuita e destinada à organização legítima de sorteios de
              confraternização. É proibido utilizar o serviço para disparo de spam, mensagens não
              solicitadas ou cadastro de números sem autorização prévia dos titulares.
            </p>
          </section>

          <section>
            <h2 class="text-lg font-bold text-[#1F2937]">2. Responsabilidade do organizador</h2>
            <p class="mt-2">
              Ao cadastrar participantes, o organizador declara possuir autorização de cada pessoa
              para o recebimento do resultado do sorteio pelo WhatsApp e se responsabiliza pela guarda
              do link privado de gerenciamento. Qualquer pessoa com acesso ao link de gerenciamento
              poderá administrar o evento.
            </p>
          </section>

          <section>
            <h2 class="text-lg font-bold text-[#1F2937]">3. Integridade do sorteio</h2>
            <p class="mt-2">
              Após confirmado o sorteio, os pares gerados são imutáveis e não podem ser alterados
              individualmente. Caso haja erro nos dados antes do sorteio, o organizador pode editar
              o evento no painel de gerenciamento.
            </p>
          </section>
        </div>
      </div>
    </main>
    <UiAppFooter />
  </div>
</template>
