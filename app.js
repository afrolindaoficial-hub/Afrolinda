
const $ = s => document.querySelector(s);
const R = v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',');

const ROTAS = {
  "Santa Bárbara d'Oeste": ['Todos os dias'],
  "Nova Odessa": ['Terça-feira', 80, 10],
  "Sumaré": ['Terça-feira', 80, 10],
  "Limeira": ['Quarta-feira', 80, 15],
  "Piracicaba": ['Quarta-feira', 80, 15],
  "Americana": ['Quinta-feira', 50, 10],
  "Cosmópolis": ['Sexta-feira', 80, 10]
};

const norm = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

let P = [];
let C = [];
let ALL = [];
let CATS = [];
let PRODUCT_COLORS = {};
let cart = [];

const P_ = i => ALL.find(x => x.n === i.n);

function taxa(cid, sub, noDia) {
  const r = ROTAS[cid];
  if (!r) return 'consultar a loja';
  if (noDia || !r[1]) return sub >= 50 ? 'grátis' : R(8);
  return sub > r[1] ? R(r[2]) : 'fora do dia da rota, só para compras acima de ' + R(r[1]);
}

function carregarReserva() {
  P = CABELOS.split('\n').map(l => {
    const [n, d, c, p, u, f, pix] = l.split('|');
    return { n, d, c, p: Number(p), u, f: BASE + f + '.webp', pix: Number(pix) || 0 };
  });

  C = CUIDADOS.split('\n').map(l => {
    const [n, d, c, p, f] = l.split('|');
    return { n, d, c, p: Number(p), u: 'unidade', f: f || '' };
  });

  ALL = [...P, ...C];
}

async function carregarSupabase() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new Error('Configuração ausente');

  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: 'Bearer ' + SUPABASE_ANON_KEY
  };

  const reserva = ALL.slice();
  const [prodRes, catRes] = await Promise.all([
    fetch(SUPABASE_URL + '/rest/v1/products?select=*&active=eq.true&order=created_at.desc', { headers }),
    fetch(SUPABASE_URL + '/rest/v1/categories?select=*&active=eq.true', { headers })
  ]);
  if (!prodRes.ok || !catRes.ok) throw new Error('Não foi possível consultar os produtos e categorias');

  const produtos = await prodRes.json();
  const categorias = await catRes.json();
  if (!Array.isArray(produtos) || !produtos.length) throw new Error('Catálogo do Supabase vazio');

  // Cores são carregadas separadamente para uma falha nessa consulta nunca derrubar o catálogo.
  let cores = [], vinculos = [];
  try {
    const [colorsRes, linksRes] = await Promise.all([
      fetch(SUPABASE_URL + '/rest/v1/color_catalog?select=id,code,name,hex,active,position&active=eq.true&order=position', { headers }),
      fetch(SUPABASE_URL + '/rest/v1/product_colors?select=product_id,color_id', { headers })
    ]);
    if (colorsRes.ok && linksRes.ok) {
      cores = await colorsRes.json();
      vinculos = await linksRes.json();
    }
  } catch (e) {
    console.warn('AfroLinda: não foi possível carregar cores vinculadas; mantendo catálogo.', e);
  }

  const mapaCores = Object.fromEntries((cores || []).map(c => [String(c.id), c]));
  PRODUCT_COLORS = {};
  (vinculos || []).forEach(v => {
    const cor = mapaCores[String(v.color_id)];
    if (cor) (PRODUCT_COLORS[String(v.product_id)] ||= []).push(cor);
  });

  const mapaCategorias = {};
  categorias.forEach(c => { mapaCategorias[c.id] = c.name; });
  const reservaPorNome = Object.fromEntries(reserva.map(x => [norm(x.n), x]));

  const coresBohoReserva = [
    { code: '1B', name: 'Preto natural', hex: '#241B19' },
    { code: '2', name: 'Castanho escuro', hex: '#3B2923' },
    { code: 'T1B/27', name: 'Preto com loiro mel', hex: null },
    { code: 'T1B/30', name: 'Preto com castanho acobreado', hex: null }
  ];

  const itens = produtos.map(p => {
    const antigo = reservaPorNome[norm(p.name)];
    const categoria = mapaCategorias[p.category_id] || p.category || antigo?.c || 'Outros';
    const imagensBanco = [...new Set([p.image_url, ...(Array.isArray(p.images) ? p.images : [])].filter(Boolean))];
    const imagens = imagensBanco.length ? imagensBanco : [...new Set([...(antigo?.images || []), ...(antigo?.f ? [antigo.f] : [])])];
    const coresDoBanco = PRODUCT_COLORS[String(p.id)] || [];
    const coresLegadas = Array.isArray(p.cores) ? p.cores.map(code => {
      const found = (cores || []).find(c => norm(c.code) === norm(code));
      return found || { code: String(code), name: String(code), hex: null };
    }) : [];

    return {
      n: p.name,
      d: p.description || antigo?.d || '',
      c: categoria,
      p: Number(p.promotional_price) > 0 ? Number(p.promotional_price) : Number(p.price || antigo?.p || 0),
      original: Number(p.promotional_price) > 0 ? Number(p.price || 0) : 0,
      u: p.unit || antigo?.u || 'unidade',
      f: imagens[0] || '',
      images: imagens,
      pix: Number(p.pix_price || antigo?.pix || 0),
      stock: p.stock,
      featured: p.featured === true,
      colors: coresDoBanco.length ? coresDoBanco : (coresLegadas.length ? coresLegadas : (norm(p.name) === 'boho curl' ? coresBohoReserva : [])),
      id: p.id
    };
  });

  CATS = categorias;
  P = itens;
  C = [];
  ALL = itens;
}
function total() {
  return cart.reduce((s, i) => {
    const p = P_(i);
    return s + (p ? Math.round(p.p * 100) * i.q : 0);
  }, 0) / 100;
}

function msg() {
  const sub = total();
  const cid = $('#cidade').value;

  return `Olá, AfroLinda! Gostaria de realizar um pedido.

Nome: ${$('#nome').value}

MEU PEDIDO:

` + cart.map((i, k) => {
    const p = P_(i);
    return `${k + 1}. Produto: ${p.n}
Cor: ${i.cor || 'a combinar'}
Quantidade: ${i.q}
Valor unitário: ${R(p.p)}`;
  }).join('\n\n') +
  `

Subtotal: ${R(sub)}

Cidade: ${cid}
Rota de entrega: ${ROTAS[cid] ? ROTAS[cid][0] : 'consultar'}${$('#quando').value === '0' ? ' (prefiro outro dia)' : ''}
Taxa de entrega: ${cid ? taxa(cid, sub, $('#quando').value === '1') : 'selecione a cidade'}

Observações: ${$('#obs').value || 'nenhuma'}

Gostaria de confirmar a disponibilidade dos produtos e combinar minha entrega.

Obrigada!`;
}

function atualizarInfoRota() {
  const cid = $('#cidade').value;
  const info = $('#infoRota');
  if (!info) return;
  if (!cid) {
    info.innerHTML = 'Selecione sua cidade para consultar os dias e valores de entrega.';
    return;
  }
  if (!ROTAS[cid]) {
    info.innerHTML = '<strong>Outra cidade</strong><br>Consulte a AfroLinda pelo WhatsApp para confirmar disponibilidade, dia e taxa de entrega.';
    return;
  }
  const [dia, limite, taxaFora] = ROTAS[cid];
  const diaRota = dia === 'Todos os dias' ? 'Todos os dias' : dia;
  const fora = limite
    ? `Em outro dia: pedidos acima de ${R(limite)} têm taxa de ${R(taxaFora)}. Abaixo desse valor, a entrega fica disponível somente no dia da rota.`
    : 'Entrega disponível todos os dias.';
  info.innerHTML = `<strong>📍 ${cid}</strong><br><strong>Dia da rota:</strong> ${diaRota}<br><strong>No dia da rota:</strong> compras de R$ 50,00 ou mais têm entrega grátis. Abaixo de R$ 50,00, taxa de R$ 8,00.<br>${fora}`;
}

function bloqueio() {
  const cid = $('#cidade').value;

  if (!cart.length) return 'Adicione um produto.';
  if (!$('#nome').value.trim()) return 'Informe seu nome.';
  if (!cid) return 'Selecione sua cidade.';
  if (!ROTAS[cid]) return 'Para outras cidades, fale com a loja antes de fechar o pedido.';

  const t = taxa(cid, total(), $('#quando').value === '1');
  if (t.startsWith('fora')) return 'Neste valor, a entrega é só no dia da rota.';

  return WHATSAPP ? '' : 'Envio ainda não liberado: falta configurar o WhatsApp da loja.';
}

function resumo() {
  $('#resumo').textContent = cart.length ? msg() : '';
  const b = bloqueio();
  $('#aviso').textContent = b;
  $('#enviar').disabled = !!b;
}

function draw() {
  try { localStorage.al = JSON.stringify(cart); } catch (e) {}

  $('#n').textContent = cart.reduce((s, i) => s + i.q, 0);

  $('#itens').innerHTML = cart.length
    ? cart.map((i, k) => {
        const p = P_(i);
        if (!p) return '';
        return `<div>
          <b>${p.n}</b> ${R(p.p)}<br>
          ${p.colors?.length ? `<select data-k="${k}" aria-label="Escolha a cor"><option value="">Escolha a cor</option>${p.colors.map(c=>`<option value="${c.code} · ${c.name}" ${i.cor===c.code+" · "+c.name?"selected":""}>${c.code} · ${c.name}</option>`).join("")}</select>` : `<input data-k="${k}" placeholder="Cor desejada" aria-label="Cor">`}
          <br>
          <button data-a="-1" data-k="${k}" aria-label="Menos">−</button>
          ${i.q}
          <button data-a="1" data-k="${k}" aria-label="Mais">+</button>
          <button class="alt" data-a="0" data-k="${k}">Remover</button>
        </div>`;
      }).join('')
    : '<p>Sua sacola está vazia. Escolha um produto no catálogo.</p><button type="button" class="b gold" data-voltar-catalogo>Adicionar produtos ao pedido</button>';

  $('#itens').querySelectorAll('input').forEach(e => {
    e.value = cart[e.dataset.k]?.cor || '';
  });

  resumo();
}

$('#itens').oninput = e => {
  if (e.target.dataset.k === undefined) return;
  cart[e.target.dataset.k].cor = e.target.value;
  try { localStorage.al = JSON.stringify(cart); } catch (x) {}
  resumo();
};

$('#itens').onchange = e => { if(e.target.dataset.k===undefined)return;cart[e.target.dataset.k].cor=e.target.value;try{localStorage.al=JSON.stringify(cart);}catch(x){}resumo();};

const mediaVideo = url => /\\.(mp4|webm|mov)(\\?|#|$)/i.test(String(url||''));
const mediaMarkup = (url,alt,thumb=false) => mediaVideo(url) ? '<video '+(thumb?'muted ':'')+(thumb?'':'controls ')+'playsinline preload="metadata" src="'+url+'" aria-label="'+alt+'"></video>' : '<img loading="lazy" src="'+url+'" alt="'+alt+'">';
const card = (x, txt) => {
  const indisponivel = x.stock !== null && x.stock !== undefined && Number(x.stock) <= 0;
  const gallery = (x.images || (x.f ? [x.f] : [])).filter(Boolean);
  return '<article class="card">' +
    (x.f ? '<div class="product-photo">'+mediaMarkup(x.f,x.n+' — mídia principal')+'</div>' : '<div class="sem">Foto em breve</div>') +
    (gallery.length > 1 ? '<div class="card-gallery" aria-label="Fotos e vídeos de '+x.n+'">'+gallery.map((url,i)=>'<button type="button" data-gallery-open="'+ALL.indexOf(x)+'" data-photo-index="'+i+'" aria-label="Ampliar mídia '+(i+1)+' de '+x.n+'">'+mediaMarkup(url,x.n+' — mídia '+(i+1),true)+'</button>').join('')+'</div>' : '') +
    '<h3>'+x.n+'</h3><small>'+x.d+'<br>'+x.c+'</small>' +
    (x.colors?.length ? '<div class="product-colors"><small>Cores disponíveis:</small><div class="color-swatches">'+x.colors.map(c=>'<span class="color-swatch" title="'+c.code+' · '+c.name+'"><i style="background:'+(c.hex||'#b8a6a0')+'"></i><b>'+c.code+'</b></span>').join('')+'</div></div>' : '') +
    '<div class="preco">'+R(x.p)+'<small>'+(x.original?'<del>'+R(x.original)+'</del> ':'')+' por '+x.u+(x.pix?'; '+R(x.pix)+' no Pix':'')+(PRECOS_CONFIRMADOS?'':'; confirmar valor')+'</small></div>' +
    '<button data-i="'+ALL.indexOf(x)+'" '+(indisponivel?'disabled':'')+'>'+(indisponivel?'Indisponível':txt)+'</button>' +
    '<button type="button" class="share-product" data-share-product="'+ALL.indexOf(x)+'">↗ Compartilhar produto</button></article>';
};
function subcategoria(x) {
  const n = norm(x.n);
  if (x.c === 'Lace / Wig') return 'Repartição fixa';
  if (x.c === 'Entrelace / Cabelo na Tela') {
    if (['delicia','marli'].includes(n)) return 'Bioproteína';
    if (['goivo','maya'].includes(n)) return 'Orgânico';
    return 'Bio / BioFibra';
  }
  if (x.c === 'Crochet Braids / Cabelo sem Tela') return 'Orgânico';
  return '';
}

function filtros(chips, lista, arr, txt, extra) {
  let cat = 'Todos';
  let sub = 'Todas';
  const el = $(chips);
  let subEl = document.querySelector('#subchips');
  if (!subEl) {
    subEl = document.createElement('div');
    subEl.id = 'subchips';
    subEl.className = 'row';
    el.after(subEl);
  }

  const run = () => {
    el.innerHTML = ['Todos', ...new Set(arr.map(x => x.c))]
      .map(c => `<button class="chip${c === cat ? ' on' : ''}">${c}</button>`)
      .join('');

    const subs = cat === 'Todos' ? [] : [...new Set(arr.filter(x => x.c === cat).map(subcategoria).filter(Boolean))];
    subEl.innerHTML = subs.length
      ? ['Todas', ...subs].map(s => `<button class="chip${s === sub ? ' on' : ''}" data-sub="${s}">${s}</button>`).join('')
      : '';

    const r = arr.filter(x =>
      (cat === 'Todos' || x.c === cat) &&
      (sub === 'Todas' || subcategoria(x) === sub) &&
      (!extra || extra(x))
    );

    $(lista).innerHTML = r.map(x => card(x, txt)).join('') ||
      '<p>Nenhum produto encontrado. Limpe os filtros.</p>';
  };

  el.onclick = e => {
    if (e.target.matches('.chip')) {
      cat = e.target.textContent;
      sub = 'Todas';
      run();
    }
  };
  subEl.onclick = e => {
    if (e.target.matches('[data-sub]')) {
      sub = e.target.dataset.sub;
      run();
    }
  };

  run();
  return () => { cat = 'Todos'; sub = 'Todas'; run(); };
}

let reset;

const passa = x => {
  const [a, b] = $('#faixa').value.split('-').map(Number);
  const productId = new URLSearchParams(location.search).get('produto');
  return (!productId || String(x.id) === productId) && norm(x.n).includes(norm($('#q').value)) && x.p >= a && x.p <= b;
};

function cat() {
  reset = filtros('#chips', '#lista', P, 'Quero este', passa);
  const category = new URLSearchParams(location.search).get('categoria');
  if (category) [...$('#chips').children].find(b => norm(b.textContent) === norm(category))?.click();
}

function renderDestaques() {
  const section = $('#destaques');
  const list = $('#lista-destaques');
  if (!section || !list) return;
  const featured = ALL.filter(x => x.featured === true);
  section.hidden = featured.length === 0;
  list.innerHTML = featured.map(x => card(x, 'Quero este')).join('');
}

function montarLoja() {
  let salvo = [];
  try { salvo = JSON.parse(localStorage.al || '[]'); } catch (e) {}

  cart = salvo.filter(i => P_(i) && Number(i.q) > 0);

  cat();
  renderDestaques();

  function refilter() {
    const on = $('#chips .on')?.textContent;
    cat();
    [...$('#chips').children].find(b => b.textContent === on)?.click();
  }

  $('#q').oninput = $('#faixa').onchange = refilter;

  $('#limpar').onclick = () => {
    $('#q').value = '';
    $('#faixa').selectedIndex = 0;
    reset();
  };

  document.addEventListener('click', e => {
    const i = e.target.dataset.i;

    if (i !== undefined) {
      const produto = ALL[Number(i)];
      const existente = cart.find(c => c.n === produto.n);

      if (existente) existente.q++;
      else cart.push({ n: produto.n, q: 1, cor: '' });

      draw();
      $('#sacola').showModal();
    }

    if (e.target.closest('a[href="#pedido"]')) {
      e.preventDefault();
      draw();
      $('#sacola').showModal();
    }
  });

  $('#abrir').onclick = () => { draw(); $('#sacola').showModal(); };
  const voltarCatalogo = () => {
    $('#sacola').close();
    $('#catalogo').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  $('#fechar').onclick = voltarCatalogo;
  $('#itens').onclick = e => {
    if (e.target.closest('[data-voltar-catalogo]')) voltarCatalogo();
    else {
      const { a, k } = e.target.dataset;
      if (a === undefined) return;
      cart[k].q += Number(a);
      if (a === '0' || cart[k].q < 1) cart.splice(k, 1);
      draw();
    }
  };

  $('#menu').onclick = () => $('nav').classList.toggle('on');
  $('nav').onclick = () => $('nav').classList.remove('on');

  $('#cidade').innerHTML = '<option value="">Selecione sua cidade</option>' +
    [...Object.keys(ROTAS), 'Outra cidade'].map(c => `<option>${c}</option>`).join('');

  $('#cidade').onchange = () => { atualizarInfoRota(); resumo(); };
  $('#quando').onchange = resumo;
  atualizarInfoRota();
  $('#f').oninput = resumo;

  $('#f').onsubmit = e => {
    e.preventDefault();
    if (bloqueio()) return resumo();
    location.href = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(msg());
  };

  $('#rotas').innerHTML = Object.entries(ROTAS).map(([c, [d, m, t]]) =>
    `<div class="card">
      <h3>📍 ${c}</h3>
      <b>${d}</b>
      <small>R$ 50 ou mais: grátis<br>
      Abaixo de R$ 50${m ? ' no dia' : ''}: taxa de R$ 8
      ${m ? `<br>Outros dias: só acima de ${R(m)}, taxa de ${R(t)}` : ''}
      </small>
    </div>`
  ).join('');

  if(!$('#fotos').children.length) $('#fotos').innerHTML = [1, 2, 3, 4].map(n => `<img src="img/frase-${n}.webp" alt="Foto da vitrine AfroLinda ${n}">`).join('');

  draw();

  $('#banners').innerHTML = [...new Set(P.map(x => x.c))].map(c => {
    const categoria = CATS.find(item => item.name === c);
    const foto = categoria?.image_url || P.find(x => x.c === c)?.f || '';
    return `<button data-cat="${c}">
      ${foto ? `<img src="${foto}" alt="">` : ''}
      <span>${c}</span>
    </button>`;
  }).join('');

  $('#banners').onclick = e => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    $('#limpar').click();
    [...$('#chips').children].find(x => x.textContent === b.dataset.cat)?.click();
    $('#catalogo').scrollIntoView();
  };

  const categoryShare = document.createElement('button');
  categoryShare.type = 'button';
  categoryShare.id = 'compartilhar-categoria';
  categoryShare.className = 'alt share-category';
  categoryShare.hidden = true;
  categoryShare.textContent = '↗ Compartilhar esta categoria';
  $('#chips').after(categoryShare);
  const updateCategoryShare = () => {
    const selected = $('#chips .on')?.textContent || 'Todos';
    categoryShare.hidden = selected === 'Todos';
    categoryShare.dataset.category = selected;
  };
  $('#chips').addEventListener('click', () => setTimeout(updateCategoryShare, 0));
  updateCategoryShare();
  categoryShare.onclick = () => {
    const url = new URL(location.href.split('#')[0]);
    url.searchParams.set('categoria', categoryShare.dataset.category);
    url.searchParams.delete('produto');
    url.hash = 'catalogo';
    compartilharLink(url.href, 'Catálogo AfroLinda · ' + categoryShare.dataset.category, 'Confira os produtos desta categoria na AfroLinda 💛');
  };
  document.addEventListener('click', e => {
    const button = e.target.closest('[data-share-product]');
    if (!button) return;
    const product = ALL[Number(button.dataset.shareProduct)];
    if (!product) return;
    const url = new URL(location.href.split('#')[0]);
    url.searchParams.set('produto', String(product.id));
    url.searchParams.delete('categoria');
    url.hash = 'catalogo';
    compartilharLink(url.href, product.n + ' · AfroLinda', 'Confira este produto no catálogo da AfroLinda 💛');
  });

  function falhou(i) {
    if (i.closest('.card')) i.outerHTML = '<div class="sem">Foto em breve</div>';
    else if (i.closest('.fotos,.banners,.hist')) i.remove();
  }

  document.addEventListener('error', e => {
    if (e.target.tagName === 'IMG') falhou(e.target);
  }, true);

  document.querySelectorAll('img').forEach(i => {
    if (i.complete && !i.naturalWidth && i.loading !== 'lazy') falhou(i);
  });
}

 
function iniciarGaleriaProdutos() {
  if (document.querySelector('#galeria-produto')) return;
  const dialog = document.createElement('dialog'); dialog.id='galeria-produto'; dialog.className='galeria-produto';
  dialog.innerHTML='<button type="button" class="galeria-fechar" aria-label="Fechar">×</button><button type="button" class="galeria-seta anterior" aria-label="Mídia anterior">‹</button><div class="galeria-conteudo"></div><button type="button" class="galeria-seta proxima" aria-label="Próxima mídia">›</button><div class="galeria-contador" aria-live="polite"></div>';
  document.body.append(dialog); const stage=dialog.querySelector('.galeria-conteudo'),counter=dialog.querySelector('.galeria-contador'); let images=[],index=0,touchX=0;
  const isVideo=url=>/\\.(mp4|webm|mov)(\\?|#|$)/i.test(String(url||''));
  const show=n=>{if(!images.length)return;index=(n+images.length)%images.length;stage.innerHTML=isVideo(images[index])?'<video class="galeria-video" controls autoplay playsinline src="'+images[index]+'"></video>':'<img class="galeria-imagem" alt="Mídia ampliada do produto" src="'+images[index]+'">';counter.textContent=(index+1)+' / '+images.length;dialog.querySelector('.anterior').hidden=images.length<2;dialog.querySelector('.proxima').hidden=images.length<2;};
  document.addEventListener('click',e=>{const trigger=e.target.closest('[data-gallery-open]');if(!trigger)return;const product=ALL[Number(trigger.dataset.galleryOpen)];if(!product)return;images=[...new Set((product.images||[product.f]).filter(Boolean))];if(!images.length)return;show(Number(trigger.dataset.photoIndex||0));if(!dialog.open)dialog.showModal();});
  dialog.querySelector('.galeria-fechar').onclick=()=>dialog.close();dialog.querySelector('.anterior').onclick=()=>show(index-1);dialog.querySelector('.proxima').onclick=()=>show(index+1);dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')show(index-1);if(e.key==='ArrowRight')show(index+1);});
  dialog.addEventListener('touchstart',e=>{touchX=e.changedTouches[0].clientX;},{passive:true});dialog.addEventListener('touchend',e=>{const delta=e.changedTouches[0].clientX-touchX;if(Math.abs(delta)>45)show(index+(delta<0?1:-1));},{passive:true});
}
function compartilharLink(url, title, text) {
  try {
    if (navigator.share) navigator.share({title, text, url}).catch(e => { if (e?.name !== 'AbortError') window.prompt('Copie o link para compartilhar:', url); });
    else if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(() => alert('Link copiado! Agora é só enviar para sua cliente. 💛')).catch(() => window.prompt('Copie o link para compartilhar:', url));
    else window.prompt('Copie o link para compartilhar:', url);
  } catch (e) {
    window.prompt('Copie o link para compartilhar:', url);
  }
}

function iniciarCompartilhamentoCatalogo() {
  const botao = document.querySelector('#compartilhar-catalogo');
  if (!botao) return;
  const url = new URL('#catalogo', window.location.href.split('#')[0]).href;
  botao.addEventListener('click', async () => {
    try {
      if (navigator.share) {
        await navigator.share({title:'Catálogo AfroLinda',text:'Conheça o catálogo da AfroLinda 💛',url});
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        const label = botao.textContent;
        botao.textContent = 'Link copiado!';
        setTimeout(() => botao.textContent = label, 2200);
      } else {
        window.prompt('Copie o link do catálogo:', url);
      }
    } catch (e) {
      if (e?.name !== 'AbortError') window.prompt('Copie o link do catálogo:', url);
    }
  });
}

let manifestoDurations=[6500,6500,6500,6500,6500];
function iniciarManifesto() {
  const root=document.querySelector('#manifesto');if(!root)return;
  const slides=[...root.querySelectorAll('.manifesto-slide')],dots=root.querySelector('#manifesto-dots');let current=0,timer;
  dots.innerHTML=slides.map((_,i)=>'<button type="button" aria-label="Ir para a cena '+(i+1)+'" aria-current="'+(i===0?'true':'false')+'"></button>').join('');
  const buttons=[...dots.querySelectorAll('button')];
  const show=n=>{current=(n+slides.length)%slides.length;slides.forEach((slide,i)=>{slide.classList.toggle('active',i===current);slide.setAttribute('aria-hidden',i===current?'false':'true');});buttons.forEach((b,i)=>b.setAttribute('aria-current',i===current?'true':'false'));};
  const restart=()=>{clearTimeout(timer);if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)timer=setTimeout(()=>{show(current+1);restart();},manifestoDurations[current]||6500);};
  root.querySelector('#manifesto-prev').onclick=()=>{show(current-1);restart();};root.querySelector('#manifesto-next').onclick=()=>{show(current+1);restart();};buttons.forEach((b,i)=>b.onclick=()=>{show(i);restart();});
  root.addEventListener('mouseenter',()=>clearInterval(timer));root.addEventListener('mouseleave',restart);root.addEventListener('focusin',()=>clearInterval(timer));root.addEventListener('focusout',restart);restart();
}
async function carregarManifestoPersonalizado(){
 try{const r=await fetch(SUPABASE_URL+'/rest/v1/manifesto_slides?select=*&order=slide_index',{headers:{apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+SUPABASE_ANON_KEY}});if(!r.ok)return;const rows=await r.json();if(!Array.isArray(rows)||!rows.length)return;
 rows.forEach(s=>{const slide=document.querySelectorAll('#manifesto .manifesto-slide')[s.slide_index];if(!slide)return;
  if(s.image_url){const img=slide.querySelector('img');if(img)img.src=s.image_url;}
  const copy=slide.querySelector('.manifesto-copy');if(copy){copy.style.setProperty('--slide-bg',s.background_color||'#4e0a24');copy.style.setProperty('--slide-text',s.text_color||'#f6d36a');copy.style.setProperty('--slide-strike',s.strike_color||'#d4a542');
   const said=copy.querySelector('.said');if(said){said.textContent=s.said_text||'';said.style.display=s.said_text?'':'none';}
   const answer=copy.querySelector('.answer');if(answer){answer.textContent=s.answer_text||'';if(s.emphasis_text){const em=document.createElement('em');em.textContent=s.emphasis_text;answer.append(' ',em);}}
   const support=copy.querySelector('.final-support');if(support)support.textContent=s.support_text||'';
   const slogan=copy.querySelector('.final-slogan');if(slogan)slogan.textContent=s.slogan_text||'';
  }
  const cta=slide.querySelector(':scope > .b');if(cta){cta.textContent=s.button_label||'Conheça nosso catálogo';cta.href=s.button_url||'#catalogo';}
  if(s.duration_ms)manifestoDurations[s.slide_index]=Math.max(2000,Math.min(20000,Number(s.duration_ms)));
 });
 }catch(e){console.warn('Manifesto personalizado:',e);}
}
async function carregarImagensInstitucionais(){try{const response=await fetch(SUPABASE_URL+'/rest/v1/site_images?select=image_key,image_url',{headers:{apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+SUPABASE_ANON_KEY}});if(!response.ok)return;const data=await response.json();if(!Array.isArray(data))return;const images=Object.fromEntries(data.map(x=>[x.image_key,x.image_url]));document.querySelectorAll('#manifesto .manifesto-slide img').forEach((img,i)=>{if(images['frase-'+(i+1)])img.src=images['frase-'+(i+1)];});const founder=document.querySelector('#founderImage');if(founder&&images.gabriela)founder.src=images.gabriela;const hero=document.querySelector('#fotos');if(hero){hero.innerHTML=[1,2,3,4].map(n=>'<img src="'+(images['hero-'+n]||'img/frase-'+n+'.webp')+'" alt="Foto da vitrine AfroLinda '+n+'">').join('');}}catch(e){console.warn('Imagens institucionais:',e);}}

async function iniciar() {
  carregarReserva();

  try {
    await carregarSupabase();
    await carregarImagensInstitucionais();
    await carregarManifestoPersonalizado();
    console.log('AfroLinda: catálogo carregado do Supabase.');
  } catch (e) {
    console.warn('AfroLinda: usando catálogo de reserva.', e);
  }

  montarLoja();
  iniciarManifesto();
  iniciarCompartilhamentoCatalogo();
  iniciarGaleriaProdutos();
}

iniciar();
