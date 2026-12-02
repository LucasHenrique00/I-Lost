
import { API_BASE_URL } from './api.config';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface AppUser { id: string; name: string; email: string; role: 'USER' | 'ADMIN'; }
export interface ClaimRecord { id: string; message: string; status: string; adminNote?: string | null; item: { id: string; title: string; category: string; location: string; status: string }; }
export interface AdminItem { id: string; title: string; description?: string | null; type: string; category: string; location: string; occurredAt: string; reporter?: { name: string; email: string } | null; }
export interface AdminClaim extends ClaimRecord { requester: { name: string; email: string }; }
export interface AppNotification {
  id: string;
  type: 'CLAIM_RECEIVED' | 'CLAIM_APPROVED' | 'CLAIM_REJECTED';
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(HttpClient);

  me(): Observable<AppUser> {
    return this.http.get<AppUser>(`${API_BASE_URL}/api/auth/me`, { withCredentials: true });
  }

  signIn(credential: string): Observable<{ user: AppUser }> {
    return this.http.post<{ user: AppUser }>(`${API_BASE_URL}/api/auth/google`, { credential }, { withCredentials: true });
  }

  logout(): Observable<{ status: string }> {
    return this.http.post<{ status: string }>(`${API_BASE_URL}/api/auth/logout`, {}, { withCredentials: true });
  }

  createClaim(itemId: string, message: string): Observable<ClaimRecord> {
    return this.http.post<ClaimRecord>(`${API_BASE_URL}/api/items/${encodeURIComponent(itemId)}/claims`, { message }, { withCredentials: true });
  }

  myClaims(): Observable<ClaimRecord[]> {
    return this.http.get<ClaimRecord[]>(`${API_BASE_URL}/api/claims/mine`, { withCredentials: true });
  }

  notifications(): Observable<AppNotification[]> {
    return this.http.get<AppNotification[]>(`${API_BASE_URL}/api/notifications/mine`, { withCredentials: true });
  }

  markNotificationRead(id: string): Observable<{ id: string; read: boolean }> {
    return this.http.patch<{ id: string; read: boolean }>(`${API_BASE_URL}/api/notifications/${encodeURIComponent(id)}/read`, {}, { withCredentials: true });
  }

  markAllNotificationsRead(): Observable<{ updated: number }> {
    return this.http.patch<{ updated: number }>(`${API_BASE_URL}/api/notifications/read-all`, {}, { withCredentials: true });
  }

  adminOverview(): Observable<Record<string, number>> {
    return this.http.get<Record<string, number>>(`${API_BASE_URL}/api/admin/overview`, { withCredentials: true });
  }

  adminItems(): Observable<AdminItem[]> {
    return this.http.get<AdminItem[]>(`${API_BASE_URL}/api/admin/items`, { withCredentials: true });
  }

  adminClaims(): Observable<AdminClaim[]> {
    return this.http.get<AdminClaim[]>(`${API_BASE_URL}/api/admin/claims`, { withCredentials: true });
  }

  reviewItem(id: string, decision: 'APPROVE' | 'REJECT'): Observable<AdminItem> {
    return this.http.patch<AdminItem>(`${API_BASE_URL}/api/admin/items/${encodeURIComponent(id)}/review`, { decision }, { withCredentials: true });
  }

  decideClaim(id: string, decision: 'APPROVE' | 'REJECT'): Observable<ClaimRecord> {
    return this.http.patch<ClaimRecord>(`${API_BASE_URL}/api/admin/claims/${encodeURIComponent(id)}/decision`, { decision }, { withCredentials: true });
  }
}
