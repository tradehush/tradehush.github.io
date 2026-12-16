(() => {
  const vendor = new URL("game/vendor/three.min.js", document.currentScript.src);
  const root = document.documentElement;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const en = root.lang === "en";
  const reactions = ["wink", "wave", "surprise"];
  const duration = { blink: 205, wink: 660, wave: 1080, surprise: 780 };
  const neutralEyeHeight = .126;
  const restingArmAngle = .21;
  const restingArmPitch = -.63;
  const cameraHalfHeight = 1.77;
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
    // The hood takes up three fifths of the height, and the arms nearly match its width.
    head.scale.set(1.47, 1.19, 1.20);
    head.position.y = 1.74;
    body.scale.set(1.38, .73, 1);
    robot.add(head, body);

    const sphere = new T.SphereGeometry(1, 32, 20);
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
    const antler = material(0xb78a60, .83);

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

    oval(body, fabric, 0, .88, .025, .49, .56, .39);
    oval(body, rubber, 0, 1.33, 0, .43, .15, .34);
    oval(body, seam, 0, .76, .282, .29, .15, .084);
    oval(body, fabric, 0, .77, .31, .267, .12, .067);
    oval(body, rubber, 0, .512, 0, .37, .1, .27);

    let wavingArm;
    for (const side of [-1, 1]) {
      const arm = groupAt(body, side * .56, 1.21, .075);
      if (side === 1) wavingArm = arm;
      arm.rotation.set(restingArmPitch, 0, side * restingArmAngle);
      oval(arm, fabric, 0, -.14, 0, .17, .247, .18);
      oval(arm, seam, 0, -.265, .025, .155, .088, .157);
      oval(arm, rubber, 0, -.362, .047, .151, .126, .143);
      for (const finger of [-1, 0, 1]) {
        oval(arm, rubber, finger * .075, -.411, .117, .045, .063, .056);
      }
      oval(arm, rubber, -side * .092, -.335, .118, .061, .073, .058);

      oval(body, fabric, side * .214, .387, 0, .151, .244, .166);
      oval(body, seam, side * .214, .203, .013, .147, .063, .158);
      oval(body, rubber, side * .225, .099, .078, .190, .099, .249);
      oval(body, seam, side * .225, .128, .148, .169, .085, .185);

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
      if (y > 0) points.setXYZ(i, points.getX(i) * (1 - .09 * y), y + .09 * y ** 4,
        points.getZ(i) - .13 * y ** 2);
    }
    hoodGeometry.computeVertexNormals();
    hood.geometry = hoodGeometry;
    oval(head, rubber, 0, -.056, .253, .596, .456, .354);
    oval(head, seam, 0, -.056, .311, .559, .423, .307);
    oval(head, glass, 0, -.055, .351, .528, .392, .296);
    const eyeX = .187;
    const eyeY = -.025;
    const leftEye = oval(head, eyes, -eyeX, eyeY, .630, .055, neutralEyeHeight, .020);
    const rightEye = oval(head, eyes, eyeX, eyeY, .630, .055, neutralEyeHeight, .020);
    const smile = line(head, eyes, .012, [[-.092,-.198,.626], [-.046,-.216,.625],
      [0,-.222,.625], [.046,-.216,.625], [.092,-.198,.626]]);
    const mouthRing = new T.Mesh(new T.TorusGeometry(.026, .009, 8, 24), eyes);
    mouthRing.position.set(0, -.202, .633);
    mouthRing.scale.y = 1.13;
    head.add(mouthRing);
    smile.visible = true;
    mouthRing.visible = false;

    const hat = groupAt(head, 0, .535, -.034);
    hat.rotation.z = -.24;
    oval(hat, wool, 0, 0, 0, .49, .086, .358);
    oval(hat, red, 0, .143, 0, .391, .157, .293);
    oval(hat, red, .115, .268, -.033, .264, .109, .216);
    oval(hat, wool, .358, .305, -.036, .107, .107, .107);

    const antlers = groupAt(head, 0, 0, 0);
    for (const side of [-1, 1]) {
      line(antlers, antler, .041, [[side*.41,.43,0],[side*.54,.64,0],[side*.62,.84,-.015]]);
      line(antlers, antler, .031, [[side*.54,.64,0],[side*.39,.78,.005]]);
      line(antlers, antler, .029, [[side*.568,.703,0],[side*.716,.777,-.01]]);
    }

    const scarf = (mat) => {
      const piece = groupAt(body, 0, 0, 0);
      oval(piece, mat, 0, 1.326, .035, .465, .097, .365);
      oval(piece, mat, .207, 1.31, .354, .115, .09, .088);
      oval(piece, mat, .256, 1.155, .356, .077, .201, .038).rotation.z = .29;
      oval(piece, wool, .298, 1.001, .36, .061, .022, .04).rotation.z = .29;
      return piece;
    };
    const winterScarf = scarf(red);
    const casualScarf = scarf(material(0x6a8c94, .9));

    const glasses = groupAt(head, 0, 0, 0);
    const shades = groupAt(head, 0, 0, 0);
    const darkLens = material(0x1d2c3c, .25, .35);
    const ring = new T.TorusGeometry(1, .1, 8, 24);
    for (const side of [-1, 1]) {
      const frame = new T.Mesh(ring, alloy);
      frame.position.set(side * eyeX, eyeY, .655);
      frame.scale.set(.155, .144, .141);
      frame.rotation.y = side * .17;
      glasses.add(frame);
      oval(shades, alloy, side * eyeX, eyeY, .639, .164, .138, .033);
      oval(shades, darkLens, side * eyeX, eyeY, .665, .146, .115, .020);
      for (const frames of [glasses, shades]) {
        line(frames, alloy, .016, [[side * .333, eyeY, .646],
          [side * .442, -.031, .543], [side * .531, -.054, .403]]);
      }
    }
    for (const frames of [glasses, shades]) oval(frames, alloy, 0, -.009, .663, .07, .018, .013);
    const pilot = groupAt(head, 0, 0, 0);
    oval(pilot, alloy, 0, .076, .625, .390, .062, .070);
    oval(pilot, glass, 0, .084, .664, .359, .041, .038);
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
      model.smile.visible = surprise < .22;
      model.smile.scale.x = 1 + .19 * wave + .08 * wink;
      model.mouthRing.visible = surprise > .22;
      model.head.rotation.z = still ? 0 : -.11 * wink + .08 * wave;
      model.head.rotation.x = still ? 0 : -.10 * surprise;
      const waveBeat = still ? 0 : wave * Math.sin(progress * Math.PI * 7);
      model.wavingArm.rotation.x = restingArmPitch - (still ? 0 : 1.55 * wave + .35 * waveBeat);
      model.wavingArm.rotation.z = restingArmAngle + (still ? 0 : .29 * wave + .18 * waveBeat);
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
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      scheduleBlink();
      if (visible) requestDraw();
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
