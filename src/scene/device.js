// Phones and small touch screens get a lighter render: no shadow pass
// and sparser weather, so the scene stays smooth on mobile GPUs.
export const mobile = matchMedia("(pointer: coarse)").matches || innerWidth < 640;
export const maxDpr = 3;

// Whether shaders compile in the background. Firefox can't, so every shader blocks the
// page on the first frame; there the scene drops shadows, which halves the shader count.
export const parallelCompile = (() => {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const ok = !!gl?.getExtension("KHR_parallel_shader_compile");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
})();
