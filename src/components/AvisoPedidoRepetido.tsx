import { Info } from 'lucide-react';

export function AvisoPedidoRepetido() {
  return (
    <div
      role="note"
      className="bg-amber-50/75 border border-amber-200/80 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5"
    >
      <div className="w-9 h-9 rounded-xl bg-white border border-amber-200/80 flex items-center justify-center shrink-0 text-amber-700 shadow-xs">
        <Info className="w-4 h-4" aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-1">
        <span className="font-label text-label-md text-slate-900">
          Aviso importante: pedido repetido não prova que a Prefeitura ignorou
        </span>
        <p className="font-body text-body-sm text-slate-600 leading-relaxed">
          Quando o mesmo tipo de pedido aparece várias vezes para a mesma rua, isso{' '}
          <strong className="text-slate-900 font-semibold">não prova que o serviço deixou de ser feito</strong>. Ruas e
          avenidas longas podem receber pedidos para trechos diferentes; vereadores diferentes podem protocolar o mesmo
          pedido sem saber um do outro; e serviços como limpeza, poda, tapa-buraco ou troca de lâmpadas exigem
          manutenção periódica. O SAPL registra apenas o pedido feito na Câmara — não informa se ou quando a Prefeitura
          executou o serviço.
        </p>
      </div>
    </div>
  );
}
