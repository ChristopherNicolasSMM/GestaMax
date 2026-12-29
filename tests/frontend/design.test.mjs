import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const tokenText=readFileSync(new URL('../../frontend/css/tokens.css',import.meta.url),'utf8');
const palettes=[...tokenText.matchAll(/:root(?:\[data-theme="dark"\])?\s*\{([^}]+)\}/g)].map(block=>
  Object.fromEntries([...block[1].matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})(?=[;\s])/g)].map(m=>[m[1],m[2]])));
function luminance(hex){
  let h=hex.slice(1);if(h.length===3)h=h.split('').map(x=>x+x).join('');
  const v=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4);
  return .2126*v[0]+.7152*v[1]+.0722*v[2];
}
function ratio(a,b){const values=[luminance(a),luminance(b)].sort((x,y)=>y-x);return (values[0]+.05)/(values[1]+.05);}
const textPairs=[['ink','bg'],['ink','surface'],['muted','surface'],['muted','bg'],['muted','surface-2'],['brand','surface'],['brand','brand-tint'],['on-brand','brand'],['on-brand','brand-strong'],['positive','surface'],['positive','positive-bg'],['negative','surface'],['negative','negative-bg'],['warning','warning-bg'],['info','info-bg'],['hero-muted','hero']];
const focusPairs=[['focus','bg'],['focus','surface']];
for(const [i,name] of ['claro','escuro'].entries())test('Contraste dos tokens — '+name,()=>{
  const p=palettes[i];assert.ok(p);
  for(const [fg,bg] of textPairs){
    const r=ratio(p[fg],p[bg]);assert.ok(r>=4.5,fg+'/'+bg+' ratio '+r.toFixed(2));
  }
  for(const [fg,bg] of focusPairs)assert.ok(ratio(p[fg],p[bg])>=3,fg+'/'+bg);
  assert.ok(ratio('#fff',p.hero)>=4.5);
});
