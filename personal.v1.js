(() => {
  const root = document.documentElement;
  const en = root.lang === "en";
  const t = (ru, eng) => en ? eng : ru;
  const storage = "tradehush.interface.v1";
  const keys = ["life","strat","journal","chart","trade","wheel","analysis","library","overview","traders"];
  const defaults = {compact:false, quiet:false, decor:true, pinned:["life","journal","analysis"]};
  function read() {
    try {
      const data = JSON.parse(localStorage.getItem(storage));
      const pinned = [...new Set(Array.isArray(data?.pinned) ? data.pinned.filter(key=>keys.includes(key)) : defaults.pinned)].slice(0,3);
      return {compact:data?.compact===true,quiet:data?.quiet===true,decor:data?.decor!==false,pinned};
    } catch { return {...defaults}; }
  }
  let prefs = read(), editor;
  const $ = sel => document.querySelector(sel);
  function paint() {
    root.dataset.thDock = prefs.compact ? "compact" : "full";
    root.dataset.thMotion = prefs.quiet ? "quiet" : "system";
    root.dataset.thDecor = prefs.decor ? "on" : "off";
  }
  function save() {
    try { localStorage.setItem(storage, JSON.stringify(prefs)); } catch {}
    paint();
    update();
  }
  paint();

  function makeButton(text, callback) {
    const button=document.createElement("button");
    button.type="button";button.textContent=text;button.onclick=callback;
    return button;
  }
  function closeMenu(menu) {
    menu.hidden=true;
    menu.parentElement.querySelector("[aria-expanded]")?.setAttribute("aria-expanded","false");
  }
  function update() {
    const nav=$("#nav-items"), menu=$(".nav-menu .menu");
    if(!nav || !menu)return;
    const items=[...nav.querySelectorAll("[data-nav]")];
    const visible=new Set(["today",...prefs.pinned]);
    let otherActive=false;
    for(const item of items){
      const pin=visible.has(item.dataset.nav);
      item.toggleAttribute("data-th-pinned",pin);
      if(!pin && item.getAttribute("aria-current")==="page") otherActive=true;
    }
    const menuButton=menu.parentElement.querySelector('[data-act="menu"]');
    menuButton?.toggleAttribute("data-th-has-active",otherActive);
    if(!menu.querySelector(".th-personal-open")){
      const open=makeButton(t("Мой интерфейс","My interface"),()=>{closeMenu(menu);show(menuButton)});
      open.className="th-personal-open";menu.prepend(open);
    }
    let more=menu.querySelector(".th-dock-more");
    if(!more){more=document.createElement("div");more.className="th-dock-more";menu.prepend(more)}
    const hidden=items.filter(item=>!visible.has(item.dataset.nav));
    const signature=JSON.stringify(hidden.map(item=>[item.dataset.nav,item.textContent,item.getAttribute("aria-current")]));
    if(signature===more.dataset.signature)return;
    more.dataset.signature=signature;
    more.replaceChildren();
    for(const item of hidden){
      const key=item.dataset.nav;
      const button=makeButton(item.getAttribute("aria-label")||item.textContent,()=>{
        closeMenu(menu);nav.querySelector('[data-nav="'+key+'"]')?.click();
      });
      if(item.getAttribute("aria-current")==="page")button.setAttribute("aria-current","page");
      more.append(button);
    }
  }
  function show(opener) {
    if(editor?.open)return;
    editor=document.createElement("dialog");editor.className="th-personal";
    editor.setAttribute("aria-labelledby","th-personal-title");
    editor.innerHTML=`
      <form method="dialog">
        <header><h2 id="th-personal-title">${t("Мой интерфейс","My interface")}</h2><button class="btn small" value="cancel" aria-label="${t("Закрыть","Close")}">×</button></header>
        <label class="th-pref-row"><span><strong>${t("Компактная панель на телефоне","Compact navigation on phones")}</strong><small>${t("Главная, до трёх любимых разделов и меню.","Home, up to three favorites, and the menu.")}</small></span><input type="checkbox" name="compact"></label>
        <fieldset><legend>${t("Закреплённые разделы","Pinned sections")}</legend><div class="th-pin-options"></div><small class="th-pin-count" aria-live="polite"></small></fieldset>
        <label class="th-pref-row"><span><strong>${t("Меньше движения","Less motion")}</strong><small>${t("Убирает декоративные анимации и переходы.","Turns off decorative animations and transitions.")}</small></span><input type="checkbox" name="quiet"></label>
        <label class="th-pref-row"><span><strong>${t("Объёмные иллюстрации","3D illustrations")}</strong><small>${t("Иллюстрации, свечи и маскот на рабочих экранах.","Artwork, candles and the mascot on work screens.")}</small></span><input type="checkbox" name="decor"></label>
        <footer><button class="btn small th-pref-reset" type="button">${t("По умолчанию","Reset")}</button><button class="btn primary" value="save">${t("Сохранить","Save")}</button></footer>
      </form>`;
    const form=editor.querySelector("form"), group=editor.querySelector(".th-pin-options");
    const flags=["compact","quiet","decor"];
    for(const key of keys){
      const section=$("#nav-items [data-nav="+key+"]");
      if(!section)continue;
      const label=document.createElement("label"), box=document.createElement("input"), caption=document.createElement("span");
      box.type="checkbox";box.name="pinned";box.value=key;
      caption.textContent=section.textContent;
      label.append(box,caption);group.append(label);
    }
    const boxes=[...group.querySelectorAll("input")];
    function count(){
      const selected=boxes.filter(box=>box.checked).length;
      boxes.forEach(box=>box.disabled=selected>=3 && !box.checked);
      editor.querySelector(".th-pin-count").textContent=selected+"/3";
    }
    function fill(value){
      for(const field of flags)form.elements[field].checked=value[field];
      for(const box of boxes)box.checked=value.pinned.includes(box.value);
      count();
    }
    fill(prefs);
    group.addEventListener("change",count);
    editor.querySelector(".th-pref-reset").onclick=()=>fill(defaults);
    form.onsubmit=event=>{
      if(event.submitter?.value!=="save")return;
      prefs={...Object.fromEntries(flags.map(field=>[field,form.elements[field].checked])),pinned:boxes.filter(box=>box.checked).map(box=>box.value)};
      save();
    };
    editor.addEventListener("keydown",event=>event.stopPropagation());
    editor.addEventListener("change",event=>event.stopPropagation());
    const dialog=editor;
    dialog.addEventListener("close",()=>{
      dialog.remove();
      if(editor===dialog){editor=null;opener?.focus({preventScroll:true})}
    });
    document.body.append(editor);editor.showModal();
  }
  let frame=0;
  function refresh(){
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;update()});
  }
  const main=$("#mainnav");
  if(main)new MutationObserver(refresh).observe(main,{childList:true,subtree:true,attributes:true,attributeFilter:["aria-current"]});
  refresh();
})();
