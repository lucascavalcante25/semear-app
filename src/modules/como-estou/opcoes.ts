export type Humor = "GRATO" | "BEM" | "CANSADO" | "TRISTE" | "QUERO_CONVERSAR";

export const OPCOES_HUMOR: { valor: Humor; emoji: string; rotulo: string }[] = [
  { valor: "GRATO", emoji: "😊", rotulo: "Grato" },
  { valor: "BEM", emoji: "🙂", rotulo: "Bem" },
  { valor: "CANSADO", emoji: "😮‍💨", rotulo: "Cansado" },
  { valor: "TRISTE", emoji: "😔", rotulo: "Triste" },
  { valor: "QUERO_CONVERSAR", emoji: "🙏", rotulo: "Quero conversar com o pastor" },
];

export const pedeCuidado = (h?: Humor | null) => h === "TRISTE" || h === "QUERO_CONVERSAR";

export function respostaParaHumor(h: Humor): string {
  switch (h) {
    case "GRATO":
      return "Que bom! Deus é fiel. 🙌";
    case "BEM":
      return "Que o seu dia continue abençoado.";
    case "CANSADO":
      return "Descanse no Senhor. “Vinde a mim, todos os que estais cansados.”";
    case "TRISTE":
      return "Você não está sozinho. A liderança pastoral vai saber e pode procurar você.";
    case "QUERO_CONVERSAR":
      return "Recebemos. A liderança pastoral vai entrar em contato com você.";
  }
}

/** Link do WhatsApp a partir do telefone cadastrado (assume Brasil quando falta o 55). */
export function linkWhatsapp(telefone?: string | null): string | null {
  const d = (telefone ?? "").replace(/\D/g, "");
  if (d.length < 10) return null;
  return `https://wa.me/${d.startsWith("55") && d.length >= 12 ? d : `55${d}`}`;
}
