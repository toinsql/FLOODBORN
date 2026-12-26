package floodborn;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.PrintStream;
import java.net.URI;
import java.net.URLClassLoader;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Properties;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;

/**
 * Cuida do servidor do FLOODBORN: instala, liga, olha o pacote no GitHub de minuto em minuto e, quando sai novidade, avisa quem joga, fecha,
 * troca os arquivos e liga de novo. Mundo, jogadores, server.properties e mods que o dono pos ficam como estao.
 *
 *   java -jar servidor.jar [PASTA] [--so-montar]
 *
 * No console: atualizar (procura agora), reiniciar, stop (desliga tudo). O resto vai para o jogo.
 */
public final class Servidor {
    private static final int TROCOU = 75;
    private static final String AJUSTES = """
        level-type=tpirateswg\\:smp
        view-distance=10
        simulation-distance=6
        sync-chunk-writes=false
        allow-flight=true
        max-tick-time=180000
        network-compression-threshold=256
        """;
    private static final String JAVA = "-XX:+UseG1GC\n-XX:G1HeapRegionSize=8M\n-XX:G1ReservePercent=15\n-XX:MaxGCPauseMillis=100\n-XX:+ParallelRefProcEnabled\n-XX:+PerfDisableSharedMem\n";
    private static final String OPCOES = """
        # Ajustes do servidor.jar. Valem na proxima vez que ele ligar.
        # Segundos de aviso para quem esta jogando antes de reiniciar por causa de uma atualizacao. Sem ninguem dentro, reinicia na hora.
        aviso_segundos=120
        # De quantos em quantos minutos procurar novidade no GitHub.
        conferir_minutos=1
        """;

    // ---- Entrada: so passa a vez para a versao mais nova ja baixada -------------------------------------------------------

    public static void main(String[] args) throws Exception {
        System.setProperty("java.awt.headless", "true");
        System.setOut(new PrintStream(System.out, true, StandardCharsets.UTF_8));
        if (Runtime.version().feature() < 21) { System.out.println("O servidor precisa do Java 21. Este é o " + Runtime.version().feature() + "."); System.exit(2); }
        var typed = new LinkedBlockingQueue<String>();
        var alive = new AtomicReference<Process>();
        var reader = new Thread(() -> {
            try (var in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8))) { for (String l; (l = in.readLine()) != null; ) typed.add(l); } catch (IOException e) { /* console fechado */ }
        }, "console");
        reader.setDaemon(true); reader.start();
        // Desligar a maquina ou fechar a janela tambem grava o mundo.
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            var p = alive.get();
            if (p == null || !p.isAlive()) return;
            send(p, "stop");
            try { if (!p.waitFor(90, TimeUnit.SECONDS)) p.destroy(); } catch (InterruptedException e) { p.destroy(); }
        }));
        int r;
        do r = turn(args, typed, alive); while (r == TROCOU);
        System.exit(r);
    }

    private static int turn(String[] args, BlockingQueue<String> typed, AtomicReference<Process> alive) throws Exception {
        var jar = Atualizador.newest(folder(args));
        if (jar != null) try (var l = new URLClassLoader(new java.net.URL[]{jar.toUri().toURL()}, ClassLoader.getPlatformClassLoader())) {
            var run = l.loadClass("floodborn.Servidor").getMethod("rodar", String[].class, BlockingQueue.class, AtomicReference.class);
            return (int) run.invoke(null, args, typed, alive);
        } catch (ClassNotFoundException | NoSuchMethodException e) { /* atualizador anterior ao servidor: segue com este */ }
        return rodar(args, typed, alive);
    }

    private static Path folder(String[] args) { for (var a : args) if (!a.startsWith("--")) return Path.of(a).toAbsolutePath().normalize(); return Path.of("").toAbsolutePath(); }

    /** Assinatura fixa: o servidor.jar que o dono baixou um dia chama as versoes futuras por aqui. */
    public static int rodar(String[] args, BlockingQueue<String> typed, AtomicReference<Process> alive) throws Exception {
        return new Servidor(folder(args), typed, alive).run(List.of(args).contains("--so-montar"));
    }

    // ---- O servidor ----------------------------------------------------------------------------------------------------

    private final Path home;
    private final BlockingQueue<String> typed;
    private final AtomicReference<Process> alive;
    private final Properties options = new Properties();
    private String neoforge = "";
    private volatile boolean up, asked, crashed;
    private volatile int players = -1;
    private Process game;

    private Servidor(Path home, BlockingQueue<String> typed, AtomicReference<Process> alive) { this.home = home; this.typed = typed; this.alive = alive; }

    private static void say(String s) { System.out.println("[" + LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss")) + "] [FLOODBORN] " + s); }

    private int run(boolean only) throws Exception {
        Files.createDirectories(home);
        load();
        int falls = 0;
        while (true) {
            var before = Atualizador.line(home.resolve("floodborn/atual.txt"));
            try { update(); }
            catch (IOException | RuntimeException e) {
                say("Não deu para atualizar agora: " + why(e));
                // Sem internet da para ligar com o que ja existe; na primeira vez nao ha o que ligar.
                if (!Files.exists(home.resolve("floodborn/instalado.txt"))) return 1;
                if (neoforge.isEmpty()) neoforge = Atualizador.line(home.resolve("floodborn/neoforge.txt"));
            }
            if (!before.equals(Atualizador.line(home.resolve("floodborn/atual.txt")))) return TROCOU;
            install();
            if (only) { say("Servidor montado em " + home); return 0; }
            if (!eula()) return 1;
            long start = System.nanoTime();
            var end = play();
            if (end == End.FIM) return 0;
            if (end == End.DE_NOVO) { falls = 0; continue; }
            // Caiu sozinho: volta, cada vez com mais calma, para nao ficar batendo na mesma pedra.
            falls = System.nanoTime() - start > Duration.ofMinutes(10).toNanos() ? 1 : falls + 1;
            int wait = falls == 1 ? 10 : falls == 2 ? 30 : 300;
            say("O servidor caiu (" + falls + "ª vez seguida). O motivo está em crash-reports e logs. Ligo de novo em " + wait + " segundos.");
            if (!rest(wait)) return 0;
        }
    }

    private void load() throws IOException {
        var f = home.resolve("floodborn-servidor.properties");
        if (!Files.exists(f)) Files.writeString(f, OPCOES);
        try (var r = Files.newBufferedReader(f)) { options.load(r); }
    }

    private int option(String key, int otherwise, int least) { try { return Math.max(least, Integer.parseInt(options.getProperty(key, "").strip())); } catch (NumberFormatException e) { return otherwise; } }

    private static String why(Exception e) { return e.getMessage() == null ? e.toString() : e.getMessage(); }

    // ---- Arquivos ------------------------------------------------------------------------------------------------------

    private Atualizador updater() {
        var a = new Atualizador(home, new Atualizador.Face() {
            int last = -1;
            @Override public void say(String t) { Servidor.say(t); }
            @Override public synchronized void progress(long d, long t) { int p = t == 0 ? 100 : (int) (10 * d / t) * 10; if (p > last && t > 20_000_000) { last = p; Servidor.say("Baixando: " + p + "% de " + (t >> 20) + " MB"); } }
        });
        a.server = true;
        return a;
    }

    private void update() throws IOException, InterruptedException {
        try (var lock = Atualizador.lock(home)) {
            if (lock == null) throw new IOException("outro servidor.jar já cuida desta pasta");
            adopt();
            var a = updater();
            var plan = a.plan();
            neoforge = plan.neoforge();
            if (plan.get().isEmpty() && plan.drop().isEmpty()) { a.store(); say("Pacote em dia (" + plan.version() + ")."); }
            else {
                say("Atualizando para " + plan.version() + ": " + plan.get().size() + " arquivos novos, " + plan.drop().size() + " que saem.");
                a.download(plan); a.apply(plan);
                for (var d : plan.drop()) say("saiu " + d);
                say("Arquivos trocados.");
            }
            Atualizador.write(home.resolve("floodborn/neoforge.txt"), neoforge);
        }
    }

    /** Pasta feita pelo montador antigo: o que ele pos passa a contar como do pacote, para o mod velho sair quando o novo chegar. */
    private void adopt() throws IOException {
        var old = home.resolve("floodborn-servidor.txt"); var list = home.resolve("floodborn/instalado.txt");
        if (!Files.exists(old) || Files.exists(list)) return;
        var out = new StringBuilder();
        for (var path : Files.readAllLines(old)) { var f = home.resolve(path); if (path.startsWith("mods/") && Files.isRegularFile(f)) out.append(path).append('\t').append(Atualizador.hash(f)).append('\n'); }
        Files.createDirectories(list.getParent());
        Atualizador.write(list, out);
        Files.move(old, home.resolve("floodborn/montador-antigo.txt"), java.nio.file.StandardCopyOption.REPLACE_EXISTING);
    }

    private Path arguments() { return Path.of("libraries/net/neoforged/neoforge/" + neoforge + (System.getProperty("os.name").startsWith("Windows") ? "/win_args.txt" : "/unix_args.txt")); }

    private static String java() { return Path.of(System.getProperty("java.home"), "bin", System.getProperty("os.name").startsWith("Windows") ? "java.exe" : "java").toString(); }

    private void install() throws IOException, InterruptedException {
        var rules = home.resolve("server.properties");
        if (!Files.exists(rules)) Files.writeString(rules, AJUSTES);
        var args = home.resolve("user_jvm_args.txt");
        // Dois GB a menos que a maquina, entre 3 e 8: o processo ocupa cerca de 1 GB alem do que o Java recebe.
        if (!Files.exists(args) || !Files.readString(args).contains("Xmx")) {
            long mb = Math.max(3072, Math.min(8192, (Atualizador.installed() - 2048) / 512 * 512));
            Files.writeString(args, "-Xms2048m\n-Xmx" + mb + "m\n" + JAVA);
        }
        if (!neoforge.matches("[0-9.]+")) throw new IOException("O manifesto não diz a versão do NeoForge.");
        if (Files.exists(home.resolve(arguments()))) return;
        say("Instalando o NeoForge " + neoforge + "...");
        var jar = home.resolve("floodborn/instalador-neoforge.jar");
        var http = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NORMAL).connectTimeout(Duration.ofSeconds(12)).build();
        var url = URI.create("https://maven.neoforged.net/releases/net/neoforged/neoforge/" + neoforge + "/neoforge-" + neoforge + "-installer.jar");
        var r = http.send(HttpRequest.newBuilder(url).timeout(Duration.ofMinutes(5)).header("User-Agent", "floodborn-atualizador").build(), HttpResponse.BodyHandlers.ofFile(jar));
        if (r.statusCode() != 200) { Files.deleteIfExists(jar); throw new IOException("O endereço do NeoForge respondeu " + r.statusCode() + "."); }
        // O instalador escreve o user_jvm_args.txt so se ele nao existir.
        var log = home.resolve("floodborn/instalador-neoforge.log");
        int code = new ProcessBuilder(java(), "-jar", jar.toString(), "--installServer", home.toString()).directory(home.toFile()).redirectErrorStream(true).redirectOutput(log.toFile()).start().waitFor();
        Files.deleteIfExists(jar);
        if (code != 0 || !Files.exists(home.resolve(arguments()))) throw new IOException("O NeoForge não se instalou. Veja " + log);
    }

    private boolean eula() throws IOException, InterruptedException {
        var f = home.resolve("eula.txt");
        if (Files.exists(f) && Pattern.compile("(?mi)^\\s*eula\\s*=\\s*true\\s*$").matcher(Files.readString(f)).find()) return true;
        say("Para ligar, é preciso aceitar o contrato do Minecraft: https://aka.ms/MinecraftEULA");
        say("Escreva sim e aperte Enter para aceitar (ou ponha eula=true no eula.txt e ligue de novo).");
        var l = typed.poll(10, TimeUnit.MINUTES);
        if (l == null || !l.strip().equalsIgnoreCase("sim")) { say("Contrato não aceito. Nada foi ligado."); return false; }
        Files.writeString(f, "eula=true\n");
        return true;
    }

    // ---- Ligado --------------------------------------------------------------------------------------------------------

    private enum End { FIM, DE_NOVO, CAIU }

    private static void send(Process p, String line) {
        try { OutputStream o = p.getOutputStream(); synchronized (p) { o.write((line + "\n").getBytes(StandardCharsets.UTF_8)); o.flush(); } } catch (IOException e) { /* ja fechou */ }
    }

    private static final Pattern PLAYERS = Pattern.compile("There are (\\d+) of a max");

    private End play() throws Exception {
        up = asked = crashed = false;
        say("Ligando o servidor...");
        game = new ProcessBuilder(java(), "@user_jvm_args.txt", "-Dfile.encoding=UTF-8", "-Dstdout.encoding=UTF-8", "@" + arguments().toString().replace('\\', '/'), "nogui").directory(home.toFile()).redirectErrorStream(true).start();
        alive.set(game);
        var pump = new Thread(() -> {
            try (var in = game.inputReader(StandardCharsets.UTF_8)) {
                for (String l; (l = in.readLine()) != null; ) {
                    System.out.println(l);
                    if (!up && l.contains("For help, type")) up = true;
                    // Conversa de jogador aparece entre < >: nao vale como recado do servidor.
                    if (l.contains("]: <")) continue;
                    if (l.contains("Stopping the server")) asked = true;
                    if (l.contains("Preparing crash report") || l.contains("This crash report has been saved to")) crashed = true;
                    var m = PLAYERS.matcher(l);
                    if (m.find()) players = Integer.parseInt(m.group(1));
                }
            } catch (IOException e) { /* fechou */ }
        }, "saida");
        pump.setDaemon(true); pump.start();
        long gap = Duration.ofMinutes(option("conferir_minutos", 1, 1)).toNanos(), next = 0;
        while (game.isAlive()) {
            var l = typed.poll(500, TimeUnit.MILLISECONDS);
            boolean now = false;
            if (l != null) switch (l.strip().toLowerCase(java.util.Locale.ROOT)) {
                case "stop", "/stop", "parar" -> { asked = true; send(game, "stop"); }
                case "atualizar" -> now = true;
                case "reiniciar" -> { return restart("O servidor vai reiniciar", "O servidor está reiniciando. Volte em alguns minutos."); }
                default -> send(game, l);
            }
            // O primeiro minuto depois de abrir e pesado: a conta comeca dali.
            if (up && next == 0) next = System.nanoTime() + gap;
            if (asked || !up || !now && System.nanoTime() < next) continue;
            next = System.nanoTime() + gap;
            String version = news(now);
            if (version != null) {
                say("Saiu novidade no pacote: " + version + ".");
                return restart("O servidor vai reiniciar para atualizar", "O FLOODBORN atualizou. Volte ao menu: o jogo baixa a novidade e reinicia sozinho.");
            }
        }
        pump.join(5000);
        int code = game.waitFor();
        return asked && !crashed ? End.FIM : end(code);
    }

    private End end(int code) { say("O processo do servidor terminou com o código " + code + "."); return End.CAIU; }

    /** Baixa a novidade com o servidor ligado, para ele ficar pouco tempo fora. Nulo quando nao ha nada que mude o servidor. */
    private String news(boolean loud) throws InterruptedException {
        try (var lock = Atualizador.lock(home)) {
            if (lock == null) return null;
            var a = updater();
            a.live = true;
            var plan = a.plan();
            boolean only = plan.drop().isEmpty() && plan.get().stream().allMatch(e -> e.mode() == Atualizador.Mode.PROPRIO);
            boolean same = plan.neoforge().equals(neoforge);
            if (only && same) {
                // Nada muda no jogo. Programa novo deste cuidador entra na proxima vez que o servidor ligar.
                if (!plan.get().isEmpty()) { a.download(plan); a.apply(plan); } else a.store();
                if (loud) say("Nada de novo para o servidor (" + plan.version() + ").");
                return null;
            }
            a.download(plan);
            a.store();
            return plan.version();
        } catch (IOException | RuntimeException e) {
            if (loud || !why(e).equals(quiet)) say("Não deu para conferir o pacote: " + why(e));
            quiet = why(e);
            return null;
        }
    }
    private String quiet = "";

    private void tell(String text, String color) { send(game, "tellraw @a {\"text\":\"[FLOODBORN] " + text + "\",\"color\":\"" + color + "\"}"); }

    private static String span(int s) { return s >= 60 && s % 60 == 0 ? s / 60 + (s == 60 ? " minuto" : " minutos") : s + (s == 1 ? " segundo" : " segundos"); }

    private End restart(String what, String bye) throws InterruptedException {
        int left = up && someone() ? option("aviso_segundos", 120, 0) : 0;
        if (left > 0) { say("Há jogadores: reinicio em " + span(left) + "."); tell(what + " em " + span(left) + ".", "gold"); }
        long start = System.nanoTime();
        for (int s = left - 1; s >= 0 && game.isAlive(); s--) {
            long until = start + Duration.ofSeconds(left - s).toNanos();
            for (long w; (w = until - System.nanoTime()) > 0 && game.isAlive(); ) {
                // O console continua valendo durante a contagem.
                var l = typed.poll(w, TimeUnit.NANOSECONDS);
                if (l == null) continue;
                if (l.strip().matches("(?i)/?stop|parar")) { asked = true; send(game, "stop"); } else if (!l.strip().equalsIgnoreCase("atualizar") && !l.strip().equalsIgnoreCase("reiniciar")) send(game, l);
            }
            if (asked) break;
            if (s > 0 && (s % 60 == 0 || s == 30 || s == 10 || s <= 5)) tell(what + " em " + span(s) + ".", s <= 10 ? "red" : "gold");
        }
        boolean over = asked;
        if (!over) {
            say("Fechando o servidor e gravando o mundo...");
            if (up) send(game, "kick @a " + bye);
            send(game, "stop");
        }
        if (!game.waitFor(5, TimeUnit.MINUTES)) { say("O servidor não fechou em cinco minutos. Encerrando à força."); game.destroyForcibly().waitFor(); }
        return over ? End.FIM : End.DE_NOVO;
    }

    /** Pergunta ao proprio jogo. Sem resposta, conta que ha gente. */
    private boolean someone() throws InterruptedException {
        players = -1;
        send(game, "list");
        for (int i = 0; i < 600 && players < 0 && game.isAlive(); i++) Thread.sleep(100);
        return players != 0;
    }

    /** Espera antes de religar. Falso se o dono mandou parar. */
    private boolean rest(int seconds) throws InterruptedException {
        long until = System.nanoTime() + Duration.ofSeconds(seconds).toNanos();
        for (long w; (w = until - System.nanoTime()) > 0; ) {
            var l = typed.poll(w, TimeUnit.NANOSECONDS);
            if (l == null) continue;
            if (l.strip().matches("(?i)/?stop|parar")) return false;
            if (l.strip().matches("(?i)reiniciar|atualizar")) return true;
        }
        return true;
    }
}
