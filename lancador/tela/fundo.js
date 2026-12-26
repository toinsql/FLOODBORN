// O mesmo menu do jogo, no launcher: o shader e o do mod (tpirateswg:menu), levado para o WebGL. Mar e ceu foram fotografados dentro do jogo e os
// navios sao os do porto, desenhados pelo proprio jogo em transparencia. Aqui eles balancam por conta do shader.
const VERTICE = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
const FRAGMENTO = `#version 300 es
precision highp float;
uniform sampler2D Sampler0, Sampler1, Sampler2, Sampler3;
uniform vec2 Size, Look, Hour, Place; uniform vec3 Fade, Rock; uniform float Time;
out vec4 fragColor;
const float SEA = 0.396; const vec2 SUN = vec2(0.488, 0.44); const vec3 WARM = vec3(1.0, 0.72, 0.42);
const vec2 SHEET = vec2(1280.0 / 1080.0, 1.0); const float ROW = 1.0 - 860.0 / 1080.0;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec2 swell(vec2 w, float t) { float a = noise(w + vec2(t * 0.5, t)) + 0.5 * noise(w * 2.1 + vec2(-t * 0.9, t * 1.4)); float b = noise(w * 1.3 + vec2(7.0 - t * 0.6, t * 0.8)) + 0.5 * noise(w * 2.7 + vec2(t, 3.0 + t * 1.2)); return vec2(a, b) / 1.5 - 0.5; }
vec3 plate(vec2 uv) { vec2 at = vec2(clamp(uv.x, 0.001, 0.999), clamp(1.0 - uv.y, 0.001, 0.999)); vec3 c = textureLod(Sampler0, at, 0.0).rgb; return Hour.y > 0.001 ? mix(c, textureLod(Sampler2, at, 0.0).rgb, Hour.y) : c; }
vec3 hour(vec3 night, vec3 dusk) { return mix(night, dusk, clamp(Hour.x + Hour.y, 0.0, 1.0)); }
vec2 turn(vec2 q, float a) { float c = cos(a), s = sin(a); return vec2(c * q.x - s * q.y, s * q.x + c * q.y); }
vec2 leaf(vec2 q) { return q / (SHEET * 1.02 * Place.y) + vec2(0.5, ROW); }
bool off(vec2 uv) { return Fade.z < 0.01 || uv.x < 0.002 || uv.x > 0.998 || uv.y < 0.002 || uv.y > 0.998; }
vec4 ship(vec2 q) { vec2 uv = leaf(turn(q - vec2(0.0, Rock.y), Rock.x)); return off(uv) ? vec4(0.0) : textureLod(Sampler1, uv, 0.0); }
vec4 mirror(vec2 q) { vec2 uv = leaf(turn(q + vec2(0.0, Rock.y), -Rock.x)); return off(uv) ? vec4(0.0) : textureLod(Sampler3, uv, 0.0) * smoothstep(0.0, 0.10, uv.y); }
void main() {
    float wide = Size.x / Size.y, ratio = 16.0 / 9.0; vec2 p = gl_FragCoord.xy / Size.y;
    float fit = max(wide / ratio, 1.0) * 1.035;
    vec2 uv = (p - vec2(wide * 0.5, 0.5) - Look * vec2(0.006, -0.004)) / (vec2(ratio, 1.0) * fit) + 0.5;
    float down = SEA - uv.y;
    vec2 foot = vec2(wide * Place.x + Look.x * 0.012, 0.0);
    foot.y = (SEA - 0.5 - 0.135) * fit + 0.5 + 0.0035 * sin(Time * 0.9);
    vec3 c; vec2 tilt = vec2(0.0);
    if (down <= 0.0) {
        float move = smoothstep(0.05, 0.30, -down) * 0.034, t = Time / 46.0, a = fract(t), b = fract(t + 0.5);
        c = mix(plate(uv + vec2((a - 0.5) * move, 0.0)), plate(uv + vec2((b - 0.5) * move, 0.0)), abs(a * 2.0 - 1.0));
    } else {
        float far = 0.10 / (down + 0.012); vec2 w = vec2((uv.x - 0.5) * far * 16.0, far * 9.0);
        tilt = swell(w, Time * 0.55); float amp = 0.006 + down * 0.060;
        float t = Time * 0.16, a = fract(t), b = fract(t + 0.5);
        vec2 way = vec2(tilt.x * 0.9, tilt.y * 0.55) * amp, run = vec2(0.0, -0.030 * down);
        vec3 one = plate(vec2(uv.x, min(uv.y, SEA - 0.002)) + way + run * (a - 0.5) * 6.0 * step(0.03, down));
        vec3 two = plate(vec2(uv.x, min(uv.y, SEA - 0.002)) + way * vec2(-1.0, 1.0) + run * (b - 0.5) * 6.0 * step(0.03, down));
        c = mix(one, two, abs(a * 2.0 - 1.0));
        float path = exp(-abs(uv.x - SUN.x + tilt.x * 0.03) / (0.030 + down * 0.30));
        float spark = smoothstep(0.17, 0.34, tilt.y + 0.10 * hash(floor(gl_FragCoord.xy / 2.0) + floor(Time * 7.0)));
        c += hour(vec3(0.30, 0.36, 0.50), WARM) * path * spark * 0.22 * smoothstep(0.0, 0.03, down);
        vec2 e = (p - foot) / Place.y; float z = 1.3 * 0.135 / max(0.135 - e.y, 0.02);
        vec2 at = vec2(e.x * z / 1.183, 1.3 - z), bow = vec2(-0.309, -0.951);
        float back = -dot(at, bow) - 0.36, side = abs(at.x * bow.y - at.y * bow.x);
        if (Fade.z > 0.01 && back > 0.0) {
            float arm = 0.075 + back * 0.30, lace = noise(vec2(side * 34.0, back * 13.0 - Time * 1.5)) * 0.6 + noise(vec2(side * 80.0 + 9.0, back * 31.0 - Time * 2.6)) * 0.4;
            float edge = exp(-abs(side - arm) / (0.016 + back * 0.045)), churn = smoothstep(arm, 0.0, side) * exp(-back * 2.6);
            float wake = (edge * 0.8 * exp(-back * 1.5) + churn) * smoothstep(0.30, 0.72, lace) * smoothstep(0.0, 0.05, back);
            c = mix(c, hour(vec3(0.42, 0.50, 0.66), vec3(0.96, 0.84, 0.76)), clamp(wake, 0.0, 1.0) * 0.72 * Fade.z);
        }
        vec2 q = p - foot; float loose = clamp(-q.y * 2.2 + 0.10, 0.0, 1.0);
        vec4 echo = mirror(q + tilt * vec2(0.075, 0.055) * loose);
        c = mix(c, echo.rgb * hour(vec3(0.10, 0.13, 0.20), vec3(0.34, 0.31, 0.36)), echo.a * 0.70 * (1.0 - 0.55 * loose) * Fade.z);
    }
    vec2 q = p - foot; vec4 s = ship(q);
    if (down > 0.0) {
        float lap = 0.5 + 0.5 * noise(vec2(p.x * 60.0, Time * 1.6));
        float touch = smoothstep(0.42, 0.85, lap) * ship(q + vec2(0.0, 0.003 + 0.009 * lap)).a * mirror(q - vec2(0.0, 0.004)).a * (1.0 - s.a);
        float splash = s.a * (1.0 - ship(q - vec2(0.0, 0.007 * lap)).a) * mirror(q - vec2(0.0, 0.010)).a;
        c = mix(c, hour(vec3(0.40, 0.46, 0.60), vec3(0.93, 0.84, 0.78)), clamp(touch * 0.55, 0.0, 1.0) * Fade.z);
        s.a *= 1.0 - 0.6 * splash;
    }
    vec2 to = normalize(vec2(-0.8, 0.35));
    float rim = s.a * (1.0 - ship(q + to * 0.0045).a) + 0.5 * s.a * (1.0 - ship(q + to * 0.010).a);
    vec3 lit = s.rgb * mix(hour(vec3(0.42, 0.50, 0.72), vec3(0.78, 0.62, 0.62)), hour(vec3(0.62, 0.72, 0.98), vec3(1.18, 0.94, 0.78)), 0.35 + 0.65 * smoothstep(-0.10, 0.70, q.y)) + hour(vec3(0.20, 0.26, 0.40), WARM) * rim * 0.42;
    c = mix(c, lit, s.a * Fade.z);
    vec2 v = gl_FragCoord.xy / Size;
    c *= mix(1.0, 0.34, Fade.y * smoothstep(0.55, 0.0, v.x));
    c *= 1.0 - 0.38 * pow(length((v - 0.5) * vec2(1.05, 1.2)) * 1.25, 2.6);
    c += (hash(gl_FragCoord.xy * 0.173) - 0.5) * 0.008;
    fragColor = vec4(max(c, 0.0) * Fade.x, 1.0);
}`;
const NAVIOS = ['galeao', 'galera', 'nau'], CENAS = ['aurora', 'frota', 'proa'];
const calma = matchMedia('(prefers-reduced-motion: reduce)');

const abrirImagem = async n => { const i = new Image(); i.src = `arte/${n}.webp`; await i.decode(); return i; };

export class Fundo {
    constructor(tela, video) {
        this.tela = tela; this.video = video; this.modo = ''; this.olhar = [0, 0]; this.rumo = [0, 0]; this.nasceu = performance.now(); this.ultimo = 0; this.luz = 0; this.barco = 0; this.hora = null; this.cena = Math.floor(Math.random() * CENAS.length);
        addEventListener('mousemove', e => { this.rumo = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; });
        video.addEventListener('timeupdate', () => { if (this.troca && performance.now() > this.troca) this.passar(); });
        // A placa de video pode largar o desenho no meio (driver que reinicia, memoria cheia). Fica a foto do mar, que esta sempre atras, ate ela voltar.
        let quedas = 0;
        const parar = e => { console.error('fundo', e); this.gl = null; tela.classList.add('parado'); };
        const ligar = () => this.montar().then(() => tela.classList.remove('parado')).catch(parar);
        tela.addEventListener('webglcontextlost', e => { if (++quedas < 4) e.preventDefault(); parar('a placa de video parou'); });
        tela.addEventListener('webglcontextrestored', ligar);
        this.pronto = ligar();
        const anda = agora => { requestAnimationFrame(anda); if (agora - this.ultimo < 31) return; this.ultimo = agora; this.pintar(agora); };
        requestAnimationFrame(anda);
    }
    async montar() {
        const gl = this.tela.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
        if (!gl || gl.isContextLost()) throw new Error('sem WebGL');
        const fazer = (tipo, texto) => { const s = gl.createShader(tipo); gl.shaderSource(s, texto); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
        const pr = gl.createProgram(); gl.attachShader(pr, fazer(gl.VERTEX_SHADER, VERTICE)); gl.attachShader(pr, fazer(gl.FRAGMENT_SHADER, FRAGMENTO)); gl.linkProgram(pr);
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
        gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const at = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
        const u = {}; for (const n of ['Size', 'Look', 'Hour', 'Place', 'Fade', 'Rock', 'Time', 'Sampler0', 'Sampler1', 'Sampler2', 'Sampler3']) u[n] = gl.getUniformLocation(pr, n);
        const navio = NAVIOS[Math.floor(Math.random() * NAVIOS.length)];
        const [noite, tarde, casco, eco] = await Promise.all(['mar-noite', 'mar-tarde', 'navio-' + navio, 'eco-' + navio].map(abrirImagem));
        [[0, noite, false], [2, tarde, false], [1, casco, true], [3, eco, true]].forEach(([k, img, vira]) => {
            gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, vira);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
            for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, q, v);
            gl.uniform1i(u['Sampler' + k], k);
        });
        if (gl.isContextLost()) throw new Error('a placa de video parou');
        this.gl = gl; this.u = u; this.luz = 0;
    }
    /** hora (segue o relogio, como no jogo), tarde, noite ou cenas. Durante a instalacao passam as cenas. */
    mostrar(modo) {
        if (modo === this.modo) return;
        this.modo = modo;
        const cenas = modo === 'cenas'; this.video.classList.toggle('some', !cenas);
        if (cenas) this.passar(); else { this.troca = 0; setTimeout(() => { if (this.modo !== 'cenas') { this.video.pause(); } }, 900); }
    }
    passar() {
        this.cena = (this.cena + 1) % CENAS.length; this.troca = performance.now() + 16000;
        this.video.classList.add('some');
        setTimeout(() => { if (this.modo !== 'cenas') return; this.video.src = `arte/cena-${CENAS[this.cena]}.webm`; this.video.play().catch(() => {}); this.video.oncanplay = () => { if (this.modo === 'cenas') this.video.classList.remove('some'); }; }, this.video.src ? 700 : 0);
    }
    pintar(agora) {
        const gl = this.gl; if (!gl || document.hidden) return;
        if (this.modo === 'cenas' && this.luz > .99 && !this.video.classList.contains('some') && !this.video.paused && agora > this.troca - 14500) return; // o video ja cobre tudo
        // Meio caminho entre nitidez e folga para notebook fraco.
        const k = Math.min(1, 1280 / this.tela.clientWidth) * Math.min(devicePixelRatio, 1.25), w = Math.round(this.tela.clientWidth * k), h = Math.round(this.tela.clientHeight * k);
        if (!w || !h) return;
        if (this.tela.width !== w || this.tela.height !== h) { this.tela.width = w; this.tela.height = h; }
        const t = calma.matches ? 12 : (agora - this.nasceu) / 1000 + 12, u = this.u, rel = new Date().getHours();
        const quer = this.modo === 'tarde' ? 1 : this.modo === 'noite' ? 0 : rel >= 5 && rel < 20 ? 1 : 0;
        document.body.classList.toggle('noite', !quer); this.hora = this.hora == null ? quer : this.hora + (quer - this.hora) * .06;
        for (const i of [0, 1]) this.olhar[i] += ((calma.matches ? 0 : this.rumo[i]) - this.olhar[i]) * .05;
        this.luz += (1 - this.luz) * .06;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(u.Size, w, h); gl.uniform1f(u.Time, t % 3600); gl.uniform2f(u.Look, ...this.olhar); gl.uniform2f(u.Hour, 0, this.hora);
        gl.uniform2f(u.Place, .73, .92); gl.uniform3f(u.Fade, this.luz, .25, 1);
        gl.uniform3f(u.Rock, .012 * Math.sin(t * .53 + .6) + .006 * Math.sin(t * .74 - 1.1), .0035 * Math.sin(t * .74), 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
}
