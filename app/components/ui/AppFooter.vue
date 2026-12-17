<script setup lang="ts">
import { Gift, ShieldCheck } from 'lucide-vue-next'
</script>

<template>
  <footer class="border-t border-amber-200/80 bg-[#14532D] text-[#FFF8E7]">
    <div class="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div class="grid gap-8 md:grid-cols-3">
        <div>
          <div class="flex items-center gap-2.5">
            <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-[#B91C1C] text-white">
              <Gift class="h-5 w-5" />
            </span>
            <span class="font-display text-xl font-bold text-white">Amigo Secreto</span>
          </div>
          <p class="mt-3 text-sm leading-relaxed text-emerald-100/85">
            Plataforma gratuita, segura e sem cadastro para organizar sorteios de Amigo Secreto e
            enviar resultados individuais pelo WhatsApp.
          </p>
        </div>

        <div>
          <h3 class="text-sm font-bold tracking-wider text-[#D4AF37] uppercase">Plataforma</h3>
          <ul class="mt-3 space-y-2 text-sm text-emerald-100/90">
            <li>
              <NuxtLink to="/criar" class="transition hover:text-white">
                Criar Amigo Secreto
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/#como-funciona" class="transition hover:text-white">
                Como funciona
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/#duvidas" class="transition hover:text-white">
                Perguntas frequentes
              </NuxtLink>
            </li>
          </ul>
        </div>

        <div>
          <h3 class="text-sm font-bold tracking-wider text-[#D4AF37] uppercase">
            Privacidade &amp; LGPD
          </h3>
          <ul class="mt-3 space-y-2 text-sm text-emerald-100/90">
            <li>
              <NuxtLink to="/privacidade" class="transition hover:text-white">
                Política de Privacidade
              </NuxtLink>
            </li>
            <li>
              <NuxtLink to="/termos" class="transition hover:text-white">
                Termos de Uso
              </NuxtLink>
            </li>
            <li class="flex items-center gap-2 pt-1 text-xs text-emerald-200/80">
              <ShieldCheck class="h-4 w-4 shrink-0 text-[#D4AF37]" />
              <span>Sem login, sem rastreamento invasivo e exclusão automática.</span>
            </li>
          </ul>
        </div>
      </div>

      <div class="mt-10 flex flex-col items-center justify-between gap-3 border-t border-emerald-800/80 pt-6 text-xs text-emerald-200/80 sm:flex-row">
        <p>© {{ new Date().getFullYear() }} Amigo Secreto. Todos os direitos reservados.</p>
        <p>Feito com carinho para celebrações inesquecíveis.</p>
      </div>
    </div>
  </footer>
</template>
