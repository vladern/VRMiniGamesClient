/** Tells a file from another without reading it whole. */
export const deviceFilmId = ({ name, size, lastModified }: Pick<File, 'name' | 'size' | 'lastModified'>): string =>
  `device:${name}:${size}:${lastModified}`;
