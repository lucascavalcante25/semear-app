package br.com.semear.service;

import java.awt.AlphaComposite;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.Optional;
import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;

/**
 * Imagem para a prévia de links (WhatsApp, Instagram, Facebook): 1200x630.
 *
 * O WhatsApp recorta a imagem do og:image para o formato horizontal. Um flyer em pé
 * perdia o topo e a base. Aqui a imagem inteira fica centralizada e as laterais são
 * preenchidas com a própria foto ampliada e escurecida, como nos stories.
 */
public final class ImagemPreviaLink {

    public static final int LARGURA = 1200;
    public static final int ALTURA = 630;

    private ImagemPreviaLink() {}

    /** Vazio quando o formato não é lido pelo Java (ex.: WebP): aí usa-se a imagem original. */
    public static Optional<byte[]> montar(byte[] original) {
        try {
            BufferedImage img = ImageIO.read(new ByteArrayInputStream(original));
            if (img == null || img.getWidth() <= 0 || img.getHeight() <= 0) {
                return Optional.empty();
            }
            return Optional.of(paraJpeg(compor(img)));
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    static BufferedImage compor(BufferedImage img) {
        BufferedImage tela = new BufferedImage(LARGURA, ALTURA, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = tela.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
            g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);

            // Fundo: a própria imagem cobrindo tudo, bem ampliada (fica "desfocada") e escurecida.
            double cobrir = Math.max(LARGURA / (double) img.getWidth(), ALTURA / (double) img.getHeight()) * 1.4;
            int cw = (int) Math.round(img.getWidth() * cobrir);
            int ch = (int) Math.round(img.getHeight() * cobrir);
            BufferedImage pequena = reduzir(img, Math.max(1, img.getWidth() / 24), Math.max(1, img.getHeight() / 24));
            g.drawImage(pequena, (LARGURA - cw) / 2, (ALTURA - ch) / 2, cw, ch, null);
            g.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, 0.55f));
            g.setColor(Color.BLACK);
            g.fillRect(0, 0, LARGURA, ALTURA);
            g.setComposite(AlphaComposite.SrcOver);

            // Frente: a imagem inteira, sem corte.
            int[] r = encaixar(img.getWidth(), img.getHeight());
            g.drawImage(img, r[0], r[1], r[2], r[3], null);
        } finally {
            g.dispose();
        }
        return tela;
    }

    /** x, y, largura e altura da imagem encaixada inteira (contain) na tela 1200x630. */
    static int[] encaixar(int w, int h) {
        double escala = Math.min(LARGURA / (double) w, ALTURA / (double) h);
        int dw = Math.max(1, (int) Math.round(w * escala));
        int dh = Math.max(1, (int) Math.round(h * escala));
        return new int[] { (LARGURA - dw) / 2, (ALTURA - dh) / 2, dw, dh };
    }

    private static BufferedImage reduzir(BufferedImage img, int w, int h) {
        BufferedImage r = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = r.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.drawImage(img, 0, 0, w, h, null);
        g.dispose();
        return r;
    }

    private static byte[] paraJpeg(BufferedImage img) throws java.io.IOException {
        ImageWriter writer = ImageIO.getImageWritersByFormatName("jpg").next();
        ByteArrayOutputStream saida = new ByteArrayOutputStream();
        try (var ios = ImageIO.createImageOutputStream(saida)) {
            writer.setOutput(ios);
            ImageWriteParam p = writer.getDefaultWriteParam();
            p.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
            p.setCompressionQuality(0.86f);
            writer.write(null, new IIOImage(img, null, null), p);
        } finally {
            writer.dispose();
        }
        return saida.toByteArray();
    }
}
