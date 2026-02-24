import { Component, ElementRef, ViewChild, AfterViewInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

interface PcPart {
  id: string;
  name: string;
}

@Component({
  selector: 'app-pc-builder',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './pc-builder.component.html',
  styleUrls: ['./pc-builder.component.scss'],
})
export class PcBuilderComponent implements AfterViewInit {
  @ViewChild('canvasContainer', { static: true }) canvasContainer!: ElementRef<HTMLDivElement>;

  // Dein Inventar (kannst du beliebig erweitern)
  inventory = {
    gpus: [
      { id: 'gpu_1', name: 'NVIDIA RTX 4090' },
      { id: 'gpu_2', name: 'AMD Radeon RX 7900 XTX' },
    ],
    motherboards: [
      { id: 'mb_1', name: 'ASUS ROG Crosshair X670E' },
      { id: 'mb_2', name: 'MSI MAG B650 Tomahawk' },
    ],
    rams: [
      { id: 'ram_1', name: '32GB Corsair Vengeance DDR5' },
      { id: 'ram_2', name: '64GB G.Skill Trident Z5' },
    ],
    cpus: [
      { id: 'cpu_1', name: 'Intel Core i9-14900K' },
      { id: 'cpu_2', name: 'AMD Ryzen 7 7800X3D' },
    ],
  };

  selectedPartId: string | null = null;
  activeCategory: string | null = null;
  availableParts: PcPart[] = [];
  menuPosition = { x: 0, y: 0 };

  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private renderer!: THREE.WebGLRenderer;
  private controls!: OrbitControls;
  private raycaster = new THREE.Raycaster();
  private mouse = new THREE.Vector2();

  ngAfterViewInit() {
    this.initThreeJs();
    this.loadRealPCModel();
    this.animate();
  }

  private initThreeJs() {
    const container = this.canvasContainer.nativeElement;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#282727ff');
    this.camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      100,
    );
    this.camera.position.set(0, 0, 30);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(this.renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
    this.scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 2);
    dirLight.position.set(10, 20, 10);
    this.scene.add(dirLight);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
  }

  private loadRealPCModel() {
    const loader = new GLTFLoader();

    loader.load('/assets/pc-model.glb', (gltf) => {
      const pcModel = gltf.scene;

      // Das Modell zentrieren

      const box = new THREE.Box3().setFromObject(pcModel);
      const center = box.getCenter(new THREE.Vector3());

      // 2. Wir schieben das Modell exakt in die Mitte (0,0,0)
      pcModel.position.x = -center.x;
      pcModel.position.y = -center.y;
      pcModel.position.z = -center.z;

      pcModel.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          const partName = mesh.name.toLowerCase();

          // --- LOGIK FÜR DAS ANKLICKEN ---
          // Wir suchen nach bestimmten Textbausteinen im Namen deiner Meshes

          // 1. GRAFIKKARTE (alles was RTX im Namen hat)
          if (partName.includes('rtx') || partName.includes('gpu')) {
            mesh.userData = { id: 'gpu', name: 'Grafikkarte (GPU)', parts: this.inventory.gpus };
          }

          // 2. MAINBOARD (alles was BaseBoard oder BoardPlate heißt)
          else if (partName.includes('baseboard') || partName.includes('boardplate')) {
            mesh.userData = {
              id: 'motherboard',
              name: 'Mainboard',
              parts: this.inventory.motherboards,
            };
          }

          // 3. ARBEITSSPEICHER (alles was Ram im Namen hat)
          else if (partName.includes('ram')) {
            mesh.userData = {
              id: 'ram',
              name: 'Arbeitsspeicher (RAM)',
              parts: this.inventory.rams,
            };
          }

          // 4. PROZESSOR (alles was CPU_Base oder CPULid heißt)
          else if (partName.includes('cpu_base') || partName.includes('cpulid')) {
            mesh.userData = { id: 'cpu', name: 'Prozessor (CPU)', parts: this.inventory.cpus };
          }

          // Optional: Du kannst die Glasscheiben transparent machen, falls sie im Modell undurchsichtig sind
          if (partName.includes('glass')) {
            const material = mesh.material as THREE.MeshStandardMaterial;
            if (material) {
              material.transparent = true;
              material.opacity = 0.2; // 20% sichtbar
            }
          }
        }
      });

      this.scene.add(pcModel);
    });
  }

  onCanvasClick(event: MouseEvent) {
    const container = this.canvasContainer.nativeElement;
    const rect = container.getBoundingClientRect();

    this.mouse.x = ((event.clientX - rect.left) / container.clientWidth) * 2 - 1;
    this.mouse.y = -((event.clientY - rect.top) / container.clientHeight) * 2 + 1;

    this.raycaster.setFromCamera(this.mouse, this.camera);

    // true = durchsucht auch alle Kind-Objekte im Modell
    const intersects = this.raycaster.intersectObjects(this.scene.children, true);

    if (intersects.length > 0) {
      const clickedObject = intersects.find(
        (intersect) => intersect.object.userData && intersect.object.userData['id'],
      )?.object;

      if (clickedObject) {
        this.activeCategory = clickedObject.userData['name'];
        this.availableParts = clickedObject.userData['parts'];
        this.menuPosition = { x: event.clientX, y: event.clientY };
        return;
      }
    }

    this.closeMenu();
  }

  closeMenu() {
    this.activeCategory = null;
  }

  private animate = () => {
    requestAnimationFrame(this.animate);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  @HostListener('window:resize')
  onWindowResize() {
    const container = this.canvasContainer.nativeElement;
    this.camera.aspect = container.clientWidth / container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(container.clientWidth, container.clientHeight);
  }
  @HostListener('window:keydown', ['$event'])
  logCameraPosition(event: KeyboardEvent) {
    // Wenn die Taste 'c' oder 'C' gedrückt wird
    if (event.key === 'c' || event.key === 'C') {
      console.log('--- Aktuelle Kamera-Daten ---');
      console.log('Position (camera.position):', {
        x: this.camera.position.x,
        y: this.camera.position.y,
        z: this.camera.position.z,
      });

      // Wenn du OrbitControls nutzt, ist auch das "Ziel" wichtig (wohin die Kamera schaut)
      console.log('Blickrichtung (controls.target):', {
        x: this.controls.target.x,
        y: this.controls.target.y,
        z: this.controls.target.z,
      });
    }
  }
}
