(() => {
  const vendor = new URL("game/vendor/three.min.js", document.currentScript.src);
  const root = document.documentElement;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const en = root.lang === "en";
  const reactions = ["wink", "wave", "surprise"];
  const duration = { blink: 205, wink: 660, wave: 1080, surprise: 780 };
  const neutralEyeHeight = .154;
  const displayScale = 1.25;
  // Rest-pose mesh bounds measured from Spaceik.glb in glTF axes, with feet at y = 0.
  const partBounds = {
    head: [[-.835, .9466512, -.4115922], [.835, 2.1337087, .716]],
    torso: [[-.6100004, .165, -.472], [.6100001, 1.1849999, .5550002]],
    armLeft: [[-.8340001, .47056, -.1127362], [-.327, 1.0500418, .774]],
    armRight: [[.3269999, .47056, -.1127361], [.8340001, 1.0500418, .774]],
    bootLeft: [[-.5580001, 0, -.139], [-.052, .304, .4810001]],
    bootRight: [[.0519999, 0, -.139], [.5580001, .304, .4810001]],
  };
  const cameraHalfHeight = 1.81;
  const cameraTargetY = 1.37;
  let library;

  function loadThree() {
    return library ||= new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = vendor.href;
      script.onload = () => resolve(window.THREE);
      script.onerror = () => {
        script.remove();
        library = undefined;
        reject(new Error("HUSH renderer could not be loaded"));
      };
      document.head.append(script);
    });
  }

  function buildRobot(T) {
    const robot = new T.Group();
    const head = new T.Group();
    const body = new T.Group();
    robot.name = "HUSH";
    head.name = "Head";
    body.name = "Torso";
    robot.add(head, body);

    function fitPart(part, [minimum, maximum]) {
      const current = new T.Box3().setFromObject(part, true);
      const target = new T.Box3(new T.Vector3(...minimum), new T.Vector3(...maximum));
      part.scale.copy(target.getSize(new T.Vector3()).divide(current.getSize(new T.Vector3())));
      part.position.copy(target.getCenter(new T.Vector3())
        .sub(current.getCenter(new T.Vector3()).multiply(part.scale)));
    }

    const sphere = new T.SphereGeometry(1, 24, 16);
    const material = (color, roughness, metalness = 0) =>
      new T.MeshStandardMaterial({ color, roughness, metalness });
    const fabric = material(0x252a34, .86);
    const seam = material(0x454e5c, .73);
    const rubber = material(0x12161d, .72);
    const alloy = material(0x525c6c, .38, .44);
    const glass = material(0x07121b, .23, .28);
    const eyes = new T.MeshBasicMaterial({ color: 0xffdc79 });
    const signal = material(0xffcf68, .47);
    const red = material(0xa93335, .85);
    const wool = material(0xfaf0df, 1);
    const antler = material(0xc99458, .77);

    function oval(group, mat, x, y, z, sx, sy, sz) {
      const mesh = new T.Mesh(sphere, mat);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      group.add(mesh);
      return mesh;
    }

    function line(group, mat, radius, points) {
      const curve = new T.CatmullRomCurve3(points.map(point => new T.Vector3(...point)));
      const mesh = new T.Mesh(new T.TubeGeometry(curve, 12, radius, 6, false), mat);
      group.add(mesh);
      return mesh;
    }

    function groupAt(parent, x, y, z) {
      const group = new T.Group();
      group.position.set(x, y, z);
      parent.add(group);
      return group;
    }

    oval(body, fabric, 0, .91, 0, .51, .51, .36);
    oval(body, rubber, 0, 1.33, 0, .43, .15, .34);
    oval(body, seam, 0, .76, .282, .29, .15, .084);
    oval(body, fabric, 0, .77, .31, .267, .12, .067);
    oval(body, rubber, 0, .512, 0, .37, .1, .27);

    let wavingArm;
    for (const side of [-1, 1]) {
      const suffix = side < 0 ? "Left" : "Right";
      const armFit = groupAt(robot, 0, 0, 0);
      armFit.name = "Arm" + suffix;
      const arm = groupAt(armFit, 0, 0, 0);
      arm.name = "Shoulder" + suffix;
      if (side === 1) wavingArm = arm;
      arm.rotation.set(-1.04, 0, side * .3);
      oval(arm, fabric, 0, -.14, 0, .16, .263, .17);
      oval(arm, seam, 0, -.29, .019, .145, .099, .148);
      oval(arm, rubber, 0, -.395, .037, .127, .13, .132);
      oval(arm, rubber, -side * .085, -.372, .109, .057, .078, .058);
      for (const finger of [-1, 0, 1]) {
        oval(arm, rubber, finger * .069, -.430, .108, .043, .066, .056);
      }
      fitPart(armFit, partBounds["arm" + suffix]);

      const boot = groupAt(robot, 0, 0, 0);
      boot.name = "Boot" + suffix;
      oval(boot, fabric, 0, .245, 0, .151, .133, .166);
      oval(boot, alloy, 0, .219, .013, .147, .075, .158);
      oval(boot, rubber, 0, .105, .078, .192, .105, .233);
      oval(boot, seam, 0, .154, .143, .169, .082, .173);
      fitPart(boot, partBounds["boot" + suffix]);

      line(body, alloy, .019, [[side * .23, 1.30, .285], [side * .205, 1.19, .322],
        [side * .225, 1.08, .355], [side * .208, .99, .348]]);
      const ear = oval(head, rubber, side * .632, -.045, 0, .12, .262, .219);
      ear.rotation.z = side * .1;
      oval(head, alloy, side * .716, -.045, .007, .057, .189, .155);
      oval(head, seam, side * .754, -.045, .007, .025, .131, .11);
    }
    for (const [x, height] of [[-.065,.062],[0,.105],[.065,.079]]) {
      oval(body, signal, x, 1.064, .353, .011, height / 2, .013);
    }
    oval(body, rubber, 0, .925, -.323, .264, .26, .084);
    for (const y of [.86, .925, .99]) oval(body, seam, 0, y, -.402, .132, .012, .012);

    const hood = oval(head, fabric, 0, .037, -.047, .672, .615, .514);
    const hoodGeometry = sphere.clone();
    const points = hoodGeometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const y = points.getY(i);
      if (y > 0) points.setXYZ(i, points.getX(i) * (1 - .16 * y), y + .14 * y ** 4,
        points.getZ(i) - .13 * y ** 2);
    }
    hoodGeometry.computeVertexNormals();
    hood.geometry = hoodGeometry;
    oval(head, rubber, 0, -.075, .241, .559, .426, .334);
    oval(head, seam, 0, -.075, .301, .514, .385, .292);
    oval(head, glass, 0, -.074, .342, .478, .346, .274);
    const leftEye = oval(head, eyes, -.184, -.038, .602, .061, neutralEyeHeight, .026);
    const rightEye = oval(head, eyes, .184, -.038, .602, .061, neutralEyeHeight, .026);
    leftEye.name = "EyeLeft";
    rightEye.name = "EyeRight";
    const smile = line(head, eyes, .013, [[-.082, -.172, .604], [-.043,-.195,.607],
      [0,-.203,.602], [.043,-.195,.607], [.082,-.172,.604]]);
    const mouthRing = new T.Mesh(new T.TorusGeometry(.026, .009, 8, 24), eyes);
    mouthRing.position.set(0, -.191, .609);
    mouthRing.scale.y = 1.13;
    head.add(mouthRing);
    smile.visible = false;
    mouthRing.visible = false;
    fitPart(head, partBounds.head);
    fitPart(body, partBounds.torso);

    const hat = groupAt(head, 0, .557, .012);
    hat.rotation.z = -.19;
    oval(hat, wool, .016, 0, 0, .48, .083, .385);
    oval(hat, red, .025, .134, -.017, .405, .159, .31);
    oval(hat, red, .166, .249, -.066, .260, .112, .227).rotation.z = -.24;
    oval(hat, red, .351, .219, -.083, .145, .084, .128).rotation.z = -.49;
    oval(hat, wool, .451, .155, -.055, .106, .106, .106);

    const antlers = groupAt(head, 0, 0, 0);
    for (const side of [-1, 1]) {
      oval(antlers, seam, side * .439, .419, .096, .075, .059, .076);
      line(antlers, antler, .046, [[side * .445,.41,.093],[side * .549,.607,.105],
        [side * .641,.749,.092],[side * .671,.885,.063]]);
      line(antlers, antler, .035, [[side * .545,.602,.107],[side * .444,.714,.128],
        [side * .421,.803,.129]]);
      line(antlers, antler, .033, [[side * .603,.697,.103],[side * .736,.753,.119],
        [side * .779,.835,.084]]);
    }

    const knitRing = new T.TorusGeometry(1, .17, 10, 32);
    function scarf(knit, trim) {
      const piece = groupAt(body, 0, 0, 0);
      const collar = new T.Mesh(knitRing, knit);
      collar.position.set(0, 1.27, .034);
      collar.rotation.x = Math.PI / 2;
      collar.scale.set(.433, .349, .65);
      piece.add(collar);

      const tail = groupAt(piece, .257, 1.207, .408);
      tail.rotation.z = .24;
      oval(tail, knit, 0, .008, -.019, .123, .093, .079);
      oval(tail, knit, 0, -.212, .027, .108, .266, .054);
      for (const y of [-.322, -.385]) {
        oval(tail, trim, 0, y, .045, .087, .016, .034);
      }
      for (const x of [-.053, 0, .053]) {
        oval(tail, trim, x, -.444, .030, .018, .046, .022);
      }
      return piece;
    }
    const winterScarf = scarf(material(0xbe354a, .86), wool);
    const casualScarf = scarf(material(0x439caa, .88), material(0xbee0dc, .91));

    const frames = material(0xb9cbd5, .37, .30);
    const shadesFrame = material(0x79778b, .40, .32);
    const darkLens = material(0x263654, .21, .22);
    const glasses = groupAt(head, 0, .015, .034);
    const shades = groupAt(head, 0, .015, .034);
    glasses.scale.set(1.10, 1.42, 1);
    shades.scale.set(1.10, 1.42, 1);
    const lensRim = new T.TorusGeometry(1, .14, 8, 24);
    for (const side of [-1, 1]) {
      const frame = new T.Mesh(lensRim, frames);
      frame.position.set(side * .166, -.036, .649);
      frame.scale.set(.137, .111, .133);
      frame.rotation.y = side * .16;
      glasses.add(frame);
      oval(shades, shadesFrame, side * .166, -.037, .638, .158, .111, .041);
      oval(shades, darkLens, side * .166, -.037, .666, .138, .093, .028);
      line(shades, frames, .008, [[side * .254,.017,.687],
        [side * .234,.037,.692],[side * .202,.044,.691]]);
      for (const [outfit, mat] of [[glasses, frames], [shades, shadesFrame]]) {
        line(outfit, mat, .020, [[side * .296, -.028, .637],
          [side * .422, -.032, .541], [side * .527, -.056, .367]]);
      }
    }
    oval(glasses, frames, 0, -.016, .660, .062, .019, .017);
    oval(shades, shadesFrame, 0, -.012, .668, .067, .024, .022);

    const pilot = groupAt(head, 0, .014, .029);
    pilot.scale.y = 1.39;
    const pilotEdge = material(0x76c0d0, .38, .20);
    const pilotLens = material(0x2785a9, .18, .16);
    pilotLens.transparent = true;
    pilotLens.opacity = .64;
    pilotLens.depthWrite = false;
    oval(pilot, pilotLens, 0, -.028, .639, .405, .126, .060);
    line(pilot, pilotEdge, .017, [[-.391,-.034,.650],[-.310,.062,.676],
      [0,.101,.674],[.310,.062,.676],[.391,-.034,.650]]);
    line(pilot, pilotEdge, .013, [[-.391,-.034,.650],[-.292,-.125,.675],
      [0,-.153,.669],[.292,-.125,.675],[.391,-.034,.650]]);
    for (const side of [-1, 1]) {
      line(pilot, pilotEdge, .022, [[side * .382,-.030,.649],
        [side * .486,-.050,.519],[side * .548,-.064,.369]]);
      oval(pilot, alloy, side * .387, -.034, .638, .044, .049, .046);
    }

    return { robot, head, wavingArm, eyes, leftEye, rightEye, smile, mouthRing, signal,
      outfits: { glasses, shades, pilot, scarf: casualScarf },
      winter: { hat, antlers, scarf: winterScarf } };
  }

  function attach(buddy, openChat) {
    const visibility = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      visibility.disconnect();
      removal.disconnect();
      try {
        const Three = await loadThree();
        if (buddy.isConnected) showRobot(Three, buddy, openChat);
      } catch {
        // The journal portrait remains usable if WebGL or the script is unavailable.
      }
    });
    visibility.observe(buddy);
    const removal = new MutationObserver(() => {
      if (buddy.isConnected) return;
      visibility.disconnect();
      removal.disconnect();
    });
    removal.observe(buddy.closest("#sheet"), { childList: true, subtree: true });
  }

  function showRobot(T, buddy, openChat) {
    const viewer = document.createElement("button");
    viewer.type = "button";
    viewer.className = "th-hush-viewer";
    viewer.setAttribute("aria-label", en
      ? "HUSH. Press for a reaction, drag or use the arrow keys to rotate."
      : "HUSH. Нажмите для реакции, перетащите или используйте стрелки для вращения.");
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    viewer.append(canvas);
    const chat = document.createElement("button");
    chat.type = "button";
    chat.className = "th-hush-chat";
    chat.textContent = "…";
    chat.title = en ? "Chat with HUSH" : "Спросить HUSH";
    chat.setAttribute("aria-label", chat.title);
    chat.onclick = openChat;

    const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xe4eeff, 0x7f7277, 1.65));
    const key = new T.DirectionalLight(0xffefd7, 3.1);
    key.position.set(3, 5, 4);
    const rim = new T.DirectionalLight(0xa5bcff, 2.45);
    rim.position.set(-4, 3, -4);
    scene.add(key, rim);
    const camera = new T.OrthographicCamera(-1, 1, cameraHalfHeight, -cameraHalfHeight, .1, 20);
    const model = buildRobot(T);
    model.robot.scale.setScalar(displayScale);
    scene.add(model.robot);
    const shadow = new T.Mesh(new T.CircleGeometry(1, 32),
      new T.MeshBasicMaterial({ color: 0x03050a, transparent: true, opacity: .31, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.set(.625, .32, 1);
    shadow.position.y = -.012;
    scene.add(shadow);

    const originalRole = buddy.getAttribute("role");
    const originalLabel = buddy.getAttribute("aria-label");
    const originalIndex = buddy.getAttribute("tabindex");
    const originalClick = buddy.onclick;
    const originalKey = buddy.onkeydown;
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    const sheet = buddy.closest("#sheet");
    const assistant = document.getElementById("ha");
    let yaw = -.22, pitch = .11, frame = 0, idle = 0, visible = false;
    let press, reaction = "", started = 0, resetExpression = 0, nextReaction = 0;
    const quiet = () => reducedMotion.matches || root.dataset.thMotion === "quiet" ||
      Boolean(assistant?.classList.contains("ha-still"));
    let wasQuiet = quiet();

    function draw(time) {
      frame = 0;
      const progress = reaction ? Math.min(1, Math.max(0, (time - started) / duration[reaction])) : 1;
      const active = progress < 1;
      const still = quiet();
      const expression = active ? (still ? 1 : Math.sin(Math.PI * progress) ** .65) : 0;
      const wink = reaction === "wink" ? expression : 0;
      const blink = reaction === "blink" ? expression : 0;
      const wave = reaction === "wave" ? expression : 0;
      const surprise = reaction === "surprise" ? expression : 0;
      model.leftEye.scale.y = neutralEyeHeight * (1 - .93 * (wink + blink) - .30 * wave + .35 * surprise);
      model.rightEye.scale.y = neutralEyeHeight * (1 - .93 * blink - .30 * wave + .35 * surprise);
      model.smile.visible = wink + wave > .22;
      model.mouthRing.visible = surprise > .22;
      model.head.rotation.z = still ? 0 : -.11 * wink + .08 * wave;
      model.head.rotation.x = still ? 0 : -.10 * surprise;
      const waveBeat = still ? 0 : wave * Math.sin(progress * Math.PI * 7);
      model.wavingArm.rotation.x = -1.04 - (still ? 0 : 1.05 * wave + .25 * waveBeat);
      model.wavingArm.rotation.z = .3 + (still ? 0 : .27 * wave + .20 * waveBeat);
      model.robot.rotation.y = still ? yaw : yaw * (1 - .9 * Math.max(wink, wave, surprise));
      if (!active) reaction = "";
      camera.position.set(0, cameraTargetY + 5.3 * Math.sin(pitch), 5.3 * Math.cos(pitch));
      camera.lookAt(0, cameraTargetY, 0);
      renderer.render(scene, camera);
      if (active && visible && !still) requestDraw();
    }

    function requestDraw() {
      if (!frame) frame = requestAnimationFrame(draw);
    }

    function react(kind) {
      reaction = kind;
      started = performance.now();
      requestDraw();
      if (quiet()) {
        clearTimeout(resetExpression);
        resetExpression = setTimeout(requestDraw, duration[kind] + 30);
      }
    }

    function reactToPress() {
      react(reactions[nextReaction]);
      nextReaction = (nextReaction + 1) % reactions.length;
    }

    function scheduleBlink() {
      clearTimeout(idle);
      if (visible && !quiet() && !document.hidden) {
        idle = setTimeout(() => {
          if (!reaction && !press && !quiet()) react("blink");
          scheduleBlink();
        }, 5200);
      } else {
        reaction = "";
        requestDraw();
      }
    }

    function syncAppearance() {
      const appearance = getComputedStyle(buddy);
      const color = appearance.getPropertyValue("--hush-eye").trim() || appearance.color;
      model.signal.color.set(appearance.color);
      model.eyes.color.set(color).lerp(new T.Color(0xffffff), .23);
      const winter = root.hasAttribute("data-winter") ? root.dataset.winterOutfit : "";
      for (const [name, piece] of Object.entries(model.winter)) piece.visible = name === winter;
      for (const [name, piece] of Object.entries(model.outfits)) {
        piece.visible = root.dataset.hushLook === name && !(name === "scarf" && winter === "scarf");
      }
      requestDraw();
    }

    function resize() {
      const { clientWidth: width, clientHeight: height } = viewer;
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.left = -cameraHalfHeight * width / height;
      camera.right = -camera.left;
      camera.updateProjectionMatrix();
      requestDraw();
    }

    function rotate(dx, dy) {
      yaw = Math.atan2(Math.sin(yaw + dx), Math.cos(yaw + dx));
      pitch = Math.max(-.27, Math.min(.38, pitch + dy));
      reaction = "";
      requestDraw();
    }

    viewer.addEventListener("pointerdown", event => {
      if (press || !event.isPrimary || event.button !== 0) return;
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      viewer.setPointerCapture(event.pointerId);
    }, options);
    viewer.addEventListener("pointermove", event => {
      if (press?.id !== event.pointerId) return;
      const dx = event.clientX - press.x;
      const dy = event.clientY - press.y;
      if (!press.moved && Math.hypot(dx, dy) < 6) return;
      press.moved = true;
      viewer.classList.add("is-dragging");
      press.x = event.clientX;
      press.y = event.clientY;
      rotate(dx * .026, dy * .009);
    }, options);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      viewer.addEventListener(type, event => {
        if (press?.id !== event.pointerId) return;
        if (event.type === "pointerup" && !press.moved) reactToPress();
        press = null;
        viewer.classList.remove("is-dragging");
      }, options);
    }
    viewer.addEventListener("click", event => {
      if (event.detail === 0) reactToPress();
    }, options);
    viewer.addEventListener("keydown", event => {
      const angle = { ArrowLeft: [-.27, 0], ArrowRight: [.27, 0],
        ArrowUp: [0, -.12], ArrowDown: [0, .12] }[event.key];
      if (!angle) return;
      event.preventDefault();
      event.stopPropagation();
      rotate(...angle);
    }, options);

    const dimensions = new ResizeObserver(resize);
    const appearance = new MutationObserver(() => {
      syncAppearance();
      if (quiet() !== wasQuiet) {
        wasQuiet = quiet();
        scheduleBlink();
      }
    });
    appearance.observe(root, { attributes: true, attributeFilter:
      ["style", "data-hush-look", "data-winter", "data-winter-outfit", "data-th-motion"] });
    if (assistant) appearance.observe(assistant, { attributes: true, attributeFilter: ["class"] });
    function welcomeWave() {
      if (visible && window.HushChat?.takeWelcomeWave() && !quiet()) react("wave");
    }
    document.addEventListener("hush:welcome", welcomeWave, options);
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      scheduleBlink();
      if (visible) {
        requestDraw();
        welcomeWave();
      }
    });
    const removal = new MutationObserver(() => {
      if (!buddy.isConnected) dispose();
    });
    removal.observe(sheet, { childList: true, subtree: true });

    function dispose() {
      listeners.abort();
      dimensions.disconnect();
      appearance.disconnect();
      intersection.disconnect();
      removal.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(idle);
      clearTimeout(resetExpression);
      const resources = new Set();
      scene.traverse(object => {
        if (object.isMesh) {
          resources.add(object.geometry);
          resources.add(object.material);
        }
      });
      for (const resource of resources) resource.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      buddy.classList.remove("is-3d");
      for (const [name, value] of [["role", originalRole], ["aria-label", originalLabel],
        ["tabindex", originalIndex]]) {
        if (value !== null) buddy.setAttribute(name, value);
      }
      buddy.onclick = originalClick;
      buddy.onkeydown = originalKey;
      viewer.remove();
      chat.remove();
    }

    canvas.addEventListener("webglcontextlost", dispose, { ...options, once: true });
    document.addEventListener("visibilitychange", scheduleBlink, options);
    reducedMotion.addEventListener("change", scheduleBlink, options);
    const hadFocus = document.activeElement === buddy;
    buddy.removeAttribute("role");
    buddy.removeAttribute("aria-label");
    buddy.removeAttribute("tabindex");
    buddy.removeAttribute("aria-hidden");
    buddy.onclick = null;
    buddy.onkeydown = null;
    buddy.append(viewer);
    if (openChat) buddy.append(chat);
    buddy.classList.add("is-3d", "ready");
    if (hadFocus) viewer.focus({ preventScroll: true });
    dimensions.observe(viewer);
    intersection.observe(viewer);
    syncAppearance();
    resize();
  }

  window.TradeHushMascot = { attach };
})();
