"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { Modal, Skeleton, Toast } from "@/components/ui/feedback";
import { supabaseBrowser } from "@/lib/supabase/client";
import { rpcError } from "@/lib/rpc-error";

function TeamEditor() {
  const [members, setMembers] = useState<string[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [removing, setRemoving] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const load = useCallback(async () => {
    const { data, error } = await supabaseBrowser().rpc("roque_team_list");
    if (error) setError(rpcError(error));
    else { setError(""); setMembers((data ?? []).map((member: { email: string }) => member.email)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function change(target: string, enabled: boolean) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(""); setNotice("");
    try {
      const { error } = await supabaseBrowser().rpc("roque_team_set", { p_email: target.trim(), p_enabled: enabled });
      if (error) { setError(rpcError(error)); return; }
      if (enabled) setEmail("");
      setRemoving("");
      await load();
      setNotice(enabled ? "Acesso atribuído (ou convite registado)." : "Acesso ao painel retirado.");
    } finally { lock.current = false; setBusy(false); }
  }

  return <section className="card max-w-2xl space-y-4 p-5">
    <div>
      <h2 className="text-xl font-bold">Equipa / Admins</h2>
      <p className="mt-1 text-sm text-ink/70">Atribua acesso ao painel da Roque por e-mail. Se a conta ainda não existir, fica um convite pendente e o acesso é dado quando a pessoa se registar e confirmar o e-mail. Só o administrador geral pode gerir a equipa.</p>
    </div>
    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); void change(email, true); }}>
      <label className="min-w-0 flex-1 basis-56"><span className="label">E-mail da conta</span><input type="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="input" /></label>
      <button className="btn-primary min-h-11" disabled={busy || members === null}>Dar acesso</button>
    </form>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {members === null ? (error ? <button type="button" className="btn-ghost" onClick={() => void load()}>Tentar novamente</button> : <Skeleton className="h-20" />)
      : members.length === 0 ? <p className="text-sm text-ink/70">Ainda não há administradores associados à equipa.</p>
      : <ul className="divide-y divide-line">{members.map((address) => <li key={address} className="flex flex-wrap items-center justify-between gap-2 py-2">
        <span className="break-all text-sm">{address}</span>
        <button type="button" disabled={busy} className="btn-ghost min-h-10" onClick={() => setRemoving(address)}>Retirar acesso</button>
      </li>)}</ul>}
    <Modal open={Boolean(removing)} onClose={() => { if (!busy) setRemoving(""); }} title="Retirar acesso à equipa">
      <p className="break-all text-sm">{removing} deixa de pertencer à equipa da Roque. A conta mantém o papel que tinha antes.</p>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <button type="button" disabled={busy} className="btn-primary mt-4 min-h-11" onClick={() => void change(removing, false)}>Confirmar</button>
    </Modal>
    {notice && <Toast onClose={() => setNotice("")}>{notice}</Toast>}
  </section>;
}

export default function AdminTeam() {
  return <AdminShell superAdminOnly><TeamEditor /></AdminShell>;
}
