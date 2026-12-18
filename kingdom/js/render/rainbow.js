/* A rainbow after the rain: when a shower or storm clears by day, a faint bow stands over the land for
   a while, opposite the sun, then fades. One ring of 48 segments and a tiny shader: free on a Chromebook. */
import * as THREE from "three";

export class Rainbow {
  constructor(scene) {
    const geo = new THREE.RingGeometry(0.86, 1, 48, 1, 0, Math.PI);
    this.u = { uA: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: "varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float uA; varying vec2 vP;
        vec3 hue(float h){ return clamp(abs(mod(h*6.0+vec3(0.0,4.0,2.0),6.0)-3.0)-1.0, 0.0, 1.0); }
        void main(){
          float r = length(vP), t = clamp((r - 0.86) / 0.14, 0.0, 1.0);
          float a = sin(t * 3.14159) * smoothstep(0.0, 0.35, vP.y) * uA;
          gl_FragColor = vec4(hue(0.78 - t * 0.78) * a, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.life = 0; this.wasWet = false;
  }
  /* wt: weather type; day: 0..1 daylight; cam: the map camera; target: what it looks at; dist: zoom */
  update(dt, wt, day, camera, target, dist, sunDir) {
    const wet = wt === "rain" || wt === "storm";
    if (this.wasWet && !wet && wt === "clear" && day > 0.6) this.life = 50; // seconds of rainbow
    this.wasWet = wet;
    if (wet) this.life = Math.min(this.life, 2);
    this.life = Math.max(0, this.life - dt);
    const a = Math.min(1, this.life / 6, (50 - this.life) / 4) * 0.34 * day;
    this.u.uA.value = a;
    this.mesh.visible = a > 0.005;
    if (!this.mesh.visible) return;
    // stand it ahead of the view, on the side away from the sun, facing the camera
    const fwd = new THREE.Vector3(); camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    const away = new THREE.Vector3(-sunDir.x, 0, -sunDir.z).normalize();
    fwd.lerp(away, 0.35).normalize();
    const R = Math.max(3.5, dist * 0.27);
    this.mesh.position.set(target.x + fwd.x * dist * 0.3, -R * 0.05, target.z + fwd.z * dist * 0.3);
    this.mesh.quaternion.copy(camera.quaternion);
    this.mesh.scale.setScalar(R);
  }
}
