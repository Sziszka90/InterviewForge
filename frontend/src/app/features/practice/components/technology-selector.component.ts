import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import type { Technology } from '../model/practice.models';

@Component({
  selector: 'app-technology-selector',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './technology-selector.component.html',
})
export class TechnologySelectorComponent {
  @Input() technologies: Technology[] = [];
  @Input() selectedTechnology = '';
  @Input() trackCounts: Record<string, number> = {};
  @Output() technologySelected = new EventEmitter<string>();
}
