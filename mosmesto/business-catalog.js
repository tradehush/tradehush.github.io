(function () {
  "use strict";

  const categories = {
    meeting: "Переговорная",
    training: "Зал для обучения",
    conference: "Конференц-зал",
    office: "Офис",
    event: "Лофт для мероприятий",
    studio: "Студия для записи"
  };

  const rooms = [
    {id:"business-meridian", category:"meeting", title:"Переговорная с видом на Москва-Сити", metro:"Деловой центр", district:"ЦАО", metroMin:5, people:8, area:32, price:4200, equip:"Панорамные окна, экран, видеосвязь"},
    {id:"business-sreda", category:"meeting", title:"Переговорная на шесть гостей", metro:"Белорусская", district:"ЦАО", metroMin:6, people:6, area:22, price:2600, equip:"Круглый стол, экран, доска для заметок"},
    {id:"business-praktika", category:"training", title:"Учебный зал у Курского вокзала", metro:"Курская", district:"ЦАО", metroMin:7, people:24, area:74, price:5800, equip:"Передвижные столы, проектор, флипчарт"},
    {id:"business-forum", category:"conference", title:"Конференц-зал на Павелецкой", metro:"Павелецкая", district:"ЦАО", metroMin:6, people:60, area:152, price:11800, equip:"Сцена, экран, микрофоны, звуковая система"},
    {id:"business-kontur", category:"office", title:"Офис на 12 рабочих мест", metro:"Технопарк", district:"ЮАО", metroMin:4, people:12, area:86, price:185000, hourPrice:3400, equip:"Рабочие столы, отдельная зона для звонков"},
    {id:"business-gorizont", category:"office", title:"Светлый офис на 26 рабочих мест", metro:"Динамо", district:"САО", metroMin:7, people:26, area:164, price:325000, equip:"Панорамные окна, открытая рабочая зона"},
    {id:"business-faktura", category:"event", title:"Лофт для деловых событий на Тульской", metro:"Тульская", district:"ЮАО", metroMin:8, people:45, area:128, price:8900, equip:"Свободная рассадка, зона для фуршета, регулируемое освещение"},
    {id:"business-prospekt", category:"conference", title:"Конференц-зал на Проспекте Мира", metro:"Проспект Мира", district:"ЦАО", metroMin:7, people:80, area:190, price:14500, equip:"Сцена, проектор, микрофоны, акустическая система"},
    {id:"business-studio", category:"studio", title:"Студия для корпоративных съёмок", metro:"Савёловская", district:"САО", metroMin:6, people:4, area:38, price:4900, equip:"Четыре микрофона, камеры, студийный свет"}
  ].map(room => ({
    ...room,
    type: room.category === "office" ? "office" : room.category === "studio" ? "podcast" : "hall",
    unit: room.category === "office" ? "мес" : "час",
    pic: "pic-" + room.id,
    photo: "business-photos/" + room.id + ".webp",
    business: true
  }));

  const formatPrice = n => n.toLocaleString("ru-RU") + " ₽";
  const priceFor = (room, period) => period === "month"
    ? (room.unit === "мес" ? room.price : null)
    : (room.unit === "час" ? room.price : room.hourPrice ?? null);

  function filterRooms(filters) {
    return rooms.filter(room => {
      if (filters.category && room.category !== filters.category) return false;
      if (filters.metro && room.metro !== filters.metro) return false;
      if (filters.people && room.people < Number(filters.people)) return false;
      if (!filters.budget) return true;
      const price = priceFor(room, filters.rate);
      return price !== null && price <= Number(filters.budget);
    });
  }

  function card(room) {
    const link = document.createElement("a");
    link.className = "ms-b2b-venue";
    link.dataset.businessId = room.id;
    link.href = "#/item?id=" + room.id;
    link.innerHTML = `<img src="${room.photo}" srcset="${MosPhotos.srcset(room.photo)}" sizes="(max-width: 590px) calc(100vw - 32px), (max-width: 1250px) 31vw, 390px" alt="" loading="lazy" decoding="async" width="640" height="360">
      <div class="ms-b2b-venue-copy">
        <p class="ms-b2b-category">${categories[room.category]}</p>
        <h3>${room.title}</h3>
        <p>м. ${room.metro} · до ${room.people} чел. · ${room.area} м²</p>
        <strong>${formatPrice(room.price)} / ${room.unit}</strong>
      </div>`;
    return link;
  }

  function init(onRender) {
    const form = document.getElementById("business-filters");
    if (!form) return;
    const fields = form.elements;
    const list = document.getElementById("business-results");
    const count = document.getElementById("business-result-count");
    const empty = document.getElementById("business-empty");
    Object.entries(categories).forEach(([value, name]) => fields.category.add(new Option(name, value)));
    [...new Set(rooms.map(room => room.metro))].sort((a,b) => a.localeCompare(b,"ru"))
      .forEach(metro => fields.metro.add(new Option(metro, metro)));

    const names = ["category","metro","people","budget","rate"];
    const query = new URLSearchParams(location.hash.split("?")[1]);
    names.forEach(name => {
      const value = query.get(name);
      if (value !== null) fields[name].value = value;
    });
    if (!fields.rate.value) fields.rate.value = "hour";

    function update(save) {
      const filters = Object.fromEntries(new FormData(form));
      const matches = filterRooms(filters);
      list.replaceChildren(...matches.map(card));
      requestAnimationFrame(() => { if (list.isConnected) onRender(list); });
      count.textContent = "Найдено: " + matches.length + " из " + rooms.length;
      empty.hidden = matches.length > 0;
      if (!save) return;
      const next = new URLSearchParams();
      names.forEach(name => {
        if (filters[name] && (name !== "rate" || filters[name] !== "hour")) next.set(name, filters[name]);
      });
      history.replaceState(null, "", "#/business/venues" + (next.size ? "?" + next : ""));
    }

    form.addEventListener("submit", event => { event.preventDefault(); update(true); });
    form.addEventListener("change", () => { if (form.checkValidity()) update(true); });
    form.addEventListener("reset", event => {
      event.preventDefault();
      names.forEach(name => { fields[name].value = name === "rate" ? "hour" : ""; });
      update(true);
    });
    update(false);
  }

  window.MosBusinessCatalog = {rooms, categories, filterRooms, init};
})();
