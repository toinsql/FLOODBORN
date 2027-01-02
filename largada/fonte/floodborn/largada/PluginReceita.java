package floodborn.largada;

import cpw.mods.modlauncher.serviceapi.ILaunchPluginService;
import java.util.EnumSet;
import java.util.Set;
import org.objectweb.asm.Type;

/**
 * As linhas que o tpirateswg usa para adiantar classes nao podem esperar pela trava dos remendos: quem a segura pode estar esperando justo a classe que
 * elas estao abrindo, e o jogo pararia para sempre. Elas dizem antes quais classes nenhum remendo toca. Essas passam direto, com o mesmo resultado que
 * teriam; qualquer outra e largada na hora e fica para quem a pedir de verdade. Para todas as outras linhas nada muda.
 */
final class PluginReceita {
    public static volatile Set<String> largada$livres;

    public EnumSet<ILaunchPluginService.Phase> handlesClass(Type classe, boolean vazia, String motivo) {
        var livres = largada$livres;
        if (livres != null && Thread.currentThread().getName().startsWith("FLOODBORN abertura")) {
            if (!vazia && livres.contains(classe.getClassName())) return EnumSet.noneOf(ILaunchPluginService.Phase.class);
            throw new LinkageError("fica para depois");
        }
        return handlesClass$antes(classe, vazia, motivo);
    }

    private EnumSet<ILaunchPluginService.Phase> handlesClass$antes(Type classe, boolean vazia, String motivo) { throw new AssertionError(); }
}
