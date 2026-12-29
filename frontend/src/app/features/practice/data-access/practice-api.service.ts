import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { API_BASE_URL } from '../../../shared/config/api-config';
import type { NewQuestion, Question, Technology } from '../model/practice.models';

@Injectable({ providedIn: 'root' })
export class PracticeApiService {
  private readonly http = inject(HttpClient);

  getTechnologies() {
    return this.http.get<Technology[]>(`${API_BASE_URL}/api/technologies`);
  }

  getSections(technology: string) {
    return this.http.get<string[]>(`${API_BASE_URL}/api/sections`, { params: { technology } });
  }

  getQuestions(technology: string, section: string) {
    let params = new HttpParams().set('technology', technology).set('limit', '2000');
    if (section) params = params.set('section', section);
    return this.http.get<Question[]>(`${API_BASE_URL}/api/questions`, { params });
  }

  createQuestion(question: NewQuestion) {
    return this.http.post<Question>(`${API_BASE_URL}/api/questions`, question);
  }

}
