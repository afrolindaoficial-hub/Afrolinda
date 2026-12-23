(() => {
 if (!window.supabase || !window.supabase.createClient) { const m=document.getElementById('loginError'); if(m)m.textContent='O serviço de autenticação não carregou. Reabra esta página ou tente outra conexão.'; throw new Error('Supabase client library did not load'); }
 const { createClient } = window.supabase;
 const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
 const $ = id => document.getElementById(id);
 let products=[], categories=[], colors=[], toastTimer, currentImages=[], pendingFiles=[], editedSavedFiles=new Map(), cropper=null, cropTarget=null, cropObjectUrl=null;
 const money = n => Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
 const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 function notify(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2800)}
 function showApp(){ $('loginView').classList.add('hidden');$('appView').classList.remove('hidden');$('logout').classList.remove('hidden');loadAll();loadSiteImages(); }
 async function checkSession(){const {data:{session}}=await client.auth.getSession();if(session){const {data,error}=await client.from('admin_users').select('user_id').eq('user_id',session.user.id).maybeSingle();if(!error&&data)showApp();else{await client.auth.signOut();$('loginError').textContent='Esta conta ainda não tem autorização administrativa.';}}}
 $('loginForm').addEventListener('submit',async e=>{e.preventDefault();const btn=$('loginButton');btn.disabled=true;btn.textContent='Entrando...';$('loginError').textContent='Conectando ao painel...';try{const {data,error}=await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(error){$('loginError').textContent='Não foi possível entrar: '+error.message;return;}const {data:admin,error:adminError}=await client.from('admin_users').select('user_id').eq('user_id',data.user.id).maybeSingle();if(adminError||!admin){await client.auth.signOut();$('loginError').textContent='Conta autenticada, mas sem autorização administrativa.';return;}$('loginError').textContent='Acesso autorizado! Abrindo painel...';showApp();}catch(err){$('loginError').textContent='Falha de conexão. Atualize a página e tente novamente.';}finally{btn.disabled=false;btn.textContent='Entrar no painel';}});
 $('signupButton').onclick=async()=>{const email=$('email').value.trim(),password=$('password').value;if(!email||!password){$('loginError').textContent='Informe o e-mail e crie uma senha para continuar.';return;}if(email.toLowerCase()!=='afrolindaoficial@gmail.com'){$('loginError').textContent='Use o e-mail administrativo informado à loja.';return;}$('loginError').textContent='Criando sua conta...';const {data,error}=await client.auth.signUp({email,password,options:{emailRedirectTo:'https://afrolindaoficial-hub.github.io/Afrolinda/admin.html'}});if(error){$('loginError').textContent='Não foi possível criar a conta. '+error.message;return;}if(data.user){$('loginError').textContent='Conta criada! Confirme o e-mail, se solicitado. Depois avise aqui para liberarmos o acesso administrativo.';}};
 $('logout').onclick=async()=>{await client.auth.signOut();location.reload()};
 async function loadAll(){const [p,c,k]=await Promise.all([client.from('products').select('*').order('name'),client.from('categories').select('*').order('position').order('name'),client.from('color_catalog').select('*').eq('active',true).order('position').order('name')]);if(p.error||c.error||k.error){notify('Erro ao carregar dados ou cores.');return;}products=p.data||[];categories=c.data||[];colors=k.data||[];render();}
function render(){ $('totalProducts').textContent=products.length;$('availableProducts').textContent=products.filter(p=>p.active&&p.stock>0).length;$('totalStock').textContent=products.reduce((s,p)=>s+Number(p.stock||0),0);$('outProducts').textContent=products.filter(p=>p.stock<=0).length;
 const options=categories.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');$('categoryFilter').innerHTML='<option value="">Todas as categorias</option>'+options;$('pCategory').innerHTML=options;
 const q=$('search').value.toLowerCase(),cat=$('categoryFilter').value,st=$('stockFilter').value,photoFilter=$('photoFilter').value;
 const hasPhotos=p=>Boolean((p.image_url&&String(p.image_url).trim())||(Array.isArray(p.images)&&p.images.some(x=>typeof x==='string'?x.trim():Boolean(x?.url))));
 const rows=products.filter(p=>(p.name+' '+(p.description||'')).toLowerCase().includes(q)&&(!cat||p.category_id===cat)&&(!st||(st==='available'?p.stock>0:p.stock<=0))&&(!photoFilter||(photoFilter==='missing'?!hasPhotos(p):hasPhotos(p))));
 $('productRows').innerHTML=rows.length?rows.map(p=>{const c=categories.find(x=>x.id===p.category_id);return `<tr><td><strong>${esc(p.name)}</strong><br><small>${esc(p.unit||'unidade')}</small></td><td>${esc(c?.name||'—')}</td><td>${money(p.promotional_price||p.price)}</td><td><strong>${p.stock}</strong></td><td><span class="pill ${p.active?'yes':'no'}">${p.active?'Ativo':'Inativo'}</span></td><td><div class="productActions"><button class="small" data-edit="${p.id}">Editar</button><button class="small duplicateProduct" data-duplicate="${p.id}" title="Criar uma cópia deste produto">Duplicar</button></div></td></tr>`}).join(''):'<tr><td colspan="6" class="empty">Nenhum produto encontrado.</td></tr>';
 $('productCards').innerHTML=rows.length?rows.map(p=>{const c=categories.find(x=>x.id===p.category_id);return `<article class="productCard"><div class="productPhoto">${p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}" onerror="this.parentElement.textContent='Foto indisponível'">`:'Foto não cadastrada'}</div><div class="productInfo"><strong>${esc(p.name)}</strong><small>${esc(c?.name||'Sem categoria')}</small><div class="productMeta"><span>${money(p.promotional_price||p.price)}</span><span>Estoque: <b>${p.stock}</b></span></div><span class="pill ${p.active?'yes':'no'}">${p.active?'Ativo':'Inativo'}</span><button class="primary" data-edit="${p.id}">Editar produto e foto</button><button type="button" class="small duplicateProduct" data-duplicate="${p.id}">Duplicar produto</button></div></article>`}).join(''):'<p class="empty">Nenhum produto encontrado.</p>';
 $('categoryRows').innerHTML=categories.map(c=>`<div class="categoryItem"><div class="categorySummary">${c.image_url?`<img class="categoryThumb" src="${esc(c.image_url)}" alt="">`:'<div class="categoryThumb categoryThumbEmpty">Sem foto</div>'}<div><strong>${esc(c.name)}</strong><br><small>${esc(c.description||'')}${c.active?'':' · Inativa'}</small></div></div><button class="small" data-category-edit="${c.id}">Editar foto / categoria</button></div>`).join('');
 }
 function esc(v){return String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
 async function openProduct(p){$('productForm').reset();$('productError').textContent='';$('productDialogTitle').textContent=p?'Editar produto':'Novo produto';$('productId').value=p?.id||'';$('pName').value=p?.name||'';$('pCategory').value=p?.category_id||categories[0]?.id||'';$('pPrice').value=p?.price??'';$('pPromo').value=p?.promotional_price??'';$('pStock').value=p?.stock??0;$('pUnit').value=p?.unit||'unidade';$('pDescription').value=p?.description||'';$('pImage').value=p?.image_url||'';$('pFile').value='';pendingFiles=[];editedSavedFiles=new Map();currentImages=Array.isArray(p?.images)?[...p.images]:[];if(!currentImages.length&&p?.image_url)currentImages=[p.image_url];renderPhotoPreview();$('pActive').checked=p?.active??true;$('pFeatured').checked=p?.featured??false;let selected=[];if(p){const {data,error}=await client.from('product_colors').select('color_id').eq('product_id',p.id);if(!error)selected=(data||[]).map(x=>x.color_id);} $('productColorOptions').innerHTML=colors.map(c=>'<label class="colorOption"><input type="checkbox" name="productColor" value="'+c.id+'" '+(selected.includes(c.id)?'checked':'')+'><span class="swatch" style="background:'+(c.hex||'#ddd')+'"></span><span><b>'+esc(c.code)+'</b> · '+esc(c.name)+'</span></label>').join('')||'<p>Nenhuma cor cadastrada.</p>';$('productDialog').showModal();}

 function openPhotoEditor(kind,index){
  if(!window.Cropper){notify('Editor de fotos não carregou. Verifique a conexão.');return;}
  const source=kind==='saved'?(editedSavedFiles.get(index)||currentImages[index]):pendingFiles[index];
  if(!source)return;
  cropTarget={kind,index};
  const img=$('photoEditorImage');
  if(cropObjectUrl)URL.revokeObjectURL(cropObjectUrl);
  cropObjectUrl=typeof source==='string'?source:URL.createObjectURL(source);
  img.onload=()=>{if(cropper)cropper.destroy();cropper=new Cropper(img,{viewMode:1,dragMode:'move',autoCropArea:.88,background:false,rotatable:true,zoomable:true,scalable:false,checkOrientation:true});};
  img.src=cropObjectUrl;
  $('photoEditorError').textContent='';
  $('photoEditorDialog').showModal();
 }
 function closePhotoEditor(){if(cropper){cropper.destroy();cropper=null;}$('photoEditorDialog').close();}
 $('closePhotoEditor').onclick=$('cancelPhotoEdit').onclick=closePhotoEditor;
 $('rotatePhotoLeft').onclick=()=>cropper?.rotate(-90);
 $('rotatePhotoRight').onclick=()=>cropper?.rotate(90);
 $('resetPhotoCrop').onclick=()=>cropper?.reset();
 $('savePhotoEdit').onclick=()=>{if(!cropper||!cropTarget)return;const button=$('savePhotoEdit');button.disabled=true;cropper.getCroppedCanvas({maxWidth:1800,maxHeight:1800,fillColor:'#ffffff',imageSmoothingEnabled:true,imageSmoothingQuality:'high'}).toBlob(blob=>{button.disabled=false;if(!blob){$('photoEditorError').textContent='Não foi possível aplicar o corte. Tente novamente.';return;}const file=new File([blob],'afrolinda-foto-editada.jpg',{type:'image/jpeg'});if(cropTarget.kind==='saved')editedSavedFiles.set(cropTarget.index,file);else pendingFiles[cropTarget.index]=file;closePhotoEditor();renderPhotoPreview();notify('Edição aplicada! Salve o produto para publicar a foto.');},'image/jpeg',.9);};

 async function duplicateProduct(id,button){
  const original=products.find(p=>String(p.id)===String(id));
  if(!original)return;
  if(!confirm('Duplicar "'+original.name+'"? Será criada uma cópia inativa, com estoque zero, para você revisar antes de publicar.'))return;
  if(button)button.disabled=true;
  try{
    const copy={
      category_id:original.category_id,
      name:(original.name+' (cópia)').slice(0,240),
      slug:slug(original.name+' copia '+Date.now()),
      description:original.description||'',
      price:original.price??0,
      promotional_price:original.promotional_price??null,
      stock:0,
      image_url:original.image_url||null,
      images:Array.isArray(original.images)?original.images:[],
      active:false,
      featured:false,
      cores:Array.isArray(original.cores)?original.cores:[],
      unit:original.unit||'unidade',
      pix_price:original.pix_price??null
    };
    const {data,error}=await client.from('products').insert(copy).select('*').single();
    if(error)throw error;
    const {data:links,error:linksError}=await client.from('product_colors').select('color_id').eq('product_id',original.id);
    if(linksError)throw linksError;
    if(links?.length){
      const {error:insertColorsError}=await client.from('product_colors').insert(links.map(x=>({product_id:data.id,color_id:x.color_id})));
      if(insertColorsError)throw insertColorsError;
    }
    await loadAll();
    notify('Produto duplicado! Revise o cadastro antes de ativar.');
    await openProduct(data);
  }catch(err){
    notify('Não foi possível duplicar: '+(err.message||'tente novamente'));
  }finally{
    if(button)button.disabled=false;
  }
}
$('newProduct').onclick=()=>openProduct();
$('productRows').onclick=e=>{
  const duplicate=e.target.closest('[data-duplicate]');
  if(duplicate){duplicateProduct(duplicate.dataset.duplicate,duplicate);return;}
  const b=e.target.closest('[data-edit]');
  if(b)openProduct(products.find(p=>p.id===b.dataset.edit));
};
$('productCards').onclick=e=>{
  const duplicate=e.target.closest('[data-duplicate]');
  if(duplicate){duplicateProduct(duplicate.dataset.duplicate,duplicate);return;}
  const b=e.target.closest('[data-edit]');
  if(b)openProduct(products.find(p=>p.id===b.dataset.edit));
};
 async function compressPhoto(file){if(file.type==='image/gif'||file.type.startsWith('video/'))return file;if(!file.type.startsWith('image/'))return file;try{let source=file;if(file.type==='image/heic'||file.type==='image/heif'||/\\.(heic|heif)$/i.test(file.name)){if(!window.heic2any)throw new Error('Conversor HEIC não carregou. Atualize a página e tente novamente.');const converted=await window.heic2any({blob:file,toType:'image/jpeg',quality:.88});const jpeg=Array.isArray(converted)?converted[0]:converted;source=new File([jpeg],file.name.replace(/\\.(heic|heif)$/i,'.jpg'),{type:'image/jpeg'});}const bitmap=await createImageBitmap(source);const max=1600,scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);const ctx=canvas.getContext('2d');ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.78));if(!blob)return file;return new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});}catch(e){return file;}}
 function mediaIsVideo(value){return /\.(mp4|webm|mov)(\?|#|$)/i.test(String(value||''))||String(value?.type||'').startsWith('video/');} function mediaIsGif(value){return /\.gif(\?|#|$)/i.test(String(value||''))||value?.type==='image/gif';} function renderPhotoPreview(){const urls=[...currentImages.map((url,i)=>({url:editedSavedFiles.has(i)?URL.createObjectURL(editedSavedFiles.get(i)):url,kind:'saved',index:i})),...pendingFiles.map((file,i)=>({url:URL.createObjectURL(file),kind:'new',index:i,file}))];$('photoPreview').innerHTML=urls.map((item,i)=>'<div class="photoThumb">'+(mediaIsVideo(item.file||item.url)?'<video src="'+item.url+'" muted playsinline preload="metadata"></video>':'<img src="'+item.url+'" alt="Mídia '+(i+1)+'">')+'<span>'+(item.kind==='saved'?'Salva':'Nova')+(mediaIsVideo(item.file||item.url)?' · vídeo':mediaIsGif(item.file||item.url)?' · GIF':'')+'</span>'+(mediaIsVideo(item.file||item.url)||mediaIsGif(item.file||item.url)?'':'<button type="button" class="editPhoto" data-edit-photo="'+item.kind+'" data-photo-index="'+item.index+'">✎</button>')+'<button type="button" data-remove-photo="'+item.kind+'" data-photo-index="'+item.index+'">×</button></div>').join('');$('photoCount').textContent=urls.length+' mídia(s) no produto · '+pendingFiles.length+' aguardando envio';}
 $('pFile').onchange=()=>{const selected=[...$('pFile').files];for(const file of selected){const video=file.type.startsWith('video/')||/\.(mp4|webm|mov)$/i.test(file.name);const image=['image/jpeg','image/png','image/webp','image/heic','image/heif','image/gif'].includes(file.type)||/\.(jpg|jpeg|png|webp|heic|heif|gif)$/i.test(file.name);if(!video&&!image){$('productError').textContent='Formato não aceito. Use JPG, PNG, WEBP, HEIC, GIF, MP4, WEBM ou MOV.';continue;}if(file.size>(video?30:5)*1024*1024){$('productError').textContent=video?'Cada vídeo deve ter no máximo 30 MB.':'Cada imagem deve ter no máximo 5 MB.';continue;}pendingFiles.push(file);} $('pFile').value='';renderPhotoPreview();};
 $('photoPreview').onclick=e=>{const edit=e.target.closest('[data-edit-photo]');if(edit){openPhotoEditor(edit.dataset.editPhoto,Number(edit.dataset.photoIndex));return;}const b=e.target.closest('[data-remove-photo]');if(!b)return;const index=Number(b.dataset.photoIndex);if(b.dataset.removePhoto==='saved'){currentImages.splice(index,1);editedSavedFiles=new Map([...editedSavedFiles].filter(([i])=>i!==index).map(([i,f])=>[i>index?i-1:i,f]));}else pendingFiles.splice(index,1);renderPhotoPreview();};
 $('productForm').onsubmit=async e=>{e.preventDefault();$('productError').textContent='';const files=[...pendingFiles];let imageList=[...currentImages];const submitButton=$('productForm').querySelector('button[type="submit"]');submitButton.disabled=true;try{const prepared=await Promise.all(files.map(compressPhoto));$('productError').textContent=files.length?'Otimizando e enviando '+files.length+' foto(s)...':'';const uploaded=await Promise.all(prepared.map(async file=>{const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':file.type==='image/gif'?'gif':file.type==='video/mp4'?'mp4':file.type==='video/webm'?'webm':file.type==='video/quicktime'?'mov':(file.type==='image/heic'||file.type==='image/heif'||/\.(heic|heif)$/i.test(file.name))?'heic':(/\.(mp4|webm|mov|gif)$/i.exec(file.name)?.[1]?.toLowerCase()||'jpg');const contentType=file.type||({gif:'image/gif',mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime'}[ext]||'image/jpeg');const path=Date.now()+'-'+Math.random().toString(36).slice(2)+'.'+ext;const {error:uploadError}=await client.storage.from('product-images').upload(path,file,{upsert:true,contentType,cacheControl:'31536000'});if(uploadError)throw uploadError;return client.storage.from('product-images').getPublicUrl(path).data.publicUrl;}));imageList.push(...uploaded);if(editedSavedFiles.size){for(const [index,file] of editedSavedFiles){const path=Date.now()+'-edit-'+index+'-'+Math.random().toString(36).slice(2)+'.jpg';const {error:editUploadError}=await client.storage.from('product-images').upload(path,file,{upsert:true,contentType:'image/jpeg',cacheControl:'31536000'});if(editUploadError)throw editUploadError;imageList[index]=client.storage.from('product-images').getPublicUrl(path).data.publicUrl;}}}catch(err){$('productError').textContent='Falha ao enviar as fotos: '+(err.message||'tente novamente');submitButton.disabled=false;return;}finally{submitButton.disabled=false;}const typedUrl=$('pImage').value.trim();if(typedUrl&&!imageList.includes(typedUrl))imageList.unshift(typedUrl);const imageUrl=imageList[0]||null;const id=$('productId').value,name=$('pName').value.trim(),payload={name,slug:slug(name),category_id:$('pCategory').value||null,price:Number($('pPrice').value),promotional_price:$('pPromo').value?Number($('pPromo').value):null,stock:Math.max(0,parseInt($('pStock').value,10)||0),unit:$('pUnit').value.trim()||'unidade',description:$('pDescription').value.trim(),image_url:imageUrl,images:imageList,active:$('pActive').checked,featured:$('pFeatured').checked,updated_at:new Date().toISOString()};let productId=id;if(id){const {error}=await client.from('products').update(payload).eq('id',id);if(error){$('productError').textContent='Não foi possível salvar o produto: '+error.message;return;}}else{const {data,error}=await client.from('products').insert(payload).select('id').single();if(error){$('productError').textContent='Não foi possível cadastrar: '+error.message;return;}productId=data.id;}const chosen=[...document.querySelectorAll('input[name="productColor"]:checked')].map(x=>x.value);const {error:delError}=await client.from('product_colors').delete().eq('product_id',productId);if(delError){$('productError').textContent='Produto salvo, mas não foi possível atualizar as cores: '+delError.message;return;}if(chosen.length){const {error:insError}=await client.from('product_colors').insert(chosen.map(color_id=>({product_id:productId,color_id})));if(insError){$('productError').textContent='Produto salvo, mas houve erro ao gravar as cores: '+insError.message;return;}}$('productDialog').close();pendingFiles=[];editedSavedFiles=new Map();notify('Produto, fotos e cores salvos com sucesso!');loadAll();};
 $('newCategory').onclick=()=>openCategory();$('categoryRows').onclick=e=>{const b=e.target.closest('[data-category-edit]');if(b)openCategory(categories.find(c=>c.id===b.dataset.categoryEdit));};
 function openCategory(c){$('categoryForm').reset();$('categoryError').textContent='';$('categoryDialogTitle').textContent=c?'Editar categoria':'Nova categoria';$('categoryId').value=c?.id||'';$('cName').value=c?.name||'';$('cDescription').value=c?.description||'';$('cImage').value=c?.image_url||'';$('cFile').value='';$('categoryPhotoPreview').innerHTML=c?.image_url?`<div class="photoThumb"><img src="${esc(c.image_url)}" alt="Foto atual da categoria"><span>Foto atual</span><button type="button" id="removeCategoryPhoto" aria-label="Remover foto">×</button></div>`:'';$('cPosition').value=c?.position??0;$('cActive').checked=c?.active??true;$('categoryDialog').showModal();}
 $('categoryPhotoPreview').onclick=e=>{if(e.target.closest('#removeCategoryPhoto')){$('cImage').value='';$('categoryPhotoPreview').innerHTML='';$('cFile').value='';}};
 $('cFile').onchange=()=>{const file=$('cFile').files[0];if(!file)return;if((!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(file.type)&&!(/\.(heic|heif)$/i).test(file.name))||file.size>5*1024*1024){$('categoryError').textContent='Use JPG, PNG, WEBP ou HEIC/HEIF de até 5 MB.';$('cFile').value='';return;}const url=URL.createObjectURL(file);$('categoryPhotoPreview').innerHTML='<div class="photoThumb"><img src="'+url+'" alt="Prévia da foto"><span>Nova foto</span></div>';};
 $('categoryForm').onsubmit=async e=>{e.preventDefault();$('categoryError').textContent='';const id=$('categoryId').value,name=$('cName').value.trim();let imageUrl=$('cImage').value.trim()||null;const file=$('cFile').files[0];const submit=$('categoryForm').querySelector('button[type="submit"]');submit.disabled=true;try{if(file){const prepared=await compressPhoto(file);const ext=prepared.type==='image/png'?'png':prepared.type==='image/webp'?'webp':(prepared.type==='image/heic'||prepared.type==='image/heif')?'heic':'jpg';const path='category-images/'+Date.now()+'-'+Math.random().toString(36).slice(2)+'.'+ext;const {error:uploadError}=await client.storage.from('product-images').upload(path,prepared,{upsert:true,contentType:prepared.type||'image/jpeg',cacheControl:'31536000'});if(uploadError)throw uploadError;imageUrl=client.storage.from('product-images').getPublicUrl(path).data.publicUrl;}const payload={name,slug:slug(name),description:$('cDescription').value.trim(),image_url:imageUrl,position:Number($('cPosition').value)||0,active:$('cActive').checked};const req=id?client.from('categories').update(payload).eq('id',id):client.from('categories').insert(payload);const {error}=await req;if(error)throw error;$('categoryDialog').close();notify('Categoria e foto salvas!');loadAll();}catch(err){$('categoryError').textContent='Não foi possível salvar a categoria: '+(err.message||'tente novamente');}finally{submit.disabled=false;}};
 async function loadSiteImages(){const labels={'frase-1':'Manifesto · imagem 1','frase-2':'Manifesto · imagem 2','frase-3':'Manifesto · imagem 3','frase-4':'Manifesto · imagem 4','gabriela':'Nossa história · foto da fundadora'};const {data,error}=await client.from('site_images').select('*');if(error){$('siteImageRows').innerHTML='<p class="error">Não foi possível carregar as imagens institucionais.</p>';return;}const saved=Object.fromEntries((data||[]).map(x=>[x.image_key,x.image_url]));$('siteImageRows').innerHTML=Object.entries(labels).map(([key,label])=>'<article class="siteImageItem"><div><strong>'+label+'</strong><img src="'+(saved[key]||('img/'+key+'.webp'))+'" alt="'+label+'"></div><label>Nova imagem<input type="file" accept="image/jpeg,image/png,image/webp" data-site-image="'+key+'"><small>JPG, PNG ou WEBP · até 5 MB</small></label><button class="primary" type="button" data-save-site-image="'+key+'">Salvar imagem</button></article>').join('');}
 $('siteImageRows').onclick=async e=>{const button=e.target.closest('[data-save-site-image]');if(!button)return;const key=button.dataset.saveSiteImage,fileInput=$('siteImageRows').querySelector('[data-site-image="'+key+'"]'),file=fileInput.files[0];if(!file){notify('Escolha uma imagem primeiro.');return;}if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){notify('Use JPG, PNG ou WEBP de até 5 MB.');return;}button.disabled=true;try{const prepared=await compressPhoto(file),path='site-images/'+key+'-'+Date.now()+'.jpg';const {error:uploadError}=await client.storage.from('product-images').upload(path,prepared,{upsert:true,contentType:'image/jpeg',cacheControl:'31536000'});if(uploadError)throw uploadError;const image_url=client.storage.from('product-images').getPublicUrl(path).data.publicUrl;const {error}=await client.from('site_images').upsert({image_key:key,image_url,updated_at:new Date().toISOString()},{onConflict:'image_key'});if(error)throw error;notify('Imagem do site atualizada!');loadSiteImages();}catch(err){notify('Não foi possível salvar: '+(err.message||'tente novamente'));}finally{button.disabled=false;}};

 async function loadAnalytics(){
  const status=$('analyticsStatus');
  status.textContent='Carregando estatísticas...';
  const days=Number($('analyticsRange')?.value||7);
  const from=new Date();from.setHours(0,0,0,0);from.setDate(from.getDate()-(days-1));
  const {data,error}=await client.from('analytics_events').select('event_type,page,target,source,session_id,created_at').gte('created_at',from.toISOString()).order('created_at',{ascending:false}).limit(5000);
  if(error){status.textContent='Não foi possível carregar as estatísticas: '+error.message;return;}
  const rows=data||[];
  const count=type=>rows.filter(x=>x.event_type===type).length;
  $('anVisits').textContent=count('page_view').toLocaleString('pt-BR');
  $('anCatalog').textContent=count('catalog_view').toLocaleString('pt-BR');
  $('anProducts').textContent=count('product_view').toLocaleString('pt-BR');
  $('anWhats').textContent=count('whatsapp_click').toLocaleString('pt-BR');
  $('anLinks').textContent=count('link_click').toLocaleString('pt-BR');
  $('anSessions').textContent=new Set(rows.filter(x=>x.event_type==='page_view').map(x=>x.session_id)).size.toLocaleString('pt-BR');
  const top=(items,key)=>{const map={};items.forEach(x=>{const k=(x[key]||'Não identificado').trim();map[k]=(map[k]||0)+1;});return Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,7);};
  const renderList=(id,items)=>{$(id).innerHTML=items.length?items.map(([name,total])=>'<div class="analyticsRow"><span>'+esc(name)+'</span><b>'+total+'</b></div>').join(''):'<p class="analyticsEmpty">Ainda não há dados neste período.</p>';};
  renderList('anTopProducts',top(rows.filter(x=>x.event_type==='product_view'),'target'));
  renderList('anTopLinks',top(rows.filter(x=>x.event_type==='link_click'),'target'));
  renderList('anSources',top(rows.filter(x=>x.event_type==='page_view'),'source'));
  status.textContent=rows.length>=5000?'Mostrando os 5.000 eventos mais recentes do período.':'Dados dos últimos '+days+' dia(s) · '+rows.length+' eventos registrados.';
 }

 document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
 document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));$('productsPanel').classList.toggle('hidden',b.dataset.tab!=='products');$('categoriesPanel').classList.toggle('hidden',b.dataset.tab!=='categories');$('siteImagesPanel').classList.toggle('hidden',b.dataset.tab!=='siteImages');$('analyticsPanel').classList.toggle('hidden',b.dataset.tab!=='analytics');if(b.dataset.tab==='siteImages')loadSiteImages();if(b.dataset.tab==='analytics')loadAnalytics();});
 $('refreshAnalytics').onclick=loadAnalytics;$('analyticsRange').onchange=loadAnalytics;
 ['search','categoryFilter','stockFilter','photoFilter'].forEach(id=>$(id).addEventListener('input',render));$('refresh').onclick=loadAll;
 checkSession();
})();