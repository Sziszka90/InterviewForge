import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../data-access/admin-api.service';
import type { AdminQuestion, AdminTechnology } from '../model/admin.models';

@Component({
  selector: 'app-admin-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-page.component.html',
})
export class AdminPageComponent {
  adminKeyInput = '';
  private adminKey = '';
  adminMessage = '';
  busy = false;
  technologies: AdminTechnology[] = [];
  selectedTechnology = '';
  questions: AdminQuestion[] = [];
  searchQuery = '';
  includeBuiltInCards = false;
  loadingQuestions = false;
  deletingId: number | null = null;

  constructor(private readonly adminApi: AdminApiService) {}

  get unlocked(): boolean {
    return this.adminKey.length > 0;
  }

  get visibleQuestions(): AdminQuestion[] {
    const term = this.searchQuery.trim().toLocaleLowerCase();
    return this.questions.filter((card) => {
      if (!this.includeBuiltInCards && !card.is_user_created) return false;
      if (!term) return true;
      return `${card.section} ${card.question} ${card.answer}`.toLocaleLowerCase().includes(term);
    });
  }

  get emptyMessage(): string {
    if (this.searchQuery.trim()) return 'No cards match your search.';
    return this.includeBuiltInCards ? 'No cards found for this track.' : 'No user-created cards yet for this track.';
  }

  unlock(): void {
    const key = this.adminKeyInput.trim();
    if (!key || this.busy) return;
    this.busy = true;
    this.adminMessage = '';
    this.adminApi.verifyKey(key).subscribe({
      next: () => {
        this.adminKey = key;
        this.adminKeyInput = '';
        this.busy = false;
        this.loadTechnologies();
      },
      error: () => {
        this.adminMessage = 'That key was not accepted, or admin access is not configured.';
        this.busy = false;
      },
    });
  }

  lock(): void {
    this.adminKey = '';
    this.questions = [];
    this.technologies = [];
    this.selectedTechnology = '';
    this.adminMessage = '';
  }

  loadTechnologies(): void {
    this.adminApi.getTechnologies().subscribe({
      next: (technologies) => {
        this.technologies = technologies;
        this.selectedTechnology = technologies.find((technology) => technology.available)?.name ?? technologies[0]?.name ?? '';
        if (this.selectedTechnology) this.loadQuestions();
      },
      error: () => this.adminMessage = 'Could not load technologies. Try again.',
    });
  }

  loadQuestions(): void {
    if (!this.selectedTechnology) return;
    this.loadingQuestions = true;
    this.searchQuery = '';
    this.adminApi.getQuestions(this.selectedTechnology).subscribe({
      next: (questions) => {
        this.questions = questions;
        this.loadingQuestions = false;
      },
      error: () => {
        this.adminMessage = 'Could not load cards. Try again.';
        this.loadingQuestions = false;
      },
    });
  }

  deleteQuestion(question: AdminQuestion): void {
    if (!this.adminKey || !question.is_user_created || this.deletingId !== null) return;
    if (!window.confirm(`Delete this ${question.technology} card? This cannot be undone.`)) return;
    this.deletingId = question.id;
    this.adminApi.deleteQuestion(question.id, this.adminKey).subscribe({
      next: () => {
        this.questions = this.questions.filter((card) => card.id !== question.id);
        this.deletingId = null;
      },
      error: () => {
        this.adminMessage = 'Could not delete the card. Check admin access and try again.';
        this.deletingId = null;
      },
    });
  }
}
