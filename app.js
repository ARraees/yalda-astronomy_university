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


// Procedural planetary maps: lightweight, generated locally, no external texture downloads.
function makePlanetTexture(kind, baseColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const base = '#' + baseColor.toString(16).padStart(6, '0');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const rand = (min, max) => min + Math.random() * (max - min);
  const hex = (n) => '#' + Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');

  if (kind === 'earth') {
    // Ocean base with restrained blue variation.
    const ocean = ctx.createLinearGradient(0, 0, 0, 512);
    ocean.addColorStop(0, '#174b78'); ocean.addColorStop(.5, '#176b9d'); ocean.addColorStop(1, '#0d355d');
    ctx.fillStyle = ocean; ctx.fillRect(0, 0, 1024, 512);
    // Simplified continent silhouettes, softened to avoid a toy-like map.
    const land = (points, color='#56845a') => {
      ctx.beginPath(); points.forEach((p,i)=> i ? ctx.lineTo(p[0],p[1]) : ctx.moveTo(p[0],p[1]));
      ctx.closePath(); ctx.fillStyle=color; ctx.fill();
    };
    land([[90,90],[145,65],[190,82],[220,125],[204,164],[230,190],[210,235],[178,255],[160,310],[130,286],[115,230],[88,190],[70,140]], '#638c60');
    land([[220,300],[258,315],[275,360],[255,425],[230,468],[208,420],[195,365]], '#9b865c');
    land([[430,85],[480,65],[535,95],[560,135],[535,175],[500,190],[475,240],[440,210],[420,155]], '#6f8d5c');
    land([[500,235],[550,250],[570,310],[548,390],[520,445],[490,385],[470,310]], '#a18a60');
    land([[620,105],[700,80],[770,112],[810,165],[780,215],[720,225],[680,195],[640,155]], '#66895c');
    land([[760,300],[810,282],[850,320],[830,375],[790,400],[760,355]], '#8b8b5d');
    // Polar ice caps.
    const ice=ctx.createLinearGradient(0,0,0,80); ice.addColorStop(0,'#e7f5f5'); ice.addColorStop(1,'rgba(220,240,245,0)');
    ctx.fillStyle=ice; ctx.fillRect(0,0,1024,90);
    ctx.save(); ctx.translate(0,512); ctx.scale(1,-1); ctx.fillStyle=ice; ctx.fillRect(0,0,1024,70); ctx.restore();
    // Fine cloud wisps.
    for(let i=0;i<75;i++){ const x=rand(0,1024), y=rand(20,492); ctx.beginPath(); ctx.ellipse(x,y,rand(12,48),rand(2,7),rand(-.3,.3),0,Math.PI*2); ctx.fillStyle=`rgba(225,239,242,${rand(.035,.12)})`; ctx.fill(); }
  } else if (kind === 'mars') {
    for(let i=0;i<90;i++){ const x=rand(0,1024),y=rand(0,512),r=rand(3,22); ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=`rgba(70,28,18,${rand(.06,.22)})`;ctx.fill();ctx.beginPath();ctx.arc(x-r*.18,y-r*.18,r*.72,0,Math.PI*2);ctx.strokeStyle=`rgba(255,190,145,${rand(.08,.2)})`;ctx.lineWidth=rand(1,3);ctx.stroke(); }
    ctx.fillStyle='rgba(235,205,175,.22)'; ctx.fillRect(0,0,1024,24); ctx.fillRect(0,488,1024,24);
  } else if (kind === 'jupiter' || kind === 'saturn') {
    const colors = kind === 'jupiter' ? ['#b88c68','#e4c5a0','#9b7058','#e7d1b2','#c49a75'] : ['#a68e69','#d9c6a1','#b59b72','#e3d5b7'];
    let y=0, i=0;
    while(y<512){ const h=rand(12,55); ctx.fillStyle=colors[i++%colors.length];ctx.globalAlpha=rand(.28,.7);ctx.fillRect(0,y,1024,h);y+=h; }
    ctx.globalAlpha=1;
    if(kind==='jupiter'){ ctx.beginPath();ctx.ellipse(700,290,62,24,-.12,0,Math.PI*2);ctx.fillStyle='#a95f45';ctx.fill();ctx.strokeStyle='rgba(255,220,190,.35)';ctx.lineWidth=5;ctx.stroke(); }
    for(let i=0;i<90;i++){ const y=rand(0,512);ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(300,y+rand(-8,8),700,y+rand(-8,8),1024,y+rand(-5,5));ctx.strokeStyle=`rgba(70,48,34,${rand(.025,.09)})`;ctx.lineWidth=rand(1,4);ctx.stroke(); }
  } else if (kind === 'mercury') {
    for(let i=0;i<140;i++){ const x=rand(0,1024),y=rand(0,512),r=rand(2,16);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=`rgba(45,42,43,${rand(.08,.24)})`;ctx.fill();ctx.beginPath();ctx.arc(x-r*.15,y-r*.15,r*.72,0,Math.PI*2);ctx.strokeStyle='rgba(235,224,214,.2)';ctx.lineWidth=1.5;ctx.stroke(); }
  } else if (kind === 'venus') {
    for(let i=0;i<45;i++){ ctx.beginPath();const y=rand(0,512);ctx.moveTo(0,y);ctx.bezierCurveTo(280,y+rand(-35,35),700,y+rand(-30,30),1024,y+rand(-20,20));ctx.strokeStyle=`rgba(255,238,190,${rand(.08,.23)})`;ctx.lineWidth=rand(5,22);ctx.stroke(); }
  } else if (kind === 'uranus') {
    for(let i=0;i<35;i++){const y=rand(0,512);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1024,y+rand(-5,5));ctx.strokeStyle=`rgba(210,255,255,${rand(.025,.09)})`;ctx.lineWidth=rand(2,8);ctx.stroke();}
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}

function makeRing(planet, inner, outer, color, opacity) {
  const ringGeo = new THREE.RingGeometry(inner, outer, 160);
  const pos = ringGeo.attributes.position;
  const uv = ringGeo.attributes.uv;
  for (let i=0; i<uv.count; i++) {
    const radius = Math.sqrt(pos.getX(i)*pos.getX(i)+pos.getY(i)*pos.getY(i));
    uv.setXY(i, (radius-inner)/(outer-inner), .5);
  }
  const ringCanvas=document.createElement('canvas'); ringCanvas.width=512; ringCanvas.height=8;
  const rc=ringCanvas.getContext('2d');
  const grad=rc.createLinearGradient(0,0,512,0);
  grad.addColorStop(0,'rgba(160,140,110,.12)'); grad.addColorStop(.12,'rgba(220,205,170,.8)');
  grad.addColorStop(.2,'rgba(90,78,65,.25)'); grad.addColorStop(.34,'rgba(230,215,185,.85)');
  grad.addColorStop(.48,'rgba(130,112,88,.35)'); grad.addColorStop(.62,'rgba(225,210,180,.75)');
  grad.addColorStop(.78,'rgba(95,80,62,.22)'); grad.addColorStop(1,'rgba(205,190,160,.6)');
  rc.fillStyle=grad;rc.fillRect(0,0,512,8);
  const ringTex=new THREE.CanvasTexture(ringCanvas);
  const mat=new THREE.MeshStandardMaterial({map:ringTex,color,side:THREE.DoubleSide,transparent:true,opacity,roughness:1,metalness:0});
  const ring=new THREE.Mesh(ringGeo,mat); ring.rotation.x=-Math.PI/2.25; ring.rotation.z=.08; planet.add(ring);
}

const sunGeo = new THREE.SphereGeometry(5.5, 96, 96);
const sunMat = new THREE.MeshBasicMaterial({ color: 0xffc05a });
const sun = new THREE.Mesh(sunGeo, sunMat);
scene.add(sun);

const sunGlow = new THREE.Mesh(
  new THREE.SphereGeometry(6.35, 64, 64),
  new THREE.MeshBasicMaterial({ color: 0xff8a35, transparent: true, opacity: 0.12, side: THREE.BackSide })
);
scene.add(sunGlow);
const glowGeo = new THREE.SphereGeometry(7.2, 64, 64);
const glowMat = new THREE.MeshBasicMaterial({ color: 0xd92638, transparent: true, opacity: 0.16, side: THREE.BackSide });
scene.add(new THREE.Mesh(glowGeo, glowMat));

const sunLight = new THREE.PointLight(0xffe4bd, 2.8, 300);
scene.add(sunLight);
const ambientLight = new THREE.AmbientLight(0x52617d, 0.42);
scene.add(ambientLight);

const planets = [];
const planetKinds = { 'عطارد':'mercury', 'زهره':'venus', 'زمین':'earth', 'مریخ':'mars', 'مشتری':'jupiter', 'زحل':'saturn', 'اورانوس':'uranus' };

PLANETS_DATA.forEach((data, index) => {
  const angle = (index / PLANETS_DATA.length) * Math.PI * 2 + Math.random() * 0.5;
  const kind = planetKinds[data.name] || 'venus';
  const texture = makePlanetTexture(kind, data.color);
  const geo = new THREE.SphereGeometry(data.size, 96, 96);
  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    color: 0xffffff,
    roughness: kind === 'earth' ? 0.88 : 0.94,
    metalness: 0.015
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(Math.cos(angle) * data.distance, (Math.random() - 0.5) * 6, Math.sin(angle) * data.distance);

  // Subtle atmospheric rim, kept restrained so the surface remains readable.
  if (['earth','venus','uranus'].includes(kind)) {
    const atmosphereColor = kind === 'earth' ? 0x65b9ff : (kind === 'venus' ? 0xe8c58b : 0x8be9f2);
    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(data.size * 1.025, 64, 64),
      new THREE.MeshBasicMaterial({ color: atmosphereColor, transparent: true, opacity: kind === 'earth' ? .10 : .055, side: THREE.BackSide })
    );
    mesh.add(atmosphere);
  }

  if (kind === 'earth') {
    const cloudCanvas=document.createElement('canvas'); cloudCanvas.width=1024; cloudCanvas.height=512;
    const cc=cloudCanvas.getContext('2d');
    for(let i=0;i<170;i++){const x=Math.random()*1024,y=Math.random()*512;cc.beginPath();cc.ellipse(x,y,10+Math.random()*35,2+Math.random()*6,Math.random()*.4,0,Math.PI*2);cc.fillStyle=`rgba(255,255,255,${.05+Math.random()*.14})`;cc.fill();}
    const cloudTex=new THREE.CanvasTexture(cloudCanvas);
    const clouds=new THREE.Mesh(new THREE.SphereGeometry(data.size*1.012,64,64),new THREE.MeshStandardMaterial({map:cloudTex,transparent:true,opacity:.42,depthWrite:false}));
    mesh.add(clouds);
    mesh.userData.clouds=clouds;
  }

  if (kind === 'saturn') makeRing(mesh, data.size * 1.38, data.size * 2.45, 0xd9c6a1, .92);
  if (kind === 'uranus') makeRing(mesh, data.size * 1.45, data.size * 1.95, 0x9ed9df, .28);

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
    p.mesh.rotation.y += 0.0025;
    if (p.mesh.userData.clouds) p.mesh.userData.clouds.rotation.y += 0.0007;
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