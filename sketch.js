// --- VARIABLES ESCENA ---
let angle = 0;
let cameraAngle = 0;
let zoomValue = 1.0;
let targetZoom = 1.0;
let rotationStep = 0;
let planets = [];
let sunTexture, stars, ringTexture, astronauta;

// --- variables del modelo ---
let handPose;
let video;
let hands = [];
let dataset = [];
let threshold = 100; // Sensibilidad de coincidencia
let currentLabel = "Ninguno";

// --- NUEVAS VARIABLES DE CONTROL INCREMENTAL ---
let intensidad = 5.0; 
let ultimoGesto = "";
let maxIntensidad = 5.0; // Límite de aceleración (5 veces la velocidad base)

function preload() {
  // 1. Cargar activos de la escena
  sunTexture = loadImage('./images/sol.jpg');
  stars = loadImage('./images/estrellas_vialactea.jpg');
  ringTexture = loadImage('./images/anillo_saturno.png');
  astronauta = loadModel('./model/imageToStl.com_Astronaut/Astronaut.obj');

  planets = [
    { name: "Mercurio", dist: 120, size: 8, speed: 0.035, texUrl: './images/mercurio.jpg' },
    { name: "Venus",   dist: 170, size: 14, speed: 0.025, texUrl: './images/venus.jpg' },
    { name: "Tierra",   dist: 230, size: 15, speed: 0.018, texUrl: './images/tierra.jpg' },
    { name: "Marte",    dist: 300, size: 10, speed: 0.015, texUrl: './images/marte.jpg' },
    { name: "Jupiter", dist: 450, size: 50, speed: 0.008, texUrl: './images/jupiter.jpg' },
    { name: "Saturno",  dist: 600, size: 40, speed: 0.006, texUrl: './images/saturno.jpg', hasRings: true },
    { name: "Urano",  dist: 720, size: 30, speed: 0.004, texUrl: './images/urano.jpg' },
    { name: "Neptuno", dist: 800, size: 30, speed: 0.003, texUrl: './images/neptuno.jpg' }
  ];

  for (let p of planets) { p.texture = loadImage(p.texUrl); }

//carga del modelo
  handPose = ml5.handPose();
  // USAMOS TU ARCHIVO ESPECÍFICO
  dataset = loadJSON('mi_dataset_manos (3).json'); 
}

function setup() {
  createCanvas(windowWidth, windowHeight, WEBGL);
  
  video = createCapture(VIDEO);
  video.size(640, 480);
  video.hide();
//si detecta la mano, se guarda en la variable hans
  handPose.detectStart(video, (results) => { hands = results; });
}

function draw() {
  background(0);
  
//si el arreglo mano contiene algo es que si lo detecto, se ejecuta el analisis
  if (hands.length > 0) {
    analizarPose(hands[0].keypoints);
  } else {
    currentLabel = "Mano no detectada";
    frenadoSuave();
  }


  orbitControl(); 
  
  // Zoom suave con Lerp
  zoomValue = lerp(zoomValue, targetZoom, 0.05);
  scale(zoomValue); 
  
  // Rotación orbital de la cámara
  cameraAngle += rotationStep;
  rotateY(cameraAngle);  background(0);
  //vamos a simular el cielo con sus estrellas
  push();
  texture(stars);
  noStroke();
  sphere(4000);
  pop();
  //luz producida por el sol
  pointLight(255, 255, 255, 0, 0, 0);
  //agregar luz ambiental 
  ambientLight(40);
  //SOL
  push();
  emissiveMaterial(150, 150, 100); // El sol emite luz
  texture(sunTexture);
  noStroke();
  sphere(80);
  pop();

  //dibujar astronauta
  push();
  translate(0, -100, 0); // Posicionar al astronauta cerca del sol
    rotateZ(PI)
  rotateY(angle * 0.5); // Hacer que el astronauta gire lentamente alrededor del sol
  scale(0.5); // Escalar el modelo para que no sea demasiado grande
  normalMaterial()
  model(astronauta);
  pop();

  //dibujar los planetas
  for (let p of planets) {
    drawPlanet(p);
  }
  angle+=0.2




}

function analizarPose(puntosActuales) {
  let minDiff = Infinity;
  let mejorMatch = null;

  // Comparar con cada pose guardada en tu dataset
  // Convertimos el JSON cargado en un array para iterar
  let posesGuardadas = Object.values(dataset);

  for (let saved of posesGuardadas) {
    if (!saved.points) continue;
    
    let totalDiff = 0;
    // Calculamos distancias relativas de los 21 puntos respecto a la muñeca (punto 0)
    // Esto hace que no importe dónde esté la mano, sino su FORMA.
    for (let i = 1; i < puntosActuales.length; i++) {
      let dActual = dist(puntosActuales[0].x, puntosActuales[0].y, puntosActuales[i].x, puntosActuales[i].y);
      let dGuardada = dist(saved.points[0].x, saved.points[0].y, saved.points[i].x, saved.points[i].y);
      totalDiff += abs(dActual - dGuardada);
    }

    let avgDiff = totalDiff / 20;
    if (avgDiff < minDiff) {
      minDiff = avgDiff;
      mejorMatch = saved.label;
    }
  }

  // Si la diferencia es pequeña, ejecutamos la acción
  if (minDiff < threshold) {
    currentLabel = mejorMatch;
    ejecutarAccion(currentLabel);
  } else {
    currentLabel = "Pose no reconocida";
    frenadoSuave();
  }
}
function ejecutarAccion(label) {
  let l = label.toLowerCase().trim();

  // Si el gesto es el mismo que el frame anterior, aumentamos la intensidad
  if (l === ultimoGesto && l !== "nada") {
    intensidad = min(intensidad + 0.01, maxIntensidad);
  } else {
    // Si el gesto cambió o es "nada", reseteamos la intensidad
    intensidad = 1.0;
  }
  
  ultimoGesto = l;

  //dependiendo del gesto se ejecuta la acción
  if (l === "izquierda") {
    // Velocidad base de -0.01 que crece con la intensidad
    rotationStep = lerp(rotationStep, -0.01 * intensidad, 0.1);
  } 
  else if (l === "derecha") {
    rotationStep = lerp(rotationStep, 0.01 * intensidad, 0.1);
  } 
  else if (l === "zoom") {
    // El zoom se acerca gradualmente más rápido
    targetZoom = min(targetZoom + (0.01 * intensidad), 4.0); 
  } 
  else if (l === "deszoom") {
    // El zoom se aleja gradualmente más rápido
    targetZoom = max(targetZoom - (0.01 * intensidad), 0.3);
  }
  else if (l === "nada") {
    frenadoSuave();
  }
}

function frenadoSuave() {
  rotationStep = lerp(rotationStep, 0, 0.05);
  intensidad = 1.0; // Resetear intensidad al frenar
}





function drawPlanet(p) {
  push();
  noFill(); stroke(80);
  rotateX(HALF_PI);
  ellipse(0, 0, p.dist * 2);
  rotateX(-HALF_PI);
  noStroke();

  rotateY(angle * p.speed);
  translate(p.dist, 0, 0);
  rotateY(angle * 0.5);

  if (p.texture) {
    texture(p.texture);
    if (p.hasRings) drawSaturnRings(p.size);
  } else fill(150);
  
  specularMaterial(50);
  sphere(p.size);
  pop();
}

function drawSaturnRings(ps) {
  push();
  rotateX(HALF_PI + 0.3);
  noStroke();
  texture(ringTexture);
  torus(ps * 1.8, 2);
  pop();
}
