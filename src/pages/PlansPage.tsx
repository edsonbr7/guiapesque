import { Check, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useGuia } from '../context/GuiaContext';
import { formatCurrencyBRL } from '../lib/utils';

export function PlansPage() {
  const { plans } = useGuia();

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 min-h-[75vh]">
      <div className="max-w-2xl mb-10">
        <p className="text-xs font-semibold text-[#EA580C] mb-2">Planos Comerciais</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#111C18] font-display text-balance">
          Visibilidade sob medida para o seu comércio ou serviço
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
          Comece gratuitamente ou destaque sua marca para aparecer primeiro nas pesquisas dos
          moradores de Pesqueira e região.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`rounded-2xl p-6 sm:p-7 flex flex-col border ${
              plan.highlighted
                ? 'bg-[#0A3D2E] text-white border-[#0A3D2E] shadow-lg'
                : 'bg-white text-[#111C18] border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xl font-bold font-display">{plan.name}</h2>
              {plan.highlighted && (
                <span className="text-xs font-bold text-[#FB923C]">Recomendado</span>
              )}
            </div>

            <p
              className={`text-sm mt-1.5 ${
                plan.highlighted ? 'text-emerald-100/85' : 'text-slate-600'
              }`}
            >
              {plan.tagline}
            </p>

            <div className="mt-6 mb-6 flex items-baseline gap-1 tabular-nums">
              <span className="text-3xl sm:text-4xl font-extrabold font-display">
                {plan.priceMonthly === 0 ? 'Gratuito' : formatCurrencyBRL(plan.priceMonthly)}
              </span>
              {plan.priceMonthly > 0 && (
                <span
                  className={`text-xs ${
                    plan.highlighted ? 'text-emerald-200' : 'text-slate-500'
                  }`}
                >
                  /mês
                </span>
              )}
            </div>

            <ul className="space-y-3 text-sm flex-1 mb-8">
              {plan.benefits.map((benefit, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <Check
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      plan.highlighted ? 'text-[#FB923C]' : 'text-[#0A3D2E]'
                    }`}
                  />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>

            <Link
              to={`/divulgar?plano=${plan.code}`}
              className={`w-full inline-flex items-center justify-center px-5 py-3.5 rounded-xl text-sm font-bold transition-colors min-h-[46px] ${
                plan.highlighted
                  ? 'bg-[#EA580C] text-white hover:bg-[#C2410C]'
                  : 'bg-[#0A3D2E] text-white hover:bg-[#06281E]'
              }`}
            >
              Solicitar {plan.name}
            </Link>
          </div>
        ))}
      </div>

      <div className="mt-10 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-[#0A3D2E]/10 text-[#0A3D2E] flex items-center justify-center shrink-0">
          <ShieldCheck className="w-6 h-6" />
        </div>
        <div className="text-sm text-slate-600">
          <p className="font-bold text-[#111C18]">Ativação conferida manualmente</p>
          <p className="mt-0.5">
            Após enviar o formulário, nossa equipe analisa as informações e combina o pagamento
            mensal do plano escolhido diretamente via WhatsApp antes da ativação do destaque.
          </p>
        </div>
      </div>
    </main>
  );
}
