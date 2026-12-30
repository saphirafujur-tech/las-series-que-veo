const SERIES_SOURCE = '219a9075-3e17-830b-9240-877825af7ac1';
const FIELD_NAMES = ['Serie','Año de lanzamiento','Género','Plataforma','Valoración','Visualizada','Favorita','Próximo capítulo lo veré'];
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
 const v=p.properties||{},get=(n,t)=>v[n]&&v[n][t];
 const plain=a=>(a||[]).map(x=>x.plain_text||'').join('');
 const file=(get('Carátula','files')||[])[0]||p.cover;
 return {id:p.id,url:p.url,title:plain(get('Serie','title')),year:get('Año de lanzamiento','number')||null,
 genres:(get('Género','multi_select')||[]).map(x=>x.name),platform:(get('Plataforma','select')||{}).name||'',
 rating:(get('Valoración','select')||{}).name||'',seen:!!get('Visualizada','checkbox'),favorite:!!get('Favorita','checkbox'),
 date:(get('Próximo capítulo lo veré','date')||{}).start||'',cover:file&&((file.file||{}).url||(file.external||{}).url)||''};
}
function listSeries(){
 const id=source_(),all=[];let cursor;
 do{const body={page_size:100};if(cursor)body.start_cursor=cursor;
 const r=notion_('data_sources/'+id+'/query','post',body);
 (r.results||[]).filter(p=>p.object==='page'&&!p.archived&&!p.in_trash).forEach(p=>all.push(row_(p)));
 cursor=r.has_more?r.next_cursor:null;
 }while(cursor&&all.length<1000);
 if(cursor)throw new Error('Hay más de 1000 fichas. Se necesita paginación adicional para cargar todas.');
 return all;
}
function saveSeries(id,r,cover){
 if(!r||!String(r.title||'').trim())throw new Error('Escribe el nombre de la serie.');
 const source=source_(),schema=notion_('data_sources/'+source,'get').properties||{},props={};
 const add=(name,type,value)=>{if(schema[name]&&schema[name].type===type)props[name]={[type]:value};};
 const choices=(name,type)=>(((schema[name]||{})[type]||{}).options||[]).map(o=>o.name);
 const title=String(r.title).trim().slice(0,250);
 add('Serie','title',[{text:{content:title}}]);
 const year=r.year==null||r.year===''?null:Number(r.year);
 if(year!==null&&(!Number.isInteger(year)||year<1900||year>2100))throw new Error('Año no válido.');
 add('Año de lanzamiento','number',year);
 const genres=Array.isArray(r.genres)?r.genres:[];
 if(genres.some(g=>!choices('Género','multi_select').includes(g)))throw new Error('Género no reconocido en Notion.');
 add('Género','multi_select',genres.map(name=>({name:name})));
 [['Plataforma',r.platform],['Valoración',r.rating]].forEach(([name,val])=>{
  if(val&&!choices(name,'select').includes(val))throw new Error('La opción de '+name+' no existe en Notion.');
  add(name,'select',val?{name:val}:null);
 });
 add('Visualizada','checkbox',!!r.seen);add('Favorita','checkbox',!!r.favorite);
 if(r.date&&!/^\d{4}-\d{2}-\d{2}$/.test(r.date))throw new Error('Fecha no válida.');
 add('Próximo capítulo lo veré','date',r.date?{start:r.date}:null);
 if(cover){if(!/^https:\/\/[^\s]+$/i.test(cover))throw new Error('URL de carátula no válida.');
  add('Carátula','files',[{name:'Carátula',type:'external',external:{url:cover}}]);}
 if(!props.Serie)throw new Error('No se encuentra la propiedad Serie.');
 let page;
 if(id){
  if(!/^[a-f0-9-]{32,36}$/i.test(id))throw new Error('ID no válido.');
  const current=notion_('pages/'+id,'get'),norm=s=>String(s||'').replace(/-/g,'').toLowerCase();
  if(norm((current.parent||{}).data_source_id)!==norm(source))throw new Error('La ficha no pertenece a Series.');
  if(cover&&((((current.properties||{})['Carátula']||{}).files)||[]).length)throw new Error('Cambia la carátula existente desde Notion para conservar sus archivos.');
  page=notion_('pages/'+id,'patch',{properties:props});
 }else page=notion_('pages','post',{parent:{type:'data_source_id',data_source_id:source},properties:props});
 return row_(page);
}
function testSeriesConnection(){console.log('Conexión correcta. Fichas: '+listSeries().length);}
