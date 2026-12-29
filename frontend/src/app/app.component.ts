import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { BackendHealthService } from './features/backend-startup/data-access/backend-health.service';
import { StartupLoadingComponent } from './features/backend-startup/ui/startup-loading.component';
import { AdminPageComponent } from './features/admin/components/admin-page.component';
import { PracticeDashboardComponent } from './features/practice/components/practice-dashboard.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, AdminPageComponent, PracticeDashboardComponent, StartupLoadingComponent],
  templateUrl: './app.component.html',
})
export class AppComponent implements OnInit {
  constructor(private readonly backendHealth: BackendHealthService) {}
  backendReady = false;
  isAdminPage = window.location.pathname.replace(/\/+$/, '') === '/admin';

  ngOnInit(): void {
    this.backendHealth.waitUntilReady().subscribe(() => this.backendReady = true);
  }
}
