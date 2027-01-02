import { Fundo } from './fundo.js';
import { cara, corpo, ler, Vitrine } from './boneco.js';

const $ = s => document.querySelector(s);
/** h('button.verde', { onclick }, 'Jogar'): texto entra sempre como texto, nunca como HTML. */
function h(q, a = {}, ...filhos) {
    const [tag, ...cl] = q.split('.'), e = document.createElement(tag || 'div'); if (cl.length) e.className = cl.join(' ');
    if (typeof a !== 'object' || a instanceof Node || Array.isArray(a)) { filhos.unshift(a); a = {}; }
    for (const [k, v] of Object.entries(a || {})) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && typeof v !== 'string') e[k] = v; else if (v != null && v !== false) e.setAttribute(k, v);
    e.append(...filhos.flat(9).filter(f => f != null && f !== false)); return e;
}
const DESENHOS = {
    diario: 'M4 3h14v2h2v16H6v-2H4zM8 7v2h8V7zm0 4v2h8v-2zm0 4v2h5v-2z', ajustes: 'M10 2h4v3h2v1h2V4h2v2h2v2h-2v2h1v4h-1v2h2v2h-2v2h-2v-2h-2v1h-2v3h-4v-3H8v-1H6v2H4v-2H2v-2h2v-2H3v-4h1V8H2V6h2V4h2v2h2V5h2zm0 7v6h4V9z',
    pasta: 'M2 4h8v2h12v14H2zm2 6v8h16v-8z', nota: 'M8 3h12v13h-1v1h-5v-5h4V7h-8v10H9v1H4v-5h4z', microsoft: 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z', nome: 'M8 3h8v8H8zM4 13h16v8H4z',
};
function icone(n) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', DESENHOS[n]); p.setAttribute('fill', 'currentColor'); p.setAttribute('fill-rule', 'evenodd'); s.append(p); return s; }

const FRASES = ['Também afunda!', 'Mais de 200 mods!', 'Cuidado com o Zenith!', 'Homem ao mar!', 'Rum não incluso!', 'Agora com launcher!', 'Içar velas!', '100% feito de blocos!', 'O mapa mente!', 'Terra à vista!', 'Sem escorbuto!', 'Sabe nadar?', 'Prancha limpa!', 'Dividam o ouro!', 'Quem roubou meu barco?', 'O kraken manda oi!', 'Notebook fraco navega!', 'Feito no Brasil!', 'Creeper? Aqui não!', 'Leve um balde!'];
const DICAS = ['A primeira viagem é a mais longa: depois, só chega o que mudar.', 'No jogo, Opções, botão Desempenho, deixa tudo leve para notebook.', 'A skin escolhida aqui aparece para todos no servidor.', 'Jogue com o carregador na tomada: o notebook rende bem mais.', 'Deu novidade com o jogo aberto? Ele fecha, troca e volta sozinho.', 'Quer outro nome? Crie outro pirata no menu da conta.'];
const TIPO = { microsoft: 'Conta Microsoft', prism: 'Conta do Prism', oficial: 'Conta do Minecraft', offline: 'Pirata offline' };
const mb = n => (n / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 0 });

let e, pagina = 'jogar', forcaEmbarque = false, dica = 0, frase = FRASES[Math.floor(Math.random() * FRASES.length)], vitrine;
const fundo = new Fundo($('#mar'), $('#cena'));

async function pedir(nome, ...a) { const r = await navio.pedir(nome, ...a); if (r.erro) throw Object.assign(new Error(r.erro), { tipo: r.tipo }); return r.certo; }
/** Pedido com aviso na tela quando nao da certo. */
const fazer = (nome, ...a) => pedir(nome, ...a).catch(x => { if (x.tipo !== 'cancelado') avisar(x.tipo === 'rede' ? 'Sem vento' : 'Não deu', x.message, true); });

let avisoAtual;
function avisar(titulo, texto, ruim, botao) { avisoAtual?.remove(); const a = avisoAtual = h('div.aviso' + (ruim ? '.ruim' : ''), { role: ruim ? 'alert' : 'status' }, h('div', h('b', titulo), texto), botao); document.body.append(a); if (!botao) setTimeout(() => a.remove(), 7000); }

const conta = () => e.contas.find(c => c.id === e.atual);
const embarcando = () => !e.contas.length || forcaEmbarque;
const rosto = (url, q = 'canvas.cara') => cara(h(q), url);

// ---- Lado --------------------------------------------------------------------------------------------------------------
function lado() {
    const c = conta(), item = (id, nome, sub, fig) => h('button.item', { 'aria-current': !embarcando() && (id === pagina || id === 'jogar' && pagina === 'skins') ? 'page' : null, disabled: embarcando(), onclick: () => ir(id) }, fig, h('span', nome, sub && h('small', sub)));
    $('#lado').replaceChildren(...[
        c ? h('button.conta', { onclick: menuContas, 'aria-haspopup': 'true' }, rosto(c.pele), h('div', h('b', c.nome), h('small', TIPO[c.tipo])), h('i.seta')) : h('div.conta', h('div', h('b', 'Quem vem lá?'), h('small', 'Ninguém a bordo ainda'))),
        item('jogar', 'FLOODBORN', 'A Nova Era dos Piratas', h('img', { src: 'arte/icone-32.png', srcset: 'arte/icone-32.png 1x, arte/icone.png 2x', alt: '' })),
        item('diario', 'Diário de bordo', null, icone('diario')), h('div.resto'),
        e.atualizacao && h('button.cinza', { style: 'margin:0 14px 10px', onclick: () => fazer('reiniciar') }, 'Atualizar o launcher'),
        item('ajustes', 'Ajustes', null, icone('ajustes')), h('div.versao', 'Launcher ' + e.versao)].filter(Boolean));
}
function menuContas() {
    if ($('.lista-contas')) return fechaMenu();
    const m = h('div.lista-contas', e.contas.map(c => h('div.par', h('button.conta', { 'aria-current': String(c.id === e.atual), onclick: () => { fechaMenu(); fazer('escolher', c.id); } }, rosto(c.pele), h('div', h('b', c.nome), h('small', TIPO[c.tipo]))), h('button.icone', { title: 'Tirar ' + c.nome + ' do launcher', 'aria-label': 'Tirar ' + c.nome, onclick: () => { fechaMenu(); tirarConta(c); } }, '✕'))),
        h('div.rodape', h('button', { onclick: () => { fechaMenu(); novoPirata(); } }, 'Criar pirata offline'), h('button', { onclick: () => { fechaMenu(); forcaEmbarque = true; tudo(); } }, 'Entrar com outra conta')));
    document.body.append(m); m.querySelector('button').focus(); setTimeout(() => addEventListener('pointerdown', fora), 0);
}
const fora = v => { if (!v.target.closest('.lista-contas, #lado > .conta')) fechaMenu(); };
function fechaMenu() { $('.lista-contas')?.remove(); removeEventListener('pointerdown', fora); }
addEventListener('keydown', v => { if (v.key === 'Escape') { fechaMenu(); if (forcaEmbarque && e.contas.length) { forcaEmbarque = false; tudo(); } } });

function janela(...filhos) { const d = h('dialog', ...filhos); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); return d; }
function tirarConta(c) {
    const d = janela(h('h2', 'Tirar ' + c.nome + '?'), h('p', c.tipo === 'offline' ? 'O pirata sai da lista. Mundos e itens continuam guardados, e o mesmo nome volta a usá-los.' : 'O login sai deste launcher. O Prism e o launcher do Minecraft continuam como estão.'),
        h('div.botoes', h('button.cinza', { onclick: () => d.close() }, 'Deixar'), h('button.verde', { onclick: () => { d.close(); fazer('sair', c.id); } }, 'Tirar')));
}
function novoPirata() {
    let veste = 'capitao'; const erro = h('div.erro-campo', { role: 'alert' }), nome = h('input', { type: 'text', maxlength: '16', placeholder: 'Nome do pirata', 'aria-label': 'Nome do pirata', spellcheck: 'false', oninput: () => { erro.textContent = nome.value && !/^\w*$/.test(nome.value) ? 'Só letras sem acento, números e _.' : ''; } });
    const opcoes = [...e.peles.filter(p => p.pronta)].map(p => h('button.peca', { type: 'button', 'aria-pressed': String(p.id === veste), onclick: v => { veste = p.id; opcoes.forEach(o => o.setAttribute('aria-pressed', String(o === v.currentTarget))); } }, corpo(h('canvas'), p.pele, p.fina), h('span', p.nome)));
    const d = janela(h('form', { onsubmit: async v => { v.preventDefault(); try { await pedir('offline', nome.value, veste); d.close(); forcaEmbarque = false; ir('jogar'); } catch (x) { erro.textContent = x.message; nome.focus(); } } },
        h('h2', 'Novo pirata'), h('p', 'Use de 3 a 16 letras sem acento, números ou _. Para voltar ao mesmo personagem, mantenha as maiúsculas e minúsculas.'), nome, erro, h('h3', 'Escolha uma skin ou importe um PNG depois na aba Skins'), h('div.escolhas', opcoes),
        h('div.botoes', h('button.cinza', { type: 'button', onclick: () => d.close() }, 'Voltar'), h('button.verde', 'Criar pirata'))));
    nome.focus();
}

// ---- Paginas ------------------------------------------------------------------------------------------------------------
const letreiro = () => h('div.letreiro', h('img', { src: 'arte/logo.png', alt: 'FLOODBORN, A Nova Era dos Piratas' }), h('div.frase.pixel', { 'aria-hidden': 'true' }, frase));
function bloco(tipo) { const c = h('canvas.selo'); c.width = c.height = 8; const g = c.getContext('2d'); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const k = (x * 7 + y * 13 + x * y) % 5 * 5; g.fillStyle = tipo === 'prism' ? `hsl(${(x + y) * 24} 70% ${48 + k / 2}%)` : y < 2 + (x * 5 % 3 === 0) ? `hsl(98 45% ${36 + k / 2}%)` : `hsl(25 38% ${28 + k / 2}%)`; g.fillRect(x, y, 1, 1); } return c; }

function embarque() {
    const ocupado = e.entrando;
    return h('div.embarque', h('div', letreiro(), h('div.caixa',
        ocupado ? [h('h2', 'Confirmando a conta...'), h('p', 'Se o navegador abriu, termine o login por lá. O launcher continua sozinho.'), h('button.cinza', { onclick: () => fazer('cancelarLogin') }, 'Cancelar')] : [
            h('h2', e.contas.length ? 'Quem vai jogar?' : 'Bem-vindo a bordo'), h('p', 'Crie um pirata offline ou entre com uma conta do Minecraft.'),
            h('button.cartao', { onclick: novoPirata }, icone('nome'), h('span', h('b', 'Criar pirata offline'), h('small', 'Escolha seu nome e sua skin sem fazer login'))),
            e.achadas.map(a => h('button.cartao', { onclick: () => entrar('usarAchada', a.uuid) }, bloco(a.tipo), h('span', h('b', 'Entrar como ' + a.nome), h('small', a.tipo === 'prism' ? 'Achei no Prism Launcher' : 'Achei no launcher do Minecraft')))),
            h('button.cartao', { onclick: () => entrar('microsoft') }, icone('microsoft'), h('span', h('b', 'Entrar com a Microsoft'), h('small', e.cliente ? 'Abre o navegador' : 'Ainda não configurado neste launcher'))),
            h('div', h('button.elo.pequeno', { onclick: () => fazer('procurarPrism') }, 'Meu Prism fica em outra pasta')),
            e.contas.length ? h('div', h('button.elo.pequeno', { onclick: () => { forcaEmbarque = false; tudo(); } }, 'Voltar')) : h('div', h('button.elo.pequeno', { onclick: () => fazer('site', 'comprar') }, 'Não tenho o Minecraft'))])));
}
async function entrar(...a) { const antes = e.atual; await fazer(...a); if (e.contas.length && (e.atual !== antes || a[0] !== 'microsoft')) { forcaEmbarque = false; pagina = 'jogar'; tudo(); } }

function jogarPagina() {
    const i = !e.instalada && e.jogo === 'parado' && e.instancias[0];
    return h('div', letreiro(), i && h('div.caixa', { style: 'max-width:430px;margin:26px 0' }, h('h2', 'Você já jogava pelo Prism'), h('p', `Achei a instância "${i.nome}"${i.mundos ? ` com ${i.mundos} ${i.mundos === 1 ? 'mundo' : 'mundos'}` : ''}. Posso trazer mundos, ajustes e mods, sem baixar tudo de novo. O Prism fica como está.`), h('button.verde', { onclick: () => fazer('trazer', i.pasta) }, 'Trazer do Prism')));
}

function skins() {
    vitrine ??= new Vitrine();
    const c = conta(), peca = (id, nome, url, fina, tira) => h('div.quadro', h('button.peca', { 'aria-pressed': String(c.veste === id), title: nome, onclick: () => fazer('vestir', id) }, corpo(h('canvas'), url, fina), h('span', nome)), tira && h('button.tira', { title: 'Apagar', 'aria-label': 'Apagar ' + nome, onclick: () => fazer('apagarPele', id) }, 'x'));
    const minhas = e.peles.filter(p => !p.pronta), atual = e.peles.find(p => p.id === c.veste), arquivo = h('input', { type: 'file', accept: 'image/png', hidden: true, onchange: () => { importar(arquivo.files); arquivo.value = ''; } });
    const busca = h('input', { type: 'text', maxlength: '16', placeholder: 'Copiar a skin de um jogador', 'aria-label': 'Nome do jogador', spellcheck: 'false' });
    return h('div.skins', h('div.vitrine', vitrine.canvas, h('div.nome', c.nome), h('div.pequeno', atual && !atual.pronta ? h('button.elo.pequeno', { onclick: () => fazer('bracoFino', atual.id, !atual.fina) }, atual.fina ? 'Braço fino (trocar)' : 'Braço largo (trocar)') : c.fina ? 'Braço fino' : 'Braço largo')),
        h('div.rola', h('form.busca', { onsubmit: v => { v.preventDefault(); if (busca.value.trim()) fazer('peleDoJogador', busca.value).then(id => id && avisar('Skin copiada', 'Já está vestida e guardada em Minhas skins.')); } }, busca, h('button.cinza', 'Copiar')),
            h('h3', 'Minhas skins'), h('div.grade', c.daConta && peca('conta', 'Skin da conta', c.daConta.pele, c.daConta.fina), minhas.map(p => peca(p.id, p.nome, p.pele, p.fina, true)), h('button.peca', { onclick: () => arquivo.click() }, h('span.mais', '+'), h('span', 'Abrir PNG')), arquivo),
            h('h3', 'Tripulação do FLOODBORN'), h('div.grade', e.peles.filter(p => p.pronta).map(p => peca(p.id, p.nome, p.pele, p.fina)))));
}
async function importar(arquivos) { const a = arquivos[0]; if (!a) return; try { const p = await ler(a); await pedir('guardarPele', p.b64, a.name.replace(/\.png$/i, '').slice(0, 24), p.fina); avisar('Skin nova', 'Vestida. No servidor, todos vão ver.'); } catch (x) { avisar('Não deu', x.message, true); } }
addEventListener('dragover', v => { v.preventDefault(); if (pagina === 'skins' && !embarcando()) $('#pagina').classList.add('solta'); });
addEventListener('dragleave', v => { if (!v.relatedTarget) $('#pagina').classList.remove('solta'); });
addEventListener('drop', v => { v.preventDefault(); $('#pagina').classList.remove('solta'); if (e.contas.length && !embarcando()) { if (pagina !== 'skins') ir('skins'); importar(v.dataTransfer.files); } });

const diario = () => h('div.noticias', e.novidades.map(n => h('article.noticia', /^arte\/[\w-]+\.(jpg|png|webp)$/.test(n.imagem || '') && h('img', { src: n.imagem, alt: '' }), h('div', h('span.pequeno', String(n.data)), h('h2', String(n.titulo)), h('p', String(n.texto))))));

async function baixarDesempenho() { const n = await fazer('baixarDesempenho'); if (n) avisar('Arquivo na pasta Downloads', n); }
function ajustes() {
    const a = e.ajustes, m = e.memoria, gb = n => (n / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' GB', valor = h('b', gb(a.memoria || m.sozinha));
    const chave = (nome, k, texto) => h('div.ajuste', h('div', h('b', nome), h('p', texto)), h('button.chave', { role: 'switch', 'aria-checked': String(!!a[k]), 'aria-label': nome, onclick: () => fazer('ajustar', { [k]: !a[k] }) }));
    const faixa = h('input', { type: 'range', min: '2500', max: String(Math.max(3000, Math.min(m.total - 1500, 12288))), step: '250', 'aria-label': 'Memória do jogo', disabled: !a.memoria, oninput: () => { valor.textContent = gb(+faixa.value); }, onchange: () => fazer('ajustar', { memoria: +faixa.value }) }); faixa.value = a.memoria || m.sozinha;
    const pasta = (n, q) => h('button.cinza', { onclick: () => fazer('abrirPasta', q) }, n);
    return h('div.ajustes',
        h('div.ajuste', h('div', h('b', 'Memória do jogo: '), valor, h('p', `Este computador tem ${gb(m.total)}. No automático, o launcher escolhe o melhor para o pacote.`)), h('div.fila', h('button.cinza', { 'aria-pressed': String(!a.memoria), onclick: () => fazer('ajustar', { memoria: a.memoria ? 0 : m.sozinha }) }, 'Automática')), h('div.inteira', faixa)),
        h('div.ajuste', h('div', h('b', 'Fundo do launcher'), h('p', 'O mar do menu segue o relógio, como no jogo. As cenas foram gravadas dentro do FLOODBORN.')), h('div.inteira.fila', [['hora', 'Conforme a hora'], ['tarde', 'Fim da tarde'], ['noite', 'Noite'], ['cenas', 'Cenas do jogo']].map(([k, n]) => h('button.cinza', { 'aria-pressed': String(a.fundo === k), onclick: () => fazer('ajustar', { fundo: k }) }, n)))),
        chave('Música', 'musica', e.instalada ? 'Toca a música do pacote com o launcher aberto.' : 'Toca a música do pacote, depois que ele estiver instalado.'),
        chave('Sair da frente quando o jogo abrir', 'sumir', 'Libera memória. O launcher volta quando o jogo fechar.'),
        h('div.ajuste', h('div', h('b', 'Pastas')), h('div.inteira.fila', pasta('Jogo', 'jogo'), pasta('Mundos', 'mundos'), pasta('Fotos', 'fotos'), pasta('Mods', 'mods'), h('button.cinza', { onclick: () => fazer('abrirRegistro') }, 'Registro do jogo'))),
        h('div.ajuste', h('div', h('b', 'Desempenho'), h('p', 'Se o jogo ficar lento, ele anota o que está pesando. Baixe o arquivo para mandar a quem cuida do pacote.')), h('button.cinza', { onclick: baixarDesempenho }, 'Baixar arquivo')),
        h('p.pequeno', { style: 'padding-top:16px' }, 'O FLOODBORN é um projeto de fãs. Não é um produto oficial do Minecraft nem tem ligação com a Mojang ou a Microsoft. ', h('button.elo.pequeno', { onclick: () => fazer('site', 'creditos') }, 'Créditos dos mods')));
}

function topo() {
    const t = $('#topo'); if (embarcando()) return t.replaceChildren();
    const aba = (id, n) => h('button', { role: 'tab', 'aria-selected': String(pagina === id), onclick: () => ir(id) }, n);
    t.replaceChildren(h('h1', { jogar: 'FLOODBORN', skins: 'FLOODBORN', diario: 'DIÁRIO DE BORDO', ajustes: 'AJUSTES' }[pagina]), ['jogar', 'skins'].includes(pagina) ? h('div.abas', { role: 'tablist' }, aba('jogar', 'Jogar'), aba('skins', 'Skins')) : '');
}

// ---- Barra de baixo --------------------------------------------------------------------------------------------------------
let peAntes = '';
function pe() {
    const p = $('#pe'), a = e.andamento; p.hidden = embarcando(); if (p.hidden) { peAntes = ''; return; }
    if (e.jogo === 'preparando') {
        // So os numeros mudam: refazer a barra a cada avanco mataria a animacao do navio.
        if (peAntes !== 'viagem') { p.replaceChildren(h('div.viagem', h('img', { src: 'arte/galeao.png', alt: '' }), h('div.linha', h('span'), h('span')), h('div.trilho', { role: 'progressbar', 'aria-label': 'Andamento' }, h('i')))); peAntes = 'viagem'; }
        const parte = a?.total ? Math.min(1, a.feito / a.total) : 0, seg = a?.vel > 1000 ? (a.total - a.feito) / a.vel : 0, [x, y] = p.querySelectorAll('.linha span'), t = p.querySelector('.trilho');
        x.textContent = (a?.texto || 'Preparando') + (a?.total > 5e7 ? '. ' + DICAS[dica % DICAS.length] : '...');
        y.textContent = a?.total ? `${mb(a.feito)} de ${mb(a.total)} MB${a.vel > 1000 ? `, ${(a.vel / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB/s` : ''}${seg > 90 ? `, faltam ${Math.round(seg / 60)} min` : seg > 4 ? `, faltam ${Math.round(seg)} s` : ''}` : '';
        t.classList.toggle('vai', !a?.total); t.setAttribute('aria-valuenow', Math.round(parte * 100)); t.firstChild.style.width = parte * 100 + '%';
        const n = p.querySelector('img'); n.hidden = !a?.total; n.style.left = `calc(${parte} * (100% - 60px) + 30px)`; return;
    }
    const nova = e.pacote && e.instalada && e.pacote.versao !== e.instalada, texto = { parado: !e.instalada ? 'INSTALAR' : 'JOGAR', jogando: 'NO MAR', reiniciando: 'VOLTANDO...' }[e.jogo], chave = JSON.stringify([texto, nova, e.pacote, e.instalada, e.ajustes.musica]);
    if (chave === peAntes) return; peAntes = chave;
    p.replaceChildren(h('div.info', h('b', e.instalada ? 'Pacote ' + e.instalada : 'Pronto para instalar'), h('small', e.pacote?.desligado ? 'Sem internet: vai com o que já tem' : nova ? 'Tem novidade: entra ao jogar' : e.instalada ? 'Minecraft 1.21.1, tudo em dia' : 'Cerca de 2 GB, só na primeira vez')),
        h('button.verde.jogar', { disabled: e.jogo !== 'parado', onclick: () => fazer('jogar') }, texto),
        h('div.fim', h('button.icone', { title: 'Música', 'aria-label': 'Música', 'aria-pressed': String(e.ajustes.musica), onclick: () => fazer('ajustar', { musica: !e.ajustes.musica }) }, icone('nota')), h('button.icone', { title: 'Pasta do jogo', 'aria-label': 'Pasta do jogo', onclick: () => fazer('abrirPasta', 'jogo') }, icone('pasta'))));
}

// ---- Musica ----------------------------------------------------------------------------------------------------------------
let som;
function musica() {
    const quer = e.ajustes.musica && e.instalada && e.jogo === 'parado' && !document.hidden;
    if (quer && !som) { const s = som = new Audio('floodborn://musica/'); s.loop = true; s.volume = 0; s.play().then(() => { const t = setInterval(() => { if (som !== s || s.volume >= .3) return clearInterval(t); s.volume = Math.min(.32, s.volume + .02); }, 90); }, () => { if (som === s) som = null; }); }
    else if (!quer && som) { const s = som; som = null; const t = setInterval(() => { if (s.volume <= .03) { s.pause(); s.src = ''; clearInterval(t); } else s.volume -= .03; }, 60); }
}
document.addEventListener('visibilitychange', () => e && musica());

// ---- Juntar tudo -----------------------------------------------------------------------------------------------------------
const PAGINAS = { jogar: jogarPagina, skins, diario, ajustes };
function ir(p) { pagina = p; tudo(); $('#pagina').scrollTop = 0; }
let chavePagina = '';
function tudo() {
    const onde = embarcando() ? 'embarque' : pagina; document.body.dataset.pagina = onde;
    lado(); topo(); pe(); musica();
    fundo.mostrar(e.jogo === 'preparando' && e.andamento?.total > 5e7 ? 'cenas' : e.ajustes.fundo);
    // A pagina so e refeita quando algo dela muda, para nao perder o foco nem a rolagem.
    const { andamento, ...resto } = e, chave = onde + JSON.stringify(onde === 'jogar' ? [e.instalada, e.jogo, e.instancias] : resto);
    if (chave !== chavePagina) {
        const mesma = chavePagina.startsWith(onde), rola = mesma && $('#pagina .rola')?.scrollTop, foco = mesma && document.activeElement?.getAttribute('aria-label'); chavePagina = chave;
        $('#pagina').replaceChildren((embarcando() ? embarque : PAGINAS[pagina])());
        if (rola) $('#pagina .rola').scrollTop = rola; if (foco) document.querySelector(`#pagina [aria-label="${CSS.escape(foco)}"]`)?.focus();
    }
    if (vitrine) { const sim = onde === 'skins'; vitrine.ligada = sim; if (sim) { const c = conta(); vitrine.vestir(c.pele, c.fina); medir(); } }
}
// Quando a placa de video cai, os desenhos pequenos (rosto, skins) se apagam junto: refaz todos.
$('#mar').addEventListener('webglcontextrestored', () => setTimeout(() => { if (e) { chavePagina = ''; tudo(); } }, 600));
const medir = () => { const v = $('.vitrine'); if (v) vitrine.tamanho(260, Math.max(180, v.clientHeight - 62)); };
addEventListener('resize', () => { if (vitrine) medir(); });
function erro() { if (!e.erro || $('dialog.queda')) return; const d = janela(h('h2', e.erro.texto), h('p', 'Isto foi o que o jogo contou antes de cair:'), h('pre', e.erro.detalhe || 'Nada.'), h('div.botoes', h('button.cinza', { onclick: () => fazer('abrirRegistro') }, 'Ver o registro'), h('button.verde', { onclick: () => d.close() }, 'Entendi'))); d.classList.add('queda'); d.addEventListener('close', () => fazer('limparErro')); }

setInterval(() => { dica++; if (e?.jogo === 'preparando') pe(); }, 7000);
navio.ouvir(n => { e = n; tudo(); erro(); });
navio.pedir('estado').then(r => { e = r.certo; tudo(); erro(); });
