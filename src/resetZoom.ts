// Phones zoom in on a text box when you tap it, and don't zoom back out on their own.
// Briefly limiting the zoom to 1x in the viewport tag snaps the page back to normal size;
// putting the tag back right after keeps pinch-to-zoom working.

/** Zooms the page back out to normal. Call it when a pop-up closes. */
export function resetZoom(): void {
  const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')
  if (!viewport) return
  const normal = viewport.content
  viewport.content = `${normal}, maximum-scale=1`
  window.setTimeout(() => {
    viewport.content = normal
  }, 300)
}
