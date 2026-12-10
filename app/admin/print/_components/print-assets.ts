export async function waitForPrintAssets(root: HTMLElement, timeoutMs = 20000): Promise<void> {
  const cleanup: (() => void)[] = []
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    const images = Array.from(root.querySelectorAll('img')).map(image => {
      const decode = () => typeof image.decode === 'function' ? image.decode() : Promise.resolve()
      if (image.complete) return image.naturalWidth > 0 ? decode() : Promise.reject(new Error('A volunteer photo could not be loaded. Refresh the print records and try again.'))
      return new Promise<void>((resolve, reject) => {
        const loaded = () => { void decode().then(resolve, failed) }
        const failed = () => reject(new Error('A volunteer photo could not be loaded. Refresh the print records and try again.'))
        image.addEventListener('load', loaded, { once: true })
        image.addEventListener('error', failed, { once: true })
        cleanup.push(() => { image.removeEventListener('load', loaded); image.removeEventListener('error', failed) })
      })
    })
    await Promise.race([
      Promise.all([...images, document.fonts?.ready]),
      new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new Error('Print preparation timed out. Check your connection and retry.')), timeoutMs) }),
    ])
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  } finally {
    clearTimeout(timeout)
    cleanup.forEach(remove => remove())
  }
}
