import { useEffect, useRef } from 'react';
import * as THREE from 'three';

function createCarModel() {
  const car = new THREE.Group();
  const wheels = [];

  // Aerodynamic car side-profile silhouette via ExtrudeGeometry
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-1.85, 0.25);
  bodyShape.lineTo(1.85, 0.25);
  bodyShape.lineTo(1.88, 0.56);
  bodyShape.lineTo(1.55, 0.72);
  bodyShape.lineTo(0.85, 0.82);
  bodyShape.lineTo(0.28, 1.26);
  bodyShape.lineTo(-0.78, 1.26);
  bodyShape.lineTo(-1.42, 0.82);
  bodyShape.lineTo(-1.82, 0.74);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.48,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  bodyGeo.translate(0, 0, -0.74);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xff4d00,
    metalness: 0.55,
    roughness: 0.22,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  car.add(bodyMesh);

  // Dark tinted cabin glass wrap
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.26, 0.82);
  cabinShape.lineTo(0.72, 0.82);
  cabinShape.lineTo(0.24, 1.2);
  cabinShape.lineTo(-0.72, 1.2);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 1.32,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  cabinGeo.translate(0, 0, -0.66);

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.85,
    roughness: 0.12,
  });
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  car.add(cabinMesh);

  // White racing stripe along roof/hood
  const stripeGeo = new THREE.BoxGeometry(2.3, 0.03, 0.28);
  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
    metalness: 0.2,
  });
  const hoodStripe = new THREE.Mesh(stripeGeo, whiteMat);
  hoodStripe.position.set(0.38, 0.84, 0);
  car.add(hoodStripe);

  // Rear spoiler
  const spoilerMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, metalness: 0.6, roughness: 0.3 });
  const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 1.44), spoilerMat);
  spoilerWing.position.set(-1.68, 0.94, 0);
  car.add(spoilerWing);

  // Glowing LED Headlights (front +X)
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.5,
  });
  [-0.5, 0.5].forEach((zPos) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.28), headlightMat);
    hl.position.set(1.88, 0.58, zPos);
    car.add(hl);
  });

  // Glowing Red Taillight strip (rear -X)
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xff2200,
    emissive: 0xff2200,
    emissiveIntensity: 1.4,
  });
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 1.36), taillightMat);
  tailBar.position.set(-1.85, 0.62, 0);
  car.add(tailBar);

  // Wheels
  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 28);
  tireGeo.rotateX(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });

  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.28, 16);
  rimGeo.rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, metalness: 0.85, roughness: 0.2 });

  const hubGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.3, 12);
  hubGeo.rotateX(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({ color: 0xff4d00, metalness: 0.5, roughness: 0.3 });

  const wheelPositions = [
    [1.15, 0.36, 0.76],
    [1.15, 0.36, -0.76],
    [-1.12, 0.36, 0.76],
    [-1.12, 0.36, -0.76],
  ];

  wheelPositions.forEach(([x, y, z]) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(x, y, z);
    wheelGroup.add(new THREE.Mesh(tireGeo, tireMat));
    wheelGroup.add(new THREE.Mesh(rimGeo, rimMat));
    wheelGroup.add(new THREE.Mesh(hubGeo, hubMat));
    car.add(wheelGroup);
    wheels.push(wheelGroup);
  });

  return { group: car, wheels };
}

function createBikeModel() {
  const bike = new THREE.Group();
  const wheels = [];

  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xff4d00,
    metalness: 0.5,
    roughness: 0.22,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    metalness: 0.6,
    roughness: 0.35,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xf3f4f6,
    metalness: 0.9,
    roughness: 0.15,
  });

  // Wheels
  const tireGeo = new THREE.TorusGeometry(0.36, 0.1, 14, 32);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const rimGeo = new THREE.TorusGeometry(0.24, 0.03, 10, 28);

  const createWheel = (x) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(x, 0.42, 0);
    wGroup.add(new THREE.Mesh(tireGeo, tireMat));
    wGroup.add(new THREE.Mesh(rimGeo, orangeMat));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 12), chromeMat);
    hub.rotation.x = Math.PI / 2;
    wGroup.add(hub);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.025), chromeMat);
      spoke.rotation.z = (i * Math.PI) / 4;
      wGroup.add(spoke);
    }
    bike.add(wGroup);
    wheels.push(wGroup);
  };

  createWheel(1.05);
  createWheel(-1.02);

  // Engine & Frame chassis
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.46, 0.34), darkMat);
  engine.position.set(0.02, 0.64, 0);
  bike.add(engine);

  const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 10), darkMat);
  downTube.rotation.z = -0.65;
  downTube.position.set(0.46, 0.86, 0);
  bike.add(downTube);

  // Sculpted orange fuel tank
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), orangeMat);
  tank.scale.set(1.35, 0.72, 0.78);
  tank.position.set(0.24, 1.12, 0);
  tank.rotation.z = -0.15;
  bike.add(tank);

  // Rider seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.14, 0.34), darkMat);
  seat.position.set(-0.42, 1.0, 0);
  seat.rotation.z = 0.12;
  bike.add(seat);

  // Sporty orange tail cowl
  const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.28), orangeMat);
  tailCowl.position.set(-0.92, 1.06, 0);
  tailCowl.rotation.z = 0.25;
  bike.add(tailCowl);

  // Front forks
  [-0.12, 0.12].forEach((zPos) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.98, 10), chromeMat);
    fork.position.set(0.82, 0.86, zPos);
    fork.rotation.z = 0.42;
    bike.add(fork);
  });

  // Handlebars
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.68, 10), darkMat);
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0.58, 1.3, 0);
  bike.add(bar);

  // Front fairing & glowing LED headlight
  const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.3, 0.3), orangeMat);
  fairing.position.set(0.84, 1.12, 0);
  fairing.rotation.z = -0.25;
  bike.add(fairing);

  const headlamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.6 })
  );
  headlamp.position.set(0.98, 1.12, 0);
  bike.add(headlamp);

  // Chrome exhaust pipe
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.95, 12), chromeMat);
  exhaust.rotation.z = Math.PI / 2 - 0.14;
  exhaust.position.set(-0.66, 0.46, 0.24);
  bike.add(exhaust);

  return { group: bike, wheels };
}

export default function HeroThreeCanvas({ activeSlide = 0 }) {
  const mountRef = useRef(null);
  const slideRef = useRef(activeSlide);

  useEffect(() => {
    slideRef.current = activeSlide;
  }, [activeSlide]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return undefined;
    }

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 340;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 1.55, 8.6);
    camera.lookAt(0, 0.55, 0);

    // Studio Lighting
    scene.add(new THREE.AmbientLight(0xffffff, 1.0));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(5, 7, 6);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xff4d00, 3.2, 20);
    rimLight.position.set(-4, 3, -3);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(0xffb18b, 1.8, 20);
    fillLight.position.set(4, 1, 4);
    scene.add(fillLight);

    const stage = new THREE.Group();
    scene.add(stage);

    // Helper for individual vehicle glowing floor pads
    const createPad = (radius) => {
      const pad = new THREE.Group();
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(radius, radius + 0.12, 0.09, 48),
        new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.7, roughness: 0.35 })
      );
      disc.position.y = -0.05;
      pad.add(disc);

      const ringGeo = new THREE.TorusGeometry(radius + 0.02, 0.038, 16, 64);
      ringGeo.rotateX(Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshStandardMaterial({
          color: 0xff5a1f,
          emissive: 0xff4d00,
          emissiveIntensity: 1.1,
        })
      );
      ring.position.y = 0.01;
      pad.add(ring);
      return pad;
    };

    // 3D Car & 3D Bike models each with their own pad
    const { group: carGroup, wheels: carWheels } = createCarModel();
    carGroup.add(createPad(2.15));
    carGroup.rotation.y = 0.22;

    const { group: bikeGroup, wheels: bikeWheels } = createBikeModel();
    bikeGroup.add(createPad(1.55));
    bikeGroup.rotation.y = -0.22;

    stage.add(carGroup);
    stage.add(bikeGroup);

    // Floating showroom particles
    const pCount = 90;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const ang = (i / pCount) * Math.PI * 2;
      const rad = 2.8 + (i % 5) * 0.45;
      pPos[i * 3] = Math.cos(ang) * rad;
      pPos[i * 3 + 1] = ((i % 9) - 2) * 0.32;
      pPos[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({ color: 0xff8547, size: 0.06, transparent: true, opacity: 0.75 });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // Interactive drag / hover rotation
    let dragOffset = 0;
    let isDragging = false;
    let lastX = 0;
    let hoverX = 0;

    const onPointerDown = (e) => {
      isDragging = true;
      lastX = e.clientX;
    };
    const onPointerUp = () => {
      isDragging = false;
    };
    const onPointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      if (rect.width) {
        hoverX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.45;
      }
      if (isDragging) {
        dragOffset += (e.clientX - lastX) * 0.01;
        lastX = e.clientX;
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 340;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId;
    const clock = new THREE.Clock();

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const s = slideRef.current;

      // Spin car & bike wheels smoothly
      carWheels.forEach((w) => {
        w.rotation.z -= 0.05;
      });
      bikeWheels.forEach((w) => {
        w.rotation.z -= 0.06;
      });

      // Target positions & scales per slide (clean horizontal separation on Slide 1)
      let targetCarX = -1.95;
      let targetCarZ = 0;
      let targetCarScale = 0.66;
      let targetBikeX = 1.95;
      let targetBikeZ = 0;
      let targetBikeScale = 0.76;
      let targetCamZ = 8.8;

      if (s === 1) {
        // Slide 2: Cars only centered
        targetCarX = 0;
        targetCarZ = 0;
        targetCarScale = 1.12;
        targetBikeScale = 0.001;
        targetCamZ = 7.2;
      } else if (s === 2) {
        // Slide 3: Bikes only centered
        targetCarScale = 0.001;
        targetBikeX = 0;
        targetBikeZ = 0;
        targetBikeScale = 1.24;
        targetCamZ = 7.2;
      }

      camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetCamZ, 0.07);

      carGroup.position.x = THREE.MathUtils.lerp(carGroup.position.x, targetCarX, 0.08);
      carGroup.position.z = THREE.MathUtils.lerp(carGroup.position.z, targetCarZ, 0.08);
      carGroup.scale.setScalar(THREE.MathUtils.lerp(carGroup.scale.x, targetCarScale, 0.08));
      carGroup.visible = carGroup.scale.x > 0.03;

      bikeGroup.position.x = THREE.MathUtils.lerp(bikeGroup.position.x, targetBikeX, 0.08);
      bikeGroup.position.z = THREE.MathUtils.lerp(bikeGroup.position.z, targetBikeZ, 0.08);
      bikeGroup.scale.setScalar(THREE.MathUtils.lerp(bikeGroup.scale.x, targetBikeScale, 0.08));
      bikeGroup.visible = bikeGroup.scale.x > 0.03;

      // Gentle horizontal yaw + interactive drag/hover (keeps Car & Bike side-by-side)
      const gentleOsc = s === 0 ? Math.sin(t * 0.45) * 0.14 : Math.sin(t * 0.5) * 0.32;
      stage.rotation.y = gentleOsc + dragOffset + hoverX;
      particles.rotation.y = t * 0.15;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="ud-hero-three-stage"
      title="Drag to rotate 3D models"
      aria-label="Interactive 3D Car and Bike showcase"
    />
  );
}
