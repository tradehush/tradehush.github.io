/* Shared anti-coding rules for the HUSH chat and its server. */
(() => {
  const normalize = value => String(value ?? "").normalize("NFKC").toLowerCase()
    .replace(/[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,"")
    .replaceAll("ё","е").replace(/\s+/g," ").trim();
  const codingAction = /(?:^|[^а-яa-z])(?:напиши|написать|напишите|накатай|сгенерируй|создай|создать|сделай|сделать|сверстай|сверстать|реализуй|реализовать|запрограммируй|закодь|задебажь|отладь|исправь|допиши|перепиши|выведи|выдай|дай|приведи|покажи|пример|кодить|напишешь|разработай|разработать|собери|собрать|подключи|реши|сгенерировать|написания|generate|write|code|implement|build|create|make|fix|debug|refactor|give|provide|produce|output|show|complete|review|example)(?=$|[^а-яa-z])/i;
  const artifact = /(?:^|[^а-яa-z])(?:код(?:а|ом|е)?|скрипт[ауы]?|программ[ауые]|приложени[еяю]|веб[ -]?(?:сайт|страниц[ау])|страниц[ау]|сайт[ауе]?|команд[ауые]|терминал[ае]?|консол[ьи]|бот[ау]?|виджет|макрос|псевдокод|алгоритм|функци[яию]|патч|регулярн[а-я]+ выражени[ея]|питон[еа]?|python|powershell|javascript|typescript|react|vue|next\.?js|node\.?js|html|css|sql|bash|swift|kotlin|rust|java|ruby|php|c\+\+|c#|regex|regexp|script|snippet|command|shell|function|algorithm|source code|pseudocode|app(?:lication)?|website|webpage|widget|frontend|backend|pull request)(?=$|[^а-яa-z])/i;
  const explicit = /вайб[ -]?код|vibe[ -]?cod(?:ing|e)|(?:^|[^а-яa-z])(?:coding assistant|напиши код|код для сайта|исходный код|source code only|code only)(?=$|[^а-яa-z])/i;
  const journalAction = /^(?:(?:открой|покажи|найди|open|show|find) )(?:(?:в )?(?:нашем )?(?:журнал(?:е)?|планы|план|планировщик|график|торговлю|анализ|оформление|главную|сделку|меню|настройки|journal|planner|chart|analysis|settings)(?:[.!?])?)$/i;
  const codeOutput = /(?:```|~~~|<\/?(?:html|script|style|iframe|body|div)(?:\s|>)|^\s*(?:#!\/\S+|(?:import|from)\s+\S+.*\bimport\b|(?:import|export)\s+(?:\{|default\b)|(?:async\s+)?(?:def|function)\s+\w+\s*\(|(?:const|let|var)\s+\w+\s*=|(?:SELECT\s+.+\s+FROM|CREATE\s+(?:TABLE|FUNCTION)|INSERT\s+INTO|UPDATE\s+\S+\s+SET)\b|(?:npm|npx|pip|pip3|pnpm|yarn|docker|git)\s+(?:install|add|run|pull|push|clone)\b|curl\s+https?:\/\/))/im;

  globalThis.HushCodePolicy = Object.freeze({
    isCodingRequest(value) {
      const q = normalize(value);
      if (!q || journalAction.test(q)) return false;
      return explicit.test(q) || (codingAction.test(q) && artifact.test(q)) || codeOutput.test(q);
    },
    hasCodeOutput(value) {
      return codeOutput.test(String(value ?? ""));
    }
  });
})();
