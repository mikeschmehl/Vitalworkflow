document.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("hero-canvas");
    if (!canvas) return;

    // SCENE, CAMERA, RENDERER
    const scene = new THREE.Scene();
    // We make the scene transparent so the CSS gradient background shines through
    // scene.background = new THREE.Color(0xf7f8fa); 

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 1000);
    // Move camera closer so the orb appears much larger
    camera.position.z = 18;
    // Shift the orb slightly less to the right so it doesn't clip on different aspect ratios
    camera.position.x = 6;

    const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // LIGHTS
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.2); // darker ambient
    scene.add(ambientLight);

    const pointLight1 = new THREE.PointLight(0xff2d8f, 3, 50); // stronger pink
    pointLight1.position.set(5, 5, 5);
    scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(0x22d3ee, 3, 50); // stronger cyan
    pointLight2.position.set(-5, -5, 5);
    scene.add(pointLight2);

    // Add a core white light to make the metal pop in the dark
    const coreLight = new THREE.PointLight(0xffffff, 1, 20);
    coreLight.position.set(2, 0, 5);
    scene.add(coreLight);

    // --- MATERIALS (Glass / Organic) ---
    // Outer Shell: Premium Iridescent Glass
    const glassMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        metalness: 0.1,
        roughness: 0.05,
        transmission: 0.95, // completely glass-like
        thickness: 2.0,
        ior: 1.5,
        transparent: true,
        opacity: 1.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1
    });

    // Inner Core: Soft glowing pink/magenta
    const coreMaterial = new THREE.MeshStandardMaterial({
        color: 0xff2d8f,
        emissive: 0xff2d8f,
        emissiveIntensity: 0.4,
        roughness: 0.4
    });

    // --- GEOMETRIES ---
    // We use a high-poly Icosahedron and distort its vertices in the render loop to make it look "organic/liquid"
    const outerGeo = new THREE.IcosahedronGeometry(4, 30);
    // Keep a copy of original positions for distortion math
    outerGeo.userData.originalPosition = outerGeo.attributes.position.clone();

    const coreGeo = new THREE.IcosahedronGeometry(2.5, 30);
    coreGeo.userData.originalPosition = coreGeo.attributes.position.clone();

    // --- MESHES ---
    const sphereOuter = new THREE.Mesh(outerGeo, glassMaterial);
    const sphereCore = new THREE.Mesh(coreGeo, coreMaterial);

    // Group them so they move together
    const vitalOrb = new THREE.Group();
    vitalOrb.add(sphereOuter);
    vitalOrb.add(sphereCore);

    scene.add(vitalOrb);

    // PARTICLES (Data points)
    const particleGeo = new THREE.BufferGeometry();
    const particleCount = 400;
    const posArray = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount * 3; i++) {
        posArray[i] = (Math.random() - 0.5) * 40;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));

    const particleMat = new THREE.PointsMaterial({
        size: 0.1,
        color: 0xff2d8f,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending
    });

    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // MOUSE INTERACTION
    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;

    const windowHalfX = window.innerWidth / 2;
    const windowHalfY = window.innerHeight / 2;

    document.addEventListener('mousemove', (event) => {
        mouseX = (event.clientX - windowHalfX);
        mouseY = (event.clientY - windowHalfY);
    });

    // RESIZE
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // ANIMATION LOOP
    const clock = new THREE.Clock();

    function animate() {
        requestAnimationFrame(animate);
        const time = clock.getElapsedTime();

        // Increase mouse sensitivity significantly (was 0.001)
        targetX = mouseX * 0.003;
        targetY = mouseY * 0.003;

        // Make the orb react faster and tilt more drastically
        vitalOrb.rotation.y += 0.1 * (targetX - vitalOrb.rotation.y) + 0.002;
        vitalOrb.rotation.x += 0.1 * (targetY - vitalOrb.rotation.x) + 0.002;

        // Gentle floating
        vitalOrb.position.y = Math.sin(time * 0.8) * 0.6;

        // --- ORGANIC DISTORTION (Simplex/Sine Noise on Vertices) ---
        // Animate Outer Glass
        const outerPos = outerGeo.attributes.position;
        const outerOrig = outerGeo.userData.originalPosition;
        for (let i = 0; i < outerPos.count; i++) {
            const ix = outerOrig.getX(i);
            const iy = outerOrig.getY(i);
            const iz = outerOrig.getZ(i);
            // Calculate a wave distance based on position and time
            const dist = 0.15 * Math.sin(ix * 0.5 + time * 1.5) * Math.sin(iy * 0.5 + time * 1.2) * Math.sin(iz * 0.5 + time * 1.0);

            // Push vertex along its normal (which for a sphere is roughly proportional to its position)
            // Normalize the vector
            const len = Math.sqrt(ix * ix + iy * iy + iz * iz);
            outerPos.setXYZ(i, ix + (ix / len) * dist, iy + (iy / len) * dist, iz + (iz / len) * dist);
        }
        outerPos.needsUpdate = true;
        outerGeo.computeVertexNormals(); // crucial for reflections to look smooth

        // Animate Inner Core (faster and spikier)
        const corePos = coreGeo.attributes.position;
        const coreOrig = coreGeo.userData.originalPosition;
        for (let i = 0; i < corePos.count; i++) {
            const ix = coreOrig.getX(i);
            const iy = coreOrig.getY(i);
            const iz = coreOrig.getZ(i);
            const dist = 0.2 * Math.sin(ix * 1.5 + time * 2.5) * Math.cos(iy * 1.2 + time * 2.0);

            const len = Math.sqrt(ix * ix + iy * iy + iz * iz);
            corePos.setXYZ(i, ix + (ix / len) * dist, iy + (iy / len) * dist, iz + (iz / len) * dist);
        }
        corePos.needsUpdate = true;
        coreGeo.computeVertexNormals();

        // Particles parallax (much stronger reaction)
        particles.rotation.y = time * 0.05 - targetX * 0.5;
        particles.rotation.x = -targetY * 0.5;

        renderer.render(scene, camera);
    }

    animate();
});
