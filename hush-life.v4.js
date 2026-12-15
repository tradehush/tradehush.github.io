/* HUSH Life. Date-only keys follow the local journal calendar, including DST. */
(() => {
  const en=document.documentElement.lang==="en",t=(ru,eng)=>en?eng:ru;
  const locale=en?"en-GB":"ru-RU";
  const pad=x=>String(x).padStart(2,"0");
  const key=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
  const today=()=>key(new Date());
  const date=k=>new Date(k+"T12:00:00");
  const add=(k,n)=>{const d=date(k);d.setDate(d.getDate()+n);return key(d)};
  const monday=k=>add(k,-((date(k).getDay()+6)%7));
  const days=k=>Array.from({length:7},(_,i)=>add(monday(k),i));
  const short=k=>date(k).toLocaleDateString(locale,{day:"numeric",month:"short"}).replace(/\.$/,"");
  const dayName=k=>date(k).toLocaleDateString(locale,{weekday:"short"});
  const range=k=>{
    const a=monday(k),b=add(a,6);
    return short(a)+(a.slice(0,4)===b.slice(0,4)?"":" "+a.slice(0,4))+" – "+short(b)+" "+b.slice(0,4);
  };
  const esc=x=>String(x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=n=>n.toLocaleString(locale,{maximumFractionDigits:2});
  const $=s=>document.querySelector(s);
  const names=[t("План","Task"),t("Отдых","Break"),t("Еда","Meal"),t("Вода","Water"),t("Спорт","Exercise"),t("Сон","Sleep")];
  const cues=[t("Время по плану","On your schedule"),t("Пора отдохнуть","Time for a break"),t("Пора поесть","Time to eat"),t("Время выпить воды","Water break"),t("Пора размяться","Time to move"),t("Пора ко сну","Time for sleep")];
  const icons=["✦","☕","🍽","💧","⚡","☾"];
  const uid=()=>crypto.randomUUID();
  let api,who,selected=today(),lastDay=selected,scope="real",saving=false,editor,notice,root;
  const access=()=>api?.active() && !document.body.classList.contains("gated");
  const data=()=>api.get()||{};
  const items=k=>data().tasks?.[k]||[];
  const byTime=(a,b)=>a.time.localeCompare(b.time);
  const goalKey=(k,account,cur)=>monday(k)+":"+account+":"+cur;
  const currency=()=>scope==="demo"?"USD":api.currency();
  const goal=()=>data().goals?.[goalKey(selected,scope,currency())];
  function message(s){
    const box=editor?.open?editor.querySelector(".hl-error"):notice?.querySelector(".hl-error")||root?.querySelector(".hl-error");
    if(box)box.textContent=s;
  }
  async function change(edit){
    if(saving||!access())return false;
    const owner=who,channel=api,copy=structuredClone(data());
    copy.tasks||={};copy.goals||={};
    if(edit(copy)===false){message(t("Запись изменилась. Откройте её заново.","This item changed. Reopen it."));return false}
    saving=true;
    try{
      await channel.save(copy);
      if(owner!==who || !access())return false;
      draw();return true;
    }catch{message(t("Не удалось сохранить. Проверьте подключение и повторите.","Could not save. Check your connection and retry."));return false}
    finally{saving=false}
  }
  const action=(a,label,cls="",attr="")=>`<button type="button" class="${cls}" data-hl="${a}" ${attr}>${label}</button>`;
  function draw(){
    if(!root?.isConnected || !access())return;
    const week=days(selected),all=week.flatMap(items),done=all.filter(x=>x.done).length;
    const pct=all.length?Math.round(done/all.length*100):0;
    const start=monday(selected),end=add(start,7);
    const stats=api.stats(new Date(start+"T00:00:00").getTime(),new Date(end+"T00:00:00").getTime(),scope);
    const target=goal(),cur=esc(currency()),actual=stats.total;
    const progress=target && actual!=null?Math.max(0,Math.min(100,actual/target*100)):0;
    const list=items(selected).slice().sort(byTime);
    const previousProgress=root.querySelector(".hl-ring")?.style.getPropertyValue("--pct") || "0%";
    root.innerHTML=`
    <div class="hl-left">
      <div class="hl-line hl-heading"><h2>${t("План недели","Weekly plan")}</h2>
        ${action("add",t("+ Дело","+ Task"),"hl-accent")}</div>
      <div class="hl-line hl-range">${action("prev","‹","","aria-label='"+t("Предыдущая неделя","Previous week")+"'")}<b>${range(selected)}</b>${action("next","›","","aria-label='"+t("Следующая неделя","Next week")+"'")}${action("today",t("Сегодня","Today"),"hl-text")}</div>
      <div class="hl-week">${week.map(k=>{
        const tasks=items(k),count=tasks.filter(x=>x.done).length;
        return action("day",`<span>${dayName(k)}</span><b>${date(k).getDate()}</b><small>${tasks.length?count+"/"+tasks.length:"·"}</small>`,k===today()?"hl-now":"",`data-date="${k}" aria-pressed="${selected===k}" aria-label="${short(k)}, ${count}/${tasks.length}"`);
      }).join("")}</div>
      <div class="hl-list">${list.map(x=>`<div class="hl-task" data-id="${esc(x.id)}" data-kind="${x.kind}" data-state="${x.done?"done":x.skip?"skip":"open"}">
        ${action("check",x.done?"✓":x.skip?"–":"","hl-check",`aria-pressed="${!!x.done}" aria-label="${t("Выполнено","Done")} · ${esc(x.title)}"`)}
        ${action("edit",`<time>${x.time}</time><span>${esc(x.title)}</span><small>${x.skip?t("Пропуск","Skipped"):x.snooze&&!x.done?t("До ","Until ")+new Date(x.snooze).toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit"}):names[x.kind]}</small><i>›</i>`,"hl-edit")}</div>`).join("")||
        `<div class="hl-empty">${t("Что запланируем на ","Plans for ")}${short(selected)}? ${action("add",t("Добавить дело","Add a task"),"hl-text")}</div>`}</div>
      <div class="hl-line hl-foot"><span>${t("За неделю","Week")} · ${done}/${all.length} ${all.length?"· "+pct+"%":""}</span>${action("copy",t("Копировать на следующую","Copy to next week"),"hl-text",all.length?"":"disabled")}</div>
    </div>
    <div class="hl-right">
      <div class="hl-line"><h3>${t("Цель по прибыли","Profit target")}</h3>${action("goal",target?t("Изменить","Edit"):t("Задать","Set"),"hl-text")}</div>
      <div class="hl-line hl-modes">${["real","demo"].map((k,i)=>action(k,i?t("Демо","Demo"):t("Обычные","Regular"),"",`aria-pressed="${k===scope}"`)).join("")}</div>
      <div class="hl-line hl-summary">
        <div class="hl-ring" style="--pct:${progress}%"><b>${target && actual!=null?Math.floor(progress)+"%":"—"}</b></div>
        <div><small>${t("Результат недели","Weekly P&L")}</small><strong>${actual==null?"—":money(actual)} ${cur}</strong><span>${target?t("Цель ","Target ")+money(target)+" "+cur:t("Цель не задана","No target yet")}</span></div>
      </div>
      <small>${stats.partial?t("Часть записей без денежного результата не учтена. ","Records with missing P&L excluded. "):""}${t("Цель — ориентир. Дневной лимит остаётся в силе.","A reference only. Daily limits still apply.")}</small>
      <label class="hl-alerts"><input type="checkbox" ${data().alerts===false?"":"checked"}> ${t("Напоминания HUSH","HUSH reminders")}</label>
      <small>${t("На открытом сайте, по местному времени.","While the site is open, in local time.")}</small>
    </div><div class="hl-error" role="status"></div>`;
    if(previousProgress!==progress+"%" && document.documentElement.dataset.thMotion!=="quiet" && matchMedia("(prefers-reduced-motion:no-preference)").matches){
      root.querySelector(".hl-ring")?.animate?.({"--pct":[previousProgress,progress+"%"]},
        {duration:420,easing:"cubic-bezier(.2,.7,.25,1)"});
    }
  }
  function dialog(title,content,submit,apply){
    editor?.close();
    const d=document.createElement("dialog");editor=d;d.className="hl hl-dialog";
    d.setAttribute("aria-label",title);
    d.innerHTML=`<form><div class="hl-line"><h2>${title}</h2>${action("close","×","hl-close","aria-label='"+t("Закрыть","Close")+"'")}</div>
      ${content}<div class="hl-error" role="alert"></div><div class="hl-line hl-actions">${action("close",t("Отмена","Cancel"))}<button class="hl-accent" type="submit">${submit}</button></div></form>`;
    document.body.append(d);
    d.onclose=()=>{d.remove();if(editor===d){editor=null;tick()}};
    d.onkeydown=e=>e.stopPropagation();
    d.onclick=e=>{e.stopPropagation();if(e.target.closest('[data-hl="close"]'))d.close()};
    d.onchange=d.oninput=e=>e.stopPropagation();
    const f=d.querySelector("form");
    f.onsubmit=async e=>{e.preventDefault();if(!saving && await apply(f,new FormData(f)))d.close()};
    d.showModal();return f;
  }
  const save=t("Сохранить","Save");
  function task(x){
    const original=selected;
    const now=new Date(Date.now()+3600000);
    const time=x?.time||(original===today()?pad(now.getHours())+":"+pad(now.getMinutes()):"09:00");
    const f=dialog(x?t("Изменить дело","Edit task"):t("Новое дело","New task"),`
      <label>${t("Название","Title")}<input name="title" value="${esc(x?.title||"")}" required maxlength="90" placeholder="${t("Например, обед","For example, lunch")}" autofocus></label>
      <div class="hl-pair"><label>${t("Время","Time")}<input name="time" type="time" value="${time}" required></label>
      <label>${t("Тип","Category")}<select name="kind">${names.map((n,i)=>`<option value="${i}" ${x?.kind===i?"selected":""}>${n}</option>`).join("")}</select></label></div>
      ${x?`<label>${t("Дата","Date")}<input name="date" type="date" value="${original}" required min="2000-01-01" max="2099-12-31"></label>`:
        `<fieldset><legend>${range(original)}</legend><div class="hl-choose">${days(original).map(k=>`<label><input type="checkbox" name="dates" value="${k}" ${k===original?"checked":""}><span>${dayName(k)}<br>${date(k).getDate()}</span></label>`).join("")}</div>
          <div class="hl-line">${action("workdays",t("Будни","Weekdays"),"hl-text")}${action("all",t("Вся неделя","All week"),"hl-text")}</div></fieldset>`}
      <label class="hl-alerts"><input type="checkbox" name="alert" ${x?.alert===false?"":"checked"}>${t("Напомнить в указанное время","Remind me at this time")}</label>
      ${x?action("remove",t("Удалить дело","Delete task"),"hl-danger"):""}`,save,async(form,input)=>{
        const title=input.get("title").trim(),time=input.get("time"),kind=Number(input.get("kind")),alert=input.has("alert");
        const dates=x?[input.get("date")]:input.getAll("dates");
        if(!title || !dates.length){message(t("Укажите название и выберите хотя бы один день.","Enter a title and select at least one day."));return false}
        const ok=await change(plan=>{
          if(x){
            const arr=plan.tasks[original]||[];
            if(!arr.some(a=>a.id===x.id))return false;
            plan.tasks[original]=arr.filter(a=>a.id!==x.id);
          }
          for(const k of dates){
            const same=x && original===k && time===x.time;
            const item={id:x?.id||uid(),title,time,kind,alert};
            if(same)Object.assign(item,{done:!!x.done,skip:!!x.skip,snooze:x.snooze||0});
            (plan.tasks[k]||=[]).push(item);
          }
        });
        if(ok){selected=dates.includes(original)?original:dates[0];draw();tick()}
        return ok;
      });
    f.onclick=async e=>{
      const b=e.target.closest("[data-hl]");if(!b)return;
      const a=b.dataset.hl;
      if(a==="all"||a==="workdays")f.querySelectorAll('[name="dates"]').forEach((el,i)=>el.checked=a==="all"||i<5);
      if(a==="remove"){
        if(!b.dataset.confirm){b.dataset.confirm="1";b.textContent=t("Подтвердить удаление","Confirm deletion");return}
        if(await change(p=>{p.tasks[original]=(p.tasks[original]||[]).filter(v=>v.id!==x.id)})){f.closest("dialog").close();tick()}
      }
    };
  }
  function editGoal(){
    const cur=currency(),g=goalKey(selected,scope,cur);
    dialog(t("Цель по прибыли","Profit target"),`<p>${range(selected)} · ${scope==="demo"?t("Демо","Demo"):t("Обычные","Regular")}</p>
      <label>${t("Желаемая прибыль за неделю","Desired weekly profit")} · ${esc(cur)}<input name="amount" inputmode="decimal" value="${goal()||""}" placeholder="0.00" maxlength="16" autofocus></label>
      <small>${t("Оставьте поле пустым, чтобы убрать цель.","Leave blank to remove the target.")}</small>`,save,(f,v)=>{
      const s=v.get("amount").trim().replace(",",".");
      if(s && (!/^\d{1,12}(?:\.\d{1,2})?$/.test(s)||Number(s)<=0)){message(t("Введите положительную сумму, до двух знаков после запятой.","Enter a positive amount with up to two decimals."));return false}
      return change(p=>{if(s)p.goals[g]=Number(s);else delete p.goals[g]});
    });
  }
  function copyWeek(){
    const base=selected,next=add(base,7);
    dialog(t("Копировать неделю","Copy week"),`<p>${range(next)}</p><p>${t("Добавятся дела без отметок о выполнении. Совпадающие дела и цели по прибыли останутся без изменений.","Tasks will be added without completion marks. Matching tasks and profit targets stay unchanged.")}</p>`,t("Копировать","Copy"),async()=>{
      const ok=await change(plan=>{
        for(const k of days(base)){
          const dest=plan.tasks[add(k,7)]||=[];
          for(const {title,time,kind,alert} of items(k)){
            if(!dest.some(x=>x.title===title&&x.time===time))dest.push({title,time,kind,alert,id:uid()});
          }
        }
      });
      if(ok){selected=next;draw()}return ok;
    });
  }
  async function mark(k,id,type){
    const ok=await change(plan=>{
      const x=plan.tasks[k]?.find(a=>a.id===id);if(!x)return false;
      x.done=type==="done" || (type==="check" && !x.done);
      x.skip=type==="skip";
      x.snooze=type==="later"?Date.now()+600000:0;
    });
    if(ok)tick();
  }
  function click(e){
    const b=e.target.closest("[data-hl]");if(!b||saving||!access())return;
    const a=b.dataset.hl;
    if(a==="add")return task();
    if(a==="copy")return copyWeek();
    if(a==="goal")return editGoal();
    if(a==="edit"||a==="check"){
      const x=items(selected).find(x=>x.id===b.closest(".hl-task").dataset.id);
      if(x)return a==="edit"?task(x):mark(selected,x.id,a);
    }
    if(a==="day")selected=b.dataset.date;
    if(a==="today")selected=today();
    if(a==="prev"||a==="next")selected=add(selected,a==="prev"?-7:7);
    if(a==="real"||a==="demo")scope=a;
    draw();
  }
  function clearNotice(){notice?.remove();notice=null}
  function tick(){
    if(!access()){clearNotice();editor?.close();return}
    const k=today();
    if(lastDay!==k && !editor?.open){
      if(selected===lastDay)selected=k;
      lastDay=k;draw();
    }
    if(api.onHome())renderHome();
    if(data().alerts===false){clearNotice();return}
    if(document.hidden||saving||$("dialog[open],.modal,.lightbox"))return;
    const now=Date.now();
    for(const day of [add(k,-1),k]){
      for(const x of items(day).slice().sort(byTime)){
        if(x.skip||x.done||x.alert===false)continue;
        const age=now-(x.snooze||Date.parse(day+"T"+x.time));
        if(!(age>=0 && age<900000))continue;
        if(notice?.dataset.id===x.id && notice.dataset.version===JSON.stringify(x))return;
        clearNotice();
        notice=document.createElement("aside");notice.className="hl hl-notice";notice.dataset.id=x.id;notice.dataset.version=JSON.stringify(x);
        notice.setAttribute("role","status");
        notice.innerHTML=`<div class="hl-line"><img src="hush.webp" alt="HUSH"><div><small>HUSH LIFE · ${x.time}</small><h3>${icons[x.kind]} ${cues[x.kind]}</h3><p>${esc(x.title)}</p></div></div>
          <div class="hl-line hl-responses">${action("done",t("Готово","Done"),"hl-accent")}${action("later",t("Через 10 мин","In 10 min"))}${action("skip",t("Пропустить","Skip"))}</div><div class="hl-error"></div>`;
        notice.onclick=e=>{const b=e.target.closest("[data-hl]");if(b)mark(day,x.id,b.dataset.hl)};
        document.body.append(notice);return;
      }
    }
    clearNotice();
  }
  function renderHome(){
    const anchor=$("#sheet .sheet-head");
    if(!anchor)return;
    const k=today(), list=items(k).slice().sort(byTime);
    const done=list.filter(item=>item.done).length;
    const now=Date.now();
    const planned=item=>item.snooze||Date.parse(k+"T"+item.time);
    const remaining=list.filter(item=>!item.done&&!item.skip).sort((a,b)=>planned(a)-planned(b));
    const next=remaining.find(item=>planned(item)>=now)||remaining[0];
    const title=next?esc(next.title):list.length?(remaining.length?t("На сегодня больше нет дел по времени","No upcoming tasks today"):t("Дела на сегодня закрыты","Today’s tasks are settled")):t("На сегодня пока нет дел","No tasks planned for today");
    const time=next?new Date(planned(next)).toLocaleTimeString(locale,{hour:"2-digit",minute:"2-digit"}):"";
    const label=next&&planned(next)<now?t("Осталось по плану","Still on your plan"):t("Повседневный план","Daily plan");
    const markup=`
      <span class="hl-home-icon" aria-hidden="true"><img src="scene-plan.v1.webp" alt=""></span>
      <div class="hl-home-plan">
        <small>${label}</small>
        <div class="hl-home-next">${time?`<time>${time}</time>`:""}<strong>${title}</strong></div>
        ${list.length?`<small>${done}/${list.length} ${t("выполнено","completed")}</small>`:""}
      </div>
      <button type="button" class="btn small" data-nav="life" data-life-today>${list.length?t("Открыть план","Open planner"):t("Запланировать день","Plan my day")} <span aria-hidden="true">›</span></button>`;
    let card=$("#sheet .hl-home");
    if(!card){
      card=document.createElement("section");card.className="hl-home";card.dataset.thScene="plan";
      card.setAttribute("aria-label",t("Повседневный план","Daily plan"));
      anchor.after(card);
    }
    if(card.homeMarkup!==markup){
      const focused=card.contains(document.activeElement);
      card.innerHTML=markup;
      card.homeMarkup=markup;
      if(focused)card.querySelector("button")?.focus({preventScroll:true});
    }
  }
  function mount(){
    if(!access()){root?.remove();clearNotice();editor?.close();return}
    if(api.onLife()){
      const head=$("#sheet .sheet-head");
      if(head && !root?.isConnected){
        root=document.createElement("section");root.className="hl hl-board";root.id="hush-life";
        root.setAttribute("aria-label",t("План недели","Weekly plan"));
        root.onclick=click;
        root.onchange=async e=>{
          if(!e.target.matches(".hl-alerts input"))return;
          const checked=e.target.checked;
          if(!await change(p=>{p.alerts=checked}))e.target.checked=!checked;
          tick();
        };
        head.after(root);
      }
      draw();
    }
    tick();
  }
  window.HushLife={goToday(){selected=today()},connect(next){
    if(who!==next.user){clearNotice();editor?.close();root?.remove();who=next.user;scope="real";selected=today()}
    api=next;
    queueMicrotask(()=>{if(api===next)mount()});
  }};
  window.setInterval(tick,12000);
  document.addEventListener("visibilitychange",tick);
  window.addEventListener("focus",tick);
  document.addEventListener("DOMContentLoaded",()=>{
    const gate=$("#gate");
    if(gate)new MutationObserver(()=>{if(gate.hidden)queueMicrotask(mount);else{clearNotice();editor?.close()}}).observe(gate,{attributes:true,attributeFilter:["hidden"]});
  });
})();
