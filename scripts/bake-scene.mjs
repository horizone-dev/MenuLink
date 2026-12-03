/** Regenerate deterministic scene resources after changing the shared mesh dimensions. */
import * as THREE from "three";
import {meshes} from "../scene-layout.js";
import {mkdir,writeFile} from "node:fs/promises";
import {chromium} from "playwright";
import sharp from "sharp";

await mkdir("assets/generated",{recursive:true});
const chunks=[],metadata={geometries:{}};
let offset=0;
for(const {size:[w,h,d]} of meshes){
 const key=[w,h,d].join(",");
 if(metadata.geometries[key])continue;
 const r=Math.min(.12,w/5,h/5),x=-w/2,y=-h/2;
 const shape=new THREE.Shape();
 shape.moveTo(x+r,y);shape.lineTo(x+w-r,y);shape.quadraticCurveTo(x+w,y,x+w,y+r);
 shape.lineTo(x+w,y+h-r);shape.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
 shape.lineTo(x+r,y+h);shape.quadraticCurveTo(x,y+h,x,y+h-r);
 shape.lineTo(x,y+r);shape.quadraticCurveTo(x,y,x+r,y);
 const geometry=new THREE.ExtrudeGeometry(shape,{depth:d,bevelEnabled:true,bevelSize:.008,bevelThickness:.007,bevelSegments:2,curveSegments:6});
 geometry.translate(0,0,-d/2);geometry.computeBoundingBox();geometry.computeBoundingSphere();
 const entry={attributes:{},groups:geometry.groups,sphere:{center:geometry.boundingSphere.center.toArray(),radius:geometry.boundingSphere.radius},box:{min:geometry.boundingBox.min.toArray(),max:geometry.boundingBox.max.toArray()}};
 for(const name of ["position","normal","uv"]){
  const attribute=geometry.getAttribute(name),bytes=Buffer.from(attribute.array.buffer,attribute.array.byteOffset,attribute.array.byteLength);
  entry.attributes[name]={offset,length:attribute.array.length,itemSize:attribute.itemSize};chunks.push(bytes);offset+=bytes.length;
 }
 metadata.geometries[key]=entry;geometry.dispose();
}
await writeFile("assets/generated/scene-geometry.bin",Buffer.concat(chunks));
await writeFile("assets/generated/scene-geometry.json",JSON.stringify(metadata));

// The browser uses the original canvas drawing commands to preserve the exact texture.
const browser=await chromium.launch({channel:"chrome"});
try{
 const page=await browser.newPage();
 const data=await page.evaluate(()=>{
  const grain=document.createElement("canvas");grain.width=512;grain.height=512;
  const context=grain.getContext("2d"),base=context.createLinearGradient(0,0,0,512);
  base.addColorStop(0,"#d7b48a");base.addColorStop(.5,"#ead0ad");base.addColorStop(1,"#cfa67b");
  context.fillStyle=base;context.fillRect(0,0,512,512);
  for(let i=0;i<150;i++){const y=i*3.6;context.strokeStyle="rgba(99,59,27,.065)";context.lineWidth=.5;context.beginPath();context.moveTo(0,y);context.bezierCurveTo(160,y+Math.sin(i)*9,350,y-5,512,y+Math.cos(i)*8);context.stroke()}
  const shadow=document.createElement("canvas");shadow.width=128;shadow.height=128;
  const ctx=shadow.getContext("2d"),falloff=ctx.createRadialGradient(64,64,3,64,64,64);
  falloff.addColorStop(0,"rgba(47,28,12,.38)");falloff.addColorStop(.5,"rgba(47,28,12,.14)");falloff.addColorStop(1,"rgba(47,28,12,0)");
  ctx.fillStyle=falloff;ctx.fillRect(0,0,128,128);
  return {wood:grain.toDataURL(),shadow:shadow.toDataURL()};
 });
 for(const [name,value]of Object.entries(data))await sharp(Buffer.from(value.split(",")[1],"base64")).webp({lossless:true,effort:6}).toFile("assets/generated/"+name+".webp");
}finally{await browser.close()}
console.log("Baked identical rounded geometry and lossless wood/contact textures");
