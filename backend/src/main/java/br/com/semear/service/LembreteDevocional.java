package br.com.semear.service;

import java.time.LocalTime;

/** Regras do lembrete diário do devocional: horário em blocos de 15 minutos e texto da mensagem. */
public final class LembreteDevocional {

    public static final LocalTime HORARIO_PADRAO = LocalTime.of(6, 30);
    static final int BLOCO_MINUTOS = 15;

    public record Mensagem(String titulo, String corpo) {}

    private LembreteDevocional() {}

    public static LocalTime horarioOuPadrao(LocalTime horario) {
        return horario == null ? HORARIO_PADRAO : horario;
    }

    /** O job roda a cada 15 minutos; o horário escolhido é arredondado para baixo no bloco. */
    public static LocalTime normalizarHorario(LocalTime horario) {
        int minuto = horario.getMinute() - horario.getMinute() % BLOCO_MINUTOS;
        return LocalTime.of(horario.getHour(), minuto);
    }

    /** Verdadeiro quando o horário do usuário cai no bloco de 15 minutos em que o job está rodando. */
    public static boolean ehHora(LocalTime horarioUsuario, LocalTime agora) {
        LocalTime bloco = normalizarHorario(agora);
        LocalTime horario = normalizarHorario(horarioOuPadrao(horarioUsuario));
        return horario.equals(bloco);
    }

    public static Mensagem montar(String tituloDevocional, SequenciaDias.Resultado sequencia) {
        StringBuilder corpo = new StringBuilder();
        if (tituloDevocional != null && !tituloDevocional.isBlank()) {
            corpo.append('“').append(tituloDevocional.trim()).append("”. ");
        }
        int dias = sequencia == null ? 0 : sequencia.atual();
        if (dias > 0 && !sequencia.ativoHoje()) {
            corpo.append("Leia hoje e mantenha sua sequência de ").append(dias).append(dias == 1 ? " dia 🔥" : " dias 🔥");
        } else if (dias > 0) {
            corpo.append("Você está em ").append(dias).append(dias == 1 ? " dia seguido 🔥" : " dias seguidos 🔥");
        } else {
            corpo.append("Reserve um momento com Deus hoje.");
        }
        return new Mensagem("Devocional de hoje", corpo.toString().trim());
    }
}
