import { useEffect, useRef, useState } from "react";
import { formatCivilDatePtBr } from "../../../shared/civil-date";
import { deleteTransation, updateTransation } from "../api";
import type { Contribution } from "../types";

type Props = {
  name: string;
  items: Contribution[];
  verified: boolean;
  onClose: () => void;
  onSaved: () => void;
};

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function InvestmentDetails({ name, items, verified, onClose, onSaved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [action, setAction] = useState<{ id: string; kind: "edit" | "delete" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selected = items.find(item => item.id === action?.id);

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  async function submit(form: HTMLFormElement) {
    if (busy || !verified || !selected || !action) return;
    setBusy(true);
    setError("");
    try {
      if (action.kind === "delete") {
        await deleteTransation({ transationId: selected.id });
      } else {
        const fields = new FormData(form);
        const nextName = String(fields.get("name") ?? "").trim();
        const value = String(fields.get("amount") ?? "").trim();
        if (!nextName || !/^\d{1,8}([,.]\d{1,2})?$/.test(value) || Number(value.replace(",", ".")) <= 0) {
          setError("Informe um nome e um valor positivo de até oito dígitos e duas casas decimais.");
          return;
        }
        await updateTransation({
          transationId: selected.id,
          name: nextName,
          amount: Number(value.replace(",", ".")).toFixed(2),
        });
      }
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Falha ao salvar o aporte.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="investment-title"
      onCancel={event => {
        event.preventDefault();
        if (!busy) onClose();
      }}
      className="m-auto max-h-[85dvh] w-[min(92vw,30rem)] bg-surface p-5 text-sm text-foreground backdrop:bg-black/50">
      <div className="flex items-center justify-between gap-3">
        <h2 className="break-all text-lg font-semibold" id="investment-title">Aportes em {name}</h2>
        <button disabled={busy} onClick={onClose}>Fechar</button>
      </div>
      {!verified && <p role="alert">Os aportes divergem do resumo mensal. Atualize o painel para conferir os valores.</p>}
      {items.map(item => {
        const status = item.status === "PAID" ? "Pago" : item.status === "PENDING" ? "Pendente" : "Status desconhecido";
        return (
          <section key={item.id} className="space-y-2 border-b border-border py-4">
            <div className="flex flex-wrap justify-between gap-2">
              <span>{formatCivilDatePtBr(item.date)} · {status}</span>
              <strong>{currency.format(item.amount)}</strong>
            </div>
            {item.installment ? <p>Aporte parcelado. Edição e exclusão individuais indisponíveis.</p> : (
              <>
                {item.status !== "PENDING" && <p>Somente aportes pendentes permitem edição.</p>}
                {item.linked && <p>O vínculo com custo fixo impede a exclusão individual.</p>}
                {verified && !action && (
                  <div className="flex gap-5 font-semibold">
                    {item.status === "PENDING" && <button className="py-2 text-primary" onClick={() => setAction({ id: item.id, kind: "edit" })}>Editar</button>}
                    {!item.linked && <button className="py-2 text-danger-foreground" onClick={() => setAction({ id: item.id, kind: "delete" })}>Excluir</button>}
                  </div>
                )}
              </>
            )}
            {verified && action?.id === item.id && (
              <form className="space-y-3" onSubmit={event => {
                event.preventDefault();
                void submit(event.currentTarget);
              }}>
                <fieldset disabled={busy} className="space-y-3 disabled:opacity-60">
                  {action.kind === "edit" ? (
                    <>
                      <label className="block">Nome
                        <input className="block w-full border border-border p-2" name="name" required defaultValue={name} />
                      </label>
                      <label className="block">Valor (R$)
                        <input className="block w-full border border-border p-2" inputMode="decimal" name="amount" required defaultValue={item.amount.toFixed(2).replace(".", ",")} />
                      </label>
                    </>
                  ) : <p className="break-words">Excluir o aporte em {name} de {formatCivilDatePtBr(item.date)} no valor de {currency.format(item.amount)}?</p>}
                  {error && <p role="alert" className="text-danger-foreground">{error}</p>}
                  <div className="flex justify-end gap-4">
                    <button type="button" onClick={() => { setAction(null); setError(""); }}>Cancelar</button>
                    <button className="bg-primary px-3 py-2 text-white">
                      {busy ? "Aguarde…" : action.kind === "edit" ? "Salvar" : "Confirmar exclusão"}
                    </button>
                  </div>
                </fieldset>
              </form>
            )}
          </section>
        );
      })}
    </dialog>
  );
}
