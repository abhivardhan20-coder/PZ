# PROJECT Z — SILENT CIVILIZATION
## MASTER VISUAL IDENTITY LOCK — V1.0

Reference ID: **PZ-VIS-001 — Silent Civilization — Master Visual Canon**

Reference image: `PZ-VIS-001-Silent-Civilization.png` (same directory; original image upload pending). The image is an art target, not an actual runtime capture.

### 1. Authoritative visual reference

Treat the attached reference image as the definitive visual direction for Project Z.

The official visual aesthetic is **Silent Civilization: Grounded Atmospheric Naturalism**.

Every environment, building, character, vehicle, prop, material, lighting system, weather condition and gameplay presentation must belong to the same coherent visual universe.

Use the reference image to establish the lighting, material fidelity, atmospheric depth, color palette, environmental density, architectural character, realism and emotional tone.

Do not reinterpret the game as stylized, cartoonish, excessively cinematic, low-poly or generically post-apocalyptic.

### 2. Core visual philosophy

The world must communicate:

- Civilization has disappeared, but its infrastructure remains.
- Nature is beautiful, indifferent and quietly reclaiming its surroundings.
- Ordinary human spaces feel familiar yet unsettling when abandoned.
- The player is a small, vulnerable presence within an enormous believable world.
- Environmental beauty and psychological tension coexist naturally.
- Realism emerges from physical consistency rather than excessive graphical effects.

The player should feel that they have lost a world worth living in.

### 3. Artistic influences

Combine the following qualities without directly copying any existing game's identity:

- **The Last of Us Part II:** material realism, architectural detail and environmental storytelling.
- **Red Dead Redemption 2:** natural lighting, vegetation, atmospheric depth and environmental beauty.
- **Death Stranding:** isolation, monumental landscapes, restrained colors and environmental scale.
- **Alan Wake 2:** psychological tension, realistic reflections, deep shadows and controlled contrast.
- **Uncharted 4:** spatial readability, environmental composition and architectural clarity.

The final result must remain recognizably Project Z.

### 4. Official color palette

Use naturally occurring, restrained and physically believable colors.

- Muted sage green.
- Deep forest green.
- Weathered olive.
- Warm ivory concrete.
- Natural stone gray.
- Slate blue.
- Charcoal asphalt.
- Muted terracotta and aged brick.
- Natural oak and walnut.
- Soft amber sunlight.
- Cool atmospheric blue-gray.

Maintain moderate saturation, neutral material colors, warm directional sunlight and naturally cooler shadows.

Avoid artificial orange-and-teal grading, crushed blacks, oversaturated vegetation and excessively washed-out environments.

### 5. Lighting and atmosphere

Reproduce the atmospheric quality of the attached reference using scalable real-time rendering techniques.

Implement:

- Physically coherent directional sunlight.
- Soft, readable environmental shadows.
- Believable indirect illumination.
- Contact shadows and ambient occlusion.
- Natural sky illumination.
- Layered distance-based atmospheric scattering.
- Subtle mountain mist and valley fog.
- Realistic cloud coverage.
- Controlled HDR exposure and filmic tone mapping.
- Physically plausible wet-surface reflections.
- Natural transitions between illuminated and shaded surfaces.

The reference image represents the benchmark for late-afternoon, partly cloudy, post-rain conditions.

Other times of day and weather states must preserve the same artistic identity without forcing identical lighting.

Do not bake permanent sunset lighting, shadows, fog or wetness into reusable asset textures.

### 6. Physical environment and architecture

All architecture must exhibit believable human-scale construction, realistic dimensions and functional circulation.

Prioritize:

- Contemporary mountain-city architecture.
- Natural stone retaining walls.
- Concrete, brick, timber, metal and glass construction.
- Recessed entrances and realistic window assemblies.
- Functional balconies, railings, staircases and drainage.
- Continuous sidewalks and accessible pedestrian routes.
- Realistically engineered roads and utility infrastructure.
- Fully integrated interiors wherever required by gameplay.
- Natural transitions between urban development and forested terrain.

Never sacrifice blueprint accuracy, physical functionality or accessibility to reproduce the composition of the reference image.

### 7. Material and surface standards

Use physically based rendering throughout.

Every material must have appropriate:

- Base color.
- Roughness.
- Metalness.
- Normal detail.
- Ambient occlusion where useful.
- Transmission or transparency where physically appropriate.
- Surface variation and weathering.

Include restrained imperfections such as dust, fingerprints, tire marks, water stains, minor scratches, accumulated leaves and naturally worn edges.

Avoid repetitive textures, excessive grunge, plastic-looking surfaces, uniform roughness and exaggerated surface damage.

### 8. Environmental storytelling

The primary world state is exactly **21 days after civilization collapsed**, with approximately 85–90% of the built environment remaining intact.

Communicate recent human absence through:

- Abandoned but largely undamaged vehicles.
- Closed curtains and vacant residences.
- Interrupted commercial activity.
- Slightly disturbed merchandise.
- Forgotten personal belongings.
- Scattered evacuation supplies.
- Unmaintained gardens.
- Subtle roadside vegetation.
- Empty streets and silent public spaces.

Electrical lighting, powered equipment and other active infrastructure must reflect the actual world simulation and available power supply.

Do not introduce decades of structural deterioration, widespread collapsed buildings, extreme vegetation growth or unnecessary destruction.

The environment must feel recently abandoned, not ancient.

### 9. Character and gameplay presentation

Maintain realistically proportioned human characters, natural anatomy, believable clothing folds, physically grounded locomotion and consistent interaction scale.

The primary survivor is approximately 19 years old, with a lean build, charcoal hoodie, shorts, sneakers and a modest backpack.

Standard gameplay presentation:

- Third-person shoulder camera.
- Approximately 70-degree horizontal field of view.
- Natural camera height and perspective.
- Clear environmental readability.
- Consistent character-to-world scale.
- Restrained motion effects.
- No artificial cinematic framing during normal gameplay.

Visual quality must remain convincing during movement, interaction, exploration and combat, not merely in static screenshots.

### 10. Production and performance constraints

The target runtime is Project Z's existing scalable Three.js architecture.

**Baseline hardware:**
- NVIDIA RTX 2050.
- 4 GB VRAM.
- 16 GB system RAM.
- 1920 × 1080 resolution.
- Target 60 FPS during normal gameplay.
- Target at least 45 FPS during demanding scenes.

Achieve visual fidelity through intelligent asset construction, efficient rendering and selective detail rather than brute-force geometry.

Use:

- LOD0, LOD1 and LOD2 where appropriate.
- Instanced vegetation and repeated props.
- Modular architectural components.
- Shared materials and texture atlases.
- GPU-compressed textures.
- Frustum and distance culling.
- Occlusion-aware rendering.
- Asynchronous world streaming.
- Efficient collision proxies.
- Adaptive shadow and reflection quality.
- Distance-based vegetation density.
- Lightweight distant terrain and skyline representations.
- Strict CPU, GPU and VRAM resource management.

Concentrate maximum visual fidelity around the player, interactive objects, accessible interiors, building entrances and important gameplay areas.

Maintain convincing visual silhouettes and atmospheric depth in distant environments without unnecessary rendering cost.

Performance targets must be measured, not assumed.

### 11. Mandatory visual exclusions

Never introduce:

- Cartoon or stylized rendering.
- Obvious placeholder geometry in production assets.
- Excessive bloom or lens flare.
- Aggressive film grain.
- Artificial cinematic black bars.
- Excessive depth of field.
- Oversaturated colors.
- Unreadable shadows.
- Floating or intersecting objects.
- Unrealistic architectural proportions.
- Unnecessary high-poly geometry.
- Generic apocalypse clichés.
- Promotional rendering techniques unavailable during actual gameplay.

### 12. Production priority hierarchy

When requirements conflict, follow this order:

1. Blueprint and world-canon accuracy.
2. Functional correctness.
3. Realistic scale and physical proportions.
4. Accessibility and circulation.
5. Silent Civilization visual fidelity.
6. Runtime performance and scalability.
7. Additional decorative detail.

All mandatory functionality and performance acceptance criteria remain applicable.

### 13. Visual validation and acceptance

Before declaring any asset, environment or implementation complete:

- Compare actual runtime screenshots against the authoritative visual reference.
- Inspect materials, proportions, lighting, shadows and atmospheric consistency.
- Validate geometry from multiple gameplay camera angles.
- Verify collision, accessibility and interactive functionality.
- Test daytime, nighttime, rain and overcast conditions where applicable.
- Inspect LOD transitions and streaming behavior.
- Measure actual runtime performance.
- Identify and correct visible inconsistencies.
- Preserve existing approved architecture and gameplay systems.
- Document unresolved deviations rather than claiming unsupported completion.

Do not fabricate screenshots, benchmark results or visual verification evidence.

Generated reference imagery establishes the intended visual target but does not constitute proof of runtime implementation.

### FINAL DIRECTIVE

Silent Civilization is the permanent artistic foundation of Project Z.

All future development must converge toward this visual identity while remaining functionally correct, physically believable, technically maintainable and optimized for actual gameplay.

**Build a world that looks alive, feels abandoned and behaves like reality.**

### Appendix: suggested reference palette

These are indicative visible tones, not measured material albedo values.

| Tone | Hex |
| --- | --- |
| Warm ivory concrete | `#B5AC98` |
| Weathered stone | `#827E70` |
| Sage green | `#747E69` |
| Deep forest green | `#303C2C` |
| Atmospheric slate blue | `#536674` |
| Charcoal asphalt | `#393A38` |
| Weathered terracotta | `#89634B` |
| Golden sunlight | `#D9AE79` |
| Cloud gray | `#94999C` |
| Natural walnut | `#594638` |

The aesthetic is locked, not the weather. Existing Hillview references and approved blueprints continue to govern geography, geometry and functionality. Apply this directive to every new asset, environment, rendering, integration and visual upgrade.
