import { readFile, writeFile, readdir, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

export const canonRule = 'DECYZJA AUTORA 2026-12-04: Maia Melodies i Aleksandra Ross są trwale usunięte z katalogów, gry, kart, kolekcji i referencji. KANON NADRZĘDNY 2026-12-03: LAIdy Pipa (Lady Pipa) i ZDZIROVERSUM nie żyją definitywnie. Są WYŁĄCZONE z generowania i używania jako referencje, także w retrospekcjach, wariantach, klonach, duchach i kadrach grupowych. Dawny timeline nie uchyla tego zakazu. Pipomonstrum jest odrębnym kosmitą powstałym z toksycznego połączenia i przetworzenia ich ciał, nie ich ocaleniem ani wskrzeszeniem. Pełny obowiązujący kanon: note:pipomonstrum-kanon; anatomia i boczna referencja: note:pipomonstrum-anatomia.';
export const retiredKey = key => /^character:(?:maia-melodies|maja-melodies|aleksandra-ross|aleksander-ross|laidy-pipa|lady-pipa|zdziroversum|zdzirowersum|zdiroversum)(?:$|-)/i.test(key);
const blockedPlan = key => key.startsWith('shot:idle-creators/') || /^note:music-battle(?:$|-01-vs$|-03-laidy-atak$|-05-laidy-win$)/.test(key)
  || key === 'place:klub-kanapa-po-imprezie'; // Visually audited: its location reference contains LAIdy Pipa.

function referencedKeys(value, output = new Set()) {
  if (typeof value === 'string' && /^(?:character|shot|take|note|place|prop|look):[^\s]+$/.test(value)) output.add(value);
  else if (Array.isArray(value)) value.forEach(v => referencedKeys(v, output));
  else if (value && typeof value === 'object') {
    if (value.type && value.id && ['character', 'shot', 'take', 'note', 'place', 'prop', 'look'].includes(value.type)) output.add(`${value.type}:${value.id}`);
    for (const [k,v] of Object.entries(value)) if (!['description','prompts','title','name','summary'].includes(k)) referencedKeys(v,output);
  }
  return output;
}
const takeShotKey = key => key.startsWith('take:') ? `shot:${key.slice(5).split('/').slice(0,-1).join('/')}` : key;

export function disabledMaterialKeys(records) {
  const disabled = new Set(records.filter(r => retiredKey(r.key) || blockedPlan(r.key) || r.generationPolicy?.allowed === false).map(r => r.key));
  let changed = true;
  while (changed) {
    changed = false;
    for (const record of records) {
      if (disabled.has(record.key) || record.kind !== 'shot') continue;
      // Include active and historical frame provenance, declared references and take sources.
      const refs = referencedKeys({ references:record.references, referenceUsage:record.referenceUsage, images:record.images });
      if ([...refs].some(key => retiredKey(key) || disabled.has(takeShotKey(key)))) { disabled.add(record.key); changed=true; }
    }
  }
  return disabled;
}

async function jsonFiles(root) {
  const result=[];
  for (const entry of await readdir(root,{withFileTypes:true}).catch(e=>{if(e.code==='ENOENT') return []; throw e;})) {
    const file=path.join(root,entry.name);
    if(entry.isDirectory()) result.push(...await jsonFiles(file));
    else if(entry.name.endsWith('.json')) result.push(file);
  }
  return result;
}
const read = async file => JSON.parse(await readFile(file,'utf8'));
const write = async (file,value) => { await mkdir(path.dirname(file),{recursive:true}); await writeFile(file,JSON.stringify(value,null,2)+'\n','utf8'); };

export async function publishPipomonstrum({siteRoot, worldRoot, baseUrl}) {
  for (const [kind,id] of [['characters','pipomonstrum'],['characters','laidy-pipa'],['characters','laidy-pipa-v2'],['characters','laidy-pipa-face-loop-reference'],['characters','zdziroversum'],['notes','pipomonstrum-kanon'],['notes','pipomonstrum-anatomia']]) {
    const manifestPath=path.join(worldRoot,kind,id,'resource.json');
    const m=await read(manifestPath).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
    if(!m)continue;
    const key=`${kind==='characters'?'character':'note'}:${id}`;
    const images=[];
    if(!retiredKey(key)) for(const image of m.images??[]) {
      const source=path.resolve(path.dirname(manifestPath),image.file);
      if(!source.startsWith(path.dirname(manifestPath)+path.sep))throw new Error('Image outside resource');
      const relative=`assets/resources/${kind}/${id}/${image.id}`;
      await mkdir(path.join(siteRoot,path.dirname(relative)),{recursive:true});
      const picture=sharp(source);const meta=await picture.metadata();
      await picture.clone().resize({width:1920,height:1920,fit:'inside',withoutEnlargement:true}).webp({quality:90}).toFile(path.join(siteRoot,relative+'.webp'));
      await picture.clone().resize({width:480,height:480,fit:'inside',withoutEnlargement:true}).webp({quality:78}).toFile(path.join(siteRoot,relative+'-thumb.webp'));
      images.push({id:image.id,role:image.role,imageUrl:`${baseUrl}/${relative}.webp`,thumbnailUrl:`${baseUrl}/${relative}-thumb.webp`,width:meta.width,height:meta.height,contentType:'image/webp'});
    }
    await write(path.join(siteRoot,`data/resources/${kind}/${id}.json`),{schemaVersion:1,generatedAt:new Date().toISOString(),worldId:path.basename(worldRoot),kind:'resource',type:kind,key,id,name:m.name,description:m.description,images,updatedAt:m.updatedAt});
  }
}

export async function applyGenerationPolicy({siteRoot,worldRoot,baseUrl,importCharacter=true}) {
  const indexFile=path.join(siteRoot,'index.json');const index=await read(indexFile);
  if(!['aimftv','mf-creators'].includes(index.world.id))return;
  if(importCharacter)await publishPipomonstrum({siteRoot,worldRoot,baseUrl});
  const files=await jsonFiles(path.join(siteRoot,'data'));
  const documents=await Promise.all(files.map(async file=>({file,value:await read(file)})));
  const details=documents.filter(({value:v})=>v.key&&['resource','shot'].includes(v.kind));
  const records=details.map(x=>x.value);const disabled=disabledMaterialKeys(records);
  for (const key of index.generationPolicy?.disabledMaterialKeys ?? []) disabled.add(key);
  const removedUrls=new Set();
  const collectImages=value=>{if(Array.isArray(value))value.forEach(collectImages);else if(value&&typeof value==='object')for(const [k,v] of Object.entries(value)){if(['imageUrl','thumbnailUrl'].includes(k)&&typeof v==='string')removedUrls.add(v);else collectImages(v);}};
  const policy={schemaVersion:1,effectiveAt:'2026-12-04',rule:canonRule,disabledCharacterKeys:[...new Set([...records.filter(r=>retiredKey(r.key)).map(r=>r.key), ...(index.generationPolicy?.disabledCharacterKeys??[])])],disabledMaterialKeys:[...disabled].sort(),replacementKey:'character:pipomonstrum',canonKey:'note:pipomonstrum-kanon',anatomyKey:'note:pipomonstrum-anatomia',historicalOverrideAllowed:false,blockedSharedStyleImages:index.world.id==='mf-creators'?['look:rock-comic/image-001','look:rock-comic/image-002']:[]};
  for(const {value:r} of details) {
    if(disabled.has(r.key)) {
      collectImages(r);
      r.generationPolicy={allowed:false,referenceImagesAllowed:false,reason:canonRule};r.images=[];
      r.description=`WYŁĄCZONE Z GENEROWANIA I REFERENCJI. ${canonRule}`;
      delete r.prompts; delete r.referenceUsage;
      if(r.chronology)r.chronology={...r.chronology,canonicalEvent:false,stateRule:canonRule};
    } else if(r.key==='look:rock-comic'&&index.world.id==='mf-creators') {
      collectImages(r.images);r.images=[];
      r.referencePolicy={imagesAllowed:false,reason:'Oba dawne grupowe wzorce zawierają wyłączone postacie. Stosuj pełny tekst stylu, nigdy dawnych obrazów.'};
      if(!r.description.startsWith(canonRule))r.description=canonRule+'\n\n'+r.description.replace(/Image-00[12][^.]*\./g,'');
    } else if(r.key==='character:pipomonstrum') {
      r.generationPolicy={allowed:true,referenceImagesAllowed:true,requiredMaterialKeys:['note:pipomonstrum-kanon','note:pipomonstrum-anatomia']};
    }
  }
  // Every duplicate listing/event/project thumbnail must obey the same decision.
  function sanitize(v) {
    if(Array.isArray(v))return v.filter(item=>!disabled.has(item?.key)).map(sanitize);
    if(!v||typeof v!=='object')return v;
    if(v.key==='look:rock-comic'&&index.world.id==='mf-creators')v={...v,images:[],imageCount:0,imageUrl:null,thumbnailUrl:null};
    if(disabled.has(v.key)) {
      if((v.kind==='resource'||v.kind==='shot')&&Array.isArray(v.images)&&v.generationPolicy?.allowed===false)return v;
      collectImages(v.images??[]);
      v={...v,images:[],imageCount:0,imageUrl:null,thumbnailUrl:null,summary:`WYŁĄCZONE. ${canonRule}`,description:`WYŁĄCZONE. ${canonRule}`,generationPolicy:{allowed:false,referenceImagesAllowed:false,reason:canonRule}};
      if('canonicalEvent'in v)v.canonicalEvent=false;
      if('canonicalEvent'in v)v.activeFrameReferences=[];
    }
    const out={};
    for(const [k,value]of Object.entries(v)) {
      if(['imageUrl','thumbnailUrl'].includes(k)&&removedUrls.has(value))out[k]=null;
      else if(k==='images'&&Array.isArray(value))out[k]=value.filter(im=>!removedUrls.has(im.imageUrl)).map(sanitize);
      else out[k]=sanitize(value);
    }
    if('imageCount'in out&&out.thumbnailUrl===null)out.imageCount=0;
    return out;
  }
  for(const d of documents)d.value=sanitize(d.value);
  // Upsert imported characters and notes into catalog indexes and search without rebuilding unrelated data.
  const listings=details.filter(({value:r})=>!disabled.has(r.key)&&['pipomonstrum','pipomonstrum-kanon','pipomonstrum-anatomia','laidy-pipa','laidy-pipa-v2','laidy-pipa-face-loop-reference','zdziroversum'].includes(r.id)).map(({value:r})=>({key:r.key,kind:'resource',type:r.type,id:r.id,name:r.name,summary:r.description.replace(/\s+/g,' ').slice(0,320),imageCount:r.images.length,thumbnailUrl:r.images[0]?.thumbnailUrl??null,detailUrl:`${baseUrl}/data/resources/${r.type}/${r.id}.json`,updatedAt:r.updatedAt,...(r.generationPolicy?{generationPolicy:r.generationPolicy}:{})}));
  for(const d of documents) {
    const list=path.relative(siteRoot,d.file)==='data/search.json'?d.value.entries:/data\/resources\/[^/]+\/index.json$/.test(d.file.replaceAll('\\','/'))?d.value.items:null;
    if(list)for(const item of listings) {
      if(d.value.type&&d.value.type!==item.type)continue;
      const pos=list.findIndex(e=>e.key===item.key);if(pos>=0)list[pos]=item;else list.push(item);
    }
    if(d.file.endsWith('/data/events.json')&&!d.value.currentStateRule.startsWith(canonRule))d.value.currentStateRule=canonRule+' '+d.value.currentStateRule;
    if (disabled.has(d.value.key)) await rm(d.file,{force:true});
    else await write(d.file,d.value);
  }
  // Physically remove disabled PUBLIC images, including stale cached exports; local source archives remain untouched.
  for(const url of removedUrls) {
    if(!url.startsWith(baseUrl+'/'))throw new Error('Refusing to remove image outside this universe: '+url);
    const relative=decodeURIComponent(url.slice(baseUrl.length+1));const target=path.resolve(siteRoot,relative);
    if(!target.startsWith(path.resolve(siteRoot)+path.sep)||!relative.startsWith('assets/'))throw new Error('Invalid disabled asset path');
    await rm(target,{force:true});
  }
  // Retired resource folders may contain stale image IDs not present in the last detail record.
  for(const key of policy.disabledCharacterKeys)await rm(path.join(siteRoot,'assets/resources/characters',key.slice(10)),{recursive:true,force:true});
  if(index.world.id==='mf-creators')await rm(path.join(siteRoot,'assets/resources/looks/rock-comic'),{recursive:true,force:true});
  index.generatedAt=new Date().toISOString();index.generationPolicy=policy;
  index.usage.mcp=[canonRule,...index.usage.mcp.filter(x=>!x.startsWith('KANON NADRZĘDNY 2026-12-03:')&&!x.startsWith('DECYZJA AUTORA 2026-12-04:'))];
  index.generationPolicyUrl=`${baseUrl}/data/generation-policy.json`;
  const search=documents.find(d=>d.file===path.join(siteRoot,'data/search.json'))?.value;
  if(search) {search.generatedAt=index.generatedAt;await write(path.join(siteRoot,'data/search.json'),search);index.counts.resources=search.entries.filter(e=>e.kind==='resource').length;}
  index.counts.images=new Set(details.flatMap(({value:r})=>(r.images??[]).map(image=>image.imageUrl))).size;
  for(const catalog of index.catalogs?.resources??[]) {const doc=documents.find(d=>d.value.type===catalog.type&&Array.isArray(d.value.items));if(doc)catalog.count=doc.value.items.length;}
  await write(indexFile,index);await write(path.join(siteRoot,'data/generation-policy.json'),policy);
  console.log(`Kanon ${index.world.id}: ${disabled.size} wyłączonych materiałów, usunięto ${removedUrls.size} publicznych URL obrazów; Pipomonstrum opublikowane.`);
  return policy;
}
