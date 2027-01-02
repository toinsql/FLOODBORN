// No pacote do carregador so para compilar com as pecas internas dele; no arquivo final ela fica junto das outras receitas.
package cpw.mods.modlauncher;

import cpw.mods.modlauncher.serviceapi.ILaunchPluginService;
import java.util.Set;
import org.objectweb.asm.ClassReader;

/**
 * As linhas que o tpirateswg usa para adiantar classes nunca podem esperar por nada enquanto seguram uma classe: quem elas esperam pode estar pedindo
 * justo essa classe, e o jogo pararia para sempre. Por isso elas so abrem classe que nenhum remendo nem coremod toca, sem passar pela trava do Mixin, e
 * so depois que a classe mae e as interfaces ja estao abertas. O que nao serve e largado na hora e fica para quem pedir de verdade. O resultado e o mesmo
 * da abertura normal. Para todas as outras linhas nada muda.
 */
final class TransformaReceita {
    /** Classes que nenhum remendo toca, com ponto. Nulo enquanto ninguem adianta nada. */
    public static volatile Set<String> largada$livres;
    /** Classes que com certeza ja estao abertas, com barra. Aceita escrita de varias linhas. */
    public static volatile Set<String> largada$abertas;
    private volatile TransformaReceita largada$sem;

    private TransformStore transformers;
    private LaunchPluginHandler pluginHandler;
    private TransformingClassLoader transformingClassLoader;
    private TransformerAuditTrail auditTrail;

    byte[] transform(byte[] classe, String nome, String motivo) {
        var livres = largada$livres;
        if (livres == null || !Thread.currentThread().getName().startsWith("FLOODBORN abertura")) return transform$antes(classe, nome, motivo);
        if (classe.length == 0 || !"classloading".equals(motivo) || !livres.contains(nome) || transformers.needsTransforming(nome.replace('.', '/'))) throw new LinkageError("fica para depois");
        var c = new ClassReader(classe); var faltam = new StringBuilder();
        if (c.getSuperName() != null) largada$falta(faltam, c.getSuperName());
        for (var i : c.getInterfaces()) largada$falta(faltam, i);
        if (!faltam.isEmpty()) throw new LinkageError("FLOODBORN falta" + faltam);
        try { return largada$semMixin().transform$antes(classe, nome, motivo); } catch (ReflectiveOperationException e) { throw new LinkageError("fica para depois", e); }
    }

    private static void largada$falta(StringBuilder faltam, String nome) { if (!nome.startsWith("java/") && !largada$abertas.contains(nome)) faltam.append(' ').append(nome); }

    /** Um igual a este, com todos os outros ajudantes do carregador menos o Mixin. */
    private TransformaReceita largada$semMixin() throws ReflectiveOperationException {
        var s = largada$sem;
        if (s != null) return s;
        var campo = LaunchPluginHandler.class.getDeclaredField("plugins"); campo.setAccessible(true);
        var resto = new java.util.HashMap<String, ILaunchPluginService>((java.util.Map<String, ILaunchPluginService>) campo.get(pluginHandler)); resto.remove("mixin");
        var poucos = new LaunchPluginHandler(java.util.stream.Stream.empty()); ((java.util.Map<String, ILaunchPluginService>) campo.get(poucos)).putAll(resto);
        return largada$sem = new TransformaReceita(transformers, poucos, transformingClassLoader, auditTrail);
    }

    TransformaReceita(TransformStore t, LaunchPluginHandler p, TransformingClassLoader l, TransformerAuditTrail a) {}

    private byte[] transform$antes(byte[] classe, String nome, String motivo) { throw new AssertionError(); }
}
