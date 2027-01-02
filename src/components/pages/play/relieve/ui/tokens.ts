import { InjectionToken } from '@angular/core';
import type { BenchReports } from '../domain/ports/bench-reports.port';
import type { DepthEstimator } from '../domain/ports/depth-estimator.port';
import type { FilmRooms } from '../domain/ports/film-rooms.port';
import type { KeptDepth } from '../domain/ports/kept-depth.port';
import type { MediaServer } from '../domain/ports/media-server.port';
import type { Microphone } from '../domain/ports/microphone.port';
import type { PreferencesStore } from '../domain/ports/preferences.port';
import type { WatchedFilms } from '../domain/ports/watched-films.port';

/** Each film starts with a new estimator, disposed with it. */
export const NEW_DEPTH_ESTIMATOR = new InjectionToken<() => DepthEstimator>('NEW_DEPTH_ESTIMATOR');
export const BENCH_REPORTS = new InjectionToken<BenchReports>('BENCH_REPORTS');
export const FILM_ROOMS = new InjectionToken<FilmRooms>('FILM_ROOMS');
export const KEPT_DEPTH = new InjectionToken<KeptDepth>('KEPT_DEPTH');
export const MEDIA_SERVER = new InjectionToken<MediaServer>('MEDIA_SERVER');
export const MICROPHONE = new InjectionToken<Microphone>('MICROPHONE');
export const PREFERENCES = new InjectionToken<PreferencesStore>('PREFERENCES');
export const WATCHED_FILMS = new InjectionToken<WatchedFilms>('WATCHED_FILMS');
