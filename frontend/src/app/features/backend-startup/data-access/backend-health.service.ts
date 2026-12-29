import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, catchError, expand, filter, map, of, switchMap, take, timeout, timer } from 'rxjs';
import { API_BASE_URL } from '../../../shared/config/api-config';

@Injectable({ providedIn: 'root' })
export class BackendHealthService {
  private readonly http = inject(HttpClient);
  private readonly retryDelayMs = 2000;

  waitUntilReady(): Observable<void> {
    return this.check().pipe(
      expand((isReady) => isReady ? EMPTY : timer(this.retryDelayMs).pipe(switchMap(() => this.check()))),
      filter(Boolean),
      take(1),
      map(() => undefined),
    );
  }

  private check(): Observable<boolean> {
    return this.http.get<{ status: string }>(`${API_BASE_URL}/api/health`).pipe(
      timeout(5000),
      map((health) => health.status === 'ok'),
      catchError(() => of(false)),
    );
  }
}
