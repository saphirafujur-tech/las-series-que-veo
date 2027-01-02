// Las series que veo · Notion Media
const SERIES_SOURCE = '2dda9075-3e17-811e-820f-000b316c4429';
function doGet(){return HtmlService.createHtmlOutputFromFile('Index').setTitle('Las series que veo').addMetaTag('viewport','width=device-width, initial-scale=1');}
function notion_(path,method,body){
 const token=PropertiesService.getScriptProperties().getProperty('NOTION_TOKEN');
 if(!token)throw new Error('Configura NOTION_TOKEN en las propiedades del script.');
 const opts={method:method,headers:{Authorization:'Bearer '+token,'Notion-Version':'2025-09-03'},muteHttpExceptions:true};
 if(body!==undefined){opts.contentType='application/json';opts.payload=JSON.stringify(body);}
 const response=UrlFetchApp.fetch('https://api.notion.com/v1/'+path,opts);
 const data=JSON.parse(response.getContentText());
 if(response.getResponseCode()<200||response.getResponseCode()>=300)throw new Error('Notion '+response.getResponseCode()+' · '+String(data.message||'Comprueba los permisos.').slice(0,250));
 return data;
}
function source_(){
 const id=PropertiesService.getScriptProperties().getProperty('SERIES_SOURCE_ID')||SERIES_SOURCE;
 if(!/^[a-f0-9-]{32,36}$/i.test(id))throw new Error('SERIES_SOURCE_ID no válido.');
 return id;
}
function row_(p){
 const v=p.properties||{}, val=(n,t)=>v[n]&&v[n][t];
 const plain=a=>(a||[]).map(x=>x.plain_text||((x.text||{}).content)||'').join('');
 const file=(val('Portada','files')||[])[0]||p.cover;
 const date=val('Lanzamiento','date');
 const formula=val('Nota','formula');
 return {id:p.id,url:p.url,title:plain(val('Nombre','title')),state:(val('Estado','status')||{}).name||'',
 launch:date&&date.start||'',completed:(val('Completado','date')||{}).start||'',trama:val('Trama','number')??null,personajes:val('Personajes','number')??null,
 tecnica:val('Tecnica','number')??null,impacto:val('Impacto','number')??null,
 nota:formula&&formula.type==='number'?formula.number:null,
 cover:file&&((file.file||{}).url||(file.external||{}).url)||''};
}
function listSeries(){
 const id=source_(),all=[];let cursor;
 do{
  const body={page_size:100,filter:{property:'Tipo',select:{equals:'Serie'}}};
  if(cursor)body.start_cursor=cursor;
  const r=notion_('data_sources/'+id+'/query','post',body);
  (r.results||[]).filter(p=>p.object==='page'&&!p.archived&&!p.in_trash&&((((p.properties||{}).Tipo||{}).select||{}).name==='Serie')).forEach(p=>all.push(row_(p)));
  cursor=r.has_more?r.next_cursor:null;
 }while(cursor);
 return all;
}
function saveSeries(id,r){
 if(!r||!String(r.title||'').trim())throw new Error('Escribe el nombre.');
 const source=source_(),schema=notion_('data_sources/'+source,'get').properties||{},props={};
 const add=(name,type,value)=>{if(!schema[name]||schema[name].type!==type)throw new Error('Revisa la columna '+name+' en Notion.');props[name]={[type]:value};};
 add('Nombre','title',[{text:{content:String(r.title).trim().slice(0,250)}}]);
 const choices=(((schema.Tipo||{}).select||{}).options||[]).map(o=>o.name);
 if(!choices.includes('Serie'))throw new Error('Falta la opción Serie en Tipo.');
 if(!id)add('Tipo','select',{name:'Serie'});
 if(r.state!==undefined){
  const options=Object.values(((schema.Estado||{}).status||{}).groups||{}).flat();
  if(!options.some(o=>o.name===r.state))throw new Error('Estado no reconocido.');
  add('Estado','status',{name:r.state});
 }
 if(r.completed!==undefined){if(r.completed&&!/^\d{4}-\d{2}-\d{2}$/.test(r.completed))throw new Error('Fecha de finalización no válida.');add('Completado','date',r.completed?{start:r.completed}:null);}
 if(r.launch!==undefined){if(r.launch&&!/^\d{4}-\d{2}-\d{2}$/.test(r.launch))throw new Error('Fecha no válida.');add('Lanzamiento','date',r.launch?{start:r.launch}:null);}
 [['Trama','trama'],['Personajes','personajes'],['Tecnica','tecnica'],['Impacto','impacto']].forEach(([name,key])=>{
  if(r[key]===undefined)return;const n=r[key]===''||r[key]===null?null:Number(r[key]);
  if(n!==null&&(!Number.isFinite(n)||n<1||n>5))throw new Error('La puntuación de '+name+' debe estar entre 1 y 5.');
  add(name,'number',n);
 });
 let page;
 if(id){
  if(!/^[a-f0-9-]{32,36}$/i.test(id))throw new Error('ID no válido.');
  const current=notion_('pages/'+id,'get'),norm=s=>String(s||'').replace(/-/g,'').toLowerCase();
  if(norm((current.parent||{}).data_source_id)!==norm(source)||(((((current.properties||{}).Tipo||{}).select)||{}).name!=='Serie'))throw new Error('La ficha no pertenece a las series de Media.');
  page=notion_('pages/'+id,'patch',{properties:props});
 }else page=notion_('pages','post',{parent:{type:'data_source_id',data_source_id:source},properties:props});
 return row_(page);
}
function testSeriesConnection(){const rows=listSeries();console.log('Conexión correcta. Series: '+rows.length);}


// Episodios guardados como subpáginas de cada serie. Solo se modifican los bloques propios.
const EP_MARKER = 'Las series que veo · Episodio v1';
function normId_(id){return String(id||'').replace(/-/g,'').toLowerCase();}
function validId_(id){if(!/^(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(String(id)))throw new Error('ID no válido.');return id;}
function seriesPage_(id){
 const p=notion_('pages/'+validId_(id),'get');
 if(normId_((p.parent||{}).data_source_id)!==normId_(source_())||((((p.properties||{}).Tipo||{}).select||{}).name!=='Serie'))throw new Error('La ficha no pertenece a las series.');
 return p;
}
function children_(id){
 const out=[];let cursor;
 do{const r=notion_('blocks/'+validId_(id)+'/children?page_size=100'+(cursor?'&start_cursor='+encodeURIComponent(cursor):''),'get');out.push(...(r.results||[]));cursor=r.has_more?r.next_cursor:null;}while(cursor);
 return out;
}
function epText_(a){return (a||[]).map(x=>x.plain_text||((x.text||{}).content)||'').join('');}
function epRich_(s){const a=[];s=String(s||'');for(let i=0;i<s.length;i+=1900)a.push({type:'text',text:{content:s.slice(i,i+1900)}});return a;}
function epRead_(id){
 const blocks=children_(id);
 const first=blocks[0],meta=blocks[1],summary=blocks[2];
 if(!first||first.type!=='paragraph'||epText_(first.paragraph.rich_text)!==EP_MARKER||!meta||meta.type!=='code'||!summary||summary.type!=='paragraph')return null;
 let m;try{m=JSON.parse(epText_(meta.code.rich_text));}catch(e){return null;}
 if(m.version!==1)return null;
 return {id:id,season:m.season,number:m.number,title:m.title||'',watched:!!m.watched,summary:epText_(summary.paragraph.rich_text),metaId:meta.id,summaryId:summary.id};
}
function listEpisodes(seriesId){
 seriesPage_(seriesId);
 return children_(seriesId).filter(b=>b.type==='child_page').map(b=>epRead_(b.id)).filter(Boolean).sort((a,b)=>a.season-b.season||a.number-b.number);
}
function saveEpisode(seriesId,episode){
 seriesPage_(seriesId);
 const season=Number(episode.season),number=Number(episode.number),title=String(episode.title||'').trim(),summary=String(episode.summary||'').trim();
 if(!Number.isInteger(season)||season<1||season>999||!Number.isInteger(number)||number<1||number>999)throw new Error('Temporada y capítulo deben ser números enteros positivos.');
 if(title.length>150||summary.length>20000)throw new Error('El título admite 150 caracteres y el resumen 20.000.');
 const meta={version:1,season:season,number:number,title:title,watched:!!episode.watched};
 const pageTitle='T'+season+' · E'+String(number).padStart(2,'0')+(title?' — '+title:'');
 if(episode.id){
  const p=notion_('pages/'+validId_(episode.id),'get');
  if(normId_((p.parent||{}).page_id)!==normId_(seriesId))throw new Error('El capítulo no pertenece a esta serie.');
  const existing=epRead_(episode.id);if(!existing)throw new Error('No se reconoce el formato de este capítulo.');
  notion_('pages/'+episode.id,'patch',{properties:{title:{type:'title',title:epRich_(pageTitle)}}});
  notion_('blocks/'+existing.metaId,'patch',{code:{language:'json',rich_text:epRich_(JSON.stringify(meta))}});
  notion_('blocks/'+existing.summaryId,'patch',{paragraph:{rich_text:epRich_(summary)}});
  return epRead_(episode.id);
 }
 const p=notion_('pages','post',{parent:{type:'page_id',page_id:seriesId},properties:{title:{type:'title',title:epRich_(pageTitle)}},children:[
  {object:'block',type:'paragraph',paragraph:{rich_text:epRich_(EP_MARKER)}},
  {object:'block',type:'code',code:{language:'json',rich_text:epRich_(JSON.stringify(meta))}},
  {object:'block',type:'paragraph',paragraph:{rich_text:epRich_(summary)}}
 ]});
 return epRead_(p.id);
}
