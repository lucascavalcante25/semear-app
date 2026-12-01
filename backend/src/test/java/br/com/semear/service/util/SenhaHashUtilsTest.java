package br.com.semear.service.util;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

class SenhaHashUtilsTest {

    @Test
    void reconheceHashBcrypt() {
        assertThat(SenhaHashUtils.ehBcrypt(new BCryptPasswordEncoder().encode("minhaSenha123"))).isTrue();
    }

    @Test
    void textoNaoEhHash() {
        assertThat(SenhaHashUtils.ehBcrypt("minhaSenha123")).isFalse();
        assertThat(SenhaHashUtils.ehBcrypt("$2a$10$curto")).isFalse();
        assertThat(SenhaHashUtils.ehBcrypt(null)).isFalse();
    }
}
