/** Share of the box, across and down, that a picture fills when it fits whole. */
export function fitPicture(boxAspect: number, pictureAspect: number): [number, number] {
  return pictureAspect > boxAspect ? [1, boxAspect / pictureAspect] : [pictureAspect / boxAspect, 1];
}
