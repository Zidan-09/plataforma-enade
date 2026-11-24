"use client";

import { useActionState } from "react";
import { uploadPdfAction, type UploadState } from "./actions";

const initialState: UploadState = { error: null, importId: null };

export function UploadForm() {
  const [state, formAction, pending] = useActionState(uploadPdfAction, initialState);
  return (
    <form action={formAction}>
      <label htmlFor="file">Arquivo PDF (máx. 20MB)</label>
      <input id="file" name="file" type="file" accept="application/pdf,.pdf" required />
      {state.error ? <p role="alert">{state.error}</p> : null}
      <button type="submit" disabled={pending}>
        Enviar para extração
      </button>
    </form>
  );
}
