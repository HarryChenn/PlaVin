import * as THREE from 'three';
/**
 * 透明塑料：底下的东西照样看得清，只有反光是实的。
 * 画面是按显示亮度叠的，反光照线性的数加上去才和真的差不多；反光有多强，底下就少透过来多少，亮房间里也不会一片白。
 */
export function clear(opacity: number, more: THREE.MeshPhysicalMaterialParameters = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#eef4f5', roughness: 0.05, transparent: true, opacity, depthWrite: false, specularIntensity: 1, ...more }); m.premultipliedAlpha = true;
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <premultiplied_alpha_fragment>', '').replace('#include <dithering_fragment>', `#include <dithering_fragment>
    { vec3 dif = linearToOutputTexel(vec4(toneMapping(totalDiffuse), 1.)).rgb, sp = toneMapping(totalSpecular); float a = diffuseColor.a, s = clamp(max(sp.r, max(sp.g, sp.b)), 0., 1.); gl_FragColor = vec4(dif * a + sp, a + (1. - a) * s); }`); };
  m.customProgramCacheKey = () => 'clear-plastic'; return m;
}
