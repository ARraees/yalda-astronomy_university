const container = document.getElementById('canvas-container');
const introOverlay = document.getElementById('intro-overlay');
const fortuneOverlay = document.getElementById('fortune-overlay');
const startBtn = document.getElementById('start-btn');
const retryBtn = document.getElementById('retry-btn');
const planetBadge = document.getElementById('planet-badge');
const fortuneTitle = document.getElementById('fortune-title');
const fortunePoem = document.getElementById('fortune-poem');
const fortuneInterpretation = document.getElementById('fortune-interpretation');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

const sunViewPos = new THREE.Vector3(0, 6, 26);
const sunLookTarget = new THREE.Vector3(0, 0, 0);
camera.position.copy(sunViewPos);

let targetCamPos = sunViewPos.clone();
let targetLookAt = sunLookTarget.clone();
let currentLookAt = sunLookTarget.clone();
let isTraveling = false;
let arrivedCallback = null;

function createStars() {
  const starGeo = new THREE.BufferGeometry();
  const starCount = 2500;
  const positions = new Float32Array(starCount * 3);

  for (let i = 0; i < starCount * 3; i++) {
    positions[i] = (Math.random() - 0.5) * 400;
  }

  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.45,
    transparent: true,
    opacity: 0.85
  });
  scene.add(new THREE.Points(starGeo, starMat));
}
createStars();

const sunGeo = new THREE.SphereGeometry(5.5, 48, 48);
const sunMat = new THREE.MeshBasicMaterial({ color: 0xffb338 });
const sun = new THREE.Mesh(sunGeo, sunMat);
scene.add(sun);

const glowGeo = new THREE.SphereGeometry(7.2, 48, 48);
const glowMat = new THREE.MeshBasicMaterial({
  color: 0xd92638,
  transparent: true,
  opacity: 0.24,
  side: THREE.BackSide
});
scene.add(new THREE.Mesh(glowGeo, glowMat));

const sunLight = new THREE.PointLight(0xfff0d6, 2.2, 300);
scene.add(sunLight);
const ambientLight = new THREE.AmbientLight(0x404060, 0.7);
scene.add(ambientLight);

const planets = [];

PLANETS_DATA.forEach((data, index) => {
  const angle = (index / PLANETS_DATA.length) * Math.PI * 2 + Math.random() * 0.5;
  const geo = new THREE.SphereGeometry(data.size, 32, 32);
  const mat = new THREE.MeshStandardMaterial({
    color: data.color,
    roughness: 0.65,
    metalness: 0.1
  });
  const mesh = new THREE.Mesh(geo, mat);

  mesh.position.set(
    Math.cos(angle) * data.distance,
    (Math.random() - 0.5) * 6,
    Math.sin(angle) * data.distance
  );

  if (data.hasRing) {
    const ringGeo = new THREE.RingGeometry(data.size * 1.4, data.size * 2.2, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xd8c39a,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2.4;
    mesh.add(ring);
  }

  scene.add(mesh);
  planets.push({ mesh, data });
});

function splitPoemAndInterpretation(fortune) {
  if (fortune.poem && fortune.interpretation) {
    return { poem: fortune.poem, interpretation: fortune.interpretation };
  }

  const rawText = (fortune.text || '').trim();

  const tabirIndex = rawText.indexOf('تعبیر');
  if (tabirIndex > 0) {
    return {
      poem: rawText.slice(0, tabirIndex).trim(),
      interpretation: rawText.slice(tabirIndex).trim()
    };
  }

  const parts = rawText.split(/\n\s*\n/);
  if (parts.length >= 2) {
    return {
      poem: parts[0].trim(),
      interpretation: parts.slice(1).join('\n\n').trim()
    };
  }

  return { poem: rawText, interpretation: '' };
}

function pickRandomPlanetAndFortune() {
  introOverlay.classList.add('hidden');
  fortuneOverlay.classList.add('hidden');

  const chosen = planets[Math.floor(Math.random()* planets.length)];
  const planetPos = chosen.mesh.position;

  const fortunes = chosen.data.fortunes;
  const chosenFortune = fortunes[Math.floor(Math.random() * fortunes.length)];

  const dirFromOrigin = planetPos.clone().normalize();
  targetCamPos = planetPos.clone().add(dirFromOrigin.multiplyScalar(chosen.data.size * 4.5));
  targetCamPos.y += chosen.data.size * 0.8;
  targetLookAt = planetPos.clone();

  isTraveling = true;
  arrivedCallback = () => {
    planetBadge.textContent = `سیاره ${chosen.data.name}`;
    fortuneTitle.textContent = chosenFortune.title;

    const { poem, interpretation } = splitPoemAndInterpretation(chosenFortune);
    fortunePoem.textContent = poem;
    fortuneInterpretation.textContent = interpretation;
    fortuneInterpretation.style.display = interpretation ? 'block' : 'none';

    fortuneOverlay.classList.remove('hidden');
  };
}

function resetToSun() {
  fortuneOverlay.classList.add('hidden');
  targetCamPos = sunViewPos.clone();
  targetLookAt = sunLookTarget.clone();
  isTraveling = true;
  arrivedCallback = () => {
    introOverlay.classList.remove('hidden');
  };
}

startBtn.addEventListener('click', pickRandomPlanetAndFortune);
retryBtn.addEventListener('click', resetToSun);

function animate() {
  requestAnimationFrame(animate);

  sun.rotation.y += 0.002;
  planets.forEach(p => {
    p.mesh.rotation.y += 0.005;
  });

  camera.position.lerp(targetCamPos, 0.035);
  currentLookAt.lerp(targetLookAt, 0.05);
  camera.lookAt(currentLookAt);

  if (isTraveling && camera.position.distanceTo(targetCamPos) < 0.35) {
    isTraveling = false;
    if (arrivedCallback) {
      arrivedCallback();
      arrivedCallback = null;
    }
  }

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const bgMusic = document.getElementById('bg-music');
const musicToggle = document.getElementById('music-toggle');
bgMusic.volume = 0.4;

let isMusicPlaying = false;

startBtn.addEventListener('click', () => {
  if (!isMusicPlaying) {
    bgMusic.play().then(() => {
      isMusicPlaying = true;
      musicToggle.textContent = '🔊';
    }).catch(() => {});
  }
});

musicToggle.addEventListener('click', () => {
  if (bgMusic.paused) {
    bgMusic.play();
    isMusicPlaying = true;
    musicToggle.textContent = '🔊';
  } else {
    bgMusic.pause();
    isMusicPlaying = false;
    musicToggle.textContent = '🔇';
  }
});