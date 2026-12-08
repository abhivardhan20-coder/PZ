# Project Z component migration register V1

Baseline: 274195257b7f1030b3a1c8a277625b86e325ee38. Existing saves and authored IDs remain authoritative. This register is an implementation/migration map, not a certification of all requested component families.

| Asset / system | Source and dependencies | Migration status | Compatibility |
|---|---|---|---|
| A01 terrain | deps/terrain-core, terrain-three, opt-terrain | Retained existing deterministic generator/cache | 25 m core cells, exact grades, unchanged collision |
| A02 backdrop | backdrop-core/three, opt-backdrop, worker | Retained existing procedural mountains and skyline | Edge stitch, source seeds, no new canon geometry |
| A03 roads | deps/road-core/three | Retained existing routes and material/marking generation | Road graph and collision unchanged |
| A04 junction | junction-core/three | Retained existing procedural markings | Signal ownership and geometry unchanged |
| A05 sidewalk | sidewalk-core/three | Retained existing curbs/ramps | Continuous accessibility geometry |
| A06 drainage | drainage-core/three | Retained existing drainage parts | Existing drain placement and collision |
| A07 access | access-core/three, access-layout | Retained retaining walls, rails and stairs | Existing grade, landing and access topology |
| A08 parking | parking-core/three, parking-layout | Retained | Existing road connections and barriers |
| A09 apartment | apartment-core, apartment-render-kernel, A18 | Descriptor audit added; existing unit geometry and finish reuse retained | Wall, floor, door, curtain, collision and persistent IDs unchanged |
| A10 mixed-use | a10-core, procedural-recipes, a10-render-kernel, interior-primitive, A13/A14 | Shared raw primitive preparation opt-in; descriptor audit added | Existing slab holes, switchback, balcony, room/navigation topology and saved door IDs |
| A11 B007 V16 | a11-b007-adapted, opt-mesh, interior-kit, A13 | Shared exact raw box construction opt-in; distinctive legacy shell and fittings retained | Metric UVs, mirror transform, dynamic door ownership preserved |
| A12 park | a12-core/three | Retained | Existing terrain and amenities |
| A13 facade | a13-facade-kit | Retained shared glazed openings, eaves, drains | Existing facade grammar version |
| A14 operables | a14-operable-kit | Retained | Existing animation, persistent identity and interaction dispatcher |
| A15 bakery | a15-bakery-core/three, retail-render-kernel, procedural-recipes | Counter emitter extracted; raw primitive pool; descriptor audit | Exact ordered legacy descriptors, RNG, drawer socket, collision |
| A16 pharmacy | a16-pharmacy-core/three, retail-render-kernel, procedural-recipes | Shelf emitter extracted; raw primitive pool; descriptor audit | Exact ordered legacy descriptors, RNG, cabinet socket, collision |
| A18 furniture | a18-furniture, procedural-recipes | Retained existing table, cabinetry and seating variants | Distinct visual profiles must not be collapsed |
| A19 atlas | a19-atlas, interior-kit, apartment-maps | Retained shared texture resources | Finish maps and existing cache owner |
| A20 street fixtures / power | a20-streets, a20-power | Retained existing authored/procedural assets | Independent switching, dynamic power |
| A22 signals | a22-signals | Retained | Existing signal state |
| A25 landscape | a25-landscape, nature-* | Retained procedural vegetation and organic authored models | Existing instance placement and interaction state |
| A28 glazing | a28-glazing | Retained | Breakable glass and damage persistence |
| A29 fleet | a29-vehicle-core/three, fleet-runtime | Retained | Vehicle dynamics, articulated parts, persistent IDs |
| A31 player / infected / wildlife | actor-integration, survival, a31-player | Retained authored rigs and animations | Skin, animation, collider and simulation ownership |
| A32–A35 | clock, weather, world-io, registry | Retained authoritative runtime | No second clock, registry, save or physics |
| T001 HZ250 envelope | terrain-extension-core/three | Retained existing streaming topology | Height sampler authoritative |
| HVR, Batch02, Batch05, V6 | asset manifest and donor catalogs | Retained authored and existing optimized binary geometry | Original license, content key, slot IDs and fallback preserved |

## Compatibility rules
- Generator version 1 and audit schema version 1. Audit IDs are derived from asset ID, source ID and occurrence; they are **not** persistent entity IDs. Existing legacy source indices and original IDs are unchanged.
- Raw primitive pool keys include profile version, exact dimensions and effective geometry parameters. Each returned geometry is independently mutable. UV projections are applied by the original consumer. Pool ownership ends at initial construction; worker regeneration and fallback use the original kernels. No persistent geometry cache is added.
- Finish texture leases remain in the existing resource-owner system. Material instances with mutable weather/lighting state are not merged.
- A09/A10/A15/A16 descriptor manifest covers box parts only; non-box triangles, slab holes, doors, rods, irregular authored assets and individual interaction sockets retain original authoritative definitions. Empty attachment lists are explicit unmigrated metadata, not claims of complete coverage.
- All civil families and hero geometry remain on current generators; full generic recipe extraction is deferred until exact descriptor/visual/collision parity can be demonstrated. No internal surfaces are removed without proof.
