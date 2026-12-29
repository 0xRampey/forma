// The same ordered collection drives the gallery, filters and live recipe viewer.
// View parameters are zoom, camera elevation in radians and vertical focus.
export const studies={
  solar:['Sun','Follow a plume as it lifts from the surface, twists and falls back into the star. Drag to orbit.','Space',[1.52,.21,3.32]],
  arc:['Arc bloom','Sparks leave a branching discharge, cool from white to amber and fall. Drag to see their paths in depth.','Energy',[1.36,.13,3]],
  saturn:['Saturn','Orbit through the rings’ plane to see the shadow on the cloud tops and the shadow across the rings.','Space',[1.5,.31,3]],
  gaia:['Aurelia','Gold veins pulse across a living ocean. The same field shapes its surface and colors its depths.','Fields',[1.57,.21,3]],
  jupiter:['Jupiter','Follow the Great Red Spot as it turns through bands of turbulent cloud.','Space',[1.56,.15,3]],
  caldera:['Caldera','Molten rock arcs over the crater. Hot ash rises and cools as lava flows down the ridges.','Energy',[1.1,.19,3.55]],
  silk:['Living Silk','One continuous ribbon folds through a trefoil knot. Drag to look through its loops.','Fields',[1.69,.31,3]],
  earth:['Earth','Orbit toward the night side to see city lights and flashes in the clouds.','Space',[1.58,.22,3]],
  orrery:['Orrery','Three worlds travel at different speeds. Their trails trace the same orbit equations that move them.','Space',[1.09,.48,3]],
  bloom:['Pulse','A wave of light travels across the folds of a cellular membrane. Drag to orbit.','Fields',[1.57,.21,3]],
  fountain:['Gold rain','Sparks rise in a cone, slow under drag and gravity, then cool as they fall.','Energy',[1.32,.17,2]],
  tidal:['Tidal Capture','Gravity stretches the Sun and pulls hot gas into a black hole’s disk.','Space',[1.8,.45,3]],
} as const
