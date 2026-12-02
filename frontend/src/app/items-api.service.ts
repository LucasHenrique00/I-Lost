
import { API_BASE_URL } from './api.config';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export type ApiItemType = 'LOST' | 'FOUND';
export type ApiItemCategory =
  | 'ACCESSORIES'
  | 'ELECTRONICS'
  | 'SCHOOL_SUPPLIES'
  | 'BOTTLES'
  | 'DOCUMENTS'
  | 'OTHER';

export interface ApiItemRecord {
  id: string;
  title: string;
  description: string | null;
  type: ApiItemType;
  category: ApiItemCategory;
  location: string;
  occurredAt: string;
  imageUrl: string | null;
  reporterId: string | null;
  status: 'ACTIVE' | 'CLAIM_REQUESTED' | 'RETURNED';
  createdAt: string;
}

export interface CreateItemPayload {
  title: string;
  description?: string;
  type: ApiItemType;
  category: ApiItemCategory;
  location: string;
  occurredAt: string;
}

@Injectable({ providedIn: 'root' })
export class ItemsApiService {
  private readonly http = inject(HttpClient);

  listItems(): Observable<ApiItemRecord[]> {
    return this.http.get<ApiItemRecord[]>(`${API_BASE_URL}/api/items?take=50`);
  }

  createItem(payload: CreateItemPayload, photo?: File): Observable<ApiItemRecord> {
    const formData = new FormData();
    formData.append('title', payload.title);
    if (payload.description) formData.append('description', payload.description);
    formData.append('type', payload.type);
    formData.append('category', payload.category);
    formData.append('location', payload.location);
    formData.append('occurredAt', payload.occurredAt);
    if (photo) formData.append('photo', photo, photo.name);
    return this.http.post<ApiItemRecord>(`${API_BASE_URL}/api/items`, formData, { withCredentials: true });
  }
}
