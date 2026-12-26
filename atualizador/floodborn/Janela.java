package floodborn;

import java.awt.AlphaComposite;
import java.awt.Color;
import java.awt.Font;
import java.awt.GradientPaint;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.GraphicsEnvironment;
import java.awt.HeadlessException;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.util.Locale;
import javax.imageio.ImageIO;
import javax.swing.JDialog;
import javax.swing.JOptionPane;
import javax.swing.JPanel;
import javax.swing.SwingUtilities;
import javax.swing.Timer;

/** Janela pequena de espera: o galeao atravessa o mar conforme os arquivos chegam. */
final class Janela extends JPanel implements Atualizador.Face {
    private static final int W = 520, H = 250, SEA = 168;
    private JDialog frame;
    private volatile String text = "";
    private volatile long done, total;
    private double shown;
    private final long born = System.nanoTime();
    private BufferedImage ship;
    private Font title, small;
    private Timer timer;

    static Atualizador.Face open() {
        var quiet = new Atualizador.Face() {
            private long next;
            @Override public void say(String t) { System.out.println(t); }
            @Override public synchronized void progress(long d, long t) { if (t > 0 && d * 10 / t >= next) { next = d * 10 / t + 1; System.out.println(d * 100 / t + "%"); } }
        };
        if (GraphicsEnvironment.isHeadless() || Boolean.getBoolean("floodborn.quieto")) return quiet;
        try { var j = new Janela(); SwingUtilities.invokeAndWait(j::show_); return j; }
        catch (Exception | Error e) { return quiet; }
    }

    private void show_() throws HeadlessException {
        try (var in = Janela.class.getResourceAsStream("galeao.png")) { ship = ImageIO.read(in); } catch (Exception e) { ship = null; }
        try (var in = Janela.class.getResourceAsStream("pirata.ttf")) { title = Font.createFont(Font.TRUETYPE_FONT, in); } catch (Exception e) { title = new Font(Font.SERIF, Font.BOLD, 12); }
        try (var in = Janela.class.getResourceAsStream("texto.ttf")) { small = Font.createFont(Font.TRUETYPE_FONT, in); } catch (Exception e) { small = new Font(Font.SERIF, Font.PLAIN, 12); }
        frame = new JDialog((java.awt.Frame) null, "FLOODBORN");
        frame.setUndecorated(true);
        setPreferredSize(new java.awt.Dimension(W, H));
        frame.setContentPane(this);
        frame.pack();
        frame.setLocationRelativeTo(null);
        frame.setVisible(true);
        timer = new Timer(33, e -> { double want = total > 0 ? (double) done / total : 0; shown += (want - shown) * .12; repaint(); });
        timer.start();
    }

    @Override public void say(String t) { text = t; System.out.println(t); }
    @Override public void progress(long d, long t) { done = d; total = t; }
    @Override public void close() { Atualizador.pause(500); SwingUtilities.invokeLater(() -> { timer.stop(); frame.dispose(); }); }

    @Override protected void paintComponent(Graphics old) {
        var g = (Graphics2D) old;
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        double t = (System.nanoTime() - born) / 1e9;
        g.setPaint(new GradientPaint(0, 0, new Color(0x141A34), 0, SEA, new Color(0xD8713F)));
        g.fillRect(0, 0, W, SEA);
        // Sol quadrado descendo no fim do caminho.
        for (int k = 5; k >= 0; k--) { int r = 17 + k * 9; g.setComposite(AlphaComposite.SrcOver.derive(k == 0 ? 1f : .10f)); g.setColor(k == 0 ? new Color(0xFFF0C8) : new Color(0xFFB060)); g.fillRect(W - 78 - r, SEA - 24 - r, 2 * r, 2 * r); }
        g.setComposite(AlphaComposite.SrcOver);
        g.setPaint(new GradientPaint(0, SEA, new Color(0x7A3E3C), 0, H, new Color(0x0A1626)));
        g.fillRect(0, SEA, W, H - SEA);
        if (ship != null) {
            int w = 124, h = w * ship.getHeight() / ship.getWidth();
            double x = 6 + shown * (W - w - 60), y = SEA - h * .90 + 2 * Math.sin(t * 1.4);
            var keep = g.getTransform();
            g.rotate(.022 * Math.sin(t * 1.1), x + w / 2., SEA);
            g.drawImage(ship, (int) x, (int) y, w, h, null);
            g.setTransform(keep);
        }
        for (int k = 0; k < 4; k++) {
            g.setColor(new Color(k == 0 ? 0xF0B684 : 0xC98068));
            for (int x = 0; x < W; x += 5) if (Math.sin(x * .035 + t * (1.2 - k * .2) + k * 2) > .45 + k * .08) g.fillRect(x, SEA + 1 + k * k * 4 + (int) (1.5 * Math.sin(x * .05 + t + k)), 5, 1);
        }
        g.setFont(title.deriveFont(46f));
        g.setColor(new Color(0x1A0B10)); g.drawString("FLOODBORN", 24, 57);
        g.setColor(new Color(0xFFE3A8)); g.drawString("FLOODBORN", 22, 54);
        g.setFont(small.deriveFont(17f));
        g.setColor(new Color(0xF6E2C4)); g.drawString(text, 22, H - 34);
        if (total > 0) {
            String s = String.format(Locale.GERMANY, "%,d de %,d MB", done >> 20, Math.max(1, total >> 20));
            g.drawString(s, W - 22 - g.getFontMetrics().stringWidth(s), H - 34);
            g.setColor(new Color(0x2C2430)); g.fillRect(22, H - 22, W - 44, 4);
            g.setColor(new Color(0xF0B45A)); g.fillRect(22, H - 22, (int) ((W - 44) * Math.min(1, shown)), 4);
        }
    }

    static void fail(String s) { box(s, JOptionPane.WARNING_MESSAGE); }
    static void tell(String s) { box(s, JOptionPane.PLAIN_MESSAGE); }
    private static void box(String s, int kind) {
        System.out.println(s);
        if (!GraphicsEnvironment.isHeadless() && !Boolean.getBoolean("floodborn.quieto")) JOptionPane.showMessageDialog(null, s, "FLOODBORN", kind);
    }
}
