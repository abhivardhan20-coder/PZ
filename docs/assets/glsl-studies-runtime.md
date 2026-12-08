# GLSL Studies wind integration

Pinned source: https://github.com/gokayfem/glsl-studies/tree/119144724910b6c8f0f565609c05d7647d769a4a

MIT copyright and third-party notices retained in references/glsl-studies; the CPU adaptation embeds the upstream MIT notice. Only the reusable common wind bend harmonic is adapted. Existing grass GPU shader consumes its previously unused gust uniform, with no new geometry, draw calls, textures, shader loops, or material instances. Low quality keeps original response. Existing spatial phase, terrain placement, interaction, LOD and trail cache retained. Sampled 1000 times in the host-language math harness: signed bend range -0.126863 to 1.182958, maximum periodicity error 0, linearity error 0. Browser and physical GPU evidence not yet available. Eight gallery shaders are offline references only; no baked PBR assets or ray-marched galleries are mounted. Do not claim visual parity.
