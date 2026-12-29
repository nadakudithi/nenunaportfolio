const sharp=require('sharp'),fs=require('fs'),path=require('path');
const out=process.argv[2];const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]);
(async()=>{const fsx=walk('public/media/sumi').filter(f=>/\.(webp|png|jpe?g|avif)$/.test(f));const W=240,H=170,C=8;
const info=await Promise.all(fsx.map(async f=>{const m=await sharp(f).metadata();return {f,w:m.width,h:m.height,a:m.hasAlpha,k:Math.round(fs.statSync(f).size/1024)}}));
for(let p=0;p*48<info.length;p++){const g=info.slice(p*48,p*48+48);const comp=[];await Promise.all(g.map(async(x,i)=>{const b=await sharp(x.f).resize(W-8,H-26,{fit:'inside'}).png().toBuffer();const X=(i%C)*W+4,Y=Math.floor(i/C)*H+4;comp.push({input:b,left:X,top:Y});comp.push({input:Buffer.from(`<svg width="${W}" height="18"><text x="0" y="13" font-size="12" font-family="Arial" fill="#036">${path.basename(x.f)} ${x.w}x${x.h}</text></svg>`),left:X,top:Y+H-28})}));
await sharp({create:{width:W*C,height:H*Math.ceil(g.length/C),channels:3,background:'#c9b9d9'}}).composite(comp).jpeg({quality:82}).toFile(out+'/assets'+p+'.jpg')}
console.log(info.map(x=>x.f.replace('public/media/sumi/','')+' '+x.w+'x'+x.h+(x.a?' a ':' ')+x.k+'k').join('\n'))})();
