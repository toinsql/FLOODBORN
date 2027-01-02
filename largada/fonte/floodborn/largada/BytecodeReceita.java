package floodborn.largada;

/** O Mixin procura o nome de cada instrucao percorrendo todos os campos do ASM por reflexao. Aqui cada nome e procurado uma vez. */
final class BytecodeReceita {
    private static String[] largada$nomes;

    private static String getOpcodeName(int op, String de, int min) {
        if (op < 0 || op > 255 || min != 1 || !"UNINITIALIZED_THIS".equals(de)) return getOpcodeName$antes(op, de, min);
        var n = largada$nomes;
        if (n == null) largada$nomes = n = new String[256];
        var s = n[op];
        if (s == null) n[op] = s = getOpcodeName$antes(op, de, min);
        return s;
    }

    private static String getOpcodeName$antes(int op, String de, int min) { throw new AssertionError(); }
}
