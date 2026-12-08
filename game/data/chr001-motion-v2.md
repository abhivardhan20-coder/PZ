# CHR001 motion V2 acceptance matrix
Baseline d967f8fb70fcdee9f24801613c8e6e47b619490d. Opt-in motionV2=on. Original rig, mesh, skin mapping, socket IDs, collision, save schema and combat authority retained.

| State / transition | Runtime source | Presentation | Evidence requirement |
|---|---|---|---|
| Idle -> walk -> jog -> run/sprint | Committed displacement and controller speed | Native idle/walk/run blend; phase from travelled distance | Story movement capture |
| Stop/blocked | Zero applied displacement | Freeze gait phase, fade to idle | No sliding against wall |
| Reverse/strafe/diagonal | Body-relative applied velocity | Phase-matched native directional clips | Actual direction changes |
| Turn in place | Bounded yaw delta | Low-weight step cycle | Stationary mouse rotation |
| Crouch idle/walk | Existing clearance-tested crouch | Existing analytical leg adapter, shorter gait stride | Clearance and pose capture |
| Injured | Existing medical mobility | Reduced motion speed and subtle torso asymmetry | Injury-specific story route; no synthetic injury presented as gameplay |
| Step/slope | Committed vertical support displacement | Existing ground query, bounded foot correction and small step pelvis offset | Stair and ramp route |
| Jump anticipation | Fixed-step pending request | Bounded crouch overlay | Normal Space input |
| Rise/fall/land | Existing vertical velocity and grounded state | Idle-based airborne pose and landing compression | Sequential capture; not dedicated authored clips |
| Door interaction | Successful existing world dispatch | Native Interact presentation near stationary | Reach and contact evidence |
| Equip/swing/shove | Existing inventory and combat action phase | Existing grip/hand IK and native sword/punch | Normal item acquisition and action route |
| Heavy crowbar swing | Shift+left click, existing attack dispatcher and reserved weapon | Slower native strike with bounded torso layer; provisional damage/stamina/duration tuning | Actual equipment route; tuning review |
| Vault | No existing authoritative traversal action | Not implemented | Requires collision-safe gameplay implementation |
| Third/first person | Existing camera obstruction and eye-level path | Smooth shoulder switch; bounded orientation | Camera clipping and pointer-lock regression |

The native rig has 14 clips; missing authored states are procedural pilots, not AAA-certified animations. Exact foot-support query remains based on capsule walkability, not a raycast against arbitrary shoe geometry. No claim of complete sole contact, vault, heavy swing gameplay acceptance, dedicated chase mode or visual parity until reviewed. Unit tests do not certify gameplay.