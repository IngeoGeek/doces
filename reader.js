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

const catalog={'14c':140,'14m':140,'13c':140,'8c':46,'8m':46};
const specializedName='Banco de preguntas especializadas';
const localPackage='banco-especializado-v3';
const embedded=typeof privateBooks!=='undefined';
const groupsOf=k=>[...new Set(bookCache[k].questions.map(q=>q.topic))];
function buildCollection(section){
 const cache={};
 if(!section||!Array.isArray(section.preguntas)||section.preguntas.length!==512)throw Error('El banco debe contener los cinco simulacros.');
 const resources=section.recursos||{};
 function figure(id){
  if(!id)return '';
  const v=resources[id];
  if(typeof v!=='string'||!/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(v))throw Error('Imagen incompatible.');
  return v
 }
 for(let [code,n] of Object.entries(catalog)){
  const all=section.preguntas.filter(q=>q.id_simulacro===code).sort((a,b)=>a.numero-b.numero);
  if(all.length!==n)throw Error('Cantidad incorrecta de preguntas.');
  let questions=all.map((q,i)=>{
   let options=['A','B','C'].map(l=>q.opciones?.[l]);
   if(q.numero!==i+1||!['A','B','C'].includes(q.respuesta_correcta)||!Number.isInteger(q.situacion_numero)||q.situacion_numero<1||![q.tema,q.pregunta,q.situacion,q.justificacion,...options].every(v=>typeof v==='string'&&v.trim())||q.texto_respuesta!==q.opciones[q.respuesta_correcta])throw Error('Contenido inconsistente en '+code+' pregunta '+(i+1));
   return {num:i+1,topic:q.tema,group:q.situacion_numero-1,caseText:q.situacion,ask:q.pregunta,opts:options,key:q.respuesta_correcta,why:q.justificacion,note:(q.comentario||q.competencia||'').replace('El PDF deja inconclusa','El original deja inconclusa'),pic:figure(q.imagen),solutionPic:figure(q.imagen_justificacion),ready:true}
  });
  if(new Set(questions.map(q=>q.topic)).size!==(n===140?41:10))throw Error('Revise las situaciones de la prueba '+code);
  cache[code]={code,questions}
 }
 return cache
}
function migrateSheets(){
 let changed=false;
 for(const a of ['c','m']){
  let x=st.sheets?.[a],id=booksKey('14'+a);
  if(!x||st.sheets[id]||!bookCache['14'+a])continue;
  let left=Math.min(18000,Math.max(0,x.left??18000)),ans=x.ans||{};
  st.sheets[id]={mode:'test',ans,flags:{},i:Math.max(1,Math.min(140,x.i||1)),left,spent:18000-left,end:!!x.end,since:0,score:bookCache['14'+a].questions.filter(q=>q.key===ans[q.num]).length,date:x.end?'Intento anterior':''};changed=true;
 }
 if(changed)save();
}
function attachCollection(c){
 Object.assign(bookCache,c);migrateSheets()
}
async function loadCollection(){
 try{
  if(embedded){attachCollection(buildCollection(privateBooks));return}
  let data=await bookStore('get',localPackage);if(data)attachCollection(buildCollection(data));
 }catch(e){console.warn('Banco local no disponible.')}
 if(route==='exam')render();
}
async function importCollection(el){
 let f=el.files[0];el.value='';if(!f)return;
 try{
  if(f.size>24000000)throw Error('El archivo excede el tamaño admitido.');
  let section=JSON.parse(await f.text())[specializedName],c=buildCollection(section);
  let kept=true;try{await bookStore('put',localPackage,section)}catch{kept=false}
  attachCollection(c);nav('exam');toast(kept?'5 simulacros disponibles · 512 preguntas':'Cinco pruebas activas durante esta visita. No hay espacio para guardarlas.');
 }catch(e){toast('Revise el JSON del banco. '+e.message.slice(0,110))}
}
function libraryBooks(){
 let ready=Object.keys(catalog).filter(k=>bookCache[k]||st.installed?.[k]).length;
 let ordered=Object.keys(catalog).sort((a,b)=>Number(b.startsWith('14'))-Number(a.startsWith('14'))||Number(b.endsWith(st.area))-Number(a.endsWith(st.area)));
 const picker=embedded?'':'<input id="bundle" hidden type="file" accept=".json,application/json" onchange="importCollection(this)">';
 let action=embedded?'':btn('Activar banco con JSON',"document.getElementById('bundle').click()",'download',ready===5?'secondary':'');
 let intro=ready===5?'<p>Elija una prueba y responda aquí. Puede recibir la explicación en cada pregunta o ver la calificación completa al terminar.</p>':'<p>Active los cinco simulacros en este navegador con su archivo Banco_preguntas_Doces.json. Sus respuestas y explicaciones quedan guardadas en el dispositivo.</p>'+action;
 return '<section id="special" class="card stack top"><div class="between wrap"><div class="row">'+box('test')+'<div><h2>Mis simulacros</h2><small>Banco de preguntas especializadas</small></div></div>'+pill(ready===5?'512 preguntas':ready+' de 5 disponibles','ok')+'</div>'+picker+intro+'<div class="bcards">'+ordered.map(k=>{
 let x=booksState(k),n=catalog[k],count=x?Object.keys(x.ans).length:0,active=bookCache[k]||st.installed?.[k];
 return '<article class="bitem"><div class="between">'+box(k.at(-1))+pill(x?.end?x.score+' / '+n+' aciertos':active?(count?count+' / '+n:'Disponible'):'Sin activar')+'</div><div><h3>Simulacro '+k.slice(0,-1)+'</h3><span class="sub">'+modules[k.at(-1)][0]+'</span></div><div><small>'+n+' preguntas · '+(n===46?'2':'5')+' horas</small>'+meter(100*count/n)+'</div>'+btn(active?(x?.end?'Ver resultado':x?'Continuar':'Abrir prueba'):'Activar',active?"openBook('"+k+"')":"document.getElementById('bundle').click()",active?'arrow':'download',k.startsWith('14')?'':'secondary')+'</article>'
 }).join('')+'</div>'+(ready===5&&!embedded?'<details><summary>Administrar banco local</summary><p>El banco se conserva en este navegador. Puede cargar una copia actualizada sin perder sus respuestas.</p>'+action+'</details>':'')+'</section>'
}
async function openBook(k){
 try{
 if(!bookCache[k]){let f=await bookStore('get',k);if(!f)throw Error();let book=await readBook(f);if(book?.code!==k)throw Error();bookCache[k]=book}
 }catch{if(st.installed)delete st.installed[k];save();render();return toast('Active este dispositivo con su banco JSON.')}
 currentBook=k;reviewMode='';nav('bookStart')
}
function showIllustration(pic,caption){
 if(!pic)return '';
 return '<figure class="bookFig"><button class="magnify" aria-label="Ampliar imagen" onclick="expandImage(this)"><img class="cartoon" alt="'+esc(caption)+'" src="'+pic+'"></button><figcaption>'+esc(caption)+' · Toque para ampliar</figcaption></figure>'
}
function expandImage(b){
 const pic=b.querySelector('img');dialog('<div class="zoomFigure"><img src="'+pic.src+'" alt="'+esc(pic.alt)+'"></div>'+btn('Cerrar','closeDlg()'));$('#modal').classList.add('zoomModal');$('#modal').addEventListener('close',()=>$('#modal').classList.remove('zoomModal'),{once:true})
}
function tableMarkup(h,rs){
 return '<div class="tableWrap"><table><thead><tr>'+h.map(s=>'<th>'+esc(s)+'</th>').join('')+'</tr></thead><tbody>'+rs.map(row=>'<tr>'+row.map((s,i)=>i?'<td>'+esc(s)+'</td>':'<th>'+esc(s)+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
function tables14(s){
 return s.replace(/Sede Familias inscritas Sesión 1 Sesión 2 Sesión 3 ((?:A|B|C|Total) [\d ]+ B [\d ]+ C [\d ]+ Total [\d ]+)/,(_,t)=>tableMarkup(['Sede','Inscritas','S1','S2','S3'],t.trim().split(/ (?=[ABC]|Total)/).map(r=>r.split(' '))))
 .replace(/Candidato Rendimiento académico Asistencia \(%\) (Ana \d+ \d+ Bruno \d+ \d+ Carla \d+ \d+ Dairo \d+ \d+)/,(_,t)=>tableMarkup(['Candidato','Rendimiento','Asistencia (%)'],t.split(/ (?=[A-Z])/).map(r=>r.split(' '))))
 .replace(/Exposición Protocolo A Protocolo B (Sombra [\d/]+ [\d/]+ Sol [\d/]+ [\d/]+ Total [\d/]+ [\d/]+)/,(_,t)=>tableMarkup(['Exposición','Protocolo A','Protocolo B'],t.split(/ (?=[A-Z])/).map(r=>r.split(' '))))
 .replace(/Candidato Promedio simple Ponderación 70-30 (Ana [\d, ]+Bruno [\d, ]+Carla [\d, ]+Dairo [\d, ]+)/,(_,t)=>tableMarkup(['Candidato','Promedio','70 / 30'],t.trim().split(/ (?=[A-Z])/).map(r=>r.split(' '))))
 .replace(/Candidato Puesto en Puesto en asistencia Suma rendimiento (Ana [\d ]+Bruno [\d ]+Carla [\d ]+Dairo [\d ]+)/,(_,t)=>tableMarkup(['Candidato','Rend.','Asist.','Suma'],t.trim().split(/ (?=[A-Z])/).map(r=>r.split(' '))))
}



function bookStart(){
 let k=currentBook,x=booksState(k),n=bookCache[k].questions.length;
 let h='<div class="prose stack">'+go('Mis simulacros','exam','back','plain')+'<div class="card stack"><div class="row">'+box(k.at(-1))+'<div><small>Banco especializado · '+n+' preguntas</small><h2>'+bookName(k)+'</h2></div></div>';
 if(x?.end)h+=bookSummary(k,x);
 else if(x)h+='<div class="note">'+Object.keys(x.ans).length+' de '+n+' respondidas · '+(x.mode==='test'?clock(x.left)+' restantes':'Corrección inmediata')+'</div>'+btn('Reanudar','launchBook()','play');
 else h+='<h3>Elija cómo responder</h3>'+row('target','Práctica con retroalimentación','Después de cada respuesta verá la clave, una orientación y la justificación de la respuesta. Sin límite de tiempo.',"newBook('study')")+row('time','Simulacro cronometrado',(n===46?'2':'5')+' horas · Puede cambiar respuestas hasta entregar. La corrección se muestra al final.',"newBook('test')");
 return h+'<details><summary>Contenido · '+groupsOf(k).length+' situaciones</summary><div class="stack">'+groupsOf(k).map((name,i)=>{let q=bookCache[k].questions.filter(a=>a.group===i);return '<div class="between sub"><b>'+q[0].num+'–'+q.at(-1).num+'</b><span>'+esc(name)+'</span></div>'}).join('')+'</div></details><div class="tabs">'+(x?btn('Nuevo intento','resetBook()','repeat','secondary'):'')+'</div></div></div>'
}
function bookSummary(k,x){
 let data=bookCache[k].questions,n=data.length,a=data.filter(q=>q.key===x.ans[q.num]).length,marked=Object.keys(x.ans).length;
 let components=n===140?['p','l','q',k.at(-1),'s'].map((m,j)=>[modules[m][0],data.slice([0,48,60,72,114][j],[48,60,72,114,140][j])]):groupsOf(k).map((g,j)=>[g,data.filter(q=>q.group===j)]);
 return '<div class="between"><div><div class="eyebrow">Resultado · '+esc(x.date)+'</div><h2>'+a+' de '+n+' aciertos</h2><p>'+(marked-a)+' errores · '+(n-marked)+' omitidas</p><small>Tiempo activo · '+clock(x.spent)+'</small></div><div class="ring" style="--pct:'+a/n*100+'%"><div><b>'+fmt(a*100/n).replace(/(,\\d)\\d+/,'$1')+' %</b></div></div></div><div class="tabs">'+btn('Revisar todas',"beginReview('all')",'test')+(n>a?btn('Ver fallos y omitidas',"beginReview('miss')",'repeat','secondary'):'')+(Object.values(x.flags).some(Boolean)?btn('Marcadas',"beginReview('flag')",'flag','secondary'):'')+'</div><small>Porcentaje de aciertos sobre el total de preguntas. Puntaje de práctica sin ponderación oficial.</small>'+trapReport(k,x)+components.map(([label,list])=>{let right=list.filter(q=>x.ans[q.num]===q.key).length;return '<div><div class="between sub"><span>'+esc(label)+'</span><b>'+right+'/'+list.length+'</b></div>'+meter(right/list.length*100)+'</div>'}).join('')
}
function newBook(mode){
 const k=currentBook;replaceBook(k,{mode,ans:{},flags:{},i:1,left:catalog[k]===140?18000:7200,spent:0,end:false,since:0});launchBook()
}
function launchBook(){let x=booksState(currentBook);reviewMode='';if(!x.end)x.since=Date.now();save();nav('bookQuiz')}
function beginReview(mode){reviewMode=mode;let x=booksState(currentBook);x.i=filteredBook()[0].num;nav('bookQuiz')}
function filteredBook(){let r=booksState(currentBook);return bookCache[currentBook].questions.filter(q=>reviewMode==='miss'?r.ans[q.num]!==q.key:reviewMode==='flag'?r.flags[q.num]:true)}
function resetBook(){dialog('<h2>¿Empezar un nuevo intento?</h2><p>Se reemplazarán las respuestas de este cuadernillo. Sus otras pruebas se conservan.</p>'+btn('Nuevo intento','closeDlg();replaceBook(currentBook,null);render()')+btn('Cancelar','closeDlg()','','secondary'))}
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
 if(book.code.startsWith('14'))s=tables14(s);
 if(q.pic||book.cartoon&&q.num>=49&&q.num<=51)s+=showIllustration(q.pic||book.cartoon,q.num<52?'Caricatura del caso':'Gráfica del caso');
 if(book.code==='13c'&&q.num>=67&&q.num<=69)s=s.replace(/Sede Total Presencial Virtual Mixta A (\d+ \d+ \d+ \d+) B (\d+ \d+ \d+ \d+) C (\d+ \d+ \d+ \d+)/,(_,a,b,c)=>'<div class="tableWrap"><table><thead><tr><th>Sede</th><th>Total</th><th>Presencial</th><th>Virtual</th><th>Mixta</th></tr></thead><tbody>'+[a,b,c].map((v,i)=>'<tr><th>'+'ABC'[i]+'</th><td>'+v.split(' ').join('</td><td>')+'</td></tr>').join('')+'</tbody></table></div>');
 return s
}
function bookWhy(q,k,answer){
 let s=bookletText(q.why).replace(/^Justificación(?: analítica)?:\s*/i,'');
 if(catalog[k]===140){
 // Las nueve expresiones del PDF que son imágenes se presentan en texto legible.
 const math={68:['98/250 × 100 = 39,2 % · 97/250 × 100 = 38,8 % · 55/250 × 100 = 22 %','(45 + 35 + 40) / 3 = 40 %'],69:['A = 36/80 = 45 % · B = 42/120 = 35 % · C = 20/50 = 40 %'],70:['(40 × 20 + 100 × 6 + 60 × 15) / 200 = 11,5','(20 + 6 + 15) / 3 ≈ 13,67'],71:['(20 + 6 + 15) / 3 ≈ 13,67'],72:['70 − 50 = 20 puntos porcentuales','(70 − 50) / 50 × 100 = 40 %','6/80 × 100 = 7,5 %']};
 let ix=0;if(!q.ready&&math[q.num])s=s.replace(/:/g,()=>{let expr=math[q.num][ix++];return expr?': <span class="formula">'+expr+'</span>':':'});
 if(k.startsWith('14'))s=tables14(s).replace('TIPIFICACIÓN DE DISTRACTORES','<br><br><strong>Análisis de las otras opciones</strong>').replace(/■\s*(?=[ABC]\s*[.\-—–])/g,'').replace(/■/g,'<br>• ');
 s=s.replace(/(?:Distractor )?\b([ABC])\s*[-—–.]\s*(?=Distractor|[Ii]nsuficiencia|[Aa]cción|[Pp]rocedimiento|[Ee]rror|[Oo]misión)/g,(_,v)=>'<br><br><strong class="'+(v===answer?'wrong':'')+'">Opción '+v+(v===answer?' · Su elección':'')+'</strong> — ');
 if(q.num===6)s=s.replace(/aprender; a$/,'aprender […]');
 }else{
 s=s.replace(/(La opción |La alternativa )([ABC])\b/g,(_,intro,v)=>(v===q.key?'':'<br><br>')+'<strong class="'+(v===answer&&v!==q.key?'wrong':'')+'">'+intro+v+'</strong>')
 }
 return s
}
function bookQuiz(){
 let k=currentBook,x=booksState(k),book=bookCache[k],i=x.i,q=book.questions[i-1],qs=filteredBook(),j=qs.findIndex(v=>v.num===i),a=x.ans[i],n=Object.keys(x.ans).length,total=book.questions.length,correct=q.key===a,check=x.end||x.mode==='study'&&a;
 const controls='<div class="between wrap bookActions">'+(j>0?btn('Anterior','bookJump('+qs[j-1].num+')','back','secondary'):'')+(!x.end?btn(x.flags[i]?'Desmarcar':'Marcar','bookMark()','flag',x.flags[i]?'':'secondary'):'')+(j+1<qs.length?btn('Siguiente','bookJump('+qs[j+1].num+')','arrow'):x.end?go('Ver resultados','bookStart','q',''):btn('Calificar','askBookEnd()','ok'))+'</div>';
 const map=qs.map(v=>{let y=x.ans[v.num],seen=x.end||x.mode==='study'&&y;return '<button aria-label="Pregunta '+v.num+'" class="'+(v.num===i?'current ':'')+(x.flags[v.num]?'flag ':'')+(seen?(y===v.key?'success':y?'wrong':'missed'):y?'success':'')+'" onclick="bookJump('+v.num+')">'+v.num+'</button>'}).join('');
 const options=q.opts.map((v,j)=>{let key='ABC'[j];return '<button class="opt '+(check?(key===q.key?'success':a===key?'wrong':''):key===a?'chosen':'')+'" '+(check?'disabled':'onclick="bookAnswer(\''+key+'\')"')+'><b>'+key+'</b><span>'+bookletText(v)+(key===a?' <strong>· Su elección</strong>':'')+(check&&key===q.key?' <strong>✓</strong>':'')+'</span></button>'}).join('');
 const feedback=check?'<div class="stack split" id="bfeedback"><div class="notice '+(correct?'success':'')+'"><strong>'+(correct?'Correcta':!a?'Omitida':'Incorrecta')+'</strong> · Respuesta <b>'+q.key+'</b><p>'+esc(q.opts['ABC'.indexOf(q.key)])+'</p></div>'+(q.note?'<section class="note"><strong>'+(k.startsWith('14')?'Competencia evaluada':'Para repasar')+'</strong><p>'+esc(q.note)+'</p></section>':'')+'<section class="stack"><h3>Justificación</h3><div class="fromBook">'+bookWhy(q,k,a)+'</div>'+showIllustration(q.solutionPic,'Gráfica de la solución')+'</section></div>':'';
 return '<article class="quiz stack"><div class="card stack"><div class="between wrap"><strong>'+bookName(k)+'</strong>'+(x.end?go('Resultados','bookStart','q','secondary'):'<span id="bclock" class="timer">'+bookTime(x)+'</span>'+go('Pausar','bookStart','pause','secondary'))+'</div><div><div class="between"><b>Pregunta '+i+' de '+total+'</b><small>'+(x.end?'Revisión '+(j+1)+' / '+qs.length:n+' respondidas')+'</small></div>'+meter(x.end?100*(j+1)/qs.length:100*n/total)+'</div><details><summary>Hoja de respuestas · '+Object.values(x.flags).filter(Boolean).length+' marcadas</summary><div class="palette">'+map+'</div></details></div><div class="card stack"><div class="between wrap">'+pill('Situación '+(q.group+1)) +'<small>'+bookName(k)+'</small>'+'</div><details class="case" open><summary>Leer la situación</summary><div>'+bookCase(q,book)+'</div></details><h3>'+bookletText(q.ask)+'</h3>'+options +feedback+controls+(x.end?'<small>Repaso · '+esc(q.topic)+'</small>':btn('Entregar ahora','askBookEnd()','','plain'))+'</div></article>'
}


function trapReport(k,x){
 if(catalog[k]!==140)return '';
 const labels=['Insuficiencia técnica','Acción descontextualizada','Procedimiento administrativo secundario'];
 const help=['Revise si la estrategia atiende todas las condiciones y cómo comprobaría su efecto.','Identifique qué necesidad, población o momento concreto deja de atender la respuesta.','Distinga una actuación directa de una gestión que solo la acompaña o viene después.'];
 const counts=[[],[],[]];
 for(let q of bookCache[k].questions){
  if(!x.ans[q.num]||x.ans[q.num]===q.key)continue;
  for(let part of q.why.matchAll(/(?:Distractor )?\b([ABC])\s*[-—–.]\s*(?:Distractor por )?(insuficiencia técnica|acción descontextualizada|procedimiento administrativo secundario)/gi)){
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

