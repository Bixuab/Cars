// Marcadores de encargo: columna de luz visible desde lejos + anillo en el suelo.
import * as THREE from 'three';

export class Marker {
  constructor(scene, color) {
    this.group = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 60, 12, 1, true), beamMat);
    beam.position.y = 30;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.25, 4, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2), toneMapped: false }));
    ring.position.y = 0.15;
    this.ring = ring; this.beam = beam;
    this.group.add(beam, ring); this.group.visible = false;
    scene.add(this.group);
  }
  show(p) { this.group.position.set(p.x, 0, p.z); this.group.visible = true; }
  hide() { this.group.visible = false; }
  update(t, loading) {
    const s = 1 + Math.sin(t * 4) * 0.05;
    this.ring.scale.set(s, 1, s);
    this.beam.material.opacity = loading ? 0.6 : 0.3 + Math.sin(t * 3) * 0.05;
  }
}
