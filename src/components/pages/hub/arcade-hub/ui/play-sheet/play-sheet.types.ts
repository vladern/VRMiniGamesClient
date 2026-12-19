export type XrNavigator = Navigator & { xr?: { isSessionSupported?(mode: string): Promise<boolean> } };
