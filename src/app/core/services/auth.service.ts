import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthUser } from '../../models/user.model';

@Injectable({ providedIn: 'root' })
export class AuthService {

  private apiUrl = environment.apiUrl;
  private currentUserSubject = new BehaviorSubject<AuthUser | null>(this.getUserFromStorage());
  public currentUser$ = this.currentUserSubject.asObservable();

  constructor(private http: HttpClient) {}

  login(email: string, password: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/auth/login`, { email, password }).pipe(
      tap(response => {
        if (response.success && response.data) {
          const user: AuthUser = {
            id: response.data.id,
            name: response.data.name,
            email: response.data.email,
            role: response.data.role,
            profilePicture: response.data.profilePicture,
            token: response.data.token
          };
          localStorage.setItem('gmao_user', JSON.stringify(user));
          this.currentUserSubject.next(user);
        }
      })
    );
  }

  logout(): void {
    localStorage.removeItem('gmao_user');
    this.currentUserSubject.next(null);
  }

  get currentUser(): AuthUser | null {
    return this.currentUserSubject.value;
  }

  get token(): string | null {
    return this.currentUser?.token || null;
  }

  isLoggedIn(): boolean {
    return !!this.currentUser;
  }

  hasRole(role: string): boolean {
    return this.currentUser?.role === role;
  }

  hasAnyRole(...roles: string[]): boolean {
    return roles.includes(this.currentUser?.role || '');
  }

  private getUserFromStorage(): AuthUser | null {
    try {
      const data = localStorage.getItem('gmao_user');
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  updateCurrentUser(updates: Partial<AuthUser>): void {
    const user = this.currentUser;
    if (user) {
      const updated = { ...user, ...updates };
      localStorage.setItem('gmao_user', JSON.stringify(updated));
      this.currentUserSubject.next(updated);
    }
  }
}
