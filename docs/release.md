# Local release candidate

The development repository and the package produced in `dist-three` are separate. Pack only the built folder. The workspace stays private. Run `npm run release:local` for the tested Forma VFX kit in release/. The archive is marked UNLICENSED pending a licensing decision.

## Distribution review

| Component | Included evidence | Scope |
| --- | --- | --- |
| Three.js VFX subset | `src/three-vfx/vendor/LICENSE` and upstream revision in the adjacent README | THIRD-PARTY-LICENSE in SDK |
| @wolffo/three-fire | Installed dependency license | FIRE-LICENSE in SDK |
| three-fluid-fx | Installed license and notices | FLUID-LICENSE and FLUID-THIRD_PARTY_NOTICES.md in SDK |
| Three.js | Peer dependency in SDK, bundled in offline HTML with its license | Runtime and standalone exports |
| Earth map | Rebuild script in `src/three-vfx/earth-map.py` identifies Natural Earth vector inputs | Lazy SDK asset |

Before publication, choose the project license, verify redistribution terms for the full repository including Babylon tools and the prebuilt glslang and twgsl files in public/vendor, confirm package and account naming, and review the files to include in the first public commit. Check Safari, Firefox and physical mobile hardware separately. The Chrome suite exercises rendering and export functionality, and does not measure real device GPU cost.
