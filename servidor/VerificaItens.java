import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;

// FbQa.itemMarkers com FOV 70, câmera a cinco blocos e inclinação de 12 graus.
class VerificaItens {
    static int intensidade(int rgb, int tipo) {
        int r = rgb >> 16 & 255, g = rgb >> 8 & 255, b = rgb & 255;
        return switch (tipo) {
            case 0 -> Math.max(Math.abs(r-g), Math.abs(r-b)) < 10 ? Math.min(Math.min(r,g),b) : 0;
            case 1 -> Math.min(r,g) - b;
            case 2 -> Math.min(g,b) - r;
            default -> Math.min(r,b) - g;
        };
    }

    public static void main(String[] args) throws Exception {
        boolean passou = true;
        for (String cena : new String[]{"itens", "contraste", "parede"}) {
            BufferedImage img = ImageIO.read(new File(args[0], "cena_fb_" + cena + ".png"));
            if (img.getWidth()!=960 || img.getHeight()!=540) throw new AssertionError("Resolução inesperada");
            boolean parede = cena.equals("parede");
            for (int i=0; i<4; i++) {
                int cx = 318 + i*108, anel = 0, feixe = 0;
                for (int y=295; y<325; y++)
                    for (int x=cx-42; x<cx+42; x++)
                        if (intensidade(img.getRGB(x,y), i) > (i==0 ? 205 : 110)) anel++;
                // Uma parede na sombra pode ser azulada. O feixe precisa se destacar no entorno.
                if (i != 0) for (int y=212; y<278; y++) {
                    int pico = 0;
                    for (int x=cx-11; x<=cx+11; x++)
                        pico = Math.max(pico, intensidade(img.getRGB(x,y), i));
                    int fundo = Math.min(intensidade(img.getRGB(cx-11,y), i), intensidade(img.getRGB(cx+11,y), i));
                    if (pico>45 && pico-fundo>30) feixe++;
                }
                System.out.printf("%s %d pixels do anel=%d linhas do feixe=%d%n", cena,i,anel,feixe);
                passou &= parede ? anel<8 && feixe<10 : anel>=16 && (i==0 || feixe>=15);
            }
            // O item raro está sob a mira. Verificar os dois lados do nome em ciano.
            for (int x0 : new int[]{503,534}) {
                int letras = 0;
                for (int y=249; y<275; y++) for (int x=x0; x<x0+30; x++) {
                    int rgb = img.getRGB(x,y);
                    if (intensidade(rgb,2)>135 && (rgb&255)>215) letras++;
                }
                System.out.println(cena+" pixels das letras em "+x0+"="+letras);
                passou &= parede ? letras<10 : letras>=35;
            }
        }
        if (!passou) throw new AssertionError("Verifique as cores dos anéis, feixes, nome e oclusão nos PNGs");
    }
}
