(() => {
  const script = document.currentScript.src;
  const en = document.documentElement.lang === "en";
  const label = (ru, english) => en ? english : ru;
  const asset = name => new URL("tour/" + name, script);
  const titles = {
    interface: label("Знакомство с TradeHush", "Welcome to TradeHush"),
    winter: label("Новогоднее обновление", "Winter update"),
  };
  let current, inFlight, checkedUser, observer;
  let dialog, video, play, status;

  function prepareDialog() {
    if (dialog) return;
    dialog = document.createElement("dialog");
    dialog.className = "hush-tour";
    dialog.setAttribute("aria-labelledby", "hush-tour-title");
    dialog.innerHTML = `
      <header class="hush-tour-head">
        <h2 id="hush-tour-title"></h2>
        <button type="button" class="hush-tour-skip">${label("Пропустить", "Skip")}</button>
      </header>
      <video playsinline controls preload="none"></video>
      <footer class="hush-tour-actions">
        <button type="button" class="hush-tour-play" autofocus>${label("Смотреть со звуком", "Play with sound")}</button>
        <button type="button" class="hush-tour-done" hidden></button>
        <span class="hush-tour-status" role="status"></span>
      </footer>`;
    document.body.append(dialog);
    video = dialog.querySelector("video");
    play = dialog.querySelector(".hush-tour-play");
    status = dialog.querySelector(".hush-tour-status");
    const done = dialog.querySelector(".hush-tour-done");

    function playbackError() {
      if (!dialog.open) return;
      status.textContent = label("Не удалось загрузить видео. Попробуйте ещё раз.", "Video failed to load. Please try again.");
      play.hidden = false;
    }
    play.onclick = () => {
      status.textContent = "";
      if (video.error) video.load();
      video.play().catch(playbackError);
    };
    video.addEventListener("playing", () => { play.hidden = true; });
    video.addEventListener("error", playbackError);
    video.addEventListener("ended", () => {
      done.hidden = false;
      done.focus();
    });
    dialog.addEventListener("close", () => {
      if (dialog.open) return;
      video.pause();
      video.removeAttribute("src");
      video.load();
      play.hidden = false;
      done.hidden = true;
      status.textContent = "";
    });
    dialog.querySelector(".hush-tour-skip").onclick = () => dialog.close();
    done.onclick = () => dialog.close();
  }

  function show(kind = "interface") {
    prepareDialog();
    if (dialog.open) return;
    const title = titles[kind];
    const done = dialog.querySelector(".hush-tour-done");
    dialog.querySelector("#hush-tour-title").textContent = title;
    done.textContent = kind === "winter" ? label("Закрыть", "Close") : label("Начать работу", "Get started");
    done.hidden = true;
    play.hidden = false;
    status.textContent = "";
    video.setAttribute("aria-label", title);
    video.poster = asset(kind + ".poster.v3.jpg");
    video.replaceChildren();
    for (const [language, name] of [["ru", "Русские"], ["en", "English"]]) {
      const track = document.createElement("track");
      track.kind = "captions";
      track.srclang = language;
      track.label = name;
      track.src = asset(kind + "." + language + ".v3.vtt");
      track.default = language === (en ? "en" : "ru");
      video.append(track);
    }
    video.src = asset(kind + ".v3.mp4");
    dialog.showModal();
  }

  function usable(context) {
    return context === current && context?.user && context.active() &&
      !document.body.classList.contains("gated") && !document.querySelector("#gate:not([hidden])");
  }

  async function check() {
    const context = current;
    if (!usable(context) || checkedUser === context.user || inFlight === context.user || document.hidden) return;
    inFlight = context.user;
    try {
      const firstVisit = await context.claim();
      if (current?.user !== context.user) return;
      checkedUser = context.user;
      if (firstVisit && usable(current)) show();
    } catch {
      // A reconnect or a fresh page load can retry the account check.
    } finally {
      if (inFlight === context.user) inFlight = null;
    }
  }

  function connect(user, active, claim) {
    current = { user, active, claim };
    if (!observer) {
      const gate = document.getElementById("gate");
      observer = new MutationObserver(() => {
        if (dialog?.open && !usable(current)) dialog.close();
        void check();
      });
      if (gate) observer.observe(gate, { attributes: true, attributeFilter: ["hidden"] });
      addEventListener("online", check);
      document.addEventListener("visibilitychange", check);
    }
    void check();
  }

  document.addEventListener("click", event => {
    const entry = event.target.closest("[data-hush-tour]");
    if (!entry || !usable(current)) return;
    const menu = entry.closest(".menu");
    if (menu) {
      menu.hidden = true;
      menu.parentElement.querySelector("[aria-expanded]")?.setAttribute("aria-expanded", "false");
    }
    show(entry.dataset.hushTour === "winter" ? "winter" : "interface");
  });

  window.TradeHushIntro = { connect };
})();
