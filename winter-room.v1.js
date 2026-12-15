(() => {
  const en = document.documentElement.lang === "en";
  const l = (ru, english) => en ? english : ru;
  const catalog = [
    { id: "sofa", label: l("Диван","Sofa"), options: [
      [l("Хвоя","Evergreen"), 0, "#387067", "#d0b694"],
      [l("Карамельная кожа","Caramel leather"), 3, "#a85c3e", "#e7c491"],
      [l("Сумеречный бархат","Twilight velvet"), 5, "#4a5088", "#cbc2e1"],
    ] },
    { id: "rug", label: l("Ковёр","Rug"), options: [
      [l("Лён","Linen"), 0, "#95775c", "#e1bc8a"],
      [l("Бордовый орнамент","Burgundy pattern"), 2, "#7a354d", "#e3a9a5"],
      [l("Скандинавские полосы","Nordic stripes"), 3, "#446b85", "#c5e1e9"],
    ] },
    { id: "lamp", label: l("Светильник","Lamp"), options: [
      [l("Латунь","Brass"), 0, "#b2895e", "#ffe4a8"],
      [l("Ледяное стекло","Ice glass"), 2, "#799db1", "#b9e8fc"],
      [l("Янтарный шар","Amber globe"), 4, "#a65a35", "#ffc47b"],
    ] },
    { id: "wall", label: l("Стены","Walls"), options: [
      [l("Тёмная хвоя","Pine"), 0, "#263e3e", "#83563e"],
      [l("Светлая мастерская","Light studio"), 3, "#716f74", "#a27456"],
      [l("Полярная ночь","Polar night"), 4, "#262c4a", "#50446c"],
    ] },
    { id: "decor", label: l("Декор","Decor"), options: [
      [l("Подарки","Gifts"), 0, "#9d3e50", "#efbd75"],
      [l("Книги и свеча","Books and candle"), 2, "#62749c", "#f7b478"],
      [l("Золотой кубок","Gold trophy"), 5, "#b9894d", "#ffe09b"],
    ] },
    { id: "desk", section: "desk", label: l("Стол","Desk"), options: [
      [l("Дубовый","Oak"), 0, "#a17051", "#d0a47b"],
      [l("Белый подъёмный","White standing desk"), 3, "#e5e0d6", "#9aa7ad"],
      [l("Угловой графитовый","Graphite corner desk"), 4, "#4e5368", "#8497b4"],
    ] },
    { id: "computer", section: "desk", label: l("Компьютер","Computer"), options: [
      [l("Ноутбук","Laptop"), 0, "#adb6bd", "#7fe2da"],
      [l("ПК с монитором","Desktop PC"), 3, "#293340", "#78ded0"],
      [l("Два монитора","Dual monitors"), 5, "#363147", "#c3a2f5"],
      [l("Ноутбук с монитором","Laptop and monitor"), 4, "#d4dde0", "#78bcff"],
    ] },
    { id: "mic", section: "desk", label: l("Микрофон","Microphone"), options: [
      [l("Без микрофона","No microphone"), 0, "#434e5d", "#70798a"],
      [l("Настольный","Desktop mic"), 2, "#344550", "#b9d1da"],
      [l("На пантографе","Boom arm mic"), 3, "#30344a", "#ceabff"],
      [l("Студийный ретро","Retro studio mic"), 4, "#b88757", "#ffe7b5"],
    ] },
    { id: "mouse", section: "desk", label: l("Мышь","Mouse"), options: [
      [l("Белая беспроводная","White wireless"), 0, "#ebedf1", "#97a9ba"],
      [l("Графит с подсветкой","Lit graphite"), 2, "#303345", "#bb92ee"],
      [l("Эргономичная","Ergonomic"), 3, "#476d68", "#9cdec5"],
    ] },
    { id: "mat", section: "desk", label: l("Коврик для мыши","Mouse pad"), options: [
      [l("Компактный","Compact"), 0, "#404f56", "#798c91"],
      [l("Большой ледяной","Ice desk mat"), 2, "#406289", "#9ee7f5"],
      [l("Бордовый XXL","Burgundy XXL"), 3, "#713246", "#ec9ca9"],
    ] },
    { id: "chair", section: "desk", label: l("Кресло","Chair"), options: [
      [l("Без кресла","No chair"), 0, "#48585b", "#9ba9ad"],
      [l("Сетчатое кресло","Mesh chair"), 3, "#46535e", "#8a9eab"],
      [l("Кожаное кресло","Leather chair"), 4, "#91634c", "#e0b995"],
    ] },
    { id: "headphones", section: "desk", label: l("Наушники","Headphones"), options: [
      [l("Без наушников","No headphones"), 0, "#46525d", "#99a6bc"],
      [l("Студийные","Studio headphones"), 2, "#495165", "#a9bed5"],
      [l("Белые с подсветкой","White with lighting"), 3, "#dbdce8", "#c4a4fd"],
    ] },
    { id: "lights", section: "holiday", label: l("Гирлянды","Fairy lights"), options: [
      [l("Тёплые огни","Warm lights"), 0, "#f5be71", "#ffe7b2"],
      [l("Ёлочная классика","Classic Christmas lights"), 2, "#ff8899", "#89dbb2"],
      [l("Северное сияние","Northern lights"), 3, "#8adced", "#c9afff"],
      [l("Золотые звёзды","Golden stars"), 4, "#f5c376", "#fff0bc"],
      [l("Без гирлянды","No lights"), 0, "#47595a", "#869695"],
    ] },
    { id: "winterwall", section: "holiday", label: l("Настенные украшения","Wall decorations"), options: [
      [l("Хвойный венок","Pine wreath"), 0, "#43806e", "#ef7981"],
      [l("Носки для подарков","Christmas stockings"), 2, "#c65c69", "#fce5cc"],
      [l("Бумажные звёзды","Paper stars"), 3, "#c99655", "#f6d893"],
      [l("Снежинки на стене","Snowflake display"), 3, "#87bad1", "#d7f0ff"],
    ] },
    { id: "winterfloor", section: "holiday", label: l("Украшения у ёлки","Tree-side decorations"), options: [
      [l("Ленты и подарки","Wrapped gifts"), 0, "#a94d64", "#ecd08f"],
      [l("Новогодний поезд","Christmas train"), 3, "#ae4959", "#e8c077"],
      [l("Пара фонариков","Holiday lanterns"), 3, "#7b5947", "#ffd69a"],
      [l("Зимняя деревня","Winter village"), 4, "#b07c63", "#ffe4b1"],
    ] },
  ];
  const sections = [
    ["room",l("Комната","Room")],
    ["desk",l("Рабочее место","Desk setup")],
    ["holiday",l("Новый год","Christmas")],
  ];
  const price = (group, index) => catalog.find(category => category.id === group).options[index][1];

  function drawRoom(canvas, furnishings, focus) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 760, 338);
    if (focus === "desk") ctx.setTransform(4.15,0,0,4.15,-380*4.15,-89*4.15);
    const get = id => catalog.find(group => group.id === id).options[furnishings[id] ?? 0];
    const project = ([x,y,z]) => [86 + x + .56*z, 236 - y + .42*z - x*.065];
    function path(points) {
      ctx.beginPath();
      points.map(project).forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.closePath();
    }
    function plane(points, color, edge) {
      path(points);
      ctx.fillStyle = color;
      ctx.fill();
      if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke(); }
    }
    function line(points, color, width = 1) {
      ctx.beginPath();
      for (const [i,p] of points.entries()) {
        const [x,y] = project(p);
        if (i) ctx.lineTo(x,y);
        else ctx.moveTo(x,y);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    function shade(hex, amount) {
      const n = parseInt(hex.slice(1),16);
      const channels = [n >> 16, (n >> 8) & 255, n & 255];
      return "#" + channels.map(c=>Math.max(0,Math.min(255,c+amount)).toString(16).padStart(2,"0")).join("");
    }
    function box(x,y,z,w,h,d,color) {
      plane([[x,y,z],[x,y+h,z],[x,y+h,z+d],[x,y,z+d]],shade(color,-19));
      plane([[x,y+h,z],[x+w,y+h,z],[x+w,y+h,z+d],[x,y+h,z+d]],shade(color,21));
      plane([[x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+d],[x,y+h,z+d]],color);
    }
    function floorRect(x,z,w,d,color) {
      plane([[x,0,z],[x+w,0,z],[x+w,0,z+d],[x,0,z+d]],color);
    }
    function light(center, radius, color) {
      const [x,y] = project(center);
      const g = ctx.createRadialGradient(x,y,0,x,y,radius);
      g.addColorStop(0,color);
      g.addColorStop(1,"transparent");
      ctx.fillStyle = g;
      ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    }
    function disk(p, radius, fill, border, width = 1) {
      const [x,y] = project(p);
      ctx.beginPath();
      ctx.arc(x,y,radius,0,Math.PI*2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (border) { ctx.strokeStyle = border; ctx.lineWidth = width; ctx.stroke(); }
    }
    function star(p, radius, color) {
      const [x,y] = project(p);
      ctx.beginPath();
      for (let i=0;i<10;i++) {
        const angle = i*Math.PI/5-Math.PI/2, r = i%2 ? radius*.46 : radius;
        const point = [x+Math.cos(angle)*r,y+Math.sin(angle)*r];
        if (i) ctx.lineTo(...point); else ctx.moveTo(...point);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    function parcel(x,z,w,h,d,paper,ribbon) {
      box(x,0,z,w,h,d,paper);
      box(x+w*.43,0,z+d,w*.14,h,0,ribbon);
      box(x+w*.43,h,z,w*.14,.5,d,ribbon);
      box(x,h,z+d*.44,w,.5,d*.12,ribbon);
      disk([x+w*.49,h+1,z+d*.48],2.7,ribbon);
    }
    function screen(x,y,z,w,h,body,glow) {
      box(x,y,z,w,h,3,body);
      const front = z+3;
      plane([[x+2,y+2,front],[x+w-2,y+2,front],[x+w-2,y+h-2,front],[x+2,y+h-2,front]],"#132a39");
      for (let k=1;k<4;k++) line([[x+4,y+h*k/4,front],[x+w-4,y+h*k/4,front]],"#47738670",.6);
      const start = x+5, run = w-10;
      line([[start,y+h*.34,front],[start+run*.24,y+h*.48,front],[start+run*.51,y+h*.43,front],[start+run*.72,y+h*.63,front],[start+run,y+h*.77,front]],glow,1.5);
    }
    function keys(x,y,z,w,d,body) {
      box(x,y,z,w,2,d,body);
      for (let row=0;row<3;row++) for (let k=0;k<8;k++) {
        box(x+3+k*(w-5)/8,y+2,z+2+row*(d-3)/3,Math.max(1,w/8-1.6),.25,1.3,shade(body,-31));
      }
    }
    function laptop(x,y,z,w,body,glow) {
      screen(x,y+2,z,w,21,body,glow);
      keys(x,y,z+1,w,18,body);
      box(x+w*.36,y+2,z+13,w*.28,.2,3,shade(body,16));
    }
    function monitor(x,y,z,w,h,body,glow) {
      box(x+w/2-9,y,z+2,18,2,9,body);
      box(x+w/2-2,y+1,z+2,4,10,3,body);
      screen(x,y+9,z,w,h,body,glow);
    }

    const [,,wall,wood] = get("wall");
    plane([[0,0,0],[540,0,0],[540,198,0],[0,198,0]],wall);
    plane([[0,0,0],[0,0,174],[0,198,174],[0,198,0]],shade(wall,-14));
    floorRect(0,0,540,174,wood);
    for (let z=14;z<174;z+=17) {
      line([[0,0,z],[540,0,z]],"#1b171c45");
      for (let x=96+(z%3)*26;x<540;x+=120) line([[x,0,Math.max(0,z-17)],[x,0,z]],"#1b171c50");
    }
    line([[0,4,0],[540,4,0]],shade(wall,33),5);
    line([[0,4,0],[0,4,174]],shade(wall,19),5);

    // Recessed window and snowy skyline.
    const windowFrame = [[215,94,0],[367,94,0],[367,179,0],[215,179,0]];
    const [wx,wy] = project([215,179,0]);
    const sky = ctx.createLinearGradient(0,wy,0,wy+95);
    sky.addColorStop(0,"#102d50");
    sky.addColorStop(1,"#86a3bd");
    plane(windowFrame,sky);
    ctx.save();
    path(windowFrame);
    ctx.clip();
    plane([[211,86,0],[235,110,0],[261,101,0],[312,120,0],[376,96,0],[378,82,0]],"#b6d3e0");
    plane([[213,86,0],[255,101,0],[301,90,0],[347,109,0],[370,95,0],[370,81,0]],"#e2edf0");
    for (let i=0;i<19;i++) {
      const [x,y]=project([218+i*41%145,109+i*31%65,0]);
      ctx.fillStyle=i%3 ? "#ebf5f7ad" : "#f2f7f9";
      ctx.beginPath();ctx.arc(x,y,i%4===0 ? 1.4 : .8,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
    for (const [i,p] of windowFrame.entries()) line([p,windowFrame[(i+1)%4]],"#12222d",5);
    line([[291,94,0],[291,179,0]],"#223848",3);
    line([[215,136,0],[367,136,0]],"#223848",3);
    box(211,89,0,159,5,7,shade(wall,20));

    const [,,wireLight,wireAlt] = get("lights");
    if (furnishings.lights !== 4) {
      const lights = Array.from({length:25},(_,i)=>[14+i*21,191-12*Math.sin(i*Math.PI/8)**2,2]);
      line(lights,"#17252b",1.3);
      for (const [i,[x,y,z]] of lights.entries()) {
        const tint = i%2 ? wireLight : wireAlt;
        const p = [x,y-3,z+1];
        line([[x,y,z],p],"#282b2e",1);
        light(p,10,tint+"55");
        if (furnishings.lights === 3) star(p,4,tint);
        else disk(p,i%3 ? 2 : 2.7,tint);
      }
    }
    const [,,wallDecor,wallAccent] = get("winterwall");
    if (furnishings.winterwall === 1) {
      line([[80,148,1],[110,142,1],[140,141,1],[166,147,1]],"#d9ac79",1);
      for (const x of [88,116,144]) {
        box(x,112,1,13,22,3,wallDecor);
        box(x-6,109,1,16,8,4,wallDecor);
        box(x-1,132,1,16,5,4,wallAccent);
      }
    } else if (furnishings.winterwall === 2) {
      for (const [x,y,r] of [[88,137,9],[119,147,15],[151,129,10]]) {
        line([[x,173,0],[x,y+r,0]],wallDecor,.8);
        star([x,y,1],r,wallAccent);
      }
    } else if (furnishings.winterwall === 3) {
      for (const [x,y,r] of [[84,135,9],[116,142,17],[150,125,11]]) {
        for(let i=0;i<6;i++) {
          const a=i*Math.PI/3;
          line([[x,y,1],[x+Math.cos(a)*r,y+Math.sin(a)*r,1]],i%2 ? wallDecor : wallAccent,1.5);
        }
      }
    } else {
      disk([118,135,2],24,null,"#224b41",11);
      for(let i=0;i<21;i++) {
        const a=i*Math.PI*2/21;
        disk([118+Math.cos(a)*24,135+Math.sin(a)*24,2],4,i%3 ? wallDecor : "#63967a");
      }
      for (const [x,y] of [[101,147],[137,137],[111,114],[130,153]]) disk([x,y,3],2.7,wallAccent);
      star([118,113,3],7,wallAccent);
    }

    const [,,rug,trim] = get("rug");
    floorRect(185,61,295,99,rug);
    floorRect(193,67,279,86,trim);
    floorRect(197,70,270,80,rug);
    const pattern = furnishings.rug === 2 ? 11 : 19;
    for (let z=76;z<147;z+=pattern) line([[202,0,z],[462,0,z]],trim,furnishings.rug ? 2 : 1);
    if (furnishings.rug === 1) for (let x=225;x<455;x+=30) {
      plane([[x-8,0,110],[x,0,100],[x+8,0,110],[x,0,120]],trim);
    }

    const [,,desk,frame] = get("desk");
    const height = furnishings.desk === 1 ? 64 : 56;
    for (const x of [390,521]) {
      box(x,0,14,7,height,8,frame);
      box(x,0,53,7,height,8,frame);
      if (furnishings.desk === 1) box(x,13,12,8,3,49,frame);
    }
    if (furnishings.desk === 2) box(504,height,59,25,4,18,desk);
    box(385,height,10,146,5,54,desk);
    const surface = height+5;
    const [,,mat,matEdge] = get("mat");
    const matWidth = furnishings.mat === 2 ? 80 : furnishings.mat === 1 ? 43 : 24;
    const matDepth = furnishings.mat ? 15 : 17;
    box(519-matWidth,surface,46,matWidth,.6,matDepth,matEdge);
    box(520-matWidth,surface+.6,47,matWidth-2,.3,matDepth-2,mat);
    const [,,device,display] = get("computer");
    switch (furnishings.computer) {
      case 1:
        monitor(414,surface,15,54,29,device,display);
        keys(422,surface,40,47,10,"#6b7682");
        box(389,surface,12,18,28,21,device);
        disk([398,surface+17,34],4,null,display,1.5);
        disk([398,surface+8,34],3,null,display,1.2);
        break;
      case 2:
        monitor(397,surface,15,44,28,device,display);
        monitor(444,surface,16,43,27,device,display);
        keys(417,surface,41,48,10,"#6c7188");
        box(389,4,16,17,27,25,device);
        disk([397,21,41],4,null,display,1.5);
        break;
      case 3:
        monitor(410,surface,13,57,32,"#4c5765",display);
        laptop(456,surface,32,31,device,display);
        keys(412,surface,42,38,9,device);
        break;
      default:
        laptop(426,surface,28,47,device,display);
    }
    const [,,mouse,mouseLight] = get("mouse");
    const mouseHeight = furnishings.mouse === 2 ? 5 : 3;
    box(499,surface+1,49,11,mouseHeight,12,mouse);
    box(500,surface+mouseHeight+1,50,9,.5,10,shade(mouse,16));
    line([[504,surface+mouseHeight+2,50],[504,surface+mouseHeight+2,54]],mouseLight,1);
    if (furnishings.mouse === 1) line([[498,surface+2,61],[511,surface+2,61]],mouseLight,1.5);
    if (furnishings.mic) {
      const [,,mic, grille] = get("mic");
      box(510,surface,17,12,2,9,mic);
      if (furnishings.mic === 2) {
        line([[516,surface+2,20],[516,surface+26,20],[490,surface+38,23],[481,surface+24,30]],mic,3);
        disk([490,surface+38,23],2.5,grille);
        box(477,surface+15,28,8,11,6,mic);
        box(478,surface+20,34,6,5,0,grille);
      } else {
        box(515,surface+2,20,3,11,3,mic);
        box(512,surface+11,19,8,12,7,mic);
        for(let j=0;j<3;j++) line([[513,surface+16+j*2,26],[519,surface+16+j*2,26]],grille,1);
      }
    }
    if (furnishings.headphones) {
      const [,,phones,ear] = get("headphones");
      box(392,surface,40,14,2,10,shade(phones,-30));
      box(398,surface+2,42,3,17,3,shade(phones,-17));
      line([[391,surface+10,47],[391,surface+21,47],[395,surface+25,47],[403,surface+25,47],[407,surface+20,47],[407,surface+10,47]],phones,3);
      box(389,surface+6,47,5,8,5,ear);
      box(404,surface+6,47,5,8,5,ear);
    }
    if (furnishings.chair) {
      const [,,chair,seat] = get("chair");
      line([[444,2,81],[462,2,85],[477,2,76]],"#202735",4);
      box(460,4,75,4,20,4,"#343c48");
      box(444,24,62,35,6,25,seat);
      box(445,29,83,34,24,5,chair);
      line([[447,41,66],[447,41,83]],shade(chair,17),3);
      line([[475,41,66],[475,41,83]],shade(chair,17),3);
      if (furnishings.chair === 1) for (let i=451;i<474;i+=4) line([[i,34,88],[i,50,88]],seat,1);
    }

    const [,,metal,bulb] = get("lamp");
    box(352,0,10,26,5,18,metal);
    box(364,5,16,5,106,5,metal);
    light([367,113,19],75,bulb+"43");
    if (furnishings.lamp === 2) {
      const [x,y] = project([367,118,19]);
      const lamp = ctx.createRadialGradient(x-6,y-8,2,x,y,17);
      lamp.addColorStop(0,"#fff4d0");
      lamp.addColorStop(1,bulb);
      ctx.fillStyle = lamp;ctx.beginPath();ctx.arc(x,y,17,0,Math.PI*2);ctx.fill();
    } else {
      plane([[348,107,27],[386,107,27],[379,135,21],[355,135,21]],bulb);
      line([[348,107,27],[386,107,27]],shade(bulb,-27),3);
    }

    const [,,sofa,pillow] = get("sofa");
    box(211,0,25,135,8,66,"#392c29");
    box(204,8,19,149,56,17,sofa);
    box(201,8,32,155,23,52,shade(sofa,-10));
    for (let i=0;i<3;i++) box(214+i*43,30,34,41,7,41,sofa);
    box(201,30,30,13,16,53,shade(sofa,12));
    box(343,30,30,13,16,53,shade(sofa,12));
    box(228,38,37,23,24,8,pillow);
    box(316,38,37,18,19,8,shade(pillow,-18));

    const [,,winterColor,winterTrim] = get("winterfloor");
    if (furnishings.winterfloor === 1) {
      line([[105,0,145],[199,0,145]],"#bf9c81",2);
      for(let i=0;i<3;i++) {
        const x=111+i*27;
        box(x,4,134,23,i ? 10 : 14,12,i%2 ? shade(winterColor,-19) : winterColor);
        box(x+2,11,134,17,2,12,winterTrim);
        for (const dx of [5,17]) disk([x+dx,4,147],3,"#26303b",winterTrim,1);
      }
    } else if (furnishings.winterfloor === 2) {
      for (const [x,z,r] of [[99,137,12],[127,149,15]]) {
        box(x,0,z,r,18,r,winterColor);
        box(x+2,3,z+r,r-4,10,0,winterTrim);
        box(x-1,18,z-1,r+2,3,r+2,winterColor);
        light([x+r/2,10,z+r+1],22,winterTrim+"62");
      }
    } else if (furnishings.winterfloor === 3) {
      for (const [x,z,w,h] of [[107,126,17,16],[134,135,20,20],[162,143,15,15]]) {
        box(x,0,z,w,h,w,winterColor);
        plane([[x-2,h,z+w],[x+w/2,h+10,z+w],[x+w+2,h,z+w]],"#f4e9e3");
        box(x+w/2-3,4,z+w,6,8,0,winterTrim);
      }
    } else {
      parcel(109,125,21,14,16,winterColor,winterTrim);
      parcel(137,140,17,12,14,"#527c6e",winterTrim);
      parcel(160,131,13,10,11,"#79608c",winterTrim);
    }

    // The table is always available, with three arrangements for its tabletop.
    box(418,0,108,8,26,8,"#45322e");
    box(477,0,126,8,26,8,"#45322e");
    box(415,26,105,73,6,36,shade(wood,15));
    const [,,decor,detail] = get("decor");
    if (furnishings.decor === 1) {
      box(425,32,115,31,7,13,decor);
      box(430,39,115,23,5,12,shade(decor,24));
      box(462,32,115,9,16,8,"#f0d7b4");
      light([466,51,121],23,detail+"65");
      box(465,48,116,3,7,3,detail);
    } else if (furnishings.decor === 2) {
      box(442,32,115,19,5,13,shade(decor,-17));
      box(450,37,118,4,11,4,decor);
      plane([[443,47,122],[461,47,122],[467,66,122],[437,66,122]],detail);
      line([[435,63,122],[437,55,122],[443,53,122]],decor,3);
      line([[469,63,122],[466,55,122],[461,53,122]],decor,3);
    } else {
      box(422,32,112,23,17,18,decor);
      box(431,32,130,5,17,0,detail);
      box(458,32,116,16,12,12,shade(decor,20));
      box(464,32,128,4,12,0,detail);
    }
  }

  window.TradeHushRoom = {
    mount({ section, user, trades, active }) {
      const layout = section.querySelector(".th-tree-layout");
      const visual = layout?.querySelector(".th-tree-visual");
      if (!visual) return () => {};
      const stage = document.createElement("div");
      stage.className = "th-room";
      stage.innerHTML = `
        <div class="th-room-stage"><canvas width="1520" height="676" aria-hidden="true"></canvas></div>
        <div class="th-room-bar">
          <div class="th-room-balance"><small>${l("Очки комнаты","Room points")}</small><strong data-room-balance></strong></div>
          <button type="button" class="btn" data-room-shop>${l("Обустроить комнату","Furnish room")}</button>
        </div>`;
      layout.insertBefore(stage,visual);
      stage.querySelector(".th-room-stage").append(visual);
      const canvas = stage.querySelector("canvas");
      const balance = stage.querySelector("[data-room-balance]");
      const shop = stage.querySelector("[data-room-shop]");
      const key = "tradehush.room.v1:" + user;
      let dialog;

      function read() {
        let saved;
        try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
        const owned = {};
        const room = {};
        for (const { id, options } of catalog) {
          owned[id] = [...new Set([0,...(Array.isArray(saved?.owned?.[id]) ? saved.owned[id] : [])])]
            .filter(i => Number.isInteger(i) && options[i]);
          const equipped = saved?.room?.[id];
          room[id] = owned[id].includes(equipped) ? equipped : 0;
        }
        return {owned,room};
      }

      function total(state) {
        const wins = new Set(trades().filter(t=>!t.demo).map(t=>String(t.id))).size;
        const spent = Object.entries(state.owned).reduce((sum,[group,items]) =>
          sum + items.reduce((subtotal,item)=>subtotal+price(group,item),0),0);
        return Math.max(0,wins-spent);
      }

      let state = read();
      function render() {
        balance.textContent = total(state);
        drawRoom(canvas,state.room);
      }
      function canEdit() { return section.isConnected && !section.hidden && active(); }

      function apply(group,index) {
        function update() {
          if (!canEdit()) return l("Комната сейчас недоступна.","The room is unavailable.");
          state = read();
          if (!state.owned[group].includes(index)) {
            const cost = price(group,index);
            if (total(state) < cost) return l("Не хватает очков.","Not enough points.");
            state.owned[group].push(index);
          }
          state.room[group] = index;
          try { localStorage.setItem(key,JSON.stringify(state)); }
          catch { state = read(); return l("Не удалось сохранить комнату.","Could not save your room."); }
          return "";
        }
        return navigator.locks?.request ? navigator.locks.request(key,update) : Promise.resolve(update());
      }

      shop.addEventListener("click", () => {
        if (!canEdit() || dialog?.open) return;
        const panel = document.createElement("dialog");
        dialog = panel;
        panel.className = "th-winter-dialog th-room-dialog";
        panel.setAttribute("aria-labelledby","th-room-title");
        panel.innerHTML = `
          <header><h2 id="th-room-title">${l("Обстановка комнаты","Room furnishings")}</h2><button class="btn ghost" type="button" aria-label="${l("Закрыть","Close")}" data-room-close>×</button></header>
          <div class="th-winter-controls">
            <p class="hint th-room-rule">${l("1 очко за каждую прибыльную реальную сделку в журнале. Демо-сделки не учитываются.","Earn 1 point per winning live trade in your journal. Demo trades do not count.")}</p>
            <div class="th-room-sections" aria-label="${l("Раздел каталога","Catalog section")}"></div>
            <div class="th-room-preview"><canvas width="1520" height="676" aria-hidden="true"></canvas></div>
            <div class="th-room-categories" aria-label="${l("Мебель и декор","Furniture and decor")}"></div>
            <div class="th-room-options"></div>
            <div class="th-room-checkout"><strong data-room-status aria-live="polite"></strong><button class="btn primary" type="button" data-room-buy></button></div>
            <p class="hint" data-room-error role="alert" hidden></p>
          </div>`;
        document.body.append(panel);
        const $ = sel => panel.querySelector(sel);
        const preview = $(".th-room-preview canvas");
        const sectionList = $(".th-room-sections");
        const categories = $(".th-room-categories");
        const options = $(".th-room-options");
        const status = $("[data-room-status]");
        const error = $("[data-room-error]");
        const buy = $("[data-room-buy]");
        let currentSection = "room";
        let category = catalog[0];
        let selected = state.room[category.id];
        let pending = false;
        function button(text, callback, parent) {
          const el = document.createElement("button");
          el.type = "button";
          el.className = "btn";
          el.textContent = text;
          el.addEventListener("click", callback);
          parent.append(el);
          return el;
        }
        const sectionButtons = sections.map(([id,text])=>button(text,()=>{
          currentSection = id;
          categoriesRender();
          sectionButtons[sections.findIndex(([key])=>key===id)]?.focus({preventScroll:true});
        },sectionList));
        let categoryButtons;
        let optionButtons;
        function categoriesRender() {
          sectionButtons.forEach((b,i)=>b.setAttribute("aria-pressed",String(sections[i][0] === currentSection)));
          categories.replaceChildren();
          const visible = catalog.filter(group=>(group.section || "room") === currentSection);
          category = visible[0];
          selected = state.room[category.id];
          error.hidden = true;
          categoryButtons = visible.map(group=>({
            group,
            button: button(group.label,()=>{
              category = group;
              selected = state.room[group.id];
              error.hidden = true;
              optionsRender();
            },categories)
          }));
          optionsRender();
        }
        function optionsRender() {
          categoryButtons.forEach(({button,group})=>button.setAttribute("aria-pressed",String(group===category)));
          options.replaceChildren();
          optionButtons = category.options.map(([name,,color,accent],i)=>{
            const b = button(name,()=>{ selected = i; error.hidden = true; update(); },options);
            const swatch = document.createElement("span");
            swatch.className = "th-room-swatch";
            swatch.style.setProperty("--swatch",color);
            swatch.style.setProperty("--swatch-accent",accent);
            const relation = document.createElement("small");
            b.append(swatch,relation);
            return {b,relation};
          });
          update();
        }
        function update() {
          const available = total(state);
          const owned = state.owned[category.id].includes(selected);
          const current = state.room[category.id] === selected;
          const cost = price(category.id,selected);
          status.textContent = l("Доступно очков: ","Points available: ") + available;
          optionButtons.forEach(({b,relation},i)=>{
            b.setAttribute("aria-pressed",String(i===selected));
            relation.textContent = state.room[category.id]===i ? l("В комнате","In room")
              : state.owned[category.id].includes(i) ? l("Куплено","Owned")
              : category.options[i][1] + " " + l("оч.","pts");
          });
          buy.textContent = current ? l("В комнате","In room") : owned ? l("Поставить","Place")
            : available < cost ? l("Не хватает ","Need ") + (cost - available) + " " + l("оч.","more pts")
            : l("Купить за ","Buy for ") + cost + " " + l("оч.","pts");
          buy.disabled = pending || current || (!owned && available < cost);
          drawRoom(preview,{...state.room,[category.id]:selected},currentSection);
        }
        buy.addEventListener("click", async () => {
          pending = true;
          buy.disabled = true;
          let failure;
          try { failure = await apply(category.id,selected); }
          catch { failure = l("Не удалось сохранить комнату.","Could not save your room."); }
          pending = false;
          error.textContent = failure;
          error.hidden = !failure;
          render();
          if (panel.open) update();
        });
        function refreshShop() { if (panel.open) update(); }
        stage.addEventListener("th-room-refresh",refreshShop);
        panel.querySelector("[data-room-close]").onclick = () => panel.close();
        panel.addEventListener("click",event=>{ if(event.target===panel) panel.close(); });
        panel.addEventListener("close",()=>{
          stage.removeEventListener("th-room-refresh",refreshShop);
          panel.remove();
          if (dialog === panel) dialog = null;
          if (canEdit()) shop.focus({preventScroll:true});
        });
        categoriesRender();
        panel.showModal();
      });

      function refresh() {
        state = read();
        render();
        stage.dispatchEvent(new Event("th-room-refresh"));
      }
      function receive(event) { if (event.key === key || event.key === null) refresh(); }
      function modeChange() { if (!document.documentElement.hasAttribute("data-winter")) dialog?.close(); }
      window.addEventListener("storage",receive);
      window.addEventListener("focus",refresh);
      window.addEventListener("tradehush:winter",modeChange);
      render();
      return () => {
        window.removeEventListener("storage",receive);
        window.removeEventListener("focus",refresh);
        window.removeEventListener("tradehush:winter",modeChange);
        dialog?.close();
      };
    },
  };
})();
