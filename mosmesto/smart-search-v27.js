/* Local, explainable catalogue matching. No user messages leave the browser. */
(function (root) {
  'use strict';
  const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[–—]/g, '-').replace(/\u00a0/g, ' ');
  const types = [ ['podcast', /подкаст|стрим|запис.{0,12}(видео|аудио|голос|интервью)|микрофон/], ['hall', /переговор|конференц|совещан|делов.{0,8}встреч|собеседован|презентац|семинар|тренинг|мастер.класс|собран|переговорить/], ['warehouse', /склад|хранен|хранить|хранения|товар.{0,10}хран|логист/], ['catering', /кафе|ресторан|кофейн|столов|общепит/], ['shop', /магазин|торгов|бутик|ритейл|пункт выдачи/], ['production', /производ|цех|мастерск/], ['coworking', /коворк|рабоч.{0,8}мест|поработать|за ноутбук|тихо поработать/], ['office', /офис|команд.{0,10}работ|работ.{0,10}команд|кабинет/]];
  const purposes = {hall:'для деловых переговоров и корпоративных мероприятий', office:'для работы команды', coworking:'для индивидуальной работы', podcast:'для записи аудио и видео', warehouse:'для хранения товаров', catering:'для бизнеса в сфере питания', shop:'для розничной торговли', production:'для производства'};
  const words = {'один':1,'одного':1,'двух':2,'два':2,'двое':2,'пару':2,'пара':2,'три':3,'троих':3,'четыре':4,'четверых':4,'пять':5,'пятерых':5,'шесть':6,'шестерых':6,'семь':7,'восемь':8,'девять':9,'десять':10,'полтора':1.5};
  function parse(q, listings) {
    let t=norm(q).replace(/(^|[^а-я])([а-я]+)(?=\s+(?:челов|сотруд|гост|участ|час|месяц|дн|руб|тыс|мест))/g,(m,p,w)=>p+(words[w]||w));
    const type=types.find(x=>x[1].test(t))?.[0];
    const people=t.match(/(\d+)\s*(?:человек|чел\.?|сотрудник|гост|участник|мест\b)/)?.[1];
    const areaUnit='(?:м²|м2|кв\\.?\\s*м\\.?|квадрат(?:ных\\s+метр(?:ов|а)?|ов|а)?)';
    const range=t.match(new RegExp('(?:от\\s*)?(\\d+)\\s*(?:'+areaUnit+'\\s*)?(?:до|-)\\s*(\\d+)\\s*'+areaUnit));
    const area=t.match(new RegExp('(?:(от|до|не менее|не более)\\s*)?(\\d+)\\s*'+areaUnit));
    const duration=t.match(/(?:на\s*)?(\d+(?:[.,]\d+)?)\s*(час(?:а|ов)?|ч\.?|месяц(?:а|ев)?|мес\.?|дн(?:я|ей|\.)?|день|сут(?:ки|ок)?)(?![а-я0-9])/);
    const hourly=/почас|за час|\/час|на час|на полдня/.test(t)||!!(duration&&/^ч/.test(duration[2]));
    const monthly=/помесяч|в месяц|\/мес|на месяц/.test(t)||!!(duration&&/мес/.test(duration[2]));
    const budgetText=range?t.replace(range[0],' '):area?t.replace(area[0],' '):t;
    const b=budgetText.match(/(\d+(?:[ .]\d{3})*(?:[.,]\d+)?)\s*(тыс\.?|к(?=\s|$)|млн|₽|руб)/)||budgetText.match(/(?:бюджет\s*(?:до|:|=)?\s*|не (?:дороже|больше)\s*|максимум\s*|до\s*)(\d+(?:[ .]\d{3})*(?:[.,]\d+)?)(?!\d)/);
    const budget=b&&(!b[2]&&(Number(b[1])<100||/^\s*(?:м²|м2|кв|квадрат|чел|час|месяц|дн|мест)/.test(budgetText.slice(b.index+b[0].length)))?null:Number(b[1].replace(/\s/g,'').replace(/\.(?=\d{3}\b)/g,'').replace(',','.'))*(/тыс|^к$/.test(b[2]||'')?1000:/млн/.test(b[2]||'')?1000000:1));
    const metro=[...new Set(listings.map(l=>l.metro))].find(m=>norm(m).length>=4&&t.includes(norm(m).slice(0,Math.max(4,norm(m).length-3))));
    const district=['СВАО','ЮВАО','ЮЗАО','СЗАО','ЦАО','САО','ВАО','ЮАО','ЗАО'].find(d=>new RegExp('(^|[^а-я])'+norm(d)+'([^а-я]|$)').test(t))||(/в центре|центр города/.test(t)?'ЦАО':null);
    return {type,people:people?+people:null,areaMin:range?+range[1]:area&&!/до|не более/.test(area[1]||'')?+area[2]:null,areaMax:range?+range[2]:area&&/до|не более/.test(area[1]||'')?+area[2]:null,budget:budget||null,metro,district,hourly,monthly,duration:duration?+duration[1].replace(',','.'):null,perUnit:/за час|в час|\/час|в месяц|за месяц|\/мес/.test(t),heat:/тепл[оыая]|с отоплен/.test(t),vent:/с вентиляц/.test(t),cheap:/дешев|недорог|бюджетн/.test(t),date:/завтра|сегодня|понедельник|вторник|среду|четверг|пятниц|суббот|воскресень|\d{1,2}[./]\d{1,2}|\d{1,2}\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)/.test(t),unsupported:/день рождения|свадьб|вечеринк|встрет.{0,12}друг|встреч.{0,12}друг/.test(t),shortDay:duration&&/дн|день|сут/.test(duration[2])};
  }
  function create(listings, money) {
    let previous=null;
    function answer(q, options={}) {
      let p=parse(q,listings), follow=/^(а\s|и\s|тогда\s|лучше\s|только\s|можно\s+подешевле|а если)/.test(norm(q));
      if(follow&&previous) {const fresh=p;p={...previous};Object.keys(fresh).forEach(k=>{if(fresh[k])p[k]=fresh[k]});if(fresh.hourly)p.monthly=false;if(fresh.monthly)p.hourly=false;}
      const active=!!(p.type||p.people||p.areaMin||p.areaMax||p.budget||p.metro||p.district||p.hourly||p.monthly||p.cheap||p.heat||p.vent);
      const result=(text,items=[],matches=[])=>({text,items,matches,general:false});
      if(p.unsupported)return result('В демонстрационном каталоге нет помещений для частных праздников и дружеских встреч. Доступны помещения для работы, деловых переговоров, обучения и бизнеса.');
      if(p.shortDay)return result('Уточните, сколько часов или месяцев вам понадобится. В каталоге указаны почасовые и помесячные тарифы.');
      if(!active)return {general:true,text:'Расскажите о задаче: что планируете делать, сколько участников, на какой срок, какой бюджет или район?',items:[],matches:[]};
      previous=p;
      if(p.budget&&!p.hourly&&!p.monthly&&!p.type)return result('Уточните срок аренды: несколько часов или месяц? Это важно для сравнения стоимости.');
      const mode=p.hourly?'час':p.monthly?'мес':null;
      const ranked=[];
      for(const l of listings) {
        if(p.type&&l.type!==p.type||p.people&&(!l.people||l.people<p.people)||p.areaMin&&l.area<p.areaMin||p.areaMax&&l.area>p.areaMax||p.metro&&l.metro!==p.metro||p.district&&l.district!==p.district||p.heat&&!l.heat||p.vent&&!l.vent)continue;
        let unit=mode||l.unit, rate=unit===l.unit?l.price:unit==='час'?l.hourPrice:null;
        if(!rate)continue;
        let cost=rate*(p.duration&&!p.perUnit? p.duration:1);
        if(p.budget&&cost>p.budget)continue;
        const reasons=[];let score=0;
        if(p.type){reasons.push(purposes[l.type]);score+=40;}if(p.people){reasons.push('вмещает '+l.people+' чел.');score+=20-Math.min(10,l.people-p.people);}
        if(p.budget){reasons.push('в пределах бюджета');score+=20;}if(p.metro){reasons.push('м. '+l.metro);score+=15;}if(p.district){reasons.push(l.district);score+=10;}
        if(p.areaMin||p.areaMax){reasons.push(l.area+' м²');score+=10;}if(p.heat)reasons.push('есть отопление');if(p.vent)reasons.push('есть вентиляция');
        if(!reasons.length)reasons.push(purposes[l.type]||'из каталога');
        ranked.push({listing:l,score,cost,rate,unit,reasons,priceText:money(cost)+(p.duration&&!p.perUnit?' за '+p.duration+' '+(unit==='час'?'ч.':'мес.'):' / '+unit)});
      }
      ranked.sort((a,b)=>b.score-a.score||(a.unit===b.unit?a.cost-b.cost:0));
      if(p.cheap)ranked.sort((a,b)=>a.unit===b.unit?a.cost-b.cost:b.score-a.score);
      const matches=ranked.slice(0,6);
      if(!matches.length)return result('Точно подходящих вариантов в демонстрационном каталоге нет. Попробуйте изменить бюджет, район или вместимость — я не буду выдавать неподходящие помещения за подходящие.');
      return result('Найдено: '+ranked.length+'. '+(p.date?'Доступность на дату нужно подтвердить: общей базы занятости нет. ':'')+'Стоимость указана по каталогу, без дополнительных комиссий.',matches.map(x=>x.listing),matches);
    }
    return {answer,reset:()=>{previous=null}};
  }
  root.MosSmartSearch={create,parse};
})(typeof window==='undefined'?globalThis:window);
