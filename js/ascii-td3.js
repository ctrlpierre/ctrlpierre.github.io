/* Fond : le TD-3 modélisé en 3D, rendu en caractères ASCII, qui remonte au fil du défilement.
   Reprise de 3d-background.js (mêmes lumières et mouvements). Ajouts : position adaptée aux écrans étroits,
   ~30 images/s, pause derrière les scènes de nuit et onglet caché, image fixe si « réduire les animations ». */
(() => {
  "use strict";
  const layer = document.getElementById("ascii-layer");
  if (!layer || !window.THREE || !THREE.AsciiEffect || !THREE.GLTFLoader) return;
  const PP = window.PP || { lightVisible: true, reduceMotion: false };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.z = 30;
  const renderer = new THREE.WebGLRenderer({ alpha: true });

  // Caractères du plus sombre au plus clair (inchangés)
  const effect = new THREE.AsciiEffect(renderer, " ¨.+.&=%@#", { invert: false, resolution: 0.2 });
  effect.setSize(window.innerWidth, window.innerHeight);
  effect.domElement.style.color = window.innerWidth < 700 ? "rgba(13, 13, 13, 0.34)" : "rgba(13, 13, 13, 0.62)"; // TD-3 bien visible en fond
  effect.domElement.style.backgroundColor = "transparent";
  layer.appendChild(effect.domElement);

  const mainLight = new THREE.PointLight(0xffffff, 2.0);
  mainLight.position.set(50, 50, 50);
  scene.add(mainLight);
  const fillLight = new THREE.PointLight(0xffffff, 1.0);
  fillLight.position.set(-50, -30, 20);
  scene.add(fillLight);
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));

  let model = null;
  const START_Y = 50;
  // Taille d'origine (14) sur ordinateur ; plus petit sur téléphone pour laisser le texte lisible
  const scale = () => 14 * Math.min(1, Math.max(0.55, camera.aspect / 1.3));
  // Bord droit de l'écran : demi-largeur visible à z = 0, d'après le champ de vision de la caméra
  const rightX = () => Math.min(30, Math.tan((camera.fov / 2) * Math.PI / 180) * camera.position.z * camera.aspect * 0.92);

  new THREE.GLTFLoader().load("./td3.glb", (gltf) => {
    model = gltf.scene;
    model.scale.setScalar(scale());
    model.rotation.x = Math.PI / 1.8;
    model.rotation.y = Math.PI / 2;
    model.position.set(rightX(), START_Y, 0);
    model.traverse((c) => {
      if (c.isMesh) c.material = new THREE.MeshPhongMaterial({ color: 0x3f3f3f, shininess: 120 });
    });
    scene.add(model);
    if (PP.reduceMotion) render(performance.now(), true);
  });

  let target = window.scrollY, current = window.scrollY, last = 0;
  window.addEventListener("scroll", () => { target = window.scrollY; }, { passive: true });

  function render(now, force) {
    const time = now * 0.0005;
    current += (target - current) * 0.4;
    if (model) {
      model.position.x = rightX();
      model.position.y = -START_Y + current * 0.033;
      model.rotation.z = -0.3 + Math.sin(time * 0.5) * 0.1;
    }
    const off = current * 0.0007;
    mainLight.position.x = -70 + Math.sin(time * 0.8 + off) * 50;
    mainLight.position.z = 50 + Math.cos(time * 0.5 + off) * 10;
    mainLight.position.y = 50 - current * 0.015;
    effect.render(scene, camera);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden || !PP.lightVisible || now - last < 32) return;
    last = now;
    render(now);
  }

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    effect.setSize(window.innerWidth, window.innerHeight);
    if (model) model.scale.setScalar(scale());
    if (PP.reduceMotion) render(performance.now(), true);
  });

  if (PP.reduceMotion) {
    window.addEventListener("scroll", () => { target = current = window.scrollY; render(performance.now(), true); }, { passive: true });
  } else {
    requestAnimationFrame(loop);
  }
})();
