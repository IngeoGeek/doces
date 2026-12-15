'use strict';
// El cuadernillo permanece en memoria. No se transmiten el archivo ni sus claves.
let pdf=null;
async function parse14(file){
 if(file.size>8000000)throw Error('Seleccione uno de los dos PDF originales del simulacro 14.');
 const b=new Uint8Array(await file.arrayBuffer()),decode=new TextDecoder('windows-1252'),raw=decode.decode(b);
 if(!raw.startsWith('%PDF-'))throw Error('No es un PDF.');
 let keys={},pages={},guide={},area='';
 for(let section of raw.matchAll(/\bstream\r?\n/g)){
 let offset=section.index+section[0].length,tail=raw.indexOf('endstream',offset);
 if(tail<0||tail-offset>400000||b[offset]!==120)continue;
 if(b[tail-1]===10)tail--;if(b[tail-1]===13)tail--;let text;
 try{let data=new Blob([b.slice(offset,tail)]).stream().pipeThrough(new DecompressionStream('deflate'));let parts=[],size=0;for await(let v of data){size+=v.length;if(size>2000000)break;parts.push(v)}text=decode.decode(await new Blob(parts).arrayBuffer())}catch{continue}
 if(!text.includes('/Subtype/Header'))continue;
 let lines=[];
 for(let [_,chunk] of text.matchAll(/BT([\s\S]*?)ET/g)){
 let pos=/1 0 0 1 ([\d.]+) ([\d.]+) Tm/.exec(chunk);
 if(!pos)continue;
 let v=Array.from(chunk.matchAll(/\((.*?)\)/g),m=>m[1]).join('').trim();
 if(v)lines.push([+pos[1],+pos[2],v])
 }
 let pg=+(lines.find(([x,y,v])=>y<40&&/^\d+$/.test(v))||[])[2];
 if(!pg)continue;
 if(pg===4)area=lines.some(l=>/Matem/i.test(l[2]))?'m':'c';
 let num;
 for(let [x,y,v] of lines){
 if(pg<=56&&x<58&&y>40&&/^\d{1,3}\.$/.test(v))pages[parseInt(v)]=pg;
 if(pg>56&&x>63&&x<73&&/^\d{1,3}$/.test(v))num=+v;
 if(num&&x>119&&x<122&&/^[ABC]$/.test(v)){keys[num]=v;guide[num]=pg;num=null}
 }
 }
 if(!area||Array.from({length:140},(_,i)=>keys[i+1]).some(v=>!v))throw Error('No se pudieron leer las 140 claves. Utilice la versión original del simulacro 14, sin escanear ni imprimir de nuevo.');
 return {area,keys,pages,guide}
}
async function open14(el){
 let file=el.files[0];if(!file)return;
 toast('Revisando el cuadernillo en este dispositivo…');
 try{let data=await parse14(file);if(pdf)URL.revokeObjectURL(pdf.url);pdf={...data,url:URL.createObjectURL(file)};st.sheets??={};st.sheets[pdf.area]??={ans:{},i:1,left:18000};sheetRun();toast('Se reconocieron las 140 claves del PDF.')}catch(e){dialog('<h2>Revisar el archivo</h2><p>'+esc(e.message)+'</p>'+btn('Cerrar','closeDlg()'))}el.value=''
}
function sheetRun(){let x=st.sheets[pdf.area];if(!x.end)x.since=Date.now();save();nav('sheet')}
function sheetPause(){if(route!=='sheet'||!pdf)return;let x=st.sheets[pdf.area];if(x.since){x.left=Math.max(0,x.left-sec(x));x.since=0;save()}}
function sheetGo(i){let x=st.sheets[pdf.area];x.i=Math.max(1,Math.min(140,i));save();sheetPanel()}
function sheetAnswer(v){let x=st.sheets[pdf.area];if(x.end)return;x.ans[x.i]=v;sheetGo(x.i+1)}
function sheetEnd(){let x=st.sheets[pdf.area];sheetPause();x.end=true;save();closeDlg();sheetPanel()}
function sheetReset(){if(!confirm('¿Borrar solo las marcas de este cuadernillo y empezar de nuevo?'))return;st.sheets[pdf.area]={ans:{},i:1,left:18000};sheetRun()}
function sheet(){setTimeout(sheetPanel);return '<div class="between wrap top"><h2>Simulacro 14 · '+modules[pdf.area][0]+'</h2>'+go('Guardar y salir','exam','pause')+'</div><div class="book"><iframe title="Mi PDF local" src="'+pdf.url+'#page=4&view=FitH"></iframe><div class="card" id="marks"></div></div>'}
function sheetPanel(){
 if(!$('#marks'))return;
 let x=st.sheets[pdf.area],i=x.i,n=Object.keys(x.ans).length,pg=pdf.pages[i],ok=k=>x.ans[k]===pdf.keys[k],all=Array.from({length:140},(_,j)=>j+1);
 $('#marks').innerHTML='<div class="stack"><div class="between"><b>'+n+' / 140 marcadas</b><b id="pdfclock">'+clock(Math.max(0,x.left-sec(x)))+'</b></div>'+meter(n/1.4)+'<div class="between">'+btn('','sheetGo('+(i-1)+')','back','secondary')+'<h3>Pregunta '+i+'</h3>'+btn('','sheetGo('+(i+1)+')','arrow','secondary')+'</div><div class="center">'+['A','B','C'].map(v=>btn(v,"sheetAnswer('"+v+"')",'',x.ans[i]===v?'':'secondary')).join('')+'</div><a href="'+pdf.url+'#page='+(pg||4)+'" target="_blank" rel="noopener">Abrir PDF '+(pg?'· pág. '+pg:'en otra pestaña')+' ↗</a>'+(x.end?'<div class="note"><b>'+all.filter(ok).length+' aciertos de 140</b><p>Clave de la pregunta '+i+' · '+pdf.keys[i]+'</p><a target="_blank" rel="noopener" href="'+pdf.url+'#page='+pdf.guide[i]+'">Justificación · pág. '+pdf.guide[i]+' ↗</a></div>'+areasFor(pdf).map((k,j)=>'<div class="between sub">'+modules[k][0]+' <b>'+all.slice([0,48,60,72,114][j],[48,60,72,114,140][j]).filter(ok).length+'/'+modules[k][2]+'</b></div>').join(''):btn('Calificar hoja','confirm14()'))+'<details open><summary>Hoja de respuestas</summary><div class="palette">'+all.map(k=>'<button class="'+(k===i?'flag ':'')+(x.end?(ok(k)?'success':'wrong'):x.ans[k]?'success':'')+'" onclick="sheetGo('+k+')">'+k+'</button>').join('')+'</div></details>'+btn('Reiniciar hoja','sheetReset()','repeat','secondary')+'</div>'
}
function confirm14(){dialog('<h2>¿Calificar el cuadernillo?</h2><p>Las preguntas sin responder no suman. Podrá revisar las justificaciones en su PDF.</p>'+btn('Calificar','sheetEnd()')+btn('Volver','closeDlg()','','secondary'))}
function pdfEntry(){return '<div class="card stack top"><div class="row">'+box('p')+'<h3>Mis PDF del Profe Curioso</h3></div><p>Abra su copia del simulacro 14 de Ciencias o Matemáticas para responder y calificar aquí. El PDF se procesa en su dispositivo. Guardamos sus marcas por área. Para volver, seleccione el mismo archivo.</p><input hidden type="file" accept=".pdf" id="pdfFile" onchange="open14(this)"><div class="tabs">'+btn('Elegir mi PDF',"document.getElementById('pdfFile').click()",'p','secondary')+(pdf?btn('Volver a mi hoja','sheetRun()','arrow'):'')+'</div></div>'}
addEventListener('pagehide',sheetPause);
addEventListener('pageshow',()=>{if(route==='sheet'&&pdf)sheetRun()});
setInterval(()=>{if(route!=='sheet'||!pdf)return;let x=st.sheets[pdf.area];if(x.end||!x.since)return;let n=x.left-sec(x);if(n<=0)sheetEnd();else if($('#pdfclock'))$('#pdfclock').textContent=clock(n)},500);


