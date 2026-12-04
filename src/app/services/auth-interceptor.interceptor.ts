// auth.interceptor.ts
import { Injectable } from '@angular/core';
import {
  HttpInterceptor,
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {getAuthToken} from './authorization/auth-token-storage';

@Injectable()
export class AuthInterceptor implements HttpInterceptor {

  private static token: string = ""

  static setToken(tok: string) {
    this.token = tok
  }

  intercept(
    req: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {
    const token: string | null = AuthInterceptor.token || getAuthToken();
    const workspaceId = typeof window !== 'undefined'
      ? window.localStorage.getItem('maglane-workspace-id')
      : null;

    const authReq = token
      ? req.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`,
            ...(workspaceId ? {'X-Workspace-ID': workspaceId} : {}),
          },
        })
      : req;

    return next.handle(authReq).pipe(
      catchError((err: HttpErrorResponse) => {
        return throwError(() => err);
      })
    );
  }
}
