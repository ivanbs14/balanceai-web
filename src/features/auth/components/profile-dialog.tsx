import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { updateProfile, type ProfileUpdate } from "../api";
import type { AuthUser } from "../types";

type ProfileDialogProps = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  user: AuthUser;
  onNameChange: (name: string) => void;
};

const fieldClass = "mt-1 w-full rounded-lg border border-border bg-surface px-3 py-2";
const actionClass = "cursor-pointer text-sm font-semibold text-primary hover:underline disabled:opacity-50";
const buttonClass = "cursor-pointer rounded-lg bg-primary px-4 py-2 font-semibold text-white hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50";

export function ProfileDialog({ dialogRef, user, onNameChange }: ProfileDialogProps) {
  const [editing, setEditing] = useState<"name" | "password" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const editButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (editing) {
      firstFieldRef.current?.focus();
    } else {
      editButtonRef.current?.focus();
    }
  }, [editing]);

  function startEditing(field: "name" | "password", button: HTMLButtonElement) {
    editButtonRef.current = button;
    setEditing(field);
    setError("");
    setSuccess("");
    if (editing === field) firstFieldRef.current?.focus();
  }

  function finishEditing() {
    setEditing(null);
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || saving) return;

    const fields = new FormData(event.currentTarget);
    let changes: ProfileUpdate;
    if (editing === "name") {
      const name = String(fields.get("name") ?? "").trim();
      if (!name) {
        setError("Informe seu nome.");
        return;
      }
      changes = { name };
    } else {
      const password = String(fields.get("password") ?? "");
      if (password !== fields.get("confirmPassword")) {
        setError("As novas senhas não coincidem.");
        return;
      }
      changes = { password, currentPassword: String(fields.get("currentPassword") ?? "") };
    }

    setSaving(true);
    setError("");
    try {
      const profile = await updateProfile(user.id, changes);
      if ("name" in changes) onNameChange(profile.name);
      setSuccess(editing === "name" ? "Nome atualizado." : "Senha atualizada.");
      finishEditing();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível salvar a alteração.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      id="user-profile-dialog"
      aria-labelledby="user-profile-title"
      className="m-auto max-h-[calc(100%_-_2rem)] w-[calc(100%_-_2rem)] max-w-sm overflow-y-auto rounded-xl border border-border bg-surface p-5 text-foreground shadow-xl backdrop:bg-overlay sm:p-6"
      onCancel={(event) => { if (saving) event.preventDefault(); }}
      onClose={() => {
        setEditing(null);
        setError("");
        setSuccess("");
        editButtonRef.current = null;
      }}
    >
      <h2 id="user-profile-title" className="text-xl font-semibold">Meu perfil</h2>
      <dl className="mt-5 space-y-3 rounded-lg border border-border bg-surface-soft p-4">
        <div>
          <dt className="text-sm font-medium text-muted">Nome</dt>
          <dd className="wrap-anywhere">{user.name}</dd>
        </div>
        <div>
          <dt className="text-sm font-medium text-muted">E-mail</dt>
          <dd className="wrap-anywhere">{user.email}</dd>
        </div>
        <div>
          <dt className="text-sm font-medium text-muted">Senha</dt>
          <dd className="flex items-center gap-2">
            {user.hasPassword && <span aria-hidden="true">••••••••</span>}
            <span className="text-sm text-muted">
              {user.hasPassword === undefined
                ? "Status da senha indisponível"
                : user.hasPassword
                  ? "Senha local configurada"
                  : "Nenhuma senha local configurada"}
            </span>
          </dd>
        </div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-4">
        <button
          type="button"
          className={actionClass}
          aria-expanded={editing === "name"}
          disabled={saving}
          onClick={(event) => startEditing("name", event.currentTarget)}
        >
          Alterar nome
        </button>
        {user.hasPassword && (
          <button
            type="button"
            className={actionClass}
            aria-expanded={editing === "password"}
            disabled={saving}
            onClick={(event) => startEditing("password", event.currentTarget)}
          >
            Alterar senha
          </button>
        )}
      </div>
      {editing && (
        <form key={editing} onSubmit={handleSubmit} className="mt-4">
          <fieldset disabled={saving} className="space-y-3">
            {editing === "name" ? (
              <label className="block text-sm">
                Novo nome
                <input ref={firstFieldRef} name="name" autoComplete="name" defaultValue={user.name} required className={fieldClass} />
              </label>
            ) : (
              <>
                <label className="block text-sm">
                  Senha atual
                  <input ref={firstFieldRef} name="currentPassword" type="password" autoComplete="current-password" required className={fieldClass} />
                </label>
                <label className="block text-sm">
                  Nova senha
                  <input name="password" type="password" autoComplete="new-password" required className={fieldClass} />
                </label>
                <label className="block text-sm">
                  Confirmar nova senha
                  <input name="confirmPassword" type="password" autoComplete="new-password" required className={fieldClass} />
                </label>
              </>
            )}
            {error && <p role="alert" className="text-sm text-danger-foreground">{error}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={finishEditing} className={actionClass}>Cancelar</button>
              <button type="submit" className={buttonClass}>{saving ? "Salvando..." : "Salvar"}</button>
            </div>
          </fieldset>
        </form>
      )}
      {success && <p role="status" className="mt-4 text-sm">{success}</p>}
      <form method="dialog" className="mt-5 flex justify-end">
        <button type="submit" disabled={saving} className={editing ? actionClass : buttonClass}>Fechar</button>
      </form>
    </dialog>
  );
}
