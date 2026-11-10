import{bO as g}from"./index-BiUUP1Z0.js";/**
 * @license lucide-react v0.462.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const $=g("Download",[["path",{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",key:"ih7n3h"}],["polyline",{points:"7 10 12 15 17 10",key:"2ggqvy"}],["line",{x1:"12",x2:"12",y1:"15",y2:"3",key:"1vk2je"}]]);/**
 * @license lucide-react v0.462.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const k=g("Sunset",[["path",{d:"M12 10V2",key:"16sf7g"}],["path",{d:"m4.93 10.93 1.41 1.41",key:"2a7f42"}],["path",{d:"M2 18h2",key:"j10viu"}],["path",{d:"M20 18h2",key:"wocana"}],["path",{d:"m19.07 10.93-1.41 1.41",key:"15zs5n"}],["path",{d:"M22 22H2",key:"19qnx5"}],["path",{d:"m16 6-4 4-4-4",key:"6wukr"}],["path",{d:"M16 18a4 4 0 0 0-8 0",key:"1lzouq"}]]);function s(e){return e.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;")}const n=e=>e.toFixed(6);function f({name:e,stops:r,track:l,trackElevM:p,createdAt:a=new Date}){const i=s(e.trim()||"TripWeave route"),c=r.filter(t=>Number.isFinite(t.lat)&&Number.isFinite(t.lng)&&!(t.lat===0&&t.lng===0)),m=(t,o)=>s(t.name.trim()||`Stop ${o+1}`),d=t=>t.type==="start"?"Start":t.type==="end"?"Destination":"Stop",u=c.map((t,o)=>`  <wpt lat="${n(t.lat)}" lon="${n(t.lng)}">
    <name>${m(t,o)}</name>
    <type>${d(t)}</type>
  </wpt>`).join(`
`),w=c.map((t,o)=>`    <rtept lat="${n(t.lat)}" lon="${n(t.lng)}"><name>${m(t,o)}</name></rtept>`).join(`
`),h=!!p&&p.length===l.length,x=l.map((t,o)=>h?`      <trkpt lat="${n(t.lat)}" lon="${n(t.lng)}"><ele>${p[o].toFixed(1)}</ele></trkpt>`:`      <trkpt lat="${n(t.lat)}" lon="${n(t.lng)}"/>`).join(`
`);return['<?xml version="1.0" encoding="UTF-8"?>','<gpx version="1.1" creator="TripWeave" xmlns="http://www.topografix.com/GPX/1/1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">',`  <metadata>
    <name>${i}</name>
    <time>${a.toISOString()}</time>
  </metadata>`,u,c.length>=2?`  <rte>
    <name>${i}</name>
${w}
  </rte>`:"",l.length>=2?`  <trk>
    <name>${i}</name>
    <trkseg>
${x}
    </trkseg>
  </trk>`:"","</gpx>",""].filter(t=>t!=="").join(`
`)}function v(e){return`${e.normalize("NFKD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,60)||"tripweave-route"}.gpx`}function b(e,r){const l=new Blob([e],{type:"application/gpx+xml"}),p=URL.createObjectURL(l),a=document.createElement("a");a.href=p,a.download=r,document.body.appendChild(a),a.click(),a.remove(),setTimeout(()=>URL.revokeObjectURL(p),1e3)}export{$ as D,k as S,f as b,b as d,v as g};
