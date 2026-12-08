(function(root){
  'use strict';
  const colors={office:'#496eaa',coworking:'#98556c',hall:'#a57a34',warehouse:'#a46d45',shop:'#4e805c',catering:'#a45b72',production:'#657181',podcast:'#7761a5'};
  const shapes={
    office:'<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 7h1m4 0h1M9 11h1m4 0h1M9 15h1m4 0h1M10 21v-3h4v3"/>',
    coworking:'<rect x="4" y="4" width="16" height="11" rx="1.5"/><path d="M8 20h8m-4-5v5M3 16h18"/>',
    hall:'<circle cx="7" cy="7" r="2"/><circle cx="17" cy="7" r="2"/><path d="M3 13v-1a3 3 0 0 1 3-3h2a3 3 0 0 1 3 3v1m2 0v-1a3 3 0 0 1 3-3h2a3 3 0 0 1 3 3v1M3 15h18M6 15v5m12-5v5"/>',
    warehouse:'<path d="M3 21V9l9-6 9 6v12M7 21V11h10v10M7 14h10m-10 3h10"/>',
    shop:'<path d="M4 10v11h16V10M3 10l2-6h14l2 6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 10l1-6m5 6-1-6M9 21v-6h6v6"/>',
    catering:'<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18m13 0V3c-3 2-4 5-4 8h4"/>',
    production:'<path d="M3 21V10l6 4v-4l6 4V8l3 2V3h3v18H3zM7 18h2m4 0h2"/>',
    podcast:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M6 10v2a6 6 0 0 0 12 0v-2m-6 8v3m-4 0h8"/>'
  };
  const svg=type=>'<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+(shapes[type]||shapes.office)+'</svg>';
  const escape=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function create(map,listings,options={}){
    const L=root.L,layer=L.layerGroup().addTo(map),individual=new Map(),rendered=new Map();
    let visible=listings.filter(l=>Number.isFinite(l.lat)&&Number.isFinite(l.lng)),selected=null,frame=0,destroyed=false;
    const makeIcon=(type,count)=>L.divIcon({className:'ms-map-marker',html:count?'<span class="ms-marker-cluster" style="--marker-color:'+ (colors[type]||'#465767')+'">'+count+'</span>':'<span class="ms-marker-pin" style="--marker-color:'+(colors[type]||colors.production)+'">'+svg(type)+'</span>',iconSize:count?[36,36]:[32,32],iconAnchor:count?[18,18]:[16,16]});
    function markerFor(l){if(individual.has(l.id))return individual.get(l.id);const m=L.marker([l.lat,l.lng],{icon:makeIcon(l.type),title:l.title,alt:l.title,keyboard:true,riseOnHover:true});m.on('click',()=>options.onSelect&&options.onSelect(l));if(options.tooltip&&typeof matchMedia==='function'&&matchMedia('(hover:hover) and (pointer:fine)').matches)m.bindTooltip(escape(l.title)+(options.price?'<br><b>'+escape(options.price(l))+'</b>':''),{direction:'top',offset:[0,-19]});individual.set(l.id,m);return m;}
    function groupsAt(zoom){const groups=[];const radius=44;for(const l of visible){const point=map.project([l.lat,l.lng],zoom);let g=null;if(l.id!==selected&&zoom<19){let best=radius;for(const candidate of groups){if(candidate.singleSelected)continue;const d=point.distanceTo(candidate.center);if(d<best){best=d;g=candidate;}}}if(!g){groups.push({members:[l],center:point,singleSelected:l.id===selected});}else{g.members.push(l);g.center=g.center.multiplyBy((g.members.length-1)/g.members.length).add(point.divideBy(g.members.length));}}return groups;}
    function refresh(){frame=0;if(destroyed)return;const zoom=map.getZoom(),next=new Map();for(const g of groupsAt(zoom)){const id=g.members.map(l=>l.id).sort().join('|');let m=rendered.get(id);if(g.members.length===1){const l=g.members[0];m=markerFor(l);if(!layer.hasLayer(m))layer.addLayer(m);const el=m.getElement();if(el){el.classList.toggle('ms-marker-selected',l.id===selected);m.setZIndexOffset(l.id===selected?900:0);}}else{if(!m){const type=g.members.every(l=>l.type===g.members[0].type)?g.members[0].type:null;const count=g.members.length;m=L.marker(map.unproject(g.center,zoom),{icon:makeIcon(type,count),title:'Группа: '+count+' помещений',alt:'Группа: '+count+' помещений',keyboard:true});m.on('click',()=>{map.setView(m.getLatLng(),Math.min(map.getMaxZoom()||19,map.getZoom()+2),{animate:false});});}if(!layer.hasLayer(m))layer.addLayer(m);}next.set(id,m);}for(const [id,m] of rendered)if(!next.has(id))layer.removeLayer(m);rendered.clear();for(const [id,m] of next)rendered.set(id,m);}
    function schedule(){if(!frame&&!destroyed)frame=requestAnimationFrame(refresh);}
    map.on('zoomend',schedule);refresh();
    return {setVisible(items){visible=items.filter(l=>Number.isFinite(l.lat)&&Number.isFinite(l.lng));schedule();},setSelected(id){selected=id;schedule();},destroy(){destroyed=true;if(frame)cancelAnimationFrame(frame);map.off('zoomend',schedule);layer.clearLayers();map.removeLayer(layer);}};
  }
  root.MosMapPins={create,colors,svg};
})(typeof window==='undefined'?globalThis:window);
