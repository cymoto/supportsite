/**
 * True on phones and tablets (a finger, not a mouse). There, a pop-up doesn't put the cursor in its
 * text box by itself, because the phone would zoom the page in on the box; you tap the box to type.
 */
export function isTouchScreen(): boolean {
  return window.matchMedia('(pointer: coarse)').matches
}
