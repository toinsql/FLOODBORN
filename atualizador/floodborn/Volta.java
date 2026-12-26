package floodborn;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.TimeUnit;

/**
 * Abre o jogo de novo do jeito que ele foi aberto. Prism e parentes: pede ao proprio lancador. Lancadores que chamam o Java direto (o oficial, por
 * exemplo): repete o mesmo comando. O comando traz a chave da conta: fica so na memoria, nunca em arquivo nem em registro.
 */
record Volta(List<String> command, String launcher) {
    private static final String LAUNCHERS = "(?i).*(prism|multimc|polymc|pollymc|fjord|freesm|elyprism).*";
    /** Quanto o lancador pode levar para dar sinal. Pedir cedo demais abriria o jogo duas vezes. */
    static long patience = Long.getLong("floodborn.espera", 75_000);

    /** Le como o jogo foi aberto, com ele ainda vivo. Nulo quando nao da para repetir. */
    static Volta learn(long pid) {
        try {
            var game = ProcessHandle.of(pid).orElse(null);
            if (game == null) return null;
            String id = System.getenv("INST_ID");
            if (id != null && !id.isBlank()) {
                // Entre o jogo e o lancador pode haver um embrulho (gamemoderun, cmd).
                for (var p = game.parent(); p.isPresent(); p = p.get().parent()) {
                    String exe = p.get().info().command().orElse("");
                    if (!Path.of(exe.isEmpty() ? "x" : exe).getFileName().toString().matches(LAUNCHERS)) continue;
                    // No Linux o AppImage monta numa pasta que some; o arquivo de verdade vem no ambiente.
                    String image = System.getenv("APPIMAGE");
                    String start = image != null && image.matches(LAUNCHERS) && Files.isExecutable(Path.of(image)) ? image : exe;
                    var all = new ArrayList<>(List.of(start));
                    String home = home(p.get());
                    if (home != null) all.addAll(List.of("--dir", home));
                    all.addAll(List.of("--launch", id));
                    return new Volta(all, exe);
                }
                return null;
            }
            var line = line(pid, game);
            // So repete quando reconhece o Minecraft no comando; lancador que conversa com o jogo por outro canal fica de fora.
            return line != null && line.size() > 3 && line.contains("--gameDir") && line.stream().noneMatch(a -> a.contains("theseus") || a.contains("org.prismlauncher") || a.contains("org.multimc")) ? new Volta(line, null) : null;
        } catch (RuntimeException | IOException e) { return null; }
    }

    /** Pasta de dados pedida ao abrir o lancador. Sem repetir o pedido, abriria outro lancador, vazio. */
    private static String home(ProcessHandle launcher) {
        try {
            var all = line(launcher.pid(), launcher);
            String at = null;
            for (int i = 1; all != null && i < all.size(); i++) {
                String a = all.get(i);
                if ((a.equals("-d") || a.equals("--dir")) && i + 1 < all.size()) at = all.get(++i);
                else if (a.startsWith("--dir=")) at = a.substring(6);
            }
            if (at == null || at.isEmpty() || Path.of(at).isAbsolute()) return at == null || at.isEmpty() ? null : at;
            // Caminho relativo valia para a pasta de onde o lancador foi aberto. A instancia mora dentro da pasta de dados, onde fica o ajuste dele.
            String inst = System.getenv("INST_DIR");
            for (var p = inst == null ? null : Path.of(inst).toAbsolutePath(); p != null; p = p.getParent())
                for (String n : List.of("prismlauncher.cfg", "polymc.cfg", "pollymc.cfg", "multimc.cfg")) if (Files.exists(p.resolve(n))) return p.toString();
        } catch (RuntimeException | IOException e) { /* segue com a pasta de sempre */ }
        return null;
    }

    private static List<String> line(long pid, ProcessHandle game) throws IOException {
        // O Java corta comandos longos no Linux; o do Minecraft passa de dez mil letras.
        var proc = Path.of("/proc/" + pid + "/cmdline");
        if (Files.exists(proc)) {
            var all = new ArrayList<>(Arrays.asList(Files.readString(proc).split("\0", -1)));
            all.removeLast();
            game.info().command().ifPresent(c -> all.set(0, c));
            return all;
        }
        if (System.getProperty("os.name").startsWith("Windows")) {
            // O Java nao le os argumentos de outro processo no Windows.
            var p = new ProcessBuilder("powershell.exe", "-NoProfile", "-NonInteractive", "-Command",
                "[Console]::OutputEncoding=[Text.Encoding]::UTF8;(Get-CimInstance Win32_Process -Filter 'ProcessId=" + pid + "').CommandLine").redirectError(ProcessBuilder.Redirect.DISCARD).start();
            p.getOutputStream().close();
            String text = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8).strip();
            if (text.isEmpty()) return null;
            var all = split(text);
            game.info().command().ifPresent(c -> all.set(0, c));
            return all;
        }
        var i = game.info();
        if (i.command().isEmpty() || i.arguments().isEmpty()) return null;
        var all = new ArrayList<>(List.of(i.command().get())); all.addAll(List.of(i.arguments().get()));
        return all;
    }

    /** Separa um comando do Windows pelas regras do proprio Windows: barra so vale como escape antes de aspas. */
    static List<String> split(String s) {
        var out = new ArrayList<String>();
        var now = new StringBuilder();
        boolean in = false, any = false;
        for (int i = 0; i < s.length(); ) {
            char c = s.charAt(i);
            if (c == '\\') {
                int n = 0;
                while (i < s.length() && s.charAt(i) == '\\') { n++; i++; }
                if (i < s.length() && s.charAt(i) == '"') { now.append("\\".repeat(n / 2)); if (n % 2 == 1) { now.append('"'); i++; } }
                else now.append("\\".repeat(n));
                any = true;
            } else if (c == '"') {
                if (in && i + 1 < s.length() && s.charAt(i + 1) == '"') { now.append('"'); i += 2; } else { in = !in; i++; }
                any = true;
            } else if (!in && (c == ' ' || c == '\t')) {
                if (any) { out.add(now.toString()); now.setLength(0); any = false; }
                i++;
            } else { now.append(c); any = true; i++; }
        }
        if (any) out.add(now.toString());
        return out;
    }

    /** O atualizador que o Prism chama antes do jogo deixa este sinal: a volta deu certo. */
    static void opened(Path game) {
        try { if (Files.isDirectory(game.resolve("floodborn"))) Atualizador.write(game.resolve("floodborn/abriu.txt"), Long.toString(System.currentTimeMillis())); } catch (IOException e) { /* e so um sinal */ }
    }

    /** Verdadeiro quando o jogo de fato voltou. */
    boolean open(Path game) {
        var face = Tela.open();
        face.say("Abrindo o jogo de novo...");
        try {
            if (launcher == null) return again(game);
            // O lancador precisa terminar de anotar que o jogo fechou.
            Atualizador.pause(2000);
            for (int k = 0; k < 2; k++) {
                var from = Instant.now().minusMillis(500);
                start(command, null);
                long limit = System.currentTimeMillis() + patience;
                while (System.currentTimeMillis() < limit) { if (signal(game, from)) return true; Atualizador.pause(400); }
            }
            return false;
        } catch (IOException e) { return false; } finally { face.close(); }
    }

    private boolean again(Path game) throws IOException {
        var p = start(command, game);
        // Comando que o lancador nao deixa repetir cai nos primeiros segundos.
        try { return !p.waitFor(Math.min(patience, 15_000), TimeUnit.MILLISECONDS); } catch (InterruptedException e) { return p.isAlive(); }
    }

    private static Process start(List<String> command, Path at) throws IOException {
        var b = new ProcessBuilder(command).redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD);
        b.environment().keySet().removeIf(k -> k.startsWith("INST_"));
        if (at != null) b.directory(at.toFile());
        var p = b.start();
        p.getOutputStream().close();
        return p;
    }

    /** O sinal do atualizador, ou um Java novo filho do lancador (instancia sem o comando de antes de abrir). */
    private boolean signal(Path game, Instant from) {
        try { String t = Atualizador.line(game.resolve("floodborn/abriu.txt")); if (!t.isEmpty() && Long.parseLong(t) >= from.toEpochMilli()) return true; } catch (IOException | NumberFormatException e) { /* ainda nao */ }
        return ProcessHandle.allProcesses().anyMatch(p -> p.info().startInstant().filter(i -> i.isAfter(from)).isPresent()
            && p.info().command().filter(c -> c.matches("(?i).*[/\\\\]javaw?(\\.exe)?")).isPresent()
            && p.parent().flatMap(q -> q.info().command()).filter(c -> Optional.of(c).equals(Optional.ofNullable(launcher))).isPresent());
    }
}
