(() => {
  const script = document.currentScript.src;
  const en = document.documentElement.lang === "en";
  const label = (ru, english) => en ? english : ru;
  const asset = name => new URL("tour/" + name, script);
  let current, inFlight, checkedUser, observer;
  let dialog, video, play, status;

  function prepareDialog() {
    if (dialog) return;
    dialog = document.createElement("dialog");
    dialog.className = "hush-tour";
    dialog.setAttribute("aria-labelledby", "hush-tour-title");
    dialog.innerHTML = `
      <header class="hush-tour-head">
        <h2 id="hush-tour-title">${label("Знакомство с TradeHush", "Welcome to TradeHush")}</h2>
        <button type="button" class="hush-tour-skip">${label("Пропустить", "Skip")}</button>
      </header>
      <video playsinline controls preload="none" aria-label="${label("Видеообзор TradeHush", "TradeHush video tour")}"></video>
      <footer class="hush-tour-actions">
        <button type="button" class="hush-tour-play" autofocus>${label("Смотреть со звуком", "Play with sound")}</button>
        <button type="button" class="hush-tour-done" hidden>${label("Начать работу", "Get started")}</button>
        <span class="hush-tour-status" role="status"></span>
      </footer>`;
    document.body.append(dialog);
    video = dialog.querySelector("video");
    play = dialog.querySelector(".hush-tour-play");
    status = dialog.querySelector(".hush-tour-status");
    const done = dialog.querySelector(".hush-tour-done");

    video.poster = asset("poster.v2.jpg");
    for (const [language, name] of [["ru", "Русские"], ["en", "English"]]) {
      const track = document.createElement("track");
      track.kind = "captions";
      track.srclang = language;
      track.label = name;
      track.src = asset(language + ".v2.vtt");
      track.default = language === (en ? "en" : "ru");
      video.append(track);
    }
    function playbackError() {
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

  function show() {
    prepareDialog();
    if (dialog.open) return;
    video.src = asset("intro.v2.mp4");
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
    show();
  });

  window.TradeHushIntro = { connect };
})();
