import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_BASE_URL } from '../../../shared/config/api-config';
import type { AdminQuestion, AdminTechnology } from '../model/admin.models';
import type { NewQuestion } from '../../practice/model/practice.models';

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly http = inject(HttpClient);

  verifyKey(key: string) {
    return this.http.post<{ status: string }>(`${API_BASE_URL}/api/admin/verify`, {}, {
      headers: this.adminHeaders(key),
    });
  }

  getTechnologies() {
    return this.http.get<AdminTechnology[]>(`${API_BASE_URL}/api/technologies`);
  }

  getQuestions(technology: string) {
    const params = new HttpParams().set('technology', technology).set('limit', '2000');
    return this.http.get<AdminQuestion[]>(`${API_BASE_URL}/api/questions`, { params });
  }

  createQuestion(question: NewQuestion, key: string) {
    return this.http.post<AdminQuestion>(`${API_BASE_URL}/api/questions`, question, {
      headers: this.adminHeaders(key),
    });
  }

  deleteQuestion(questionId: number, key: string) {
    return this.http.delete<void>(`${API_BASE_URL}/api/questions/${questionId}`, {
      headers: this.adminHeaders(key),
    });
  }

  private adminHeaders(key: string): HttpHeaders {
    return new HttpHeaders({ 'X-Admin-Key': key });
  }
}
