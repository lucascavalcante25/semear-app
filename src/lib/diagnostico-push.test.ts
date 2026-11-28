import { describe, expect, it } from "vitest";
import { resumirDiagnosticoPush } from "./diagnostico-push";

const base = {
  pushHabilitadoNoServidor: true,
  firebaseInicializado: true,
  pushAtivoNasPreferencias: true,
  dispositivosAtivos: 1,
  enviado: false,
  erro: null,
};

describe("diagnóstico de push", () => {
  it("envio ok", () => {
    const r = resumirDiagnosticoPush({ ...base, enviado: true, dispositivosAtivos: 2 });
    expect(r.ok).toBe(true);
    expect(r.detalhe).toContain("2 aparelho(s)");
  });

  it("mostra o erro do servidor", () => {
    const r = resumirDiagnosticoPush({ ...base, firebaseInicializado: false, erro: "Firebase não inicializou" });
    expect(r.ok).toBe(false);
    expect(r.detalhe).toBe("Firebase não inicializou");
  });
});
