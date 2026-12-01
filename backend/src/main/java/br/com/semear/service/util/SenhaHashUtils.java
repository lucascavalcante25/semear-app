package br.com.semear.service.util;

import java.util.regex.Pattern;

/** Ajuda a distinguir senha já criptografada (BCrypt) de senha em texto. */
public final class SenhaHashUtils {

    private static final Pattern BCRYPT = Pattern.compile("^\\$2[aby]?\\$\\d{2}\\$[./A-Za-z0-9]{53}$");

    private SenhaHashUtils() {}

    public static boolean ehBcrypt(String valor) {
        return valor != null && BCRYPT.matcher(valor).matches();
    }
}
