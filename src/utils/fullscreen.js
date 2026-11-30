/**
 * Returns true if the document is currently in fullscreen mode.
 */
export function isDocumentFullscreen() {
  return Boolean(
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.msFullscreenElement
  )
}

/**
 * Toggles browser fullscreen mode on the root document element.
 */
export function toggleFullscreen(onError) {
  if (!isDocumentFullscreen()) {
    const docEl = document.documentElement
    if (docEl.requestFullscreen) {
      return docEl.requestFullscreen().catch(err => {
        console.error('Fullscreen error:', err)
        if (onError) onError(err)
      })
    }
    if (docEl.webkitRequestFullscreen) {
      docEl.webkitRequestFullscreen()
    } else if (docEl.msRequestFullscreen) {
      docEl.msRequestFullscreen()
    }
    return
  }

  if (document.exitFullscreen) {
    return document.exitFullscreen().catch(err => {
      console.error('Exit fullscreen error:', err)
      if (onError) onError(err)
    })
  }
  if (document.webkitExitFullscreen) {
    document.webkitExitFullscreen()
  } else if (document.msExitFullscreen) {
    document.msExitFullscreen()
  }
}
