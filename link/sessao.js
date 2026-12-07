/* IALINK · sessão dos painéis (v2, 07/12/2026) — por @pessoaco
   Um arquivo só para todos os painéis:
   1) caixinha "Manter conectado neste aparelho" (desmarcada) na tela de senha;
   2) barra no topo com quem entrou e o botão "Sair".
   Marcada: o login fica no aparelho até clicar em Sair.
   Desmarcada: fica só nesta aba (some ao fechar) e o painel não guarda cópia dos dados.
   COMO LIGAR numa página nova: incluir ANTES do script da página. */
(function(){
  const CHAVE = 'pv_auth';
  const COPIAS = /^(pv_ultima_copia_|fin_ultima_copia)/;   // cópias de dados que os painéis guardam
  const P = Storage.prototype, ler = P.getItem, gravar = P.setItem, apagar = P.removeItem;
  const L = window.localStorage, S = window.sessionStorage;
  const manterGravado = () => !!ler.call(L, CHAVE);
  function apagarCopias(){ Object.keys(L).filter(k => COPIAS.test(k)).forEach(k => apagar.call(L, k)); }

  P.getItem = function(k){
    if(this === L && k === CHAVE) return ler.call(S, CHAVE) || ler.call(L, CHAVE);
    return ler.call(this, k);
  };
  P.setItem = function(k, v){
    if(this === L && k === CHAVE){
      const cx = document.getElementById('pv-manter');
      const tela = document.getElementById('login');
      const naTela = cx && tela && !tela.hidden && getComputedStyle(tela).display !== 'none';
      const manter = naTela ? cx.checked : manterGravado();
      if(manter){ gravar.call(L, CHAVE, v); apagar.call(S, CHAVE); }
      else { gravar.call(S, CHAVE, v); apagar.call(L, CHAVE); apagarCopias(); apagarDados(); }
      return;
    }
    if(this === L && COPIAS.test(k) && !manterGravado()) return;   // computador de outra pessoa: sem rastro
    return gravar.call(this, k, v);
  };
  P.removeItem = function(k){
    if(this === L && k === CHAVE){ apagar.call(S, CHAVE); apagar.call(L, CHAVE); apagarCopias(); apagarDados(); return; }
    return apagar.call(this, k);
  };


  /* ---------- v2: ÚLTIMO DADO SEM INTERNET ----------
     Só nos endereços de LEITURA dos painéis (nunca nos de gravar) e só com "Manter conectado" marcado.
     Deu certo: guarda a resposta. Sem sinal: devolve a última e avisa a data. Ao Sair, apaga. */
  const LEITURA = /^https:\/\/auto\.ialink\.com\.br\/webhook\/(painel-vendedor|painel-prospects|painel-rota|painel-diretoria-entrega)(\?|$)/;
  const DADOS = 'pv-dados';
  const buscar = window.fetch.bind(window);
  function apagarDados(){ try { if(window.caches) caches.delete(DADOS); } catch(e){} }
  function chaveDe(url){
    const u = new URL(url); u.searchParams.delete('t');
    const c = JSON.parse(L.getItem(CHAVE) || 'null') || {};
    if(!u.searchParams.has('user')){ u.searchParams.set('user', c.user || ''); u.searchParams.set('pass', c.pass || ''); }
    let a = 5381, b = 52711; for(const ch of u.toString()){ const n = ch.charCodeAt(0); a = (a * 33 ^ n) >>> 0; b = (b * 31 + n) >>> 0; }
    return 'https://copia.invalid/' + a.toString(36) + b.toString(36);   // a senha não fica escrita na chave
  }
  function aviso(salvo){
    let el = document.getElementById('pv-offline');
    if(!salvo){ if(el) el.remove(); return; }
    if(!el){ el = document.createElement('div'); el.id = 'pv-offline'; el.className = 'no-print so-tela'; el.setAttribute('data-nao-compartilhar', '');
      el.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#7a4a00;color:#fff;border-radius:10px;padding:10px 14px;font:600 13px/1.35 system-ui,sans-serif;text-align:center';
      document.body.appendChild(el); }
    const d = new Date(+salvo).toLocaleDateString('pt-BR', {day:'2-digit', month:'2-digit', year:'2-digit'});
    el.textContent = '📡 Sem conexão — mostrando os últimos dados guardados neste aparelho, de ' + d + '.';
  }
  window.fetch = async function(entrada, opcoes){
    const url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || '';
    const metodo = ((opcoes && opcoes.method) || 'GET').toUpperCase();
    if(metodo !== 'GET' || !LEITURA.test(url) || !window.caches) return buscar(entrada, opcoes);
    const chave = chaveDe(url);
    let resposta = null, falha = null;
    try { resposta = await buscar(entrada, opcoes); } catch(e){ falha = e; }
    if(resposta && resposta.ok){
      aviso(0);
      try {
        const j = await resposta.clone().json();
        const c = await caches.open(DADOS);
        if(j && (j.erro || j.erro_permissao)) await c.delete(chave);           // senha trocada ou acesso tirado
        else if(j && !j.erro_servidor && manterGravado()) await c.put(chave, new Response(JSON.stringify(j), {headers:{'Content-Type':'application/json','x-salvo':String(Date.now())}}));
      } catch(e){}
      return resposta;
    }
    if(manterGravado()){
      const g = await (await caches.open(DADOS)).match(chave);
      if(g){ aviso(g.headers.get('x-salvo')); return g; }
    }
    if(falha) throw falha;
    return resposta;
  };

  /* v2: abrir a página sem sinal (service worker do repositório) */
  function ligarSemSinal(){
    if(!('serviceWorker' in navigator) || !window.caches) return;
    const base = location.pathname.split('/')[1];
    navigator.serviceWorker.register((window.PV_SW || '/' + base + '/sw.js')).then(() => caches.open('pv-paginas')).then(c => {
      const itens = [location.pathname].concat(Array.from(document.querySelectorAll('script[src],link[rel="stylesheet"]')).map(e => e.src || e.href));
      itens.forEach(i => buscar(i, {mode: String(i).startsWith('http') && !String(i).startsWith(location.origin) ? 'no-cors' : 'same-origin'}).then(r => c.put(i, r)).catch(() => {}));
    }).catch(() => {});
  }
  if(document.readyState === 'complete') ligarSemSinal(); else window.addEventListener('load', ligarSemSinal);
  if(!manterGravado()) apagarDados();

  function quem(){ try { return (JSON.parse(L.getItem(CHAVE) || 'null') || {}).user || ''; } catch(e){ return ''; } }

  function montar(){
    const css = document.createElement('style');
    css.textContent = [
      '#pv-barra{display:flex;justify-content:flex-end;margin:0 0 8px}',
      '#pv-barra[hidden]{display:none}',
      '#pv-barra .pv-pilula{display:inline-flex;align-items:center;gap:8px;padding:4px 4px 4px 5px;border:1px solid rgba(128,128,128,.3);border-radius:999px;font:500 13px/1 system-ui,sans-serif;max-width:100%}',
      '#pv-barra .pv-bola{width:26px;height:26px;border-radius:50%;background:#2b4a8b;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;text-transform:uppercase}',
      '#pv-barra .pv-nome{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:160px}',
      '#pv-barra button{border:0;border-radius:999px;background:rgba(128,128,128,.16);color:inherit;font:700 13px system-ui,sans-serif;padding:7px 14px;cursor:pointer}',
      '#pv-barra button:hover{background:#a02a40;color:#fff}',
      '.pv-manter{display:flex;align-items:center;gap:8px;font:500 14px system-ui,sans-serif;text-align:left;cursor:pointer}',
      '.pv-manter input{width:18px;height:18px;margin:0;flex:none;padding:0}',
      '#btn-logout{display:none!important}',
      '@media print{#pv-barra{display:none!important}}'
    ].join('');
    document.head.appendChild(css);

    const form = document.getElementById('login-form');
    if(form && !document.getElementById('pv-manter')){
      const rot = document.createElement('label'); rot.className = 'pv-manter';
      rot.innerHTML = '<input type="checkbox" id="pv-manter"> Manter conectado neste aparelho';
      const botao = form.querySelector('button[type="submit"],button:not([type])');
      form.insertBefore(rot, botao);
    }

    const barra = document.createElement('div');
    barra.id = 'pv-barra'; barra.className = 'no-print so-tela'; barra.setAttribute('data-nao-compartilhar', ''); barra.hidden = true;
    barra.innerHTML = '<span class="pv-pilula"><span class="pv-bola"></span><span class="pv-nome"></span><button type="button">Sair</button></span>';
    const alvo = document.querySelector('.wrap') || document.body;
    alvo.insertBefore(barra, alvo.firstChild);
    barra.querySelector('button').addEventListener('click', () => { L.removeItem(CHAVE); location.reload(); });

    function atualizar(){
      const tela = document.getElementById('login');
      const naTela = tela && !tela.hidden && getComputedStyle(tela).display !== 'none';
      const u = quem();
      barra.hidden = !u || !!naTela;
      barra.querySelector('.pv-nome').textContent = u;
      barra.querySelector('.pv-bola').textContent = u.charAt(0);
    }
    atualizar(); setInterval(atualizar, 700);
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
})();
