import { Pencil, PiggyBank, Trash2, X } from "lucide-react";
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

const primaryButton =
  "inline-flex items-center justify-center gap-1 rounded-[0.7rem] bg-ring px-3 py-2 text-[0.74rem] font-semibold uppercase tracking-[0.1em] text-white transition hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-60 sm:gap-2 sm:px-5 sm:py-3 sm:text-sm sm:tracking-[0.16em]";

const secondaryButton =
  "inline-flex items-center justify-center rounded-[0.7rem] border border-border px-3 py-2 text-[0.74rem] font-semibold uppercase tracking-[0.1em] text-muted transition hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-50 sm:px-5 sm:py-3 sm:text-sm sm:tracking-[0.16em]";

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

  const editing = verified && action?.kind === "edit" && selected;

  function cancelAction() {
    setAction(null);
    setError("");
  }

  const HeaderIcon = editing ? Pencil : PiggyBank;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="investment-title"
      onCancel={event => {
        event.preventDefault();
        if (busy) return;
        if (editing) cancelAction();
        else onClose();
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-[560px] overflow-y-auto rounded-[1rem] border-2 border-ring bg-surface p-0 text-foreground shadow-[0_30px_80px_rgba(0,0,0,0.38)] backdrop:bg-overlay backdrop:backdrop-blur-[3px]"
    >
      <div className="flex items-center justify-between bg-ring px-3 py-3 text-white sm:px-6 sm:py-5">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
          <span className="inline-flex shrink-0 h-8 w-8 items-center justify-center rounded-full bg-white/12 sm:h-11 sm:w-11">
            <HeaderIcon size={18} strokeWidth={2.2} aria-hidden />
          </span>
          <h2
            id="investment-title"
            className="break-words text-[1rem] font-semibold tracking-tight sm:text-[1.6rem]"
          >
            {editing ? "Editar aporte" : `Aportes em ${name}`}
          </h2>
        </div>
        <button
          type="button"
          onClick={editing ? cancelAction : onClose}
          aria-label="Fechar modal"
          disabled={busy}
          className="inline-flex shrink-0 h-8 w-8 items-center justify-center rounded-full text-white transition hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-50 sm:h-10 sm:w-10"
        >
          <X size={22} strokeWidth={2.2} />
        </button>
      </div>

      {editing ? (
          <form
            className="space-y-4 px-3 py-3.5 sm:space-y-6 sm:px-8 sm:py-9"
            onSubmit={event => {
              event.preventDefault();
              void submit(event.currentTarget);
            }}
          >
            <div className="space-y-1.5 sm:space-y-2">
              <label htmlFor="investment-name" className="block font-mono text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-primary sm:text-[0.78rem] sm:tracking-[0.24em]">
                Nome
              </label>
              <input
                id="investment-name"
                name="name"
                defaultValue={name}
                disabled={busy}
                required
                className="w-full rounded-[0.55rem] border border-border bg-surface-soft px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60 sm:px-4 sm:py-3 sm:text-base"
              />
            </div>
            <div className="space-y-1.5 sm:space-y-2">
              <label htmlFor="investment-amount" className="block font-mono text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-primary sm:text-[0.78rem] sm:tracking-[0.24em]">
                Valor
              </label>
              <input
                id="investment-amount"
                name="amount"
                inputMode="decimal"
                defaultValue={editing.amount.toFixed(2).replace(".", ",")}
                disabled={busy}
                required
                className="w-full rounded-[0.55rem] border border-border bg-surface-soft px-3 py-2.5 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60 sm:px-4 sm:py-3 sm:text-base"
              />
            </div>
            {error && <p role="alert" className="rounded-[0.7rem] bg-danger-soft px-3 py-2 text-sm text-danger-foreground">{error}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
              <button
                type="button"
                onClick={cancelAction}
                disabled={busy}
                className={secondaryButton}
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className={primaryButton}
              >
                <Pencil size={14} strokeWidth={2.1} aria-hidden />
                <span>{busy ? "Salvando..." : "Salvar"}</span>
              </button>
            </div>
          </form>
      ) : (
        <div className="space-y-4 px-3 py-3.5 text-sm sm:space-y-6 sm:px-8 sm:py-9 sm:text-base">
          {!verified && <p role="alert">Os aportes divergem do resumo mensal. Atualize o painel para conferir os valores.</p>}
          {items.map(item => {
            const status = item.status === "PAID" ? "Pago" : item.status === "PENDING" ? "Pendente" : "Status desconhecido";
            return (
              <section key={item.id} className="space-y-4 rounded-[0.7rem] border border-border bg-surface-soft p-3 sm:p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <span>{formatCivilDatePtBr(item.date)} · {status}</span>
                  <strong>{currency.format(item.amount)}</strong>
                </div>
                {item.installment ? <p>Aporte parcelado. Edição e exclusão individuais indisponíveis.</p> : (
                  <>
                    {item.status !== "PENDING" && <p>Somente aportes pendentes permitem edição.</p>}
                    {item.linked && <p>O vínculo com custo fixo impede a exclusão individual.</p>}
                    {verified && !action && (
                      <div className="flex flex-wrap justify-end gap-2 sm:gap-3">
                        {item.status === "PENDING" && <button className={primaryButton} onClick={() => setAction({ id: item.id, kind: "edit" })}><Pencil size={14} aria-hidden />Editar</button>}
                        {!item.linked && <button className="inline-flex items-center justify-center rounded-[0.7rem] border border-border px-3 py-2 text-[0.74rem] font-semibold uppercase tracking-[0.1em] transition hover:bg-surface-soft disabled:cursor-not-allowed disabled:opacity-50 sm:px-5 sm:py-3 sm:text-sm sm:tracking-[0.16em] gap-2 text-danger-foreground" onClick={() => setAction({ id: item.id, kind: "delete" })}><Trash2 size={14} aria-hidden />Excluir</button>}
                      </div>
                    )}
                  </>
                )}
                {verified && action?.kind === "delete" && action.id === item.id && (
                  <form className="space-y-3" onSubmit={event => {
                    event.preventDefault();
                    void submit(event.currentTarget);
                  }}>
                    <fieldset disabled={busy} className="space-y-3 disabled:opacity-60">
                        <p className="break-words">Excluir o aporte em {name} de {formatCivilDatePtBr(item.date)} no valor de {currency.format(item.amount)}?</p>
                      {error && <p role="alert" className="text-danger-foreground">{error}</p>}
                      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
                        <button type="button" className={secondaryButton} onClick={cancelAction}>Cancelar</button>
                        <button className={primaryButton}>
                          {busy ? "Aguarde…" : "Confirmar exclusão"}
                        </button>
                      </div>
                    </fieldset>
                  </form>
                )}
              </section>
            );
          })}
        </div>
      )}
    </dialog>
  );
}
