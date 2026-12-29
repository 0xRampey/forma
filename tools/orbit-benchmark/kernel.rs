// Velocity Verlet matching src/universe/orbits.ts; f64 state, interleaved p.xyz/v.xyz.
#[no_mangle]
pub unsafe extern "C" fn advance_sqrt(ptr: *mut f64, count: usize, steps: usize, mu: f64, dt: f64) {
    integrate::<true>(ptr, count, steps, mu, dt);
}
#[no_mangle]
pub unsafe extern "C" fn advance(ptr: *mut f64, count: usize, steps: usize, mu: f64, dt: f64) {
    integrate::<false>(ptr, count, steps, mu, dt);
}
unsafe fn integrate<const SQRT: bool>(ptr: *mut f64, count: usize, steps: usize, mu: f64, dt: f64) {
    let cube = |r2: f64| if SQRT { r2 * r2.sqrt() } else { r2.powf(1.5) };
    let a = std::slice::from_raw_parts_mut(ptr, count * 6);
    for _ in 0..steps {
        for b in a.chunks_exact_mut(6) {
            let k = -0.5 * dt * mu / cube(b[0] * b[0] + b[1] * b[1] + b[2] * b[2] + 0.0025);
            for j in 0..3 {
                b[j + 3] += b[j] * k;
                b[j] += b[j + 3] * dt;
            }
            let k = -0.5 * dt * mu / cube(b[0] * b[0] + b[1] * b[1] + b[2] * b[2] + 0.0025);
            for j in 0..3 {
                b[j + 3] += b[j] * k;
            }
        }
    }
}
