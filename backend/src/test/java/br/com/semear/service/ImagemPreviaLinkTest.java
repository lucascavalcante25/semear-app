package br.com.semear.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;

class ImagemPreviaLinkTest {

    private static byte[] png(int w, int h, Color cor) throws Exception {
        BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = img.createGraphics();
        g.setColor(cor);
        g.fillRect(0, 0, w, h);
        g.dispose();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, "png", out);
        return out.toByteArray();
    }

    @Test
    void flyerEmPeFicaInteiroNoCentroDaPrevia() throws Exception {
        byte[] jpeg = ImagemPreviaLink.montar(png(1080, 1350, Color.RED)).orElseThrow();
        BufferedImage previa = ImageIO.read(new ByteArrayInputStream(jpeg));

        assertThat(previa.getWidth()).isEqualTo(1200);
        assertThat(previa.getHeight()).isEqualTo(630);
        // Altura inteira usada (630) e largura proporcional: 1080/1350*630 = 504, centralizada.
        assertThat(ImagemPreviaLink.encaixar(1080, 1350)).containsExactly(348, 0, 504, 630);
        Color centro = new Color(previa.getRGB(600, 315));
        assertThat(centro.getRed()).isGreaterThan(200);
        // Laterais: fundo escurecido, bem mais escuro que a imagem.
        Color lateral = new Color(previa.getRGB(20, 315));
        assertThat(lateral.getRed()).isLessThan(150);
    }

    @Test
    void bannerHorizontalOcupaALarguraToda() {
        assertThat(ImagemPreviaLink.encaixar(1600, 700)).containsExactly(0, 52, 1200, 525);
    }

    @Test
    void arquivoQueNaoEImagemCaiParaOOriginal() {
        assertThat(ImagemPreviaLink.montar("não é imagem".getBytes())).isEmpty();
    }
}
