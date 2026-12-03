"use client";

import { useActionState } from "react";
import { uploadPdfAction, type UploadState } from "./actions";
import { Icon } from "../../../_components/icons";

const initialState: UploadState = { error: null, importId: null };

export function UploadForm() {
  const [state, formAction, pending] = useActionState(uploadPdfAction, initialState);
  return (
    <form action={formAction} aria-label="Enviar PDF para extração">
      <div className="upload-drop-hint" role="note">
        <Icon name="file" size={18} />
        <span>
          Envie o PDF original da prova (máx. 20MB). O texto é extraído
          automaticamente; páginas digitalizadas passam por OCR. O arquivo é
          descartado após a revisão.
        </span>
      </div>
      <label className="field" htmlFor="file">
        <span className="field-required">Arquivo PDF</span>
        <input id="file" name="file" type="file" accept="application/pdf,.pdf" required />
      </label>
      {state.error ? (
        <p role="alert" className="alert form-feedback mb-14">
          {state.error}
        </p>
      ) : null}
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={pending} aria-busy={pending}>
          {pending ? (
            <>
              <span className="spinner" aria-hidden="true" /> Enviando…
            </>
          ) : (
            "Enviar para extração"
          )}
        </button>
        <span className="hint">A extração pode levar alguns minutos em PDFs longos.</span>
      </div>
    </form>
  );
}
