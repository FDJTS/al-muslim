// Run after npm run icons. These measurements cover the source art before
// viewport clipping, CSS overlays and translucent text are applied.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { landscapes, compactLandscapes } from './artwork.mjs';

const channel = Array.from({length:256},(_,n)=>{
  const c=n/255;
  return c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4;
});
for (const [dir,width,source] of [['',1440,landscapes],['mobile/',756,compactLandscapes]]) {
  assert.equal(Object.keys(source).length,7);
  for (const [name,content] of Object.entries(source)) {
    const file='public/art/'+dir+name+'.svg';
    assert.ok(readFileSync(file,'utf8').includes(content),file+' differs from artwork.mjs');
    const {data,info} = await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    assert.deepEqual([info.width,info.height],[width,420]);
    let highest=0;
    for(let y=0;y<info.height;y++) for(let x=0;x<width/2;x++){
      const p=(y*width+x)*4;
      assert.equal(data[p+3],255,file+' has a transparent text background');
      const luminance=.2126*channel[data[p]]+.7152*channel[data[p+1]]+.0722*channel[data[p+2]];
      highest=Math.max(highest,luminance);
    }
    const ratio=1.05/(highest+.05);
    assert.ok(ratio>=4.5,file+' white text contrast '+ratio);
    console.log(dir+name,ratio.toFixed(2)+':1');
  }
}

for (const size of [16,24,32,48]) {
  const {data,info}=await sharp('brand/png/icon-'+size+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height],[size,size]);
  let white=0;
  for (let p=0;p<data.length;p+=4) if(data[p]>210 && data[p+3]>240) white++;
  assert.ok(white>size*size*.1 && white<size*size*.5,'Check the monogram at '+size+'px');
}
const {data,info:{width}}=await sharp('public/icons/maskable-512.png').removeAlpha().raw().toBuffer({resolveWithObject:true});
assert.equal(width,512);
let radius=0;
for (let y=0;y<width;y++) for(let x=0;x<width;x++){
  if (data[(y*width+x)*3]>127) radius=Math.max(radius,Math.hypot(x+.5-width/2,y+.5-width/2));
}
assert.ok(radius>0 && radius<=.4*width,'PWA mask would clip the monogram');
console.log('Checked 16, 24, 32 and 48 px. Maskable radius '+radius.toFixed(2)+' of '+(.4*width)+' px.');

if (process.argv.includes('--sheet')) {
  const cells=[];
  for (const [i,key] of Object.keys(landscapes).entries()) {
    for (const [dir,left] of [['',12],['mobile/',744]]) {
      const input=await sharp('public/art/'+dir+key+'.svg').resize({height:210}).png().toBuffer();
      cells.push({input,left,top:12+222*i});
    }
  }
  await sharp({create:{width:1134,height:1566,channels:3,background:'#f5f6f3'}})
    .composite(cells).png().toFile('brand/scenes.png');
}
