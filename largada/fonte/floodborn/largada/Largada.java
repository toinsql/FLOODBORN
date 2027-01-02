package floodborn.largada;

import cpw.mods.modlauncher.api.IEnvironment;
import cpw.mods.modlauncher.api.ITransformationService;
import cpw.mods.modlauncher.api.ITransformer;
import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;
import java.security.MessageDigest;
import java.security.ProtectionDomain;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Tira da abertura do jogo contas que o carregador repete milhares de vezes, antes de as classes dele serem usadas.
 * O resultado de cada uma e o mesmo de antes; so deixa de ser refeito. Classe de versao diferente da conferida aqui fica como veio.
 */
public final class Largada implements ITransformationService {
    /** Classe, assinatura do arquivo original e a receita com os metodos novos. */
    private static final List<String[]> TROCAS = List.of(
        new String[]{"org/spongepowered/asm/util/Bytecode", "@BYTECODE@", "BytecodeReceita"},
        new String[]{"org/spongepowered/asm/mixin/transformer/MixinConfig", "@MIXINCONFIG@", "MixinConfigReceita"},
        new String[]{"org/spongepowered/asm/launch/MixinLaunchPluginLegacy", "@PLUGIN@", "PluginReceita"},
        new String[]{"net/neoforged/bus/LockHelper", "@LOCKHELPER@", "LockHelperReceita"});

    static { if (!Boolean.getBoolean("floodborn.semLargada")) for (var t : TROCAS) troca(t[0], t[1], t[2]); }

    private static void troca(String nome, String soma, String receita) {
        try {
            var casa = ITransformationService.class.getClassLoader();
            var f = sun.misc.Unsafe.class.getDeclaredField("theUnsafe"); f.setAccessible(true);
            var u = (sun.misc.Unsafe) f.get(null); var l = MethodHandles.Lookup.class.getDeclaredField("IMPL_LOOKUP");
            var tudo = (MethodHandles.Lookup) u.getObject(u.staticFieldBase(l), u.staticFieldOffset(l));
            MethodHandle ja = tudo.findVirtual(ClassLoader.class, "findLoadedClass", MethodType.methodType(Class.class, String.class));
            if ((Class<?>) ja.invoke(casa, nome.replace('/', '.')) != null) { diz(nome + " ja estava aberta, fica como veio"); return; }
            byte[] velha, molde;
            try (var in = casa.getResourceAsStream(nome + ".class")) { velha = in.readAllBytes(); }
            try (var in = Largada.class.getResourceAsStream(receita + ".class")) { molde = in.readAllBytes(); }
            if (!HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(velha)).equals(soma)) { diz(nome + " e de outra versao, fica como veio"); return; }
            var nova = Remendo.faz(velha, molde);
            // O dono da classe e o mesmo de qualquer outra do mesmo arquivo.
            MethodHandle define = tudo.findVirtual(ClassLoader.class, "defineClass", MethodType.methodType(Class.class, String.class, byte[].class, int.class, int.class, ProtectionDomain.class));
            var c = (Class<?>) define.invoke(casa, nome.replace('/', '.'), nova, 0, nova.length, (ProtectionDomain) null);
            diz(nome + " mais leve, em " + c.getModule().getName());
        } catch (Throwable e) { diz(nome + " fica como veio: " + e); }
    }

    private static void diz(String s) { System.out.println("[FLOODBORN largada] " + s); }

    @Override public String name() { return "floodborn_largada"; }
    @Override public void initialize(IEnvironment e) {}
    @Override public void onLoad(IEnvironment e, Set<String> outros) {}
    @Override public List<? extends ITransformer<?>> transformers() { return List.of(); }
}
