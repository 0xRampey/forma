/** Wait for all pipelines before dispatching any dependent simulation work. */
export async function waitForFireKernels(
  kernels: readonly { isReady(): boolean }[],
  errors: () => readonly string[],
  timeoutMs = 8000,
) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    // Visit every pipeline so compilation starts concurrently.
    const ready = kernels.map(kernel => kernel.isReady()).every(Boolean);
    const failures = errors();
    if (failures.length) throw new Error(failures.join('\n'));
    if (ready) return;
    if (Date.now() >= deadline) throw new Error('Fire pipeline initialization timed out');
    await new Promise<void>(resolve => setTimeout(resolve, 10));
  }
}
