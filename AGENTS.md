# Working on the creative graphics SDK

- Use `vfx-sdk/three` for new compositions. See `declarations/three.d.ts` for the consumer contract and `examples/silk` and `examples/opal` for independent packages.
- Keep external examples on public imports. Numeric parameters belong in factory defaults. Pass live signals through closures. Each geometry factory returns a fresh BufferGeometry.
- For form and material changes, check both `type.html` and `silk.html`. For shared rendering changes, check `forma.html` and its offline HTML exports.
- Run `npm test`, `npm run build`, `npm run check:package` and `npm run check:browser` in order. The last check uses Chrome.
- Update the relevant declarations and README examples with API changes. Generate dist and dist-three from source.
