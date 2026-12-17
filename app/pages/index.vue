<script setup lang="ts">
import { ref } from 'vue'
import { Motion } from 'motion-v'
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Lock,
  MessageCircle,
  ShieldCheck,
  Shuffle,
  Smartphone,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-vue-next'

const steps = [
  {
    number: '01',
    title: 'Crie seu grupo',
    description:
      'Defina o nome do evento, tema, data, local e faixa de valor do presente em menos de um minuto.',
    icon: Sparkles,
  },
  {
    number: '02',
    title: 'Adicione os participantes',
    description:
      'Cadastre nomes e números de WhatsApp com validação automática, inclusive em lote, sem precisar de conta.',
    icon: Users,
  },
  {
    number: '03',
    title: 'Realize o sorteio',
    description:
      'Nosso algoritmo criptograficamente aleatório garante um sorteio justo respeitando todas as restrições.',
    icon: Shuffle,
  },
  {
    number: '04',
    title: 'Envie os resultados pelo WhatsApp',
    description:
      'Cada participante recebe seu resultado individual com total confidencialidade — ninguém descobre o segredo.',
    icon: MessageCircle,
  },
]

const benefits = [
  {
    title: 'Sem cadastro ou login',
    description:
      'Organize tudo imediatamente sem criar conta, senha ou confirmar e-mails intermináveis.',
    icon: UserCheck,
  },
  {
    title: 'Sorteio justo e aleatório',
    description:
      'Executado no servidor com aleatoriedade criptográfica e verificação matemática de combinações.',
    icon: Shuffle,
  },
  {
    title: 'Resultados individuais e confidenciais',
    description:
      'Cada pessoa acessa apenas o seu próprio resultado em um link exclusivo e protegido por token.',
    icon: Lock,
  },
  {
    title: 'Nenhum participante sorteado duas vezes',
    description:
      'Regras rígidas no algoritmo e no banco de dados garantem que todos tirem e sejam tirados exatamente uma vez.',
    icon: CheckCircle2,
  },
  {
    title: 'Envio pelo WhatsApp',
    description:
      'Integração oficial com a WhatsApp Business Cloud API e modo manual assistido via wa.me quando necessário.',
    icon: MessageCircle,
  },
  {
    title: 'Interface simples e responsiva',
    description:
      'Pensada para funcionar perfeitamente no celular ou computador, com acessibilidade e navegação fluida.',
    icon: Smartphone,
  },
]

const faqs = [
  {
    question: 'Preciso criar conta ou fazer login para organizar um Amigo Secreto?',
    answer:
      'Não! Você cria o evento gratuitamente sem cadastro. Ao final, geramos um link exclusivo de gerenciamento para você acompanhar os envios e administrar o grupo.',
  },
  {
    question: 'O organizador consegue ver quem tirou quem?',
    answer:
      'Por padrão, não. O painel do organizador mostra apenas o status dos envios (enviado, entregue, pendente ou falha) e preserva o sigilo dos resultados para que todos possam participar sem estragar a surpresa.',
  },
  {
    question: 'Posso impedir que casais ou familiares se tirem?',
    answer:
      'Sim! Na etapa de restrições você pode definir regras individuais (ex.: Maria não tira João) ou recíprocas. Antes de sortear, verificamos matematicamente se existe combinação válida.',
  },
  {
    question: 'E se algum participante não receber a mensagem ou digitar o número errado?',
    answer:
      'Antes do sorteio você pode editar ou remover participantes no painel de gerenciamento. Após o sorteio, é possível reenviar mensagens com falha ou copiar o link individual de revelação sem refazer o sorteio.',
  },
  {
    question: 'O sorteio funciona mesmo fora do Natal?',
    answer:
      'Com certeza! Embora tenha um visual acolhedor e festivo, você pode escolher temas como Família, Amigos, Empresa, Escola, Ano Novo ou Personalizado.',
  },
  {
    question: 'Por quanto tempo os dados ficam armazenados?',
    answer:
      'Seguindo a LGPD, armazenamos apenas o estritamente necessário para o sorteio e envio. Os dados expiram automaticamente após 90 dias ou podem ser excluídos imediatamente pelo organizador no painel.',
  },
]

const openFaqIndex = ref<number | null>(0)

function toggleFaq(idx: number) {
  openFaqIndex.value = openFaqIndex.value === idx ? null : idx
}
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <UiAppNavbar />

    <main class="flex-1">
      <!-- Hero Section -->
      <section class="relative overflow-hidden py-14 sm:py-20 lg:py-24">
        <div class="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <Motion
            as="div"
            :initial="{ opacity: 0, y: 18 }"
            :animate="{ opacity: 1, y: 0 }"
            :transition="{ duration: 0.45 }"
            class="lg:col-span-7"
          >
            <span
              class="inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-white px-3.5 py-1.5 text-xs font-bold tracking-wide text-[#14532D] uppercase shadow-2xs"
            >
              <Sparkles class="h-3.5 w-3.5 text-[#D4AF37]" />
              Gratuito • Sem cadastro • Envio pelo WhatsApp
            </span>

            <h1 class="font-display mt-5 text-4xl leading-[1.12] font-bold tracking-tight text-[#1F2937] sm:text-5xl lg:text-6xl">
              A surpresa começa com um
              <span class="text-[#B91C1C]">sorteio!</span>
            </h1>

            <p class="mt-5 max-w-xl text-base leading-relaxed text-stone-700 sm:text-lg">
              Organize seu Amigo Secreto em poucos minutos e envie os resultados diretamente pelo
              WhatsApp.
            </p>

            <div class="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <NuxtLink
                to="/criar"
                class="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#B91C1C] px-7 py-4 text-base font-bold text-white shadow-lg shadow-red-900/15 transition hover:-translate-y-0.5 hover:bg-[#DC2626]"
              >
                Criar Amigo Secreto
                <ArrowRight class="h-5 w-5" />
              </NuxtLink>
              <a
                href="#como-funciona"
                class="inline-flex items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white px-6 py-4 text-base font-semibold text-[#1F2937] transition hover:bg-stone-50"
              >
                Ver como funciona
              </a>
            </div>

            <div class="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-stone-600">
              <span class="inline-flex items-center gap-1.5">
                <CheckCircle2 class="h-4 w-4 text-[#16A34A]" />
                Sorteio auditável no servidor
              </span>
              <span class="inline-flex items-center gap-1.5">
                <CheckCircle2 class="h-4 w-4 text-[#16A34A]" />
                Restrições entre casais e amigos
              </span>
              <span class="inline-flex items-center gap-1.5">
                <CheckCircle2 class="h-4 w-4 text-[#16A34A]" />
                Conformidade com a LGPD
              </span>
            </div>
          </Motion>

          <Motion
            as="div"
            :initial="{ opacity: 0, scale: 0.94 }"
            :animate="{ opacity: 1, scale: 1 }"
            :transition="{ duration: 0.5, delay: 0.1 }"
            class="flex justify-center lg:col-span-5"
          >
            <div class="relative flex flex-col items-center rounded-[2rem] border border-amber-200/80 bg-white/90 p-8 shadow-xl">
              <div class="animate-float-slow">
                <UiGiftIllustration size="lg" />
              </div>
              <div class="mt-2 w-full rounded-2xl border border-emerald-100 bg-[#FFF8E7] px-4 py-3 text-center">
                <p class="text-xs font-bold text-[#14532D]">
                  Link exclusivo + sigilo absoluto
                </p>
                <p class="mt-0.5 text-xs text-stone-600">
                  Cada participante descobre apenas o próprio amigo secreto.
                </p>
              </div>
            </div>
          </Motion>
        </div>
      </section>

      <!-- Como funciona -->
      <section id="como-funciona" class="border-t border-amber-200/60 bg-white py-16 sm:py-20">
        <div class="mx-auto max-w-6xl px-4 sm:px-6">
          <div class="mx-auto max-w-2xl text-center">
            <span class="text-xs font-bold tracking-widest text-[#B91C1C] uppercase">
              Simples e rápido
            </span>
            <h2 class="font-display mt-2 text-3xl font-bold text-[#1F2937] sm:text-4xl">
              Como funciona o Amigo Secreto
            </h2>
            <p class="mt-3 text-base text-stone-600">
              Em quatro passos práticos, seu grupo fica pronto para a troca de presentes sem papelzinho nem confusão.
            </p>
          </div>

          <div class="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div
              v-for="step in steps"
              :key="step.number"
              class="group relative flex flex-col rounded-3xl border border-stone-200/90 bg-[#FFF8E7]/55 p-6 shadow-xs transition hover:-translate-y-1 hover:border-amber-300 hover:bg-white hover:shadow-md"
            >
              <div class="flex items-center justify-between">
                <span class="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#B91C1C] text-white shadow-xs">
                  <component :is="step.icon" class="h-5 w-5" />
                </span>
                <span class="font-display text-3xl font-bold text-[#D4AF37]/60">
                  {{ step.number }}
                </span>
              </div>
              <h3 class="mt-5 text-lg font-bold text-[#1F2937]">{{ step.title }}</h3>
              <p class="mt-2 text-sm leading-relaxed text-stone-600">
                {{ step.description }}
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- Benefícios -->
      <section id="beneficios" class="py-16 sm:py-20">
        <div class="mx-auto max-w-6xl px-4 sm:px-6">
          <div class="mx-auto max-w-2xl text-center">
            <span class="text-xs font-bold tracking-widest text-[#14532D] uppercase">
              Por que escolher nossa plataforma
            </span>
            <h2 class="font-display mt-2 text-3xl font-bold text-[#1F2937] sm:text-4xl">
              Segurança, praticidade e zero dor de cabeça
            </h2>
          </div>

          <div class="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <article
              v-for="benefit in benefits"
              :key="benefit.title"
              class="rounded-3xl border border-stone-200/90 bg-white p-6 shadow-xs transition hover:shadow-md"
            >
              <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#14532D]/10 text-[#14532D]">
                <component :is="benefit.icon" class="h-5 w-5" />
              </div>
              <h3 class="mt-4 text-lg font-bold text-[#1F2937]">{{ benefit.title }}</h3>
              <p class="mt-2 text-sm leading-relaxed text-stone-600">
                {{ benefit.description }}
              </p>
            </article>
          </div>
        </div>
      </section>

      <!-- Perguntas Frequentes -->
      <section id="duvidas" class="border-t border-amber-200/60 bg-white py-16 sm:py-20">
        <div class="mx-auto max-w-3xl px-4 sm:px-6">
          <div class="text-center">
            <span class="text-xs font-bold tracking-widest text-[#B91C1C] uppercase">
              Tire suas dúvidas
            </span>
            <h2 class="font-display mt-2 text-3xl font-bold text-[#1F2937] sm:text-4xl">
              Perguntas frequentes
            </h2>
          </div>

          <div class="mt-10 space-y-3">
            <div
              v-for="(faq, idx) in faqs"
              :key="faq.question"
              class="overflow-hidden rounded-2xl border border-stone-200 bg-[#FFF8E7]/40"
            >
              <button
                type="button"
                class="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-bold text-[#1F2937] transition hover:bg-[#FFF8E7]"
                :aria-expanded="openFaqIndex === idx"
                @click="toggleFaq(idx)"
              >
                <span>{{ faq.question }}</span>
                <ChevronDown
                  class="h-5 w-5 shrink-0 text-stone-500 transition-transform duration-200"
                  :class="openFaqIndex === idx ? 'rotate-180 text-[#B91C1C]' : ''"
                />
              </button>
              <div
                v-if="openFaqIndex === idx"
                class="border-t border-stone-200/70 bg-white px-5 py-4 text-sm leading-relaxed text-stone-600"
              >
                {{ faq.answer }}
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Privacidade & CTA Final -->
      <section id="privacidade" class="py-16 sm:py-20">
        <div class="mx-auto max-w-6xl px-4 sm:px-6">
          <div class="grid items-center gap-8 rounded-[2rem] border border-emerald-200 bg-[#14532D] p-8 text-[#FFF8E7] shadow-xl sm:p-12 lg:grid-cols-12">
            <div class="lg:col-span-8">
              <div class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-[#D4AF37] uppercase">
                <ShieldCheck class="h-4 w-4" />
                Privacidade e LGPD em primeiro lugar
              </div>
              <h2 class="font-display mt-4 text-3xl font-bold text-white sm:text-4xl">
                Seus dados protegidos do início ao fim
              </h2>
              <p class="mt-3 max-w-2xl text-sm leading-relaxed text-emerald-100/90 sm:text-base">
                Coletamos apenas o nome e o telefone necessários para realizar o sorteio com
                consentimento explícito. Tokens de acesso são armazenados apenas como hash seguro,
                nunca vendemos dados e você pode excluir o evento a qualquer momento.
              </p>
              <div class="mt-5 flex flex-wrap gap-4 text-sm font-semibold">
                <NuxtLink to="/privacidade" class="text-[#D4AF37] underline underline-offset-4 hover:text-white">
                  Ler Política de Privacidade
                </NuxtLink>
                <NuxtLink to="/termos" class="text-emerald-100 underline underline-offset-4 hover:text-white">
                  Ler Termos de Uso
                </NuxtLink>
              </div>
            </div>

            <div class="flex flex-col gap-3 lg:col-span-4 lg:items-end">
              <NuxtLink
                to="/criar"
                class="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#B91C1C] px-6 py-4 text-base font-bold text-white shadow-lg transition hover:bg-[#DC2626] lg:w-auto"
              >
                Criar Amigo Secreto
                <ArrowRight class="h-5 w-5" />
              </NuxtLink>
              <p class="text-xs text-emerald-200/85">
                Pronto em minutos • 100% gratuito
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>

    <UiAppFooter />
  </div>
</template>
