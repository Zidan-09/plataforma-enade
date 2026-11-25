"use client";

import { useActionState } from "react";
import { uploadPdfAction, type UploadState } from "./actions";

const initialState: UploadState = { error: null, importId: null };

export function UploadForm() {
  const [state, formAction, pending] = useActionState(uploadPdfAction, initialState);
  return (
    <form action={formAction}>
      <label className="field">
        <span>Arquivo PDF (máx. 20MB)</span>
        <input id="file" name="file" type="file" accept="application/pdf,.pdf" required />
      </label>
      {state.error ? <p role="alert" className="alert">{state.error}</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? "Enviando…" : "Enviar para extração"}
      </button>
    </form>
  );
}
