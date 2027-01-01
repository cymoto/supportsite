// Opening a pop-up puts the cursor in its first text box. Some phones zoom the page in on that box
// and don't zoom back out on their own. These two helpers keep that in check.

const viewportTag = () => document.querySelector<HTMLMetaElement>('meta[name="viewport"]')

/** Opens the pop-up and puts the cursor in its first text box without scrolling the page to it. */
export function openPopup(dialog: HTMLDialogElement): void {
  dialog.showModal()
  dialog.querySelector<HTMLInputElement>('input, textarea')?.focus({ preventScroll: true })
}

/**
 * Zooms the page back out to normal after a pop-up closes. It lets go of the text box first
 * (a phone keeps zooming on a box that still has the cursor), then limits zoom to 1x for a moment,
 * which snaps the page back, then puts the viewport tag back so pinch-to-zoom keeps working.
 */
export function zoomBackOut(): void {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  const tag = viewportTag()
  if (!tag) return
  const normal = tag.content
  tag.content = 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1'
  window.setTimeout(() => {
    tag.content = normal
  }, 500)
}
