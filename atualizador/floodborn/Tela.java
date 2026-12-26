package floodborn;

/**
 * Porta de entrada para tudo que aparece na tela. So encostar em Janela ja carrega a parte grafica do Java, que pode faltar ou quebrar (Java so de
 * servidor, bibliotecas trocadas no Linux). Sem ela o atualizador fala pelo console e o jogo abre do mesmo jeito.
 */
final class Tela {
    private Tela() {}

    static Atualizador.Face open() {
        try { if (!Boolean.getBoolean("floodborn.quieto")) return Janela.open(); } catch (Exception | Error e) { System.err.println("Sem janela: " + e); }
        return new Atualizador.Face() {
            private long next;
            @Override public void say(String t) { System.out.println(t); }
            @Override public synchronized void progress(long d, long t) { if (t > 0 && d * 10 / t >= next) { next = d * 10 / t + 1; System.out.println(d * 100 / t + "%"); } }
        };
    }

    static void fail(String s) { box(s, true); }
    static void tell(String s) { box(s, false); }
    private static void box(String s, boolean bad) {
        System.out.println(s);
        try { if (!Boolean.getBoolean("floodborn.quieto")) Janela.box(s, bad); } catch (Exception | Error e) { /* o console ja disse */ }
    }
}
