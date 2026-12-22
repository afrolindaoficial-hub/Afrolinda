const $=s=>document.querySelector(s),R=v=>'R$ '+v.toFixed(2).replace('.',',');
const P=CABELOS.split('\n').map(l=>{const[n,d,c,p,u,f,pix]=l.split('|');return{n,d,c,p:+p,u,f:BASE+f+'.webp',pix:+pix||0}});
const C=CUIDADOS.split('\n').map(l=>{const[n,d,c,p,f]=l.split('|');return{n,d,c,p:+p,u:'unidade',f}});
const ALL=[...P,...C];const P_=i=>ALL.find(x=>x.n===i.n);
// cidade: [dia, mínimo fora do dia, taxa fora do dia]
const ROTAS={"Santa Bárbara d'Oeste":['Todos os dias'],"Nova Odessa":['Terça-feira',80,10],"Sumaré":['Terça-feira',80,10],"Limeira":['Quarta-feira',80,15],"Piracicaba":['Quarta-feira',80,15],"Americana":['Quinta-feira',50,10],"Cosmópolis":['Sexta-feira',80,10]};
function taxa(cid,sub,noDia){const r=ROTAS[cid];if(!r)return'consultar a loja';
 if(noDia||!r[1])return sub>=50?'grátis':R(8);
 return sub>r[1]?R(r[2]):'fora do dia da rota, só para compras acima de '+R(r[1])}
let cart=[];try{cart=JSON.parse(localStorage.al||'[]').filter(i=>P_(i))}catch(e){}
function msg(){const sub=total(),cid=$('#cidade').value;
 return`Olá, AfroLinda! Gostaria de realizar um pedido.\n\nNome: ${$('#nome').value}\n\nMEU PEDIDO:\n\n`+cart.map((i,k)=>`${k+1}. Produto: ${P_(i).n}\nCor: ${i.cor||'a combinar'}\nQuantidade: ${i.q}\nValor unitário: ${R(P_(i).p)}`).join('\n\n')+
 `\n\nSubtotal: ${R(sub)}\n\nCidade: ${cid}\nRota de entrega: ${ROTAS[cid]?ROTAS[cid][0]:'consultar'}${$('#quando').value==='0'?' (prefiro outro dia)':''}\nTaxa de entrega: ${cid?taxa(cid,sub,$('#quando').value==='1'):'selecione a cidade'}\n\nObservações: ${$('#obs').value||'nenhuma'}\n\nGostaria de confirmar a disponibilidade dos produtos e combinar minha entrega.\n\nObrigada!`}
function bloqueio(){const cid=$('#cidade').value;if(!cart.length)return'Adicione um produto.';if(!$('#nome').value.trim())return'Informe seu nome.';if(!cid)return'Selecione sua cidade.';if(!ROTAS[cid])return'Para outras cidades, fale com a loja antes de fechar o pedido.';
 const t=taxa(cid,total(),$('#quando').value==='1');if(t.startsWith('fora'))return'Neste valor, a entrega é só no dia da rota.';
 return WHATSAPP?'':'Envio ainda não liberado: falta configurar o WhatsApp da loja.'}
const total=()=>cart.reduce((s,i)=>s+Math.round(P_(i).p*100)*i.q,0)/100;
function resumo(){$('#resumo').textContent=cart.length?msg():'';const b=bloqueio();$('#aviso').textContent=b;$('#enviar').disabled=!!b}
function draw(){try{localStorage.al=JSON.stringify(cart)}catch(e){}
 $('#n').textContent=cart.reduce((s,i)=>s+i.q,0);
 $('#itens').innerHTML=cart.length?cart.map((i,k)=>`<div><b>${P_(i).n}</b> ${R(P_(i).p)}<br><input data-k="${k}" placeholder="Cor desejada" aria-label="Cor"><br><button data-a="-1" data-k="${k}" aria-label="Menos">−</button> ${i.q} <button data-a="1" data-k="${k}" aria-label="Mais">+</button> <button class="alt" data-a="0" data-k="${k}">Remover</button></div>`).join(''):'<p>Sua sacola está vazia. Escolha um produto no catálogo.</p>';
 $('#itens').querySelectorAll('input').forEach(e=>e.value=cart[e.dataset.k].cor||'');resumo()}
$('#itens').oninput=e=>{cart[e.target.dataset.k].cor=e.target.value;try{localStorage.al=JSON.stringify(cart)}catch(x){}resumo()};
$('#itens').onclick=e=>{const{a,k}=e.target.dataset;if(a===undefined)return;cart[k].q+=+a;if(a==='0'||cart[k].q<1)cart.splice(k,1);draw()};
const card=(x,txt)=>`<article class="card">${x.f?`<img loading="lazy" src="${x.f}" alt="${x.n}">`:'<div class="sem">Foto em breve</div>'}<h3>${x.n}</h3><small>${x.d}<br>${x.c}</small><div class="preco">${R(x.p)} <small>por ${x.u}${x.pix?'; '+R(x.pix)+' no Pix':''}${PRECOS_CONFIRMADOS?'':'; confirmar valor'}</small></div><button data-i="${ALL.indexOf(x)}">${txt}</button></article>`;
function filtros(chips,lista,arr,txt,extra){let cat='Todos';const el=$(chips);
 const run=()=>{el.innerHTML=['Todos',...new Set(arr.map(x=>x.c))].map(c=>`<button class="chip${c===cat?' on':''}">${c}</button>`).join('');
 const r=arr.filter(x=>(cat==='Todos'||x.c===cat)&&(!extra||extra(x)));$(lista).innerHTML=r.map(x=>card(x,txt)).join('')||'<p>Nenhum produto encontrado. Limpe os filtros.</p>'};
 el.onclick=e=>{if(e.target.matches('.chip')){cat=e.target.textContent;run()}};run();return()=>{cat='Todos';run()}}
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const passa=x=>{const[a,b]=$('#faixa').value.split('-');return norm(x.n).includes(norm($('#q').value))&&x.p>=a&&x.p<=b};
let reset;const cat=()=>reset=filtros('#chips','#lista',P,'Quero este',passa);
function refilter(){const on=$('#chips .on')?.textContent;cat();[...$('#chips').children].find(b=>b.textContent===on)?.click()}
cat();filtros('#chips2','#lista2',C,'Adicionar ao pedido');
$('#q').oninput=$('#faixa').onchange=refilter;$('#limpar').onclick=()=>{$('#q').value='';$('#faixa').selectedIndex=0;reset()};
document.addEventListener('click',e=>{const i=e.target.dataset.i;if(i!==undefined){const n=ALL[i].n,o=cart.find(c=>c.n===n);o?o.q++:cart.push({n,q:1,cor:''});draw();$('#sacola').showModal()}
 if(e.target.closest('a[href="#pedido"]')){e.preventDefault();draw();$('#sacola').showModal()}});
$('#abrir').onclick=()=>{draw();$('#sacola').showModal()};$('#fechar').onclick=()=>$('#sacola').close();
$('#menu').onclick=()=>$('nav').classList.toggle('on');$('nav').onclick=()=>$('nav').classList.remove('on');
$('#cidade').innerHTML='<option value="">Selecione sua cidade</option>'+[...Object.keys(ROTAS),'Outra cidade'].map(c=>`<option>${c}</option>`).join('');
$('#f').oninput=resumo;$('#f').onsubmit=e=>{e.preventDefault();if(bloqueio())return resumo();location.href='https://wa.me/'+WHATSAPP+'?text='+encodeURIComponent(msg())};
$('#rotas').innerHTML=Object.entries(ROTAS).map(([c,[d,m,t]])=>`<div class="card"><h3>📍 ${c}</h3><b>${d}</b><small>R$ 50 ou mais: grátis<br>Abaixo de R$ 50${m?' no dia':''}: taxa de R$ 8${m?`<br>Outros dias: só acima de ${R(m)}, taxa de ${R(t)}`:''}</small></div>`).join('');
$('#fotos').innerHTML=[1,2,3,4].map(n=>`<img src="https://azeugral.github.io/afrolinda/img/frase-${n}.webp" alt="Mulher negra em foto da campanha AfroLinda">`).join('');
draw();

// Banners de categoria: usam a foto real do primeiro produto de cada uma
$('#banners').innerHTML=[...new Set(P.map(x=>x.c))].map(c=>`<button data-cat="${c}"><img src="${P.find(x=>x.c===c).f}" alt=""><span>${c}</span></button>`).join('');
$('#banners').onclick=e=>{const b=e.target.closest('[data-cat]');if(!b)return;$('#limpar').click();[...$('#chips').children].find(x=>x.textContent===b.dataset.cat).click();$('#catalogo').scrollIntoView()};
// Foto que não carregar vira espaço reservado
function falhou(i){if(i.closest('.card'))i.outerHTML='<div class="sem">Foto em breve</div>';else if(i.closest('.fotos,.banners,.hist'))i.remove()}
document.addEventListener('error',e=>{if(e.target.tagName==='IMG')falhou(e.target)},true);
document.querySelectorAll('img').forEach(i=>{if(i.complete&&!i.naturalWidth&&i.loading!=='lazy')falhou(i)});
