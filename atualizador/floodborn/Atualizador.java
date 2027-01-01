package floodborn;

import java.io.IOException;
import java.io.InputStream;
import java.io.PrintStream;
import java.net.URI;
import java.net.URLClassLoader;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.channels.FileChannel;
import java.nio.channels.FileLock;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryNotEmptyException;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Deixa a pasta do jogo igual ao manifesto publicado. Baixa tudo para um canto, confere a assinatura de cada arquivo e so entao troca.
 * Nunca mexe em arquivo que o pacote nao instalou, nem em ajuste que a pessoa mudou.
 *
 *   java -jar atualizador.jar PASTA             antes do jogo: baixa, aplica e sai
 *   java -jar atualizador.jar PASTA --baixar    com o jogo aberto: so baixa, contando o andamento na saida
 *   java -jar atualizador.jar PASTA --aplicar N espera o jogo (processo N) fechar, aplica e abre o jogo de novo
 *   java -jar atualizador.jar PASTA --memoria N espera o Prism (processo N) fechar e acerta a memoria do jogo para este PC
 */
public final class Atualizador {
    static final String HOME = "https://raw.githubusercontent.com/toinsql/FLOODBORN/main/manifesto.txt";
    /** So estes lugares podem entregar arquivo. */
    private static final Set<String> HOSTS = Set.of("raw.githubusercontent.com", "github.com", "cdn.modrinth.com", "edge.forgecdn.net", "mediafilez.forgecdn.net");
    private static final Set<String> ROOTS = Set.of("mods", "config", "defaultconfigs", "resourcepacks", "shaderpacks", "kubejs", "options.txt", "floodborn");

    enum Mode { SEMPRE, INICIAL, PROPRIO }
    record Entry(Mode mode, String hash, long size, String path, URI url) {}
    record Plan(String version, List<Entry> get, List<String> drop, Map<String, Entry> all, String neoforge) { long bytes() { return get.stream().mapToLong(Entry::size).sum(); } }

    interface Face { void say(String text); void progress(long done, long total); default void close() {} }

    final Path game, own, stage;
    /** No servidor sai o que so serve na tela. */
    boolean server;
    /** O jogo esta aberto. Ha mod que move ou reescreve o proprio ajuste ao abrir (ProgressiveStages): ajuste ja entregue nao conta como novidade agora. */
    boolean live;
    final Face face;
    private final HttpClient http = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NORMAL).connectTimeout(Duration.ofSeconds(12)).build();
    /** caminho -> assinatura que o pacote instalou. */
    final Map<String, String> installed = new LinkedHashMap<>();
    /** caminho -> tamanho, data e assinatura, para nao ler um giga a cada abertura. */
    private final Map<String, String[]> seen = new LinkedHashMap<>();

    Atualizador(Path game, Face face) { this.game = game.toAbsolutePath().normalize(); own = this.game.resolve("floodborn"); stage = own.resolve("baixando"); this.face = face; }

    // ---- Manifesto --------------------------------------------------------------------------------------------------

    /** Primeira linha: floodborn, formato, versao. As outras: modo, sha512, tamanho, caminho, endereco. */
    Map<String, Entry> read(String text) throws IOException {
        var out = new LinkedHashMap<String, Entry>();
        var lines = text.lines().toList();
        if (lines.isEmpty() || !lines.getFirst().startsWith("floodborn\t1\t")) throw new IOException("O manifesto não tem o formato esperado.");
        for (var line : lines.subList(1, lines.size())) {
            if (line.isBlank() || line.startsWith("#")) continue;
            String[] c = line.split("\t");
            if (c.length != 5 || !c[1].matches("[0-9a-f]{128}")) throw new IOException("Linha estranha no manifesto: " + line);
            var url = URI.create(c[4]);
            if (!"https".equals(url.getScheme()) || !HOSTS.contains(url.getHost())) throw new IOException("Endereço fora da lista: " + url.getHost());
            safe(c[3]);
            if (out.put(c[3], new Entry(Mode.valueOf(c[0].toUpperCase(java.util.Locale.ROOT)), c[1], Long.parseLong(c[2]), c[3], url)) != null) throw new IOException("Arquivo repetido no manifesto: " + c[3]);
        }
        if (out.isEmpty()) throw new IOException("O manifesto veio vazio.");
        return out;
    }

    /** O caminho fica dentro da pasta do jogo e numa das pastas do pacote. */
    Path safe(String path) throws IOException {
        if (path.isEmpty() || path.contains("\\") || path.contains(":") || path.startsWith("/") || List.of(path.split("/")).contains("..") || !ROOTS.contains(path.split("/")[0])) throw new IOException("Caminho recusado: " + path);
        var at = game.resolve(path).normalize();
        if (!at.startsWith(game)) throw new IOException("Caminho recusado: " + path);
        return at;
    }

    String fetch() throws IOException, InterruptedException {
        var custom = own.resolve("manifesto_url.txt");
        String url = Files.exists(custom) ? Files.readString(custom).trim() : HOME;
        if (url.startsWith("file:")) return Files.readString(Path.of(URI.create(url)));
        var r = http.send(HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(20)).header("User-Agent", "floodborn-atualizador").build(), HttpResponse.BodyHandlers.ofString());
        if (r.statusCode() != 200) throw new IOException("O endereço do pacote respondeu " + r.statusCode() + ".");
        return r.body();
    }

    // ---- O que mudou --------------------------------------------------------------------------------------------------

    private void remember() throws IOException {
        var f = own.resolve("instalado.txt");
        if (Files.exists(f)) for (var l : Files.readAllLines(f)) { var c = l.split("\t"); if (c.length == 2) installed.put(c[0], c[1]); }
        var g = own.resolve("lidos.txt");
        if (Files.exists(g)) for (var l : Files.readAllLines(g)) { var c = l.split("\t"); if (c.length == 4) seen.put(c[0], new String[]{c[1], c[2], c[3]}); }
    }

    void store() throws IOException {
        Files.createDirectories(own);
        var a = new StringBuilder();
        installed.forEach((k, v) -> a.append(k).append('\t').append(v).append('\n'));
        write(own.resolve("instalado.txt"), a);
        var b = new StringBuilder();
        seen.forEach((k, v) -> b.append(k).append('\t').append(String.join("\t", v)).append('\n'));
        write(own.resolve("lidos.txt"), b);
    }

    static void write(Path at, CharSequence s) throws IOException {
        var t = at.resolveSibling(at.getFileName() + ".tmp");
        Files.writeString(t, s);
        Files.move(t, at, StandardCopyOption.REPLACE_EXISTING);
    }

    static String hash(Path p) throws IOException {
        try (var in = Files.newInputStream(p)) {
            var d = MessageDigest.getInstance("SHA-512");
            byte[] b = new byte[1 << 16];
            for (int n; (n = in.read(b)) > 0; ) d.update(b, 0, n);
            return HexFormat.of().formatHex(d.digest());
        } catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
    }

    private String known(String path, Path at) throws IOException {
        String size = Long.toString(Files.size(at)), time = Long.toString(Files.getLastModifiedTime(at).toMillis());
        var k = seen.get(path);
        if (k != null && k[0].equals(size) && k[1].equals(time)) return k[2];
        String h = hash(at);
        seen.put(path, new String[]{size, time, h});
        return h;
    }

    Plan plan() throws IOException, InterruptedException {
        remember();
        String text = fetch();
        var all = read(server ? forServer(text) : text);
        var get = new ArrayList<Entry>();
        for (var e : all.values()) {
            if (e.mode == Mode.PROPRIO) { if (!Files.exists(version(e)) || !line(own.resolve("atual.txt")).equals(version(e).getFileName().toString())) get.add(e); continue; }
            var at = safe(e.path);
            if (live && e.path.startsWith("config/") && e.hash.equals(installed.get(e.path))) continue;
            if (!Files.exists(at)) {
                // Ajuste inicial que a pessoa apagou continua apagado.
                if (e.mode != Mode.INICIAL || !e.hash.equals(installed.get(e.path))) get.add(e);
                continue;
            }
            String now = known(e.path, at);
            if (now.equals(e.hash)) { installed.put(e.path, e.hash); continue; }
            if (e.mode == Mode.INICIAL && !now.equals(installed.get(e.path))) continue;
            // O jogo reescreve ajustes ao abrir: um ja entregue so volta quando o pacote o mudar. Mod e sempre conferido.
            if (e.path.startsWith("config/") && e.hash.equals(installed.get(e.path))) continue;
            get.add(e);
        }
        var drop = new ArrayList<String>();
        for (var e : installed.entrySet()) if (!all.containsKey(e.getKey())) {
            var at = safe(e.getKey());
            // So sai o que o pacote pos, e so se ninguem mexeu.
            if (Files.exists(at) && known(e.getKey(), at).equals(e.getValue())) drop.add(e.getKey());
        }
        installed.keySet().removeIf(k -> !all.containsKey(k) && !drop.contains(k));
        return new Plan(text.lines().findFirst().orElse("").split("\t")[2], get, drop, all, notes(text, "#neoforge").stream().findFirst().orElse(""));
    }

    /** Linhas "#servidor-sem" do manifesto: comeco do nome dos mods que so desenham ou mexem em menu, e derrubariam o servidor. */
    static String forServer(String text) {
        var screen = notes(text, "#servidor-sem");
        // Filtra antes de ler: ha shader com nome que um Linux sem UTF-8, comum em hospedagem, nem consegue escrever.
        return text.lines().filter(l -> {
            var c = l.split("\t");
            if (l.startsWith("#") || c.length != 5) return true;
            String path = c[3], name = name(path);
            return !(path.equals("options.txt") || path.startsWith("resourcepacks/") || path.startsWith("shaderpacks/") || name.contains("-client.")
                || path.startsWith("mods/") && screen.stream().anyMatch(name::startsWith));
        }).collect(java.util.stream.Collectors.joining("\n"));
    }

    /** Recados do manifesto. Os atualizadores antigos pulam toda linha que comeca com #. */
    static List<String> notes(String text, String key) { return text.lines().filter(l -> l.startsWith(key + "\t")).map(l -> l.substring(key.length() + 1).strip()).toList(); }

    private Path version(Entry e) { return own.resolve("versoes").resolve(e.hash.substring(0, 16) + ".jar"); }
    private Path staged(Entry e) { return stage.resolve(e.hash.substring(0, 40)); }

    // ---- Baixar ----------------------------------------------------------------------------------------------------------

    void download(Plan plan) throws IOException, InterruptedException {
        Files.createDirectories(stage);
        long total = plan.bytes();
        var done = new AtomicLong();
        face.progress(0, total);
        var pool = Executors.newFixedThreadPool(5);
        try {
            var jobs = new ArrayList<Future<?>>();
            for (var e : plan.get) jobs.add(pool.submit(() -> { one(e, done, total); return null; }));
            for (var j : jobs) j.get();
        } catch (ExecutionException e) {
            pool.shutdownNow();
            throw e.getCause() instanceof IOException io ? io : new IOException(String.valueOf(e.getCause()));
        } finally { pool.shutdownNow(); }
    }

    private void one(Entry e, AtomicLong done, long total) throws IOException, InterruptedException {
        var to = staged(e);
        if (Files.exists(to) && Files.size(to) == e.size && hash(to).equals(e.hash)) { face.progress(done.addAndGet(e.size), total); return; }
        var part = to.resolveSibling(to.getFileName() + "." + Integer.toHexString(e.path.hashCode()) + ".parte");
        IOException last = null;
        for (int attempt = 0; attempt < 4; attempt++) {
            if (attempt > 0) Thread.sleep(400L << attempt);
            long mine = 0;
            try {
                var r = http.send(HttpRequest.newBuilder(e.url).timeout(Duration.ofMinutes(10)).header("User-Agent", "floodborn-atualizador").build(), HttpResponse.BodyHandlers.ofInputStream());
                try (InputStream in = r.body(); var out = Files.newOutputStream(part)) {
                    if (r.statusCode() != 200) throw new IOException(name(e.path) + ": o servidor respondeu " + r.statusCode() + ".");
                    byte[] b = new byte[1 << 16];
                    for (int n; (n = in.read(b)) > 0; ) {
                        mine += n;
                        if (mine > e.size) throw new IOException(name(e.path) + " veio maior do que devia.");
                        out.write(b, 0, n);
                        face.progress(done.addAndGet(n), total);
                    }
                }
                if (!hash(part).equals(e.hash)) throw new IOException(name(e.path) + " não é o arquivo que o pacote pede.");
                Files.move(part, to, StandardCopyOption.REPLACE_EXISTING);
                return;
            } catch (IOException x) { last = x; done.addAndGet(-mine); Files.deleteIfExists(part); }
        }
        throw last;
    }

    private static String name(String path) { return path.substring(path.lastIndexOf('/') + 1); }

    // ---- Trocar -----------------------------------------------------------------------------------------------------------

    /** Tudo ou nada: qualquer falha devolve os arquivos antigos aos seus lugares. */
    void apply(Plan plan) throws IOException {
        var old = own.resolve("antigos");
        wipe(old);
        Files.createDirectories(old);
        var moved = new LinkedHashMap<Path, Path>();
        var made = new ArrayList<Path>();
        try {
            int n = 0;
            for (var path : plan.drop) { var at = safe(path); var b = old.resolve("" + n++); shift(at, b); moved.put(at, b); }
            for (var e : plan.get) {
                var at = e.mode == Mode.PROPRIO ? version(e) : safe(e.path);
                Files.createDirectories(at.getParent());
                if (Files.exists(at)) { var b = old.resolve("" + n++); shift(at, b); moved.put(at, b); }
                made.add(at);
                Files.copy(staged(e), at, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException x) {
            for (var at : made) try { Files.deleteIfExists(at); } catch (IOException ignored) { face.say("Não deu para desfazer " + at.getFileName()); }
            for (var m : moved.entrySet()) try { shift(m.getValue(), m.getKey()); } catch (IOException ignored) { face.say("Não deu para devolver " + m.getKey().getFileName()); }
            throw new IOException("Não deu para trocar os arquivos. Feche o jogo em todas as janelas e tente de novo. (" + x.getMessage() + ")");
        }
        for (var p : plan.drop) { installed.remove(p); seen.remove(p); }
        for (var e : plan.get) {
            if (e.mode == Mode.PROPRIO) { write(own.resolve("atual.txt"), version(e).getFileName().toString()); continue; }
            installed.put(e.path, e.hash);
            var at = safe(e.path);
            seen.put(e.path, new String[]{Long.toString(Files.size(at)), Long.toString(Files.getLastModifiedTime(at).toMillis()), e.hash});
        }
        write(own.resolve("versao.txt"), plan.version);
        store();
        wipe(old);
        wipe(stage);
    }

    private static void shift(Path a, Path b) throws IOException {
        IOException last = null;
        // O antivirus segura arquivo recem-criado por um instante.
        for (int k = 0; k < 6; k++) {
            try { Files.move(a, b, StandardCopyOption.REPLACE_EXISTING); return; }
            catch (IOException e) { last = e; try { Thread.sleep(150L << k); } catch (InterruptedException i) { Thread.currentThread().interrupt(); throw e; } }
        }
        throw last;
    }

    /** Apaga uma pasta nossa, sempre dentro de floodborn. */
    private void wipe(Path dir) throws IOException {
        if (!dir.startsWith(own) || dir.equals(own) || !Files.exists(dir)) return;
        try (var s = Files.walk(dir)) { for (var p : s.sorted(java.util.Comparator.reverseOrder()).toList()) try { Files.deleteIfExists(p); } catch (DirectoryNotEmptyException | java.nio.file.AccessDeniedException | NoSuchFileException e) { /* fica para a proxima vez */ } }
    }

    // ---- Entrada -------------------------------------------------------------------------------------------------------------

    public static void main(String[] args) throws Exception {
        if (args.length == 0) { System.err.println("Uso: java -jar atualizador.jar PASTA [--baixar | --aplicar PROCESSO]"); System.exit(2); }
        System.setOut(new PrintStream(System.out, true, StandardCharsets.UTF_8));
        System.setErr(new PrintStream(System.err, true, StandardCharsets.UTF_8));
        var game = Path.of(args[0]);
        if (newer(game, args)) return;
        var how = args.length > 1 ? args[1] : "";
        System.exit(switch (how) { case "--baixar" -> fetchOnly(game); case "--aplicar" -> later(game, Long.parseLong(args[2])); case "--memoria" -> { memory(game, Long.parseLong(args[2])); yield 0; } default -> { Volta.opened(game); int r = before(game); if (r == 0) try { tune(game); } catch (IOException | RuntimeException e) { System.err.println("Atualizador: memória sem ajuste: " + e); } yield r; } });
    }

    // ---- Memoria do jogo conforme o PC --------------------------------------------------------------------------------

    /** Memoria do jogo em MB. PC de 8 GB (com o video tirando a parte dele) fica com 3.000; nunca mais que metade do que existe. */
    static int memoryFor(long total) {
        int want = total < 10_000 ? 3000 : total < 14_000 ? 4500 : 6000;
        return (int) Math.max(3000, Math.min(want, total / 2));
    }

    static long installed() { return ((com.sun.management.OperatingSystemMXBean) java.lang.management.ManagementFactory.getOperatingSystemMXBean()).getTotalMemorySize() >> 20; }

    /** O instance.cfg fica ao lado da pasta do jogo. */
    private static Path instance(Path game) { var up = game.toAbsolutePath().normalize().getParent(); return up == null ? null : up.resolve("instance.cfg"); }

    /** Novo texto do instance.cfg, ou nulo quando nao ha o que mudar. So troca valor que o pacote escreveu: 8192 e 4096 de fabrica ou o ultimo que pusemos. */
    static String tuned(String cfg, String ours, int want) {
        var m = java.util.regex.Pattern.compile("(?m)^MaxMemAlloc=(\\d+)\\s*$").matcher(cfg);
        if (!m.find()) return null;
        String now = m.group(1);
        if (now.equals(Integer.toString(want)) || !(now.equals("8192") || now.equals("4096") || now.equals(ours))) return null;
        return cfg.substring(0, m.start(1)) + want + cfg.substring(m.end(1));
    }

    private static final String JAVA_START = "-XX:+UnlockExperimentalVMOptions -XX:+UseG1GC -XX:ReservedCodeCacheSize=512m -XX:G1HeapRegionSize=4M ", JAVA_END = " -XX:+ParallelRefProcEnabled -XX:+PerfDisableSharedMem";
    /**
     * Argumentos do Java medidos com 3.000 e 3.500 MB: gaveta de codigo maior e limpezas curtas. O jogo aberto ja ocupa uns 60% dessa memoria. O limite que o
     * Java calculava sozinho ficava abaixo disso: a varredura rodava sem parar ao lado do jogo e cada volta congelava a tela de 0,1 a 0,26 s, quase tudo para
     * descarregar classes, que um jogo aberto nao descarrega. Com a memoria cheia de verdade, a limpeza completa ainda as solta.
     */
    static final String JAVA = JAVA_START + "-XX:G1NewSizePercent=12 -XX:G1MaxNewSizePercent=25 -XX:G1ReservePercent=15 -XX:MaxGCPauseMillis=40 -XX:G1MixedGCCountTarget=4 -XX:-G1UseAdaptiveIHOP -XX:InitiatingHeapOccupancyPercent=67 -XX:-ClassUnloadingWithConcurrentMark -XX:SweeperThreshold=100 -XX:MetaspaceSize=1g" + JAVA_END;
    /** Os do pacote ate 01/2027: quem ainda esta com eles recebe os novos. */
    private static final String JAVA_BEFORE = JAVA_START + "-XX:G1NewSizePercent=20 -XX:G1ReservePercent=15 -XX:MaxGCPauseMillis=40 -XX:G1MixedGCCountTarget=4 -XX:InitiatingHeapOccupancyPercent=20" + JAVA_END;

    /** Com 3.000 MB o Java solta antes o que da para ler de novo. */
    static String argsFor(int want) { return want > 3000 ? JAVA : JAVA + " -XX:SoftRefLRUPolicyMSPerMB=50"; }

    private static String value(String cfg, String key) { var m = java.util.regex.Pattern.compile("(?m)^" + key + "=(.*)$").matcher(cfg); return m.find() ? m.group(1).strip().replaceAll("^\"|\"$", "") : ""; }

    private static String with(String cfg, String key, String value) {
        var m = java.util.regex.Pattern.compile("(?m)^" + key + "=.*$").matcher(cfg);
        if (m.find()) return cfg.substring(0, m.start()) + key + "=" + value + cfg.substring(m.end());
        // Linha nova logo depois da memoria, dentro da mesma parte do arquivo.
        var at = java.util.regex.Pattern.compile("(?m)^MaxMemAlloc=.*\\R").matcher(cfg);
        return at.find() ? cfg.substring(0, at.end()) + key + "=" + value + "\n" + cfg.substring(at.end()) : cfg;
    }

    /** Poe os argumentos uma unica vez, e so onde a pessoa nao escreveu os dela. Depois disso, tirar ou trocar no Prism vale. */
    static String armed(String cfg, String before, String args) {
        String now = value(cfg, "JvmArgs");
        if (before.equals(args) || now.isEmpty() && !before.isEmpty() || !now.isEmpty() && !now.equals(before) && !now.equals(JAVA) && !now.equals(JAVA_BEFORE) || now.equals(args) && value(cfg, "OverrideJavaArgs").equals("true")) return null;
        return with(with(cfg, "OverrideJavaArgs", "true"), "JvmArgs", '"' + args + '"');
    }

    private static String armedBefore(Path game) throws IOException { var f = game.resolve("floodborn/java.txt"); return Files.exists(f) ? Files.readString(f).trim() : ""; }

    private static String ours(Path game) throws IOException { var f = game.resolve("floodborn/memoria.txt"); return Files.exists(f) ? Files.readString(f).trim() : ""; }

    /** O Prism guarda os ajustes na cabeca e regrava o arquivo ao sair, entao a troca espera ele fechar. Vale a partir da proxima vez que o Prism abrir. */
    private static void tune(Path game) throws IOException {
        var cfg = instance(game);
        var args = argsFor(memoryFor(installed()));
        // Instancia nova ja vem com os argumentos: fica anotado, para respeitar quem os tirar depois.
        if (cfg != null && Files.exists(cfg) && value(Files.readString(cfg), "JvmArgs").equals(args)) write(game.resolve("floodborn/java.txt"), args);
        if (cfg == null || !Files.exists(cfg) || tuned(Files.readString(cfg), ours(game), memoryFor(installed())) == null && armed(Files.readString(cfg), armedBefore(game), args) == null) return;
        var prism = ProcessHandle.current().parent().orElse(null);
        if (prism == null) return;
        var self = Path.of(URI.create(Atualizador.class.getProtectionDomain().getCodeSource().getLocation().toString()));
        new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", System.getProperty("os.name").startsWith("Windows") ? "javaw.exe" : "java").toString(), "-Xmx12m", "-Xss256k", "-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1",
            "-Dfloodborn.assumiu=true", "-cp", self.toString(), "floodborn.Atualizador", game.toAbsolutePath().toString(), "--memoria", Long.toString(prism.pid())).start();
    }

    private static void memory(Path game, long prism) throws Exception {
        // Um so vigia por pasta: abrir o jogo cinco vezes nao deixa cinco esperando.
        try (var f = FileChannel.open(game.resolve("floodborn/vigia"), StandardOpenOption.CREATE, StandardOpenOption.WRITE); var only = f.tryLock()) {
            if (only == null) return;
            var h = ProcessHandle.of(prism);
            if (h.isPresent()) h.get().onExit().get();
            pause(1500);
            int want = memoryFor(installed());
            var cfg = instance(game);
            String old = Files.readString(cfg), text = tuned(old, ours(game), want), args = argsFor(want), java = armed(text == null ? old : text, armedBefore(game), args);
            if (text == null && java == null) return;
            write(cfg, java == null ? text : java);
            if (text != null) write(game.resolve("floodborn/memoria.txt"), Integer.toString(want));
            if (java != null) write(game.resolve("floodborn/java.txt"), args);
        }
    }

    /** Uma versao mais nova deste programa, ja baixada, assume o lugar. */
    private static boolean newer(Path game, String[] args) throws Exception {
        if (Boolean.getBoolean("floodborn.assumiu")) return false;
        var jar = newest(game);
        if (jar == null) return false;
        System.setProperty("floodborn.assumiu", "true");
        try (var l = new URLClassLoader(new java.net.URL[]{jar.toUri().toURL()}, ClassLoader.getPlatformClassLoader())) {
            l.loadClass("floodborn.Atualizador").getMethod("main", String[].class).invoke(null, (Object) args);
            return true;
        } catch (ReflectiveOperationException e) { return false; }
    }

    /** A versao deste programa que o pacote mandou usar, ja baixada e conferida; nulo se nao ha. */
    static Path newest(Path game) throws IOException {
        var own = game.resolve("floodborn");
        var mark = own.resolve("atual.txt");
        if (!Files.exists(mark)) return null;
        String n = Files.readString(mark).trim();
        var jar = own.resolve("versoes").resolve(n);
        return n.matches("[0-9a-f]{16}\\.jar") && Files.exists(jar) && hash(jar).startsWith(n.substring(0, 16)) ? jar : null;
    }

    static FileLock lock(Path game) throws IOException {
        Files.createDirectories(game.resolve("floodborn"));
        return FileChannel.open(game.resolve("floodborn/trava"), StandardOpenOption.CREATE, StandardOpenOption.WRITE).tryLock();
    }

    private static int before(Path game) throws IOException {
        var face = Tela.open();
        boolean first = !Files.exists(game.resolve("floodborn/instalado.txt"));
        try (var lock = lock(game)) {
            if (lock == null) return 0;
            var a = new Atualizador(game, face);
            face.say("Procurando novidades...");
            var plan = a.plan();
            if (plan.get.isEmpty() && plan.drop.isEmpty()) { a.store(); face.say("Tudo em dia."); return 0; }
            face.say(first ? "Carregando o navio pela primeira vez..." : "Trazendo o que mudou...");
            a.download(plan);
            face.say("Guardando no porão...");
            a.apply(plan);
            face.say("Pronto. Boa viagem.");
            return 0;
        } catch (IOException | InterruptedException | RuntimeException e) {
            String why = e.getMessage() == null ? e.toString() : e.getMessage();
            if (e instanceof java.net.ConnectException || e instanceof java.net.http.HttpTimeoutException || e instanceof java.net.UnknownHostException) why = "Sem conexão com o endereço do pacote.";
            System.err.println("Atualizador: " + why);
            // Sem internet da para jogar com o que ja existe; na primeira vez nao ha o que abrir.
            if (first) { Tela.fail("Não deu para baixar o pacote.\n" + why); return 1; }
            face.say("Seguindo com a versão de antes.");
            pause(1400);
            return 0;
        } finally { face.close(); }
    }

    private static int fetchOnly(Path game) throws IOException {
        var face = new Face() {
            long last;
            @Override public void say(String t) { System.out.println("DIZ\t" + t); }
            @Override public synchronized void progress(long d, long t) { long now = System.currentTimeMillis(); if (d == t || now - last > 200) { last = now; System.out.println("ANDOU\t" + d + "\t" + t); } }
        };
        try (var lock = lock(game)) {
            if (lock == null) { System.out.println("NADA"); return 0; }
            var a = new Atualizador(game, face);
            a.live = true;
            var plan = a.plan();
            a.store();
            if (plan.get.isEmpty() && plan.drop.isEmpty()) { System.out.println("NADA"); return 0; }
            a.download(plan);
            // Se o jogo ja reiniciou por esta versao e ela continua pendente, repetir sozinho viraria um circulo: ai so com clique.
            write(a.own.resolve("pronto.txt"), plan.version);
            System.out.println("PRONTO\t" + plan.version + "\t" + (plan.get.size() + plan.drop.size()) + (line(a.own.resolve("reinicio.txt")).equals(plan.version) ? "\tREPETIDO" : ""));
            return 0;
        } catch (IOException | InterruptedException | RuntimeException e) { System.out.println("FALHA\t" + e.getMessage()); return 1; }
    }

    private static int later(Path game, long pid) throws IOException {
        // Enquanto o jogo ainda existe da para saber como ele foi aberto. "LIDO" libera o jogo para fechar.
        var how = Volta.learn(pid);
        System.out.println("LIDO");
        var h = ProcessHandle.of(pid);
        if (h.isPresent()) try { h.get().onExit().get(3, java.util.concurrent.TimeUnit.MINUTES); } catch (Exception e) { Tela.fail("O jogo ainda está aberto. A atualização fica para a próxima vez."); return 1; }
        pause(600);
        int r = before(game);
        if (r != 0) return r;
        var ready = game.resolve("floodborn/pronto.txt");
        if (Files.exists(ready)) Files.move(ready, game.resolve("floodborn/reinicio.txt"), StandardCopyOption.REPLACE_EXISTING);
        if (how == null || !how.open(game)) Tela.tell("Pronto. Abra o FLOODBORN de novo.");
        return 0;
    }

    static String line(Path f) throws IOException { return Files.exists(f) ? Files.readString(f).trim() : ""; }

    static void pause(long ms) { try { Thread.sleep(ms); } catch (InterruptedException e) { Thread.currentThread().interrupt(); } }
}
