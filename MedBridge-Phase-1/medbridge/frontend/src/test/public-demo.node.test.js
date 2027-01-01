import test from 'node:test';
import assert from 'node:assert/strict';
import { canEnablePublicDemo, createPublicDemoClient, exactHttps, isSyntheticEmail } from '../lib/public-demo-client.js';
const apiOrigin = 'https://demo-api.example.invalid';
const capability = { environment:'isolated-public-demo', demoEnabled:true, registrationEnabled:true, syntheticOnly:true };
const opt = { build:true, enabled:'true', apiOrigin, origin:'https://demo.example.invalid' };
test('only opt-in production flag and exact HTTPS origins enable public demo', () => {
  assert.equal(canEnablePublicDemo(opt), true);
  for (const change of [{build:false},{enabled:'false'},{apiOrigin:apiOrigin+'/path'},{origin:'http://demo.example.invalid'},{apiOrigin:'https://user@demo-api.example.invalid'},{apiOrigin:'https://localhost'}])
    assert.equal(canEnablePublicDemo({...opt,...change}), false);
  assert.equal(exactHttps(apiOrigin+'/'), apiOrigin);
  assert.equal(isSyntheticEmail('student@demo.medbridge.invalid'),true);
  assert.equal(isSyntheticEmail('student@gmail.com'),false);
});
test('capability must be verified before sending any credentials', async () => {
  for (const data of [{...capability,syntheticOnly:false},{...capability,environment:'isolated-review'},null]) {
    let calls=[];
    const client=createPublicDemoClient({enabled:true,apiOrigin,fetcher:async (url,options)=>{calls.push({url,options});return Response.json(data);}});
    await assert.rejects(client.request('/api/auth/login',{method:'POST',body:{email:'meera@medbridge.test',password:'fictional'}}));
    assert.equal(calls.length,1);
    assert.equal(calls[0].options.body,undefined);
    assert.equal(calls[0].options.headers.Authorization,undefined);
  }
});
test('public login / registration allow only synthetic identities and do not retry writes',async () => {
  let calls=[];
  const client=createPublicDemoClient({enabled:true,apiOrigin,fetcher:async (url,options)=>{calls.push({url,options});return Response.json(url.endsWith('public-demo-mode')?capability:{ok:true});}});
  await assert.rejects(client.request('/api/auth/register',{method:'POST',body:{email:'real@example.com',password:'private'}}));
  await assert.rejects(client.request('/api/auth/login',{method:'POST',body:{email:'real@example.com',password:'private'}}));
  await assert.rejects(client.request('/api/auth/recover'));
  assert.equal(calls.length,0);
  assert.deepEqual(await client.request('/api/auth/register',{method:'POST',body:{email:'abc@demo.medbridge.invalid',password:'synthetic'}}),{ok:true});
  assert.equal(calls.length,2);
  assert.equal(calls[1].options.redirect,'error');
  await client.request('/api/demo/summary',{token:'synthetic'});
  assert.equal(calls[2].options.headers.Authorization,undefined);
  assert.equal(calls[3].options.headers.Authorization,'Bearer synthetic');
});
