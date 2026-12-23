import { Eye, EyeOff, Pencil } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { updateProfile, type ProfileUpdate } from "../api";
import type { AuthUser } from "../types";

type ProfileDialogProps = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  user: AuthUser;
  onNameChange: (name: string) => void;
};

const fieldClass = "w-full rounded-lg border border-border bg-surface py-2 pl-3";
const actionClass = "cursor-pointer text-sm font-semibold text-primary hover:underline disabled:opacity-50";
const editButtonClass = "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-primary transition hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";
const visibilityButtonClass = "inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted transition hover:text-primary focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";
const buttonClass = "cursor-pointer rounded-lg bg-primary px-4 py-2 font-semibold text-white hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50";

function ProfilePasswordField({
  label,
  name,
  autoComplete,
  inputRef,
  visible: externalVisibility,
}: {
  label: string;
  name: string;
  autoComplete: "current-password" | "new-password";
  inputRef?: RefObject<HTMLInputElement | null>;
  visible?: boolean;
}) {
  const [localVisibility, setLocalVisibility] = useState(false);
  const visible = externalVisibility ?? localVisibility;
  const id = `profile-${name}`;
  const visibilityLabel = `${visible ? "Ocultar" : "Mostrar"} ${label.toLowerCase()}`;
  const VisibilityIcon = visible ? EyeOff : Eye;

  return (
    <div>
      <label htmlFor={id} className="block text-sm">{label}</label>
      <div className="relative mt-1">
        <input
          ref={inputRef}
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          className={`${fieldClass} ${externalVisibility === undefined ? "pr-12" : "pr-3"}`}
        />
        {externalVisibility === undefined && (
          <button
            type="button"
            aria-label={visibilityLabel}
            aria-controls={id}
            title={visibilityLabel}
            onClick={() => setLocalVisibility((current) => !current)}
            className={`absolute top-1/2 right-1 -translate-y-1/2 ${visibilityButtonClass}`}
          >
            <VisibilityIcon size={18} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

export function ProfileDialog({ dialogRef, user, onNameChange }: ProfileDialogProps) {
  const [editing, setEditing] = useState<"name" | "password" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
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
    setShowCurrentPassword(false);
    setError("");
    setSuccess("");
    if (editing === field) firstFieldRef.current?.focus();
  }

  function finishEditing() {
    setEditing(null);
    setShowCurrentPassword(false);
    setError("");
  }

  const currentPasswordVisibilityLabel = showCurrentPassword
    ? "Ocultar senha atual digitada"
    : "Mostrar senha atual digitada";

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
        finishEditing();
        setSuccess("");
        editButtonRef.current = null;
      }}
    >
      <h2 id="user-profile-title" className="text-xl font-semibold">Meu perfil</h2>
      <dl className="mt-5 space-y-3 rounded-lg border border-border bg-surface-soft p-4">
        <div className="relative pr-11">
          <dt className="text-sm font-medium text-muted">Nome</dt>
          <dd className="wrap-anywhere">
            {user.name}
            <button
              type="button"
              className={`absolute top-1/2 right-0 -translate-y-1/2 ${editButtonClass}`}
              aria-label="Alterar nome"
              title="Alterar nome"
              aria-expanded={editing === "name"}
              disabled={saving}
              onClick={(event) => startEditing("name", event.currentTarget)}
            >
              <Pencil size={16} aria-hidden />
            </button>
          </dd>
        </div>
        <div>
          <dt className="text-sm font-medium text-muted">E-mail</dt>
          <dd className="wrap-anywhere">{user.email}</dd>
        </div>
        <div className={user.hasPassword ? "relative pr-20" : undefined}>
          <dt className="text-sm font-medium text-muted">Senha</dt>
          <dd className="flex items-center gap-2">
            {user.hasPassword ? (
              <>
                <span aria-hidden="true">••••••••</span>
                <div className="absolute top-1/2 right-0 flex -translate-y-1/2 items-center gap-1">
                  <button
                    type="button"
                    className={editButtonClass}
                    aria-label={currentPasswordVisibilityLabel}
                    aria-controls={editing === "password" ? "profile-currentPassword" : undefined}
                    title={currentPasswordVisibilityLabel}
                    disabled={saving}
                    onClick={(event) => {
                      if (editing !== "password") {
                        startEditing("password", event.currentTarget);
                      }
                      setShowCurrentPassword(!showCurrentPassword);
                    }}
                  >
                    {showCurrentPassword ? <EyeOff size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
                  </button>
                  <button
                    type="button"
                    className={editButtonClass}
                    aria-label="Alterar senha"
                    title="Alterar senha"
                    aria-expanded={editing === "password"}
                    disabled={saving}
                    onClick={(event) => startEditing("password", event.currentTarget)}
                  >
                    <Pencil size={16} aria-hidden />
                  </button>
                </div>
              </>
            ) : (
              <span className="text-sm text-muted">
                {user.hasPassword === undefined
                  ? "Status da senha indisponível"
                  : "Nenhuma senha local configurada"}
              </span>
            )}
          </dd>
        </div>
      </dl>
      {editing && (
        <form key={editing} onSubmit={handleSubmit} className="mt-4">
          <fieldset disabled={saving} className="space-y-3">
            {editing === "name" ? (
              <label className="block text-sm">
                Novo nome
                <input ref={firstFieldRef} name="name" autoComplete="name" defaultValue={user.name} required className={`${fieldClass} mt-1 pr-3`} />
              </label>
            ) : (
              <>
                <ProfilePasswordField
                  label="Senha atual"
                  name="currentPassword"
                  autoComplete="current-password"
                  inputRef={firstFieldRef}
                  visible={showCurrentPassword}
                />
                <ProfilePasswordField label="Nova senha" name="password" autoComplete="new-password" />
                <ProfilePasswordField label="Confirmação da nova senha" name="confirmPassword" autoComplete="new-password" />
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
