'use strict';
async function unzip(bytes){
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
 return new Uint8Array(await new Response(stream).arrayBuffer())
}
async function extractPages(b,info,alt){
 const lines=[],latin=new TextDecoder('windows-1252');
 for(let i=2;i<info.streams.length;i++){
  let [p,n]=info.streams[i];if(alt)p=info.alt[i];
  let src=latin.decode(await unzip(b.subarray(p,p+n)));
  for(const m of src.matchAll(/\bBT\b([\s\S]*?)\bET\b|\/Image(\d+) Do/g)){
   if(m[2]){if(info.images[m[2]])lines.push([i+1,0,0,'@'+m[2]]);continue}
   let t=m[1],pos=/1 0 0 1 ([\d.]+) ([\d.]+) Tm/.exec(t);
   if(!pos||+pos[2]<39||+pos[2]>737)continue;
   let font=info.fonts[/\/F(\d+) /.exec(t)?.[1]],s='';
   for(let a of t.matchAll(/<([\da-fA-F]+)>|\(((?:\\.|[^\\)])*)\)/g)){
    if(a[1])for(let j=0;j<a[1].length;j+=4)s+=font?.[parseInt(a[1].slice(j,j+4),16)]??'�';
    else s+=a[2].replace(/\\([()\\])/g,'$1')
   }
   s=s.replace(/\s+/g,' ').trim();if(!s)continue;
   let last=lines.at(-1);
   if(last&&last[0]===i+1&&Math.abs(last[2]-pos[2])<1.2&&+pos[1]>=last[1])last[3]+=' '+s;
   else lines.push([i+1,+pos[1],+pos[2],s])
  }
 }
 return lines;
}
if(typeof module!=='undefined')module.exports={extractPages};

const bookCache={}, localBooks='doces-cuadernillos-v1';
let currentBook='',reviewMode='',showCorrection=true;
async function bookStore(type,id,blob){
 const db=await new Promise((resolve,reject)=>{
 const r=indexedDB.open(localBooks,1);r.onupgradeneeded=()=>r.result.createObjectStore('originales');
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
 });
 try{return await new Promise((yes,no)=>{
 let trans=db.transaction('originales',type==='get'?'readonly':'readwrite'),store=trans.objectStore('originales');
 const req=type==='get'?store.get(id):type==='del'?store.delete(id):store.put(blob,id);
 trans.oncomplete=()=>yes(req.result);trans.onabort=()=>no(trans.error);trans.onerror=()=>no(trans.error)
 })}finally{db.close()}
}
async function readBook(file){
 if(file.size>8000000)throw Error('El archivo supera el tamaño de los cuadernillos admitidos.');
 let b=new Uint8Array(await file.arrayBuffer()),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
 const code=Object.keys(layouts).find(k=>layouts[k].hashes.includes(digest));
 if(!code)return null;
 const spec=layouts[code], lines=await extractPages(b,spec,spec.hashes.indexOf(digest));
 if(lines.length!==spec.lines)throw Error('No se pudo reconstruir esta edición.');
 for(let [index,spaces] of Object.entries(spec.fixes)){
  let chars=lines[index][3].replaceAll(' ','').split('');
  for(let pos of spaces)chars.splice(pos,0,' ');
  lines[index][3]=chars.join('')
 }
 const part=(a,b)=>lines.slice(a,b).filter(x=>!x[3].startsWith('@')).map(x=>x[3]).join(' ');
 const questions=spec.refs.map(([start,first,q,a,m,c,end,r,last,group],i)=>{
  let num=i+1,ans=part(r,last).match(/^(\d+) ([ABC]) (.*)$/),opts=[part(a,m),part(m,c),part(c,end)];
  if(!ans||+ans[1]!==num||!opts.every((v,j)=>v.startsWith('ABC'[j]+'. '))||!lines[q][3].startsWith(num+'. '))throw Error('Revise el cuadernillo en la pregunta '+num+'.');
  return {num,caseText:part(start,first),page:lines[q][0],guide:lines[r][0],group,topic:notebook[code].groups[group],ask:part(q,a).replace(/^\d+\. /,''),opts:opts.map(t=>t.slice(3)),key:ans[2],why:ans[3],note:notebook[code].notes[i]}
 });
 const url=URL.createObjectURL(new Blob([b],{type:'application/pdf'}));let cartoon='';
 if(code==='13c'){const [p,n]=spec.images[146];cartoon=URL.createObjectURL(new Blob([b.slice(p,p+n)],{type:'image/jpeg'}))}
 return {code,url,cartoon,questions}
}
const bookName=k=>'Simulacro '+k.slice(0,-1)+' · '+(k.endsWith('m')?'Matemáticas':'Ciencias Naturales');
const booksKey=k=>'libro-'+k;
function booksState(k){return st.sheets?.[booksKey(k)]}
function replaceBook(k,v){st.sheets??={};st.sheets[booksKey(k)]=v;save()}
function dropCache(k){let a=bookCache[k];if(a){URL.revokeObjectURL(a.url);if(a.cartoon)URL.revokeObjectURL(a.cartoon);delete bookCache[k]}}
async function importBooks(input){
 let chosen=Array.from(input.files);input.value='';if(!chosen.length)return;
 const good=[],messages=[];let v14=null;
 dialog('<h2>Leyendo sus PDF</h2><p id="readprogress">El análisis se realiza en este navegador.</p>');
 for(const f of chosen){
  try{
   if($('#readprogress'))$('#readprogress').textContent='Comprobando '+f.name;
   if(!f.size||f.size>8000000)throw Error('Utilice el archivo PDF original de la prueba.');
   const book=await readBook(f);
   if(!book){
    if(chosen.length>1)throw Error('Abra los simulacros 14 de uno en uno. Use las copias legibles para 8 y 13.');
    let data;try{data=await parse14(f)}catch{throw Error('Esta copia no coincide con las versiones compatibles. Para el 8 elija PRUEBA CIENCIAS NATURALES.pdf o PRUEBAS MATEMATICAS.pdf, sin contraseña. Para el 13 elija el original de Ciencias de 126 páginas.')}
    v14={...data,url:URL.createObjectURL(f)};continue
   }
   const k=book.code;dropCache(k);bookCache[k]=book;
   try{await bookStore('put',k,f);st.installed??={};st.installed[k]=true;save()}catch{messages.push('Sin espacio local para conservar '+bookName(k)+'. Se puede utilizar durante esta visita.')}
   if(!good.includes(k))good.push(k)
  }catch(e){messages.push(f.name+' · '+e.message)}
 }
 closeDlg();$('#modal').innerHTML='';
 if(v14){if(pdf)URL.revokeObjectURL(pdf.url);pdf=v14;st.sheets??={};st.sheets[pdf.area]??={ans:{},i:1,left:18000};sheetRun();return}
 nav('exam');
 if(messages.length)dialog('<h2>Resultado de la importación</h2><p>'+good.length+' cuadernillos disponibles en esta sesión.</p>'+messages.map(m=>'<p>'+esc(m)+'</p>').join('')+btn('Cerrar','closeDlg()'));
 else if(good.length===1)openBook(good[0]);
 else toast('Se incorporaron '+good.reduce((n,k)=>n+bookCache[k].questions.length,0)+' preguntas a sus simulacros.')
}
function libraryBooks(){
 return '<section class="card stack top"><div class="row">'+box('p')+'<div><h2>Mis simulacros</h2><small>El Profe Curioso · David Tuirán</small></div></div><p>Incorpore sus PDF originales una sola vez en este navegador. Las preguntas y las justificaciones se leen aquí, sin enviar los archivos a internet.</p><input hidden type="file" multiple accept=".pdf,application/pdf" id="pdfFile" onchange="importBooks(this)"><div class="tabs">'+btn('Importar mis PDF',"document.getElementById('pdfFile').click()",'download')+(pdf?btn('Volver al 14','sheetRun()','arrow','secondary'):'')+'</div><div class="bcards">'+['13c','8c','8m'].map(k=>{
 let has=st.installed?.[k]||bookCache[k],x=booksState(k),n=layouts[k].refs.length,count=x?Object.keys(x.ans).length:0;
 return '<article class="bitem"><div class="between">'+box(k.at(-1))+pill(x?.end?x.score+' / '+n+' aciertos':has?(count?count+' / '+n:'Disponible'):'Requiere PDF')+'</div><div><small>Simulacro '+k.slice(0,-1)+'</small><h3>'+modules[k.at(-1)][0]+'</h3></div><div><small>'+n+' preguntas · '+(n===46?'2':'5')+' horas</small>'+meter(100*count/n)+'</div>'+btn(has?(x?.end?'Ver resultado':count?'Continuar':'Abrir prueba'):'Elegir PDF',has?"openBook('"+k+"')":"document.getElementById('pdfFile').click()",has?'arrow':'p','secondary')+'</article>'
 }).join('')+'</div><details><summary>PDF compatibles y privacidad</summary><p class="sub">Para el 8 use las dos pruebas de 27 páginas sin contraseña. Para el 13 use Ciencias de 126 páginas. El 14 conserva su hoja de calificación y se abre de uno en uno. Los documentos escaneados, impresos de nuevo o cifrados no se reconocen. La importación se guarda por navegador en este dispositivo y no se incluye en la copia JSON.</p></details></section>'
}
async function openBook(k){
 try{
 if(!bookCache[k]){let f=await bookStore('get',k);if(!f)throw Error();let book=await readBook(f);if(book?.code!==k)throw Error();bookCache[k]=book}
 }catch{if(st.installed)delete st.installed[k];save();render();return toast('Vuelva a elegir el PDF original para recuperar el contenido.')}
 currentBook=k;reviewMode='';nav('bookStart')
}
function bookStart(){
 let k=currentBook,x=booksState(k),n=bookCache[k].questions.length;
 let h='<div class="prose stack">'+go('Mis simulacros','exam','back','plain')+'<div class="card stack"><div class="row">'+box(k.at(-1))+'<div><small>El Profe Curioso · '+n+' preguntas</small><h2>'+bookName(k)+'</h2></div></div>';
 if(x?.end)h+=bookSummary(k,x);
 else if(x)h+='<div class="note">'+Object.keys(x.ans).length+' de '+n+' respondidas · '+(x.mode==='test'?clock(x.left)+' restantes':'Corrección inmediata')+'</div>'+btn('Reanudar','launchBook()','play');
 else h+='<h3>Elija cómo responder</h3>'+row('target','Práctica con retroalimentación','Después de cada respuesta verá la clave, una orientación y la justificación del PDF. Sin límite de tiempo.',"newBook('study')")+row('time','Simulacro cronometrado',(n===46?'2':'5')+' horas · Puede cambiar respuestas hasta entregar. La corrección se muestra al final.',"newBook('test')");
 return h+'<details><summary>Contenido · '+notebook[k].groups.length+' situaciones</summary><div class="stack">'+notebook[k].groups.map((name,i)=>{let q=bookCache[k].questions.filter(a=>a.group===i);return '<div class="between sub"><b>'+q[0].num+'–'+q.at(-1).num+'</b><span>'+esc(name)+'</span></div>'}).join('')+'</div></details><div class="tabs"><a href="'+bookCache[k].url+'" target="_blank" rel="noopener">Abrir mi PDF ↗</a>'+(x?btn('Nuevo intento','resetBook()','repeat','secondary'):'')+btn('Quitar PDF','removeBook()','','plain')+'</div></div></div>'
}
function bookSummary(k,x){
 let data=bookCache[k].questions,n=data.length,a=data.filter(q=>q.key===x.ans[q.num]).length,marked=Object.keys(x.ans).length;
 let components=k==='13c'?['p','l','q','c','s'].map((m,j)=>[modules[m][0],data.slice([0,48,60,72,114][j],[48,60,72,114,140][j])]):notebook[k].groups.map((g,j)=>[g,data.filter(q=>q.group===j)]);
 return '<div class="between"><div><div class="eyebrow">Resultado · '+esc(x.date)+'</div><h2>'+a+' de '+n+' aciertos</h2><p>'+(marked-a)+' errores · '+(n-marked)+' omitidas</p><small>Tiempo activo · '+clock(x.spent)+'</small></div><div class="ring" style="--pct:'+a/n*100+'%"><div><b>'+fmt(a*100/n).replace(/(,\\d)\\d+/,'$1')+' %</b></div></div></div><div class="tabs">'+btn('Revisar todas',"beginReview('all')",'test')+(n>a?btn('Ver fallos y omitidas',"beginReview('miss')",'repeat','secondary'):'')+(Object.values(x.flags).some(Boolean)?btn('Marcadas',"beginReview('flag')",'flag','secondary'):'')+'</div><small>Porcentaje de aciertos sobre el total de preguntas. Puntaje de práctica sin ponderación oficial.</small>'+trapReport(k,x)+components.map(([label,list])=>{let right=list.filter(q=>x.ans[q.num]===q.key).length;return '<div><div class="between sub"><span>'+esc(label)+'</span><b>'+right+'/'+list.length+'</b></div>'+meter(right/list.length*100)+'</div>'}).join('')
}
function newBook(mode){
 const k=currentBook;replaceBook(k,{mode,ans:{},flags:{},i:1,left:k==='13c'?18000:7200,spent:0,end:false,since:0});launchBook()
}
function launchBook(){let x=booksState(currentBook);reviewMode='';if(!x.end)x.since=Date.now();save();nav('bookQuiz')}
function beginReview(mode){reviewMode=mode;let x=booksState(currentBook);x.i=filteredBook()[0].num;nav('bookQuiz')}
function filteredBook(){let r=booksState(currentBook);return bookCache[currentBook].questions.filter(q=>reviewMode==='miss'?r.ans[q.num]!==q.key:reviewMode==='flag'?r.flags[q.num]:true)}
function resetBook(){dialog('<h2>¿Empezar un nuevo intento?</h2><p>Se reemplazarán las respuestas de este cuadernillo. Sus otras pruebas se conservan.</p>'+btn('Nuevo intento','closeDlg();replaceBook(currentBook,null);render()')+btn('Cancelar','closeDlg()','','secondary'))}
async function removeBook(){if(!confirm('¿Quitar la copia de este PDF del navegador? Se conservarán sus marcas y resultados.'))return;try{await bookStore('del',currentBook)}catch{if(st.installed?.[currentBook])return toast('No se pudo retirar la copia. Intente de nuevo.')}dropCache(currentBook);if(st.installed)delete st.installed[currentBook];save();nav('exam')}
function pauseBook(){
 if(route!=='bookQuiz')return;let x=booksState(currentBook);if(!x?.since)return;
 let delta=sec(x);x.spent+=delta;x.left=Math.max(0,x.left-delta);x.since=0;save()
}
function bookTime(x){return clock(x.mode==='test'?Math.max(0,x.left-sec(x)):x.spent+sec(x))}
function bookTick(){
 if(route!=='bookQuiz')return;let x=booksState(currentBook);if(!x?.since||x.end)return;
 if(x.mode==='test'&&x.left<=sec(x)){endBook();toast('Se agotó el tiempo y se calificaron sus respuestas.');return}
 if($('#bclock'))$('#bclock').textContent=bookTime(x)
}
setInterval(bookTick,500);
addEventListener('pagehide',pauseBook);
addEventListener('pageshow',()=>{if(route==='bookQuiz'&&!booksState(currentBook).end)launchBook()});
function askBookEnd(){let x=booksState(currentBook);dialog('<h2>¿Calificar su intento?</h2><p>Quedan '+(bookCache[currentBook].questions.length-Object.keys(x.ans).length)+' sin responder. Las omitidas cuentan en el total y no suman aciertos.</p>'+btn('Entregar y calificar','endBook()','ok')+btn('Seguir respondiendo','closeDlg()','','secondary'))}
function endBook(){
 closeDlg();pauseBook();let x=booksState(currentBook);x.end=true;x.date=today();x.score=bookCache[currentBook].questions.filter(q=>x.ans[q.num]===q.key).length;save();nav('bookStart')
}
function bookJump(i){let x=booksState(currentBook);x.i=i;save();render();scrollTo(0,0)}
function bookMark(){let x=booksState(currentBook);if(x.end)return;x.flags[x.i]=!x.flags[x.i];save();render()}
function bookAnswer(v){
 let x=booksState(currentBook);if(x.end||x.mode==='study'&&x.ans[x.i])return;
 if(x.mode==='test'&&x.left<=sec(x))return endBook();
 if(v===x.ans[x.i])delete x.ans[x.i];else x.ans[x.i]=v;save();render();
 if(x.mode==='study')$('#bfeedback')?.scrollIntoView({block:'start'})
}


function bookletText(s){
 return esc(s).replace(/\s+([.,;!?])/g,'$1').replace(/([a-záéíóú])“/g,'$1 “').replace(/\s*•\s*/g,'<br>• ')
}
function bookCase(q,book){
 let s=bookletText(q.caseText);
 if(book.code==='13c'&&q.num>=49&&q.num<=51)s+='<img class="cartoon" alt="Caricatura de lectura crítica descrita en el caso" src="'+book.cartoon+'">';
 if(book.code==='13c'&&q.num>=67&&q.num<=69)s=s.replace(/Sede Total Presencial Virtual Mixta A (\d+ \d+ \d+ \d+) B (\d+ \d+ \d+ \d+) C (\d+ \d+ \d+ \d+)/,(_,a,b,c)=>'<div class="tableWrap"><table><thead><tr><th>Sede</th><th>Total</th><th>Presencial</th><th>Virtual</th><th>Mixta</th></tr></thead><tbody>'+[a,b,c].map((v,i)=>'<tr><th>'+'ABC'[i]+'</th><td>'+v.split(' ').join('</td><td>')+'</td></tr>').join('')+'</tbody></table></div>');
 return s
}
function bookWhy(q,k,answer){
 let s=bookletText(q.why).replace(/^Justificación(?: analítica)?:\s*/i,'');
 if(k==='13c'){
 // Las nueve expresiones del PDF que son imágenes se presentan en texto legible.
 const math={68:['98/250 × 100 = 39,2 % · 97/250 × 100 = 38,8 % · 55/250 × 100 = 22 %','(45 + 35 + 40) / 3 = 40 %'],69:['A = 36/80 = 45 % · B = 42/120 = 35 % · C = 20/50 = 40 %'],70:['(40 × 20 + 100 × 6 + 60 × 15) / 200 = 11,5','(20 + 6 + 15) / 3 ≈ 13,67'],71:['(20 + 6 + 15) / 3 ≈ 13,67'],72:['70 − 50 = 20 puntos porcentuales','(70 − 50) / 50 × 100 = 40 %','6/80 × 100 = 7,5 %']};
 let ix=0;if(math[q.num])s=s.replace(/:/g,()=>{let expr=math[q.num][ix++];return expr?': <span class="formula">'+expr+'</span>':':'});
 s=s.replace(/(?:Distractor )?\b([ABC])\s*[-—–]\s*(?=Distractor|[Ii]nsuficiencia|[Aa]cción|[Pp]rocedimiento|[Ee]rror|[Oo]misión)/g,(_,v)=>'<br><br><strong class="'+(v===answer?'wrong':'')+'">Opción '+v+(v===answer?' · Su elección':'')+'</strong> — ');
 if(q.num===6)s=s.replace(/aprender; a$/,'aprender […]');
 }else{
 s=s.replace(/(La opción |La alternativa )([ABC])\b/g,(_,intro,v)=>(v===q.key?'':'<br><br>')+'<strong class="'+(v===answer&&v!==q.key?'wrong':'')+'">'+intro+v+'</strong>')
 }
 return s
}
function bookQuiz(){
 let k=currentBook,x=booksState(k),book=bookCache[k],i=x.i,q=book.questions[i-1],qs=filteredBook(),j=qs.findIndex(v=>v.num===i),a=x.ans[i],n=Object.keys(x.ans).length,total=book.questions.length,correct=q.key===a,check=x.end||x.mode==='study'&&a;
 const link=(p,t)=>'<a target="_blank" rel="noopener" class="sub" href="'+book.url+'#page='+p+'">'+t+' · pág. '+p+' ↗</a>';
 const controls='<div class="between wrap bookActions">'+(j>0?btn('Anterior','bookJump('+qs[j-1].num+')','back','secondary'):'')+(!x.end?btn(x.flags[i]?'Desmarcar':'Marcar','bookMark()','flag',x.flags[i]?'':'secondary'):'')+(j+1<qs.length?btn('Siguiente','bookJump('+qs[j+1].num+')','arrow'):x.end?go('Ver resultados','bookStart','q',''):btn('Calificar','askBookEnd()','ok'))+'</div>';
 const map=qs.map(v=>{let y=x.ans[v.num],seen=x.end||x.mode==='study'&&y;return '<button aria-label="Pregunta '+v.num+'" class="'+(v.num===i?'current ':'')+(x.flags[v.num]?'flag ':'')+(seen?(y===v.key?'success':y?'wrong':'missed'):y?'success':'')+'" onclick="bookJump('+v.num+')">'+v.num+'</button>'}).join('');
 const options=q.opts.map((v,j)=>{let key='ABC'[j];return '<button class="opt '+(check?(key===q.key?'success':a===key?'wrong':''):key===a?'chosen':'')+'" '+(check?'disabled':'onclick="bookAnswer(\''+key+'\')"')+'><b>'+key+'</b><span>'+bookletText(v)+(key===a?' <strong>· Su elección</strong>':'')+(check&&key===q.key?' <strong>✓</strong>':'')+'</span></button>'}).join('');
 const feedback=check?'<div class="stack split" id="bfeedback"><div class="notice '+(correct?'success':'')+'"><strong>'+(correct?'Correcta':!a?'Omitida':'Incorrecta')+'</strong> · Clave del cuadernillo <b>'+q.key+'</b></div><section class="note"><strong>Comentario de Doces</strong><p>'+esc(q.note)+'</p></section><section class="stack"><div class="between wrap"><h3>Justificación del Profe Curioso</h3>'+link(q.guide,'Consultar PDF')+'</div><p class="fromBook">'+bookWhy(q,k,a)+'</p></section></div>':'';
 return '<article class="quiz stack"><div class="card stack"><div class="between wrap"><strong>'+bookName(k)+'</strong>'+(x.end?go('Resultados','bookStart','q','secondary'):'<span id="bclock" class="timer">'+bookTime(x)+'</span>'+go('Pausar','bookStart','pause','secondary'))+'</div><div><div class="between"><b>Pregunta '+i+' de '+total+'</b><small>'+(x.end?'Revisión '+(j+1)+' / '+qs.length:n+' respondidas')+'</small></div>'+meter(x.end?100*(j+1)/qs.length:100*n/total)+'</div><details><summary>Hoja de respuestas · '+Object.values(x.flags).filter(Boolean).length+' marcadas</summary><div class="palette">'+map+'</div></details></div><div class="card stack"><div class="between wrap">'+pill('Situación '+(q.group+1)) +link(q.page,'Enunciado')+'</div><details class="case" open><summary>Leer la situación</summary><div>'+bookCase(q,book)+'</div></details><h3>'+bookletText(q.ask)+'</h3>'+options +feedback+controls+(x.end?'<small>Repaso · '+esc(q.topic)+'</small>':btn('Entregar ahora','askBookEnd()','','plain'))+'</div></article>'
}


function trapReport(k,x){
 if(k!=='13c')return '';
 const labels=['Insuficiencia técnica','Acción descontextualizada','Procedimiento administrativo secundario'];
 const help=['Revise si la estrategia atiende todas las condiciones y cómo comprobaría su efecto.','Identifique qué necesidad, población o momento concreto deja de atender la respuesta.','Distinga una actuación directa de una gestión que solo la acompaña o viene después.'];
 const counts=[[],[],[]];
 for(let q of bookCache[k].questions){
  if(!x.ans[q.num]||x.ans[q.num]===q.key)continue;
  for(let part of q.why.matchAll(/(?:Distractor )?\b([ABC])\s*[-—–]\s*(?:Distractor por )?(insuficiencia técnica|acción descontextualizada|procedimiento administrativo secundario)/gi)){
   if(x.ans[q.num]===part[1]){
    let j=labels.findIndex(l=>l.toLowerCase()===part[2].toLowerCase());
    if(j>=0)counts[j].push(q.num);break
   }
  }
 }
 const order=[0,1,2].filter(i=>counts[i].length).sort((a,b)=>counts[b].length-counts[a].length);
 if(!order.length)return '';
 return '<div class="split stack"><h3>¿Qué distractores eligió?</h3><small>Clasificación del cuadernillo para los errores contestados. Las omisiones se cuentan aparte.</small>'+order.map(i=>'<details><summary>'+labels[i]+' · '+counts[i].length+'</summary><p>'+help[i]+'</p><div class="palette">'+counts[i].map(n=>'<button onclick="reviewAt('+n+')">'+n+'</button>').join('')+'</div></details>').join('')+'</div>'
}
function reviewAt(n){reviewMode='miss';booksState(currentBook).i=n;nav('bookQuiz')}

