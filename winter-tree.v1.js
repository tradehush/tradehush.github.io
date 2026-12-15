(() => {
  const en = document.documentElement.lang === "en";
  const l = (ru, english) => en ? english : ru;
  const colors = ["#fcbd63", "#ef637d", "#72d3df", "#c5a5ed", "#f7e5b3"];
  const slots = Array.from({ length: 12 }, (_, i) => {
    const row = Math.floor(i / 4);
    return { y: 85 + row * 44, radius: 32 + row * 20, angle: i % 4 * Math.PI / 2 + row * .54 };
  });
  const decimal = new Intl.NumberFormat(en ? "en" : "ru", { maximumFractionDigits: 2 });
  const date = new Intl.DateTimeFormat(en ? "en" : "ru", { dateStyle: "medium" });
  let activeView;

  function createTreeScene(canvas, ornaments) {
    const ctx = canvas.getContext("2d");
    let angle = .18;

    function point(radius, y, around) {
      const z = Math.cos(around + angle) * radius;
      const scale = 520 / (520 - z);
      return { x: 150 + Math.sin(around + angle) * radius * scale, y: y * scale + (1 - scale) * 125 + z * .16, z };
    }
    function polygon(points, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.closePath();
      ctx.fill();
    }
    function draw() {
      if (ctx) {
        ctx.setTransform(2, 0, 0, 2, 0, 0);
        ctx.clearRect(0, 0, 300, 240);
        ctx.fillStyle = "#07181465";
        ctx.beginPath();
        ctx.ellipse(150, 218, 91, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        const trunk = ctx.createLinearGradient(136, 0, 164, 0);
        trunk.addColorStop(0, "#654632");
        trunk.addColorStop(.42, "#ab7a55");
        trunk.addColorStop(1, "#382d29");
        ctx.fillStyle = trunk;
        ctx.fillRect(139, 188, 22, 32);

        const facets = [];
        for (const [tip, skirt, radius] of [[112,198,79],[75,155,60],[41,115,43],[24,80,27]]) {
          const apex = point(0, tip, 0);
          for (let i = 0; i < 12; i++) {
            const start = i * Math.PI / 6;
            const a = point(radius * .95, skirt - 5, start);
            const b = point(radius, skirt, start + Math.PI / 12);
            const c = point(radius * .95, skirt - 5, start + Math.PI / 6);
            const shine = Math.cos(start + angle + .9);
            facets.push({ points: [apex,a,b,c], shade: 31 + Math.round(shine * 12), depth: (a.z+b.z+c.z)/3, tier: tip });
          }
        }
        facets.sort((a,b) => b.tier-a.tier || a.depth-b.depth);
        for (const facet of facets) {
          polygon(facet.points, `hsl(157 44% ${facet.shade}%)`);
        }
        const star = Array.from({ length: 10 }, (_, i) => {
          const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 5 : 12;
          return { x: 150+Math.cos(a)*r, y: 18+Math.sin(a)*r };
        });
        ctx.shadowColor = "#ffd687";
        ctx.shadowBlur = 12;
        polygon(star, "#ffe4a0");
        ctx.shadowBlur = 0;
      }
      for (const button of ornaments.children) {
        const slot = slots[Number(button.dataset.slot)];
        const p = point(slot.radius, slot.y, slot.angle);
        button.hidden = p.z < -slot.radius * .15;
        button.style.left = `${p.x / 3}%`;
        button.style.top = `${p.y / 2.4}%`;
        button.style.setProperty("--ball-scale", 0.87 + p.z / 260);
      }
    }
    return {
      draw,
      rotate(direction) { angle += direction * Math.PI / 4; draw(); },
      reveal(index) { angle = -slots[index].angle; draw(); },
    };
  }

  function mount(adapter) {
    const { sheet, user, active, trades, open } = adapter;
    unmount();
    if (!active() || !user) return;
    const section = document.createElement("section");
    section.className = "sec th-tree";
    const title = window.TradeHushRoom ? l("Зимняя комната","Winter room")
      : l("Ёлка прибыльных сделок","Winning trades tree");
    section.innerHTML = `
      <div class="th-tree-heading"><h2>${title}</h2><button class="btn primary" type="button" data-tree-add>${l("+ Повесить шар","+ Hang ornament")}</button></div>
      <div class="th-tree-layout">
        <div class="th-tree-visual">
          <div class="th-tree-stage"><canvas width="600" height="480" aria-hidden="true"></canvas><div class="th-tree-ornaments"></div></div>
          <div class="th-tree-turn">
            <button type="button" class="btn ghost" data-turn="-1" aria-label="${l("Повернуть ёлку влево","Rotate tree left")}">↶</button>
            <button type="button" class="btn ghost" data-turn="1" aria-label="${l("Повернуть ёлку вправо","Rotate tree right")}">↷</button>
          </div>
        </div>
        <div class="th-tree-details"><p class="hint" data-tree-empty></p><ul data-tree-list></ul></div>
      </div>`;
    section.hidden = !document.documentElement.hasAttribute("data-winter");
    (sheet.querySelector(".sheet-head") || sheet.firstElementChild)?.after(section);
    if (!section.isConnected) return;

    const $ = sel => section.querySelector(sel);
    const add = $("[data-tree-add]");
    const list = $("[data-tree-list]");
    const empty = $("[data-tree-empty]");
    const ornaments = $(".th-tree-ornaments");
    const tree = createTreeScene($("canvas"), ornaments);
    const key = "tradehush.winter.tree.v1:" + user;
    let balls = [];
    let dialog;
    try {
      const stored = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(stored)) for (const ball of stored) {
        if (!ball || !Number.isInteger(ball.slot) || !slots[ball.slot] || balls.some(x => x.slot === ball.slot)) continue;
        if (!["string","number"].includes(typeof ball.sid) || !["string","number"].includes(typeof ball.id)) continue;
        balls.push(ball);
      }
    } catch {}
    const same = (a,b) => a.sid === b.sid && a.id === b.id;
    const canEdit = () => section.isConnected && !section.hidden && active();
    const name = t => t?.symbol || l("Сделка","Trade");
    const gain = t => "+" + decimal.format(t.pnl) + " " + t.currency;
    const missing = l("Сделка больше недоступна","Trade is no longer available");

    function action(text, callback, className = "btn") {
      const button = document.createElement("button");
      button.type = "button";
      button.className = className;
      button.textContent = text;
      button.addEventListener("click", callback);
      return button;
    }
    function render() {
      const entries = trades();
      ornaments.replaceChildren();
      list.replaceChildren();
      for (const ball of balls) {
        const trade = entries.find(t => same(ball,t));
        const text = trade ? name(trade) + " · " + gain(trade) : missing;
        const ornament = action("", () => details(ball), "th-tree-ball");
        ornament.dataset.slot = ball.slot;
        ornament.style.setProperty("--ball-color", colors[ball.slot % colors.length]);
        ornament.setAttribute("aria-label", text);
        ornament.title = text;
        ornaments.append(ornament);
        const row = document.createElement("li");
        if (trade) {
          const scope = document.createElement("small");
          scope.textContent = trade.demo ? l("Демо","Demo") : (trade.title || "");
          row.append(action(text, () => details(ball), "th-tree-entry"), scope);
        } else {
          row.append(action(text, () => details(ball), "th-tree-entry"));
        }
        list.append(row);
      }
      add.disabled = balls.length >= slots.length || !entries.some(t => !balls.some(ball => same(ball,t)));
      empty.hidden = balls.length > 0 && !add.disabled;
      empty.textContent = balls.length === slots.length
        ? l("Все 12 мест заняты.","All 12 spots are filled.")
        : !entries.length
          ? l("Здесь появятся шары с прибыльными сделками из вашего журнала.","Hang ornaments with winning trades from your journal.")
          : balls.length
            ? l("Все доступные прибыльные сделки уже на ёлке.","All available winning trades are on the tree.")
            : l("Выберите прибыльную сделку из журнала и повесьте первый шар.","Choose a winning trade to hang your first ornament.");
      tree.draw();
    }

    function show(title) {
      if (!canEdit()) return null;
      dialog?.close();
      const panel = document.createElement("dialog");
      panel.className = "th-winter-dialog th-tree-dialog";
      const head = document.createElement("header");
      const heading = document.createElement("h2");
      heading.id = "th-tree-dialog-title";
      heading.textContent = title;
      panel.setAttribute("aria-labelledby", heading.id);
      const close = action("×", () => panel.close(), "btn ghost");
      close.setAttribute("aria-label", l("Закрыть","Close"));
      head.append(heading, close);
      const content = document.createElement("div");
      content.className = "th-winter-controls";
      panel.append(head, content);
      panel.addEventListener("close", () => { panel.remove(); if (dialog === panel) dialog = null; });
      panel.addEventListener("click", event => { if (event.target === panel) panel.close(); });
      document.body.append(panel);
      dialog = panel;
      return { panel, content };
    }

    function save(next) {
      try { localStorage.setItem(key, JSON.stringify(next)); }
      catch { return false; }
      balls = next;
      render();
      return true;
    }
    function saveError(container) {
      if (container.querySelector("[role='alert']")) return;
      const message = document.createElement("p");
      message.setAttribute("role","alert");
      message.textContent = l("Браузер не смог сохранить изменения.","The browser could not save the changes.");
      container.append(message);
    }

    add.addEventListener("click", () => {
      const available = trades().filter(t => !balls.some(ball => same(ball,t)));
      const slot = slots.findIndex((_, i) => !balls.some(ball => ball.slot === i));
      if (!available.length || slot < 0) return;
      const view = show(l("Повесить шар","Hang ornament"));
      if (!view) return;
      const { panel, content } = view;
      const field = document.createElement("label");
      field.className = "fld";
      field.textContent = l("Прибыльная сделка","Winning trade");
      const select = document.createElement("select");
      select.className = "in";
      select.setAttribute("data-native-select", "");
      select.addEventListener("change", event => event.stopPropagation());
      available.forEach((t,index) => {
        const when = t.date > 0 ? " · " + date.format(t.date) : "";
        const scope = t.demo ? " · " + l("Демо","Demo") : "";
        select.add(new Option(name(t) + " · " + gain(t) + when + scope, String(index)));
      });
      field.append(select);
      content.append(field, action(l("Повесить","Hang"), () => {
        if (!canEdit()) return panel.close();
        const trade = available[Number(select.value)];
        if (!trade || !trades().some(t => same(trade,t)) || balls.some(ball => same(trade,ball))) return panel.close();
        if (!save([...balls, { slot, sid: trade.sid, id: trade.id }])) return saveError(content);
        panel.close();
        tree.reveal(slot);
      }, "btn primary"));
      panel.showModal();
    });

    function details(ball) {
      const trade = trades().find(t => same(ball,t));
      const view = show(trade ? name(trade) : missing);
      if (!view) return;
      const { panel, content } = view;
      if (trade) {
        const result = document.createElement("strong");
        result.className = "th-tree-profit";
        const when = trade.date > 0 ? " · " + date.format(trade.date) : "";
        const scope = trade.demo ? " · " + l("Демо","Demo") : "";
        result.textContent = gain(trade) + when + scope;
        content.append(result, action(l("Открыть сделку","Open trade"), () => {
          panel.close();
          if (canEdit() && trades().some(t => same(trade,t))) open(trade.sid, trade.id);
        }, "btn primary"));
      }
      content.append(action(l("Снять шар с ёлки","Remove ornament"), () => {
        if (!canEdit()) return panel.close();
        if (!save(balls.filter(x => x !== ball))) return saveError(content);
        panel.close();
      }));
      panel.showModal();
    }

    for (const button of section.querySelectorAll("[data-turn]")) {
      button.addEventListener("click", () => tree.rotate(Number(button.dataset.turn)));
    }
    function sync() {
      section.hidden = !document.documentElement.hasAttribute("data-winter");
      if (section.hidden) dialog?.close();
      else render();
    }
    window.addEventListener("tradehush:winter", sync);
    const removeRoom = window.TradeHushRoom?.mount({ section, user, trades, active });
    activeView = { remove() {
      window.removeEventListener("tradehush:winter", sync);
      removeRoom?.();
      dialog?.close();
      section.remove();
    } };
    if (!section.hidden) render();
  }

  function unmount() {
    activeView?.remove();
    activeView = null;
  }
  window.TradeHushTree = { mount, unmount };
})();
