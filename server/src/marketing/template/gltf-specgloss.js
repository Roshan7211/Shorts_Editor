/*
 * KHR_materials_pbrSpecularGlossiness for three's GLTFLoader, which dropped
 * it: many Sketchfab models still use it, and without it they load grey.
 * The diffuse colour and texture become the material's colour and map; the
 * glossiness becomes roughness. Enough for animals; not a full port.
 */
import * as THREE from 'three';

export class SpecularGlossiness {
  constructor(parser) {
    this.parser = parser;
    this.name = 'KHR_materials_pbrSpecularGlossiness';
  }

  extendMaterialParams(materialIndex, params) {
    const ext = this.parser.json.materials[materialIndex].extensions?.[this.name];
    if (!ext) return Promise.resolve();
    const pending = [];
    if (Array.isArray(ext.diffuseFactor)) {
      params.color = new THREE.Color().setRGB(ext.diffuseFactor[0], ext.diffuseFactor[1], ext.diffuseFactor[2], THREE.LinearSRGBColorSpace);
      params.opacity = ext.diffuseFactor[3];
    }
    if (ext.diffuseTexture !== undefined) pending.push(this.parser.assignTexture(params, 'map', ext.diffuseTexture, THREE.SRGBColorSpace));
    params.metalness = 0;
    params.roughness = 1 - 0.7 * (ext.glossinessFactor ?? 0.5);
    return Promise.all(pending);
  }
}
