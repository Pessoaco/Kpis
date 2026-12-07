/* IALINK · sessão dos painéis (v1, 07/12/2026) — por @pessoaco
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
      else { gravar.call(S, CHAVE, v); apagar.call(L, CHAVE); apagarCopias(); }
      return;
    }
    if(this === L && COPIAS.test(k) && !manterGravado()) return;   // computador de outra pessoa: sem rastro
    return gravar.call(this, k, v);
  };
  P.removeItem = function(k){
    if(this === L && k === CHAVE){ apagar.call(S, CHAVE); apagar.call(L, CHAVE); apagarCopias(); return; }
    return apagar.call(this, k);
  };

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
