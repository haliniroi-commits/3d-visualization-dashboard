// ====================================================================
// 1. GLOBAL CONFIGURATION & VARIABLES
// ====================================================================
const SPREADSHEET_ID = '1ymyuMDK6u2nCP9kKjqGEPCK7ovVAe5S_vtnkO9uHkkA'; 
const GOOGLE_CLIENT_ID = '1034206235719-os00u26ans5aur0hqlb35aomred68s1m.apps.googleusercontent.com';

let rawObjectsData = [];
let camera, scene, renderer, controls;
const objects = [];
const targets = { table: [], sphere: [], helix: [], grid: [] };

// ====================================================================
// 2. GOOGLE AUTHENTICATION INITIALIZATION
// ====================================================================
window.initGoogleAuth = function() {
    google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: handleCredentialResponse
    });
    
    google.accounts.id.renderButton(
        document.getElementById("googleBtn"),
        { theme: "filled_blue", size: "large" }
    );
};

window.onload = function() {
    window.initGoogleAuth();
};

function handleCredentialResponse(response) {
    // Hide the login overlay once authenticated successfully
    document.getElementById('login-overlay').style.display = 'none';
    // Display the layout control menu system
    document.getElementById('menu').style.display = 'block';
    
    // Fetch data using our bulletproof extraction method
    fetchSheetData();
}

// ====================================================================
// 3. FETCH DATA FROM GOOGLE SHEETS (BULLETPROOF FALLBACK)
// ====================================================================
async function fetchSheetData() {
    // Targets your spreadsheet's active data table cleanly using its open web view endpoint
    const url = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:json`;
    
    console.log("LOG - Connecting to Spreadsheet ID:", SPREADSHEET_ID);
    
    try {
        const res = await fetch(url);
        const text = await res.text();
        
        // Strip out Google's secure cross-site script protective wrapper to parse pure JSON
        const jsonString = text.substring(text.indexOf('{'), text.lastIndexOf('}') + 1);
        const data = JSON.parse(jsonString);
        
        console.log("RAW DATA RECEIVED FROM GOOGLE:", data);

        if (!data.table || !data.table.rows || data.table.rows.length === 0) {
            alert("No data found in your Google Sheet! Check your range mapping values.");
            return;
        }

        // Parse row cells cleanly into our required JavaScript data structures
        rawObjectsData = data.table.rows.map((row, index) => {
            const getCellVal = (colIdx) => (row.c[colIdx] ? row.c[colIdx].v : '');
            
            // Clean up currency symbols and comma strings from Net Worth fields
            let netWorthStr = getCellVal(5) ? String(getCellVal(5)).replace(/[\$,]/g, '') : "0";
            let netWorthVal = parseFloat(netWorthStr) || 0;

            return {
                id: index + 1,
                name: String(getCellVal(0)) || 'Unknown Name',
                photo: String(getCellVal(1)) || 'https://via.placeholder.com/55',
                age: getCellVal(2) || 'N/A',
                country: String(getCellVal(3)) || 'N/A',
                interest: String(getCellVal(4)) || 'N/A',
                netWorth: netWorthVal
            };
        });
        
        console.log("PARSED OBJECT DATASET:", rawObjectsData);

        // Start Three.js initialization sequence once data is fully mapped
        initEngine();
        generateLayoutTransforms();
        animateEngine();
        
    } catch (err) {
        console.error("Error fetching data source from Google Sheets:", err);
        alert("API Fetch error! Verify your Spreadsheet ID and shared access permission lists.");
    }
}

// ====================================================================
// 4. THREE.JS ENGINE CORE SETUP & TILE DESIGN
// ====================================================================
function initEngine() {
    camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 1, 10000);
    camera.position.z = 3000;

    scene = new THREE.Scene();

    rawObjectsData.forEach((data) => {
        const element = document.createElement('div');
        element.className = 'element-tile';
        
        // Color backgrounds matching exact Net Worth parameters
        if (data.netWorth < 100000) {
            element.style.backgroundColor = 'rgba(239, 48, 34, 0.75)';  // Red
            element.style.borderColor = 'rgba(239, 48, 34, 0.9)';
        } else if (data.netWorth >= 100000 && data.netWorth <= 200000) {
            element.style.backgroundColor = 'rgba(243, 156, 18, 0.75)'; // Orange
            element.style.borderColor = 'rgba(243, 156, 18, 0.9)';
        } else {
            element.style.backgroundColor = 'rgba(58, 164, 72, 0.75)';  // Green
            element.style.borderColor = 'rgba(58, 164, 72, 0.9)';
        }

        element.innerHTML = `
            <div class="name">${data.name}</div>
            <img src="${data.photo}" alt="profile" onerror="this.src='https://via.placeholder.com/55'">
            <div class="details">${data.interest} (${data.country})</div>
            <div class="worth">$${Math.floor(data.netWorth).toLocaleString()}</div>
        `;

        const objectCSS = new THREE.CSS3DObject(element);
        
        objectCSS.position.x = Math.random() * 4000 - 2000;
        objectCSS.position.y = Math.random() * 4000 - 2000;
        objectCSS.position.z = Math.random() * 4000 - 2000;
        
        scene.add(objectCSS);
        objects.push(objectCSS);
    });

    renderer = new THREE.CSS3DRenderer();
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.getElementById('container').appendChild(renderer.domElement);

    controls = new THREE.TrackballControls(camera, renderer.domElement);
    controls.minDistance = 500;
    controls.maxDistance = 6000;
    controls.addEventListener('change', renderEngine);

    setupButtonModifiers();
}

// ====================================================================
// 5. MATHEMATICAL SHAPE COORDINATES MATH
// ====================================================================
function generateLayoutTransforms() {
    const total = objects.length;

    // --- Format A: TABLE VIEW (20 columns x 10 rows structure) ---
    const tableCols = 20;
    for (let i = 0; i < total; i++) {
        const col = i % tableCols;
        const row = Math.floor(i / tableCols);
        const obj = new THREE.Object3D();
        
        obj.position.x = (col * 175) - 1650;
        obj.position.y = -(row * 215) + 900;
        obj.position.z = 0;
        targets.table.push(obj);
    }

    // --- Format B: SPHERE VIEW ---
    const sphereVector = new THREE.Vector3();
    for (let i = 0; i < total; i++) {
        const phi = Math.acos(-1 + (2 * i) / total);
        const theta = Math.sqrt(total * Math.PI) * phi;
        const obj = new THREE.Object3D();
        
        obj.position.setFromSphericalCoords(850, phi, theta);
        sphereVector.copy(obj.position).multiplyScalar(2);
        obj.lookAt(sphereVector);
        targets.sphere.push(obj);
    }

    // --- Format C: DOUBLE HELIX VIEW ---
    const helixVector = new THREE.Vector3();
    for (let i = 0; i < total; i++) {
        const strandAngleOffset = (i % 2 === 0) ? 0 : Math.PI; 
        const theta = (i * 0.2) + strandAngleOffset; 
        const heightY = -(i * 14) + 600; 

        const obj = new THREE.Object3D();
        obj.position.setFromCylindricalCoords(900, theta, heightY);
        
        helixVector.set(obj.position.x * 2, obj.position.y, obj.position.z * 2);
        obj.lookAt(helixVector);
        targets.helix.push(obj);
    }

    // --- Format D: GRID VIEW (5 x 4 x 10 layout sizing pattern) ---
    const gridX = 5, gridY = 4, gridZ = 10;
    for (let i = 0; i < total; i++) {
        const x = i % gridX;
        const y = Math.floor((i / gridX) % gridY);
        const z = Math.floor(i / (gridX * gridY));

        const obj = new THREE.Object3D();
        obj.position.x = (x * 360) - 720;
        obj.position.y = -(y * 360) + 540;
        obj.position.z = -(z * 500) + 1000;
        targets.grid.push(obj);
    }

    transformMatrix(targets.table);
}

// ====================================================================
// 6. POSITION TRANSITION INTERPOLATION RENDERING CONTROL
// ====================================================================
function transformMatrix(targetType) {
    objects.forEach((obj, idx) => {
        const structuralCoordinates = targetType[idx];
        if (structuralCoordinates) {
            obj.position.copy(structuralCoordinates.position);
            obj.rotation.copy(structuralCoordinates.rotation);
        }
    });
    renderEngine();
}

function setupButtonModifiers() {
    document.getElementById('table').addEventListener('click', () => transformMatrix(targets.table));
    document.getElementById('sphere').addEventListener('click', () => transformMatrix(targets.sphere));
    document.getElementById('helix').addEventListener('click', () => transformMatrix(targets.helix));
    document.getElementById('grid').addEventListener('click', () => transformMatrix(targets.grid));
    window.addEventListener('resize', onWindowResize);
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderEngine();
}

function animateEngine() {
    requestAnimationFrame(animateEngine);
    controls.update();
}

function renderEngine() {
    renderer.render(scene, camera);
}