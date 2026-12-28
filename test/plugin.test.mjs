import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { draftOnly, signedTarget } from '../plugins/civitai-assistant/skills/civitai-site-api/scripts/article-client.mjs';
import { payload, verify } from '../plugins/civitai-assistant/skills/civitai-site-api/scripts/article.mjs';

const json = async path => JSON.parse(await readFile(path, 'utf8'));
const root = 'plugins/civitai-assistant';
test('marketplace, both manifests and release version agree', async () => {
  const [market, portable, codex, release, pkg] = await Promise.all([
    '.agents/plugins/marketplace.json', root+'/plugin.json', root+'/.codex-plugin/plugin.json',
    'release.json','package.json'
  ].map(json));
  assert.equal(market.plugins[0].source.path, './'+root);
  for (const m of [portable, codex, pkg]) {
    assert.equal(m.name, market.plugins[0].name);
    assert.equal(m.version, release.version);
  }
  const page = await readFile('site/index.html','utf8');
  assert.ok(page.includes('/download/v'+release.version+'/'+portable.name+'-'+release.version+'.zip'));
});

test('all plugin files match the reviewed release, with no additional local files', async () => {
  const { files } = await json('release.json');
  const actual = {};
  for (const entry of await readdir('plugins', { recursive:true, withFileTypes:true })) {
    if (entry.isDirectory()) continue;
    assert.ok(entry.isFile());
    const key = (entry.parentPath+'/'+entry.name).replaceAll('\\','/').replace(/^plugins\//,'');
    actual[key] = createHash('sha256').update(await readFile('plugins/'+key)).digest('hex');
  }
  assert.deepEqual(actual, files);
});

test('article requests cannot update, schedule or publish', () => {
  const draft = {status:'Draft', publishedAt:null, scheduledAt:null};
  assert.equal(draftOnly(draft), draft);
  for (const update of [{id:1},{status:'Published'},{scheduledAt:'tomorrow'},{publishedAt:'now'}]) {
    assert.throws(()=>draftOnly({...draft,...update}));
  }
  assert.throws(()=>signedTarget('https://civitai.red.example.org/?X-Amz-Signature=fake'));
});

test('a matching URL alone cannot pass verification of inline media', () => {
  const p = {title:'Sample',account:{id:2},files:[{name:'cover.png',width:800,height:600},{name:'demo.mp4'}],body:[{index:1,type:'video'}],hasZip:false};
  const uploads = [1,2].map(n=>({id:'00000000-0000-4000-8000-00000000000'+n}));
  const article = {...payload(p,uploads),id:3,userId:2,contentImages:[{url:uploads[1].id,userId:2,ingestion:'Scanned'}]};
  assert.equal(verify(p,uploads,article,3).bodyMatches,true);
  assert.throws(()=>verify(p,uploads,{...article,content:'<p>'+uploads[1].id+'</p>'},3));
  assert.throws(()=>verify(p,uploads,{...article,contentImages:[]},3));
});
