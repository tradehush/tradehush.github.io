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
  ];
  const price = (group, index) => catalog.find(category => category.id === group).options[index][1];

  function drawRoom(canvas, furnishings) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 760, 338);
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

    const [,,rug,trim] = get("rug");
    floorRect(185,61,295,99,rug);
    floorRect(193,67,279,86,trim);
    floorRect(197,70,270,80,rug);
    const pattern = furnishings.rug === 2 ? 11 : 19;
    for (let z=76;z<147;z+=pattern) line([[202,0,z],[462,0,z]],trim,furnishings.rug ? 2 : 1);
    if (furnishings.rug === 1) for (let x=225;x<455;x+=30) {
      plane([[x-8,0,110],[x,0,100],[x+8,0,110],[x,0,120]],trim);
    }

    const [,,sofa,pillow] = get("sofa");
    box(298,0,22,157,8,66,"#392c29");
    box(291,8,16,171,56,17,sofa);
    box(288,8,29,177,23,54,shade(sofa,-10));
    for (let i=0;i<3;i++) box(301+i*49,30,31,46,7,43,sofa);
    box(288,30,27,13,16,55,shade(sofa,12));
    box(452,30,27,13,16,55,shade(sofa,12));
    box(315,38,34,25,24,8,pillow);
    box(418,38,34,20,19,8,shade(pillow,-18));

    const [,,metal,bulb] = get("lamp");
    box(478,0,48,31,5,23,metal);
    box(491,5,55,5,107,5,metal);
    light([494,113,60],90,bulb+"43");
    if (furnishings.lamp === 2) {
      const [x,y] = project([494,118,60]);
      const lamp = ctx.createRadialGradient(x-6,y-8,2,x,y,17);
      lamp.addColorStop(0,"#fff4d0");
      lamp.addColorStop(1,bulb);
      ctx.fillStyle = lamp;ctx.beginPath();ctx.arc(x,y,17,0,Math.PI*2);ctx.fill();
    } else {
      plane([[475,107,68],[513,107,68],[506,135,62],[482,135,62]],bulb);
      line([[475,107,68],[513,107,68]],shade(bulb,-27),3);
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
            <div class="th-room-preview"><canvas width="1520" height="676" aria-hidden="true"></canvas></div>
            <div class="th-room-categories" aria-label="${l("Мебель и декор","Furniture and decor")}"></div>
            <div class="th-room-options"></div>
            <div class="th-room-checkout"><strong data-room-status aria-live="polite"></strong><button class="btn primary" type="button" data-room-buy></button></div>
            <p class="hint" data-room-error role="alert" hidden></p>
          </div>`;
        document.body.append(panel);
        const $ = sel => panel.querySelector(sel);
        const preview = $(".th-room-preview canvas");
        const categories = $(".th-room-categories");
        const options = $(".th-room-options");
        const status = $("[data-room-status]");
        const error = $("[data-room-error]");
        const buy = $("[data-room-buy]");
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
        const categoryButtons = catalog.map(group=>button(group.label,()=>{
          category = group;
          selected = state.room[group.id];
          error.hidden = true;
          optionsRender();
        },categories));
        let optionButtons;
        function optionsRender() {
          categoryButtons.forEach((b,i)=>b.setAttribute("aria-pressed",String(catalog[i]===category)));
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
          drawRoom(preview,{...state.room,[category.id]:selected});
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
        optionsRender();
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
