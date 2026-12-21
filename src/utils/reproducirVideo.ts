/**
 * Reproduce un video y avisa solo si el navegador no lo permitió.
 * AbortError no cuenta: es un pause() que llegó mientras cargaba (por ejemplo, salió de pantalla), no un impedimento.
 */
export const reproducirVideo = (el: Pick<HTMLVideoElement, 'play'>, alNoPoder: () => void): Promise<void> =>
  el.play().catch((e: { name?: string }) => {
    if (e?.name !== 'AbortError') alNoPoder();
  });
