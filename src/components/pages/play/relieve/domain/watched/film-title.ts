/** The name of a file, without its extension or the dots many use for spaces. */
export function filmTitle(fileName: string): string {
  const name = fileName.replace(/\.[a-z0-9]{2,4}$/i, '');
  return (name.includes(' ') ? name : name.replace(/[._]+/g, ' ')).trim() || fileName;
}
