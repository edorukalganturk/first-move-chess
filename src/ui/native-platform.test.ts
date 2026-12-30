import {afterEach,describe,it,expect,vi} from 'vitest';

afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();vi.resetModules();});
describe('packaged Android transport',()=>{
 it('passes the Firebase bearer token only to the native game API and preserves HTTP status',async()=>{
  vi.stubEnv('VITE_ANDROID_APP','true');
  const posted:Record<string,unknown>[]=[];
  const bridge={onmessage:null as ((event:{data:string})=>void)|null,postMessage:(raw:string)=>{
   const request=JSON.parse(raw);posted.push(request);
   queueMicrotask(()=>bridge.onmessage?.({data:JSON.stringify({id:request.id,status:401,body:'{"error":"SIGN_IN_REQUIRED"}'})}));
  }};
  vi.stubGlobal('window',{ChessMahalNative:bridge});
  const {requestNativeGameApi}=await import('./native-platform');
  const r=await requestNativeGameApi('/api/journey','qa-bearer-token',{action:'sync'});
  expect(r.status).toBe(401);expect(await r.json()).toEqual({error:'SIGN_IN_REQUIRED'});
  expect(posted[0]).toMatchObject({action:'game-api',path:'/api/journey',token:'qa-bearer-token',body:{action:'sync'}});
  await expect(requestNativeGameApi('https://other.example/api/journey','token',{})).rejects.toMatchObject({code:'native/unsupported'});
  expect(posted).toHaveLength(1);
 });
 it('keeps native Google sign-in and cancellation behavior',async()=>{
  vi.stubEnv('VITE_ANDROID_APP','true');
  const bridge={onmessage:null as ((event:{data:string})=>void)|null,postMessage:(raw:string)=>{
   const request=JSON.parse(raw);queueMicrotask(()=>bridge.onmessage?.({data:JSON.stringify({id:request.id,error:'native/cancelled'})}));
  }};
  vi.stubGlobal('window',{ChessMahalNative:bridge});
  const {requestNativeGoogleSignIn}=await import('./native-platform');
  await expect(requestNativeGoogleSignIn()).rejects.toMatchObject({code:'native/cancelled'});
 });
});
