import { CommonModule } from '@angular/common';
import { Component, HostListener, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PracticeApiService } from '../data-access/practice-api.service';
import type { NewQuestion, Question, Technology } from '../model/practice.models';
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
  showAddForm = false;
  saving = false;
  formMessage = '';
  createSections: string[] = [];
  createTopicMode: 'existing' | 'new' = 'existing';
  newTopicName = '';
  newQuestion: NewQuestion = { technology: 'Python', section: '', question: '', answer: '' };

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

  toggleAddForm(): void {
    this.showAddForm = !this.showAddForm;
    this.formMessage = '';
    if (!this.showAddForm) return;
    this.newQuestion = { technology: this.selectedTechnology, section: '', question: '', answer: '' };
    this.newTopicName = '';
    this.createTopicMode = 'existing';
    this.loadCreateSections();
  }

  loadCreateSections(): void {
    this.newQuestion.section = '';
    this.createSections = [];
    this.practiceApi.getSections(this.newQuestion.technology).subscribe({
      next: (sections) => {
        this.createSections = sections;
        this.createTopicMode = sections.length ? 'existing' : 'new';
      },
      error: () => {
        this.createSections = [];
        this.createTopicMode = 'new';
      },
    });
  }

  createQuestion(): void {
    const section = this.createTopicMode === 'new' ? this.newTopicName.trim() : this.newQuestion.section;
    if (!this.newQuestion.technology || !section) {
      this.formMessage = 'Choose a track and topic.';
      return;
    }
    this.saving = true;
    this.formMessage = '';
    const newCard = { ...this.newQuestion, section };
    this.practiceApi.createQuestion(newCard).subscribe({
      next: () => {
        this.selectedTechnology = newCard.technology;
        this.sections = [...new Set([...this.createSections, section])];
        this.selectedSection = section;
        this.newQuestion = { technology: this.selectedTechnology, section: '', question: '', answer: '' };
        this.newTopicName = '';
        this.formMessage = 'Card saved.';
        this.loadQuestions();
        this.showAddForm = false;
        this.saving = false;
      },
      error: () => { this.formMessage = 'Could not save this card. Check the API and try again.'; this.saving = false; },
    });
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      document.querySelector<HTMLInputElement>('.search-box input')?.focus();
    }
  }
}
