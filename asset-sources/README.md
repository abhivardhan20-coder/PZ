# Asset source library

These are original standalone HTML model workspaces and reference viewers, not the production runtime payloads. Retained files and embedded credits are preserved byte for byte. Do not treat a file's presence as evidence of license clearance, successful integration, or production certification.

| Directory | Contents |
| --- | --- |
| `characters/humans` | Adventurer and hoodie |
| `characters/infected` | Zombie and office infected |
| `characters/wildlife` | Bull, chicken, cow, horse and husky variants |
| `props/architecture/apartments` | HVR01 apartment reference |
| `props/interiors/living-room`, `props/interiors/kitchen` | HVR02 and HVR03 room kits |
| `props/appliances/laundry`, `props/plumbing/bathroom` | HVR04 washing machine and HVR05 bathroom |
| `props/commercial/retail` | HVR06 supermarket, store shelves and supermarket asset pack |
| `props/food` | HVR07 food and canned food |
| `props/survival/equipment`, `props/survival/lighting`, `props/survival/bags` | HVR08, HVR10 and HVR11 |
| `props/medical` | HVR09 medical reference R02 |
| `props/streets/fixtures`, `props/streets/traffic`, `props/streets/waste` | Street, traffic and fidelity-locked dumpster R03 kits |
| `props/vehicles` | HVR15 abandoned vehicle |
| `vegetation/bamboo`, `vegetation/grassland`, `vegetation/trees`, `vegetation/vines` | Original plant viewers |
| `simulations/water` | Water physics laboratory |

Runtime assets belong in the existing [game asset tree](../game/assets/) and [source asset tree](../game/src/assets/) and must be registered in [the manifest](../game/manifest.json) when needed by the runtime. The older full game builds belong in [the archive](../archive/hillview-builds/), not in this library. Keep licensed or license-blocked candidates subject to the repository's existing acceptance/quarantine policy; do not copy unapproved sources into shipped runtime.

## Canonical revision selection

Medical R02 supersedes R01. Dumpster R03 is the canonical source-fidelity reference; R02's interactive-lid prototype remains recoverable in Git history and is not a runtime replacement. Both husky sources remain because the current actor integration uses `dog` and `dog-textured` as distinct wildlife variants. Removed source viewers are recoverable at commit `ce792e0dba1a65d98bc6ea395243ad71659a71fc`. No runtime payloads or stable asset IDs were changed.
