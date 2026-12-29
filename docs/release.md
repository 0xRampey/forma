# Local release candidate

The development repository and the package produced in `dist-three` are separate. Pack only the built folder. The workspace has npm publishing disabled. Run `npm run release:local` for the tested Forma kit in release/. The archive includes the MIT license.

## Distribution review

| Component | Included evidence | Scope |
| --- | --- | --- |
| Three.js VFX subset | `src/three-vfx/vendor/LICENSE` and upstream revision in the adjacent README | THIRD-PARTY-LICENSE in SDK |
| @wolffo/three-fire | Installed dependency license | FIRE-LICENSE in SDK |
| three-fluid-fx | Installed license and notices | FLUID-LICENSE and FLUID-THIRD_PARTY_NOTICES.md in SDK |
| Three.js | Peer dependency in SDK, bundled in offline HTML with its license | Runtime and standalone exports |
| Earth map | Rebuild script in `src/three-vfx/earth-map.py` identifies Natural Earth vector inputs | Lazy SDK asset |

The Babylon demo uses glslang and twgsl from @babylonjs/core. See the Babylon license and notices in public/vendor. The npm name forma belongs to another package. Use the local archive. Check Safari, Firefox and physical mobile hardware separately. The Chrome suite exercises rendering and export functionality, and does not measure real device GPU cost.
