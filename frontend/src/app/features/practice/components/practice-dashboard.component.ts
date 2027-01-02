import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PracticeApiService } from '../data-access/practice-api.service';
import type { Question, Technology } from '../model/practice.models';
import { TechnologySelectorComponent } from './technology-selector.component';

@Component({
  selector: 'app-practice-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, TechnologySelectorComponent],
  templateUrl: './practice-dashboard.component.html',
})
export class PracticeDashboardComponent implements OnInit {
  constructor(private readonly practiceApi: PracticeApiService) {}
  technologies: Technology[] = [
    { id: 'dotnet', name: '.NET', available: false },
    { id: 'angular', name: 'Angular', available: false },
    { id: 'python', name: 'Python', available: true },
  ];
  selectedTechnology = 'Python';
  sections: string[] = [];
  selectedSection = '';
  questions: Question[] = [];
  filteredQuestions: Question[] = [];
  trackCounts: Record<string, number> = { '.NET': 0, Angular: 0, Python: 0 };
  flipped = new Set<number>();
  randomMode = false;
  randomDeck: Question[] = [];
  randomIndex = 0;
  search = '';
  loading = true;
  error = '';

  ngOnInit(): void {
    this.practiceApi.getTechnologies().subscribe({
      next: (tracks) => { this.technologies = tracks; this.loadQuestions(); },
      error: () => this.loadQuestions(),
    });
  }

  selectTechnology(name: string): void {
    this.selectedTechnology = name;
    this.selectedSection = '';
    this.search = '';
    this.flipped.clear();
    this.loadQuestions();
  }

  loadQuestions(): void {
    this.loading = true;
    this.error = '';
    this.flipped.clear();
    this.practiceApi.getSections(this.selectedTechnology).subscribe({
      next: (sections) => this.sections = sections,
      error: () => this.sections = [],
    });
    this.practiceApi.getQuestions(this.selectedTechnology, this.selectedSection).subscribe({
      next: (items) => {
        this.questions = items;
        this.trackCounts[this.selectedTechnology] = items.length;
        this.filterQuestions();
        this.loading = false;
      },
      error: (err) => { this.error = err?.message || 'Check that the FastAPI server is running.'; this.loading = false; },
    });
  }

  filterQuestions(): void {
    const term = this.search.trim().toLowerCase();
    this.filteredQuestions = term ? this.questions.filter((item) => `${item.question} ${item.answer} ${item.section}`.toLowerCase().includes(term)) : this.questions;
    if (this.randomMode) this.shuffleRandomDeck();
  }

  flip(id: number): void {
    const updated = new Set(this.flipped);
    updated.has(id) ? updated.delete(id) : updated.add(id);
    this.flipped = updated;
  }

  toggleRandomMode(): void {
    this.randomMode = !this.randomMode;
    this.flipped.clear();
    if (this.randomMode) this.shuffleRandomDeck();
  }

  shuffleRandomDeck(): void {
    this.randomDeck = [...this.filteredQuestions];
    for (let i = this.randomDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.randomDeck[i], this.randomDeck[j]] = [this.randomDeck[j], this.randomDeck[i]];
    }
    this.randomIndex = 0;
    this.flipped.clear();
  }

  nextRandomCard(): void {
    if (!this.randomDeck.length) return;
    if (this.randomIndex === this.randomDeck.length - 1) this.shuffleRandomDeck();
    else this.randomIndex++;
    this.flipped.clear();
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      document.querySelector<HTMLInputElement>('.search-box input')?.focus();
    }
  }
}
