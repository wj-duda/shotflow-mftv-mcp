import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, access, rm } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { retiredKey, disabledMaterialKeys, applyGenerationPolicy } from './generation-policy.mjs';

test('wyłącza warianty, wspólne kadry i przechodnie referencje; nie wyłącza pochodzenia Pipomonstrum',()=>{
  const rows=[{key:'character:laidy-pipa-v2'}, {key:'character:zdziroversum'},
    {key:'shot:p/a',kind:'shot',references:[{type:'character',id:'zdziroversum'}]},
    {key:'shot:p/b',kind:'shot',images:[{referenceKeys:['shot:p/a']}]},
    {key:'shot:p/c',kind:'shot',referenceUsage:{activeFrames:[{references:[{key:'shot:p/b'}]}]}},
    {key:'character:pipomonstrum',description:'Powstało po śmierci LAIdy Pipy i ZDZIROVERSUM.'},
    {key:'note:pipomonstrum-kanon',description:'LAIdy Pipa nie żyje.'},
    {key:'shot:p/safe',kind:'shot',references:[{type:'character',id:'pipomonstrum'}]}];
  assert.equal(retiredKey('character:laidy-pipa-face-loop-reference'),true);
  assert.equal(disabledMaterialKeys([{key:'place:klub-kanapa-po-imprezie'},{key:'shot:p/place-only',kind:'shot',references:[{type:'place',id:'klub-kanapa-po-imprezie'}]}]).has('shot:p/place-only'),true);
  assert.deepEqual([...disabledMaterialKeys(rows)].sort(),['character:laidy-pipa-v2','character:zdziroversum','shot:p/a','shot:p/b','shot:p/c']);
});

test('usuwa publiczne obrazy i ich kopie w indeksach, zachowuje tekst kanonu i stylu',async()=>{
  const siteRoot=await mkdtemp(path.join(tmpdir(),'mcp-canon-'));const baseUrl='https://example.test/mf-creators';
  const write=async(p,v)=>{await mkdir(path.dirname(path.join(siteRoot,p)),{recursive:true});await writeFile(path.join(siteRoot,p),JSON.stringify(v));};
  const image={id:'a',imageUrl:baseUrl+'/assets/a.webp',thumbnailUrl:baseUrl+'/assets/a-thumb.webp'};
  try{
    await write('index.json',{world:{id:'mf-creators'},usage:{mcp:['old']},counts:{},catalogs:{resources:[]}});
    await write('data/search.json',{entries:[{key:'shot:p/a',kind:'shot',type:'shots',imageCount:1,...image},{key:'look:rock-comic',kind:'resource',type:'looks',imageCount:1,...image}]});
    await write('data/resources/characters/laidy-pipa.json',{key:'character:laidy-pipa',id:'laidy-pipa',kind:'resource',type:'characters',images:[image]});
    await write('data/resources/characters/pipomonstrum.json',{key:'character:pipomonstrum',id:'pipomonstrum',kind:'resource',type:'characters',name:'Pipomonstrum',description:'nowy kanon',images:[{id:'p',imageUrl:baseUrl+'/assets/p.webp'}]});
    await write('data/resources/looks/rock-comic.json',{key:'look:rock-comic',id:'rock-comic',kind:'resource',type:'looks',description:'Kreska tuszowa.',images:[image]});
    await write('data/projects/p/shots/a.json',{key:'shot:p/a',kind:'shot',images:[image],references:[{type:'character',id:'laidy-pipa'}],prompts:{image:'old portrait'},chronology:{canonicalEvent:true}});
    await write('data/events.json',{currentStateRule:'old',events:[{key:'shot:p/a',canonicalEvent:true,images:[image]}]});
    await write('data/timeline.json',{projects:[{thumbnailUrl:image.thumbnailUrl}]});
    await mkdir(path.join(siteRoot,'assets'),{recursive:true});await writeFile(path.join(siteRoot,'assets/a.webp'),'disabled');await writeFile(path.join(siteRoot,'assets/a-thumb.webp'),'disabled');
    await applyGenerationPolicy({siteRoot,worldRoot:'/unused',baseUrl,importCharacter:false});
    const read=async p=>JSON.parse(await readFile(path.join(siteRoot,p),'utf8'));
    await assert.rejects(access(path.join(siteRoot,'data/projects/p/shots/a.json')));
    await assert.rejects(access(path.join(siteRoot,'data/resources/characters/laidy-pipa.json')));
    assert.equal((await read('data/search.json')).entries.some(e=>e.key==='shot:p/a'),false);
    assert.equal((await read('data/search.json')).entries[0].thumbnailUrl,null);
    assert.deepEqual((await read('data/events.json')).events,[]);
    assert.equal((await read('data/timeline.json')).projects[0].thumbnailUrl,null);
    assert.deepEqual((await read('data/resources/looks/rock-comic.json')).images,[]);
    assert.equal((await read('data/resources/characters/pipomonstrum.json')).images.length,1);
    assert.equal((await read('index.json')).generationPolicy.historicalOverrideAllowed,false);
    await assert.rejects(access(path.join(siteRoot,'assets/a.webp')));
  }finally{await rm(siteRoot,{recursive:true,force:true});}
});

test('removes Maia and Aleksandra variants while retaining independent characters',()=>{ for(const id of ['maia-melodies','maia-melodies-v2','aleksandra-ross']) assert.equal(retiredKey('character:'+id),true); assert.equal(retiredKey('character:livaihen'),false); });

test('all legacy shared room frames are retired even when imported without character provenance',()=>{assert.equal(disabledMaterialKeys([{key:'shot:idle-creators/ex1-la1',kind:'shot',references:[]}]).has('shot:idle-creators/ex1-la1'),true);});
