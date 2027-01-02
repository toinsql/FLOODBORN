package floodborn.largada;

import java.util.Map;

/**
 * O barramento de eventos copiava o mapa inteiro depois de cada evento novo, so para a consulta seguinte. Com milhares de eventos na abertura, a copia
 * virava a maior parte do trabalho. Aqui a copia so volta quando ja houve consultas que a paguem; ate la a consulta olha o mapa de verdade, com a trava.
 */
final class LockHelperReceita<K, V> {
    private Map<K, V> backingMap;
    private volatile Map<K, V> readOnlyView;
    private Object lock;
    private int largada$consultas;

    Map<K, V> getReadMap() { return getReadMap$antes(); }

    public V get(K k) {
        var m = readOnlyView;
        if (m != null) return m.get(k);
        synchronized (lock) {
            if (largada$copia()) return getReadMap$antes().get(k);
            return backingMap.get(k);
        }
    }

    public boolean containsKey(K k) {
        var m = readOnlyView;
        if (m != null) return m.containsKey(k);
        synchronized (lock) {
            if (largada$copia()) return getReadMap$antes().containsKey(k);
            return backingMap.containsKey(k);
        }
    }

    private boolean largada$copia() {
        if (++largada$consultas <= backingMap.size()) return false;
        largada$consultas = 0;
        return true;
    }

    private Map<K, V> getReadMap$antes() { throw new AssertionError(); }
}
