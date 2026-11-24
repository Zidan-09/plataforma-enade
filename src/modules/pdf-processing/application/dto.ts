export type RequestPdfImportResult = {
  importId: string;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  duplicate: boolean;
};
