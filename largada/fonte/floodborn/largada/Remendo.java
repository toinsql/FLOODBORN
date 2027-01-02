package floodborn.largada;

import java.util.HashMap;
import org.objectweb.asm.ClassReader;
import org.objectweb.asm.ClassWriter;
import org.objectweb.asm.commons.ClassRemapper;
import org.objectweb.asm.commons.SimpleRemapper;
import org.objectweb.asm.tree.ClassNode;
import org.objectweb.asm.tree.MethodNode;

/** Passa os campos e os metodos de uma receita para outra classe. O metodo trocado continua la, com "$antes" no nome. */
final class Remendo {
    private Remendo() {}

    static byte[] faz(byte[] velha, byte[] molde) {
        var alvo = new ClassNode(); new ClassReader(velha).accept(alvo, 0);
        var bruta = new ClassReader(molde); var receita = new ClassNode();
        bruta.accept(new ClassRemapper(receita, new SimpleRemapper(bruta.getClassName(), alvo.name)), 0);
        var tem = new HashMap<String, MethodNode>();
        for (var m : alvo.methods) tem.put(m.name + m.desc, m);
        for (var c : receita.fields) if (alvo.fields.stream().noneMatch(x -> x.name.equals(c.name))) alvo.fields.add(c);
        for (var m : receita.methods) {
            // Os "$antes" e o construtor da receita so existem para ela compilar.
            if (m.name.startsWith("<") || m.name.endsWith("$antes")) continue;
            var v = tem.get(m.name + m.desc);
            if (v != null) { m.access = v.access; m.signature = v.signature; v.name += "$antes"; v.access = v.access & ~7 | 2; }
            alvo.methods.add(m);
        }
        var w = new ClassWriter(0); alvo.accept(w);
        return w.toByteArray();
    }
}
