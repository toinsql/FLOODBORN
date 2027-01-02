package floodborn.largada;

/** Cada classe do jogo e comparada com o pacote de cada lista de remendos, centenas por classe. Duas letras do fim do pacote ja descartam quase todas. */
final class MixinConfigReceita {
    private String mixinPackage;

    public boolean packageMatch(String classe) {
        var p = mixinPackage;
        if (p == null) return false;
        int n = p.length();
        if (n == 0 || classe.length() < n || classe.charAt(n - 1) != p.charAt(n - 1)) return false;
        return (n < 2 || classe.charAt(n - 2) == p.charAt(n - 2)) && classe.startsWith(p);
    }
}
