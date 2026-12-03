import path from 'node:path';
import { applyGenerationPolicy } from './generation-policy.mjs';
const repo=path.resolve(import.meta.dirname,'..');
const root=process.argv[2];
if(!root)throw new Error('Podaj DataRoot ShotFlow');
for(const world of ['aimftv','mf-creators'])await applyGenerationPolicy({siteRoot:path.join(repo,'site',world==='aimftv'?'':world),worldRoot:path.join(root,'worlds',world),baseUrl:'https://wj-duda.github.io/shotflow-mftv-mcp'+(world==='aimftv'?'':'/mf-creators')});
