import { InjectionToken } from '@angular/core';
import type { BenchReports } from '../domain/ports/bench-reports.port';
import type { DepthEstimators } from '../domain/ports/depth-estimator.port';
import type { FilmRooms } from '../domain/ports/film-rooms.port';
import type { KeptDepth } from '../domain/ports/kept-depth.port';
import type { MediaServer } from '../domain/ports/media-server.port';
import type { Microphone } from '../domain/ports/microphone.port';
import type { PreferencesStore } from '../domain/ports/preferences.port';
import type { WatchedFilms } from '../domain/ports/watched-films.port';

/** Each film takes an estimator, disposed with it. `warm` gets one going before, and `cool` lets it go if no film came. */
export const DEPTH_ESTIMATORS = new InjectionToken<DepthEstimators>('DEPTH_ESTIMATORS');
export const BENCH_REPORTS = new InjectionToken<BenchReports>('BENCH_REPORTS');
export const FILM_ROOMS = new InjectionToken<FilmRooms>('FILM_ROOMS');
export const KEPT_DEPTH = new InjectionToken<KeptDepth>('KEPT_DEPTH');
export const MEDIA_SERVER = new InjectionToken<MediaServer>('MEDIA_SERVER');
export const MICROPHONE = new InjectionToken<Microphone>('MICROPHONE');
export const PREFERENCES = new InjectionToken<PreferencesStore>('PREFERENCES');
export const WATCHED_FILMS = new InjectionToken<WatchedFilms>('WATCHED_FILMS');
