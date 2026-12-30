# Third-party notices

## Lemon Studio

NIQ STUDIO AI is being adapted to reuse selected source code and components from **Lemon Studio**.

- Upstream project: https://github.com/ItsAlphaNeon/Lemon-Studio
- Upstream copyright: Copyright (C) 2026 ItsAlphaNeon and the contributors identified in the source files.
- License: GNU General Public License, version 3 or (at your option) any later version (GPL-3.0-or-later).
- Upstream license text: see [LICENSE](LICENSE).
- Original source files retain their copyright and SPDX notices. Adapted files must identify the changes made by NIQ STUDIO AI.

The NIQ adaptation is intended to retain Lemon Studio's mixer, effect-slot, plugin-management and audio-engine capabilities while removing the drum/instrument workflow and Piano Roll from the product.

This notice does not imply that every Lemon Studio component has already been integrated. The actual reused files and their upstream notices must be recorded as they are incorporated.

### Reused source files in this revision

The following files are copied from the upstream Lemon Studio repository without changing their original copyright and SPDX headers:

- `desktop/rust/niq-audio-core/src/lemon_dsp/level.rs` — level curves and stereo pan laws.
- `desktop/rust/niq-audio-core/src/lemon_dsp/glide.rs` — smoothed gain ramps.
- `desktop/rust/niq-audio-core/src/lemon_dsp/mixer.rs` — mixer fader matrix, sends and effect-slot blend helpers.
- `desktop/rust/niq-audio-core/src/lemon_dsp/soft_clipper.rs` — soft-clipper curve and parameter model; state serialization is adapted for NIQ.
- `desktop/rust/niq-audio-core/src/mixer.rs` is NIQ-authored integration code that uses the upstream Lemon fader matrix and dry/wet slot-blend primitives; it adds a ten-slot channel model and ordered processing callback.

NIQ-authored integration code calls the upstream fader matrix from the NIQ audio core. The broader Lemon Studio engine, complete effect host and plugin manager are not yet integrated.
