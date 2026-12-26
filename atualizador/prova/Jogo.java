import java.nio.file.*;
import java.util.*;

/** Jogo de mentira: na primeira vez pede a atualizacao, como o menu do FLOODBORN; na segunda so anota que voltou. */
public class Jogo {
    public static void main(String[] a) throws Exception {
        Path g = Path.of(a[1]), lives = g.resolve("vidas.txt");
        Files.writeString(lives, String.join("|", a) + "\n", StandardOpenOption.CREATE, StandardOpenOption.APPEND);
        if (Files.readAllLines(lives).size() > 1) { Thread.sleep(20_000); return; }
        var p = new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", "java").toString(), "-Dfile.encoding=UTF-8", "-Djava.awt.headless=true", "-jar", g.resolve("floodborn/atualizador.jar").toString(), g.toString(), "--aplicar", "" + ProcessHandle.current().pid()).redirectErrorStream(true).start();
        var in = p.inputReader();
        for (String l; (l = in.readLine()) != null && !l.equals("LIDO"); ) System.out.println(l);
    }
}
