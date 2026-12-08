import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Targeted resource update: never exports private test projects or timelines.
const root=process.argv[2];
if(!root) throw new Error('Podaj DataRoot ShotFlow');
const repo=path.resolve(import.meta.dirname,'..');
const site=path.join(repo,'site/mf-creators');
const world=path.resolve(root,'worlds/mf-creators');
const base='https://wj-duda.github.io/shotflow-mftv-mcp/mf-creators';
const now=new Date().toISOString();
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const write=async(p,v)=>writeFile(p,JSON.stringify(v,null,2)+'\n','utf8');
const updates=new Map();
const rule='Przy KAŻDEJ generacji i KAŻDEJ poprawce obrazu ponownie dołącz aktualne kanoniczne portrety i sylwetki występujących postaci. Poprzedni kadr jest dodatkową referencją ciągłości, nie zamiennikiem tożsamości i stroju. Najnowsza decyzja autora ma pierwszeństwo przed starym obrazem.';

// Read and validate all inputs before changing published files.
const resources=[];
for(const [type,id] of [['characters','admin'],['characters','dziewczyna-admina'],['looks','rock-comic']]) {
  const source=await read(path.join(world,type,id,'resource.json'));
  const detailPath=path.join(site,'data/resources',type,id+'.json');
  const existing=await read(detailPath);
  if(source.id!==id || source.type!==type)throw new Error('Resource identity mismatch');
  const images=[];
  if(type==='characters')for(const image of source.images) {
    const file=path.resolve(world,type,id,image.file);
    if(!file.startsWith(path.join(world,type,id)+path.sep))throw new Error('Unsafe resource image path');
    const meta=await sharp(file).metadata();
    images.push({image,file,meta});
  }
  resources.push({type,id,source,detailPath,existing,images});
}
const admin=resources[0];
if(!admin.source.description.includes('białe') || !admin.source.description.includes('luźne') || !admin.images.some(x=>x.image.file.includes('white-chinos')))throw new Error('Missing current white-chinos reference');
for(const {type,id,source,detailPath,existing,images} of resources) {
  const published=[];
  for(const {image,file,meta} of images) {
    // Versioned public URLs prevent clients from retaining the obsolete outfit.
    const revision=Date.parse(source.updatedAt);
    if(!Number.isFinite(revision))throw new Error('Invalid resource timestamp');
    const relative=`assets/resources/${type}/${id}/${image.id}-r${revision}`;
    const output=path.join(site,relative);
    await mkdir(path.dirname(output),{recursive:true});
    await sharp(file).resize({width:1920,height:1920,fit:'inside',withoutEnlargement:true}).webp({quality:90}).toFile(output+'.webp');
    await sharp(file).resize({width:480,height:480,fit:'inside',withoutEnlargement:true}).webp({quality:78}).toFile(output+'-thumb.webp');
    const actual=await sharp(output+'.webp').metadata();
    published.push({id:image.id,role:image.role,imageUrl:`${base}/${relative}.webp`,thumbnailUrl:`${base}/${relative}-thumb.webp`,width:actual.width,height:actual.height,contentType:'image/webp'});
  }
  // Keep the existing look image policy: blocked historical group images stay blocked.
  const detail={...existing,generatedAt:now,name:source.name,description:source.description,updatedAt:source.updatedAt,images:type==='characters'?published:existing.images};
  await write(detailPath,detail);
  const summary=source.description.replace(/\s+/g,' ').trim();
  updates.set(detail.key,{name:detail.name,summary:summary.length>300?summary.slice(0,299)+'…':summary,imageCount:detail.images.length,thumbnailUrl:detail.images[0]?.thumbnailUrl??null,updatedAt:source.updatedAt});
}
function updateListings(value) {
  if(Array.isArray(value))return value.map(updateListings);
  if(!value || typeof value!=='object')return value;
  const out=Object.fromEntries(Object.entries(value).map(([k,v])=>[k,updateListings(v)]));
  if(updates.has(out.key)&&Object.hasOwn(out,'summary'))Object.assign(out,updates.get(out.key));
  return out;
}
for(const name of ['data/search.json','data/resources/characters/index.json','data/resources/looks/index.json']) {
  const p=path.join(site,name);const value=updateListings(await read(p));value.generatedAt=now;await write(p,value);
}
const indexPath=path.join(site,'index.json');const index=updateListings(await read(indexPath));
index.generatedAt=now;index.usage.mcp=[...new Set([...index.usage.mcp,rule])];
index.generationProfile={...index.generationProfile,referencePolicy:{requiredOnEveryEdit:true,includePortraitAndSilhouette:true,previousFrameReplacesCanonicalReferences:false},wardrobeAuthority:'Latest author decision and active resource silhouette override older outfit images.'};
await write(indexPath,index);
console.log(`Updated ${updates.size} MF Creators resources and reference instructions; projects, events, system snapshot and historical images preserved.`);
