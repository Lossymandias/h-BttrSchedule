
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { ApiService } from '../../core/services/api.service';
import { NavbarComponent } from '../../shared/navbar/navbar.component';

@Component({
    selector: 'app-create-project',
    standalone: true,
    imports: [
        FormsModule,
        NavbarComponent
    ],
    template: `
        <app-navbar></app-navbar>

        <div class="container py-5">

            <div class="row justify-content-center">

                <div class="col-12 col-lg-8">

                    <div class="mb-4">
                        <a
                            routerLink="/dashboard"
                            class="text-decoration-none">
                            <i class="bi bi-arrow-left"></i>
                            Back to dashboard
                        </a>

                        <h2 class="fw-bold mt-4">
                            Create a new project
                        </h2>

                        <p class="text-secondary">
                            Define the project information below.
                        </p>
                    </div>

                    <div class="card shadow-sm border-0">

                        <div class="card-body p-4">

                            <form
                                #projectForm="ngForm"
                                (ngSubmit)="createProject()">

                                <div class="mb-3">
                                    <label class="form-label fw-semibold">
                                        Project name *
                                    </label>

                                    <input
                                        type="text"
                                        class="form-control"
                                        name="name"
                                        [(ngModel)]="project.name"
                                        placeholder="e.g. Barcelona 2027"
                                        maxlength="150"
                                        required>
                                </div>

                                <div class="mb-3">
                                    <label class="form-label fw-semibold">
                                        Description
                                    </label>

                                    <textarea
                                        class="form-control"
                                        name="description"
                                        [(ngModel)]="project.description"
                                        rows="4"
                                        placeholder="Describe the project...">
                                    </textarea>
                                </div>

                                <div class="mb-3">
                                    <label class="form-label fw-semibold">
                                        Client
                                    </label>

                                    <input
                                        type="text"
                                        class="form-control"
                                        name="client"
                                        [(ngModel)]="project.client"
                                        placeholder="Client name">
                                </div>

                                <div class="mb-3">
                                    <label class="form-label fw-semibold">
                                        Reference
                                    </label>

                                    <input
                                        type="text"
                                        class="form-control"
                                        name="reference"
                                        [(ngModel)]="project.reference"
                                        placeholder="Project reference or code">
                                </div>

                                <hr class="my-4">

                                <div class="bg-light rounded p-3 mb-4">

                                    <div class="d-flex align-items-center gap-2">
                                        <i class="bi bi-shield-check text-success fs-5"></i>

                                        <strong>
                                            Administrator access
                                        </strong>
                                    </div>

                                    <p class="small text-secondary mb-0 mt-2">
                                        You will automatically receive
                                        administrator access to this project.
                                    </p>

                                </div>

                                @if (errorMessage) {
                                    <div class="alert alert-danger">
                                        {{ errorMessage }}
                                    </div>
                                }

                                <div class="d-flex justify-content-end gap-2">

                                    <button
                                        type="button"
                                        class="btn btn-outline-secondary"
                                        (click)="goBack()"
                                        [disabled]="saving">
                                        Cancel
                                    </button>

                                    <button
                                        type="submit"
                                        class="btn btn-primary"
                                        [disabled]="saving || projectForm.invalid">

                                        @if (saving) {
                                            <span class="spinner-border spinner-border-sm me-2"></span>
                                            Creating...
                                        } @else {
                                            <i class="bi bi-plus-circle me-2"></i>
                                            Create project
                                        }

                                    </button>

                                </div>

                            </form>

                        </div>

                    </div>

                </div>

            </div>

        </div>
    `,
    styles: [`
        .card {
            border-radius: 12px;
        }

        .form-control {
            padding: 11px 13px;
        }
    `]
})
export class CreateProjectComponent {

    project = {
        name: '',
        description: '',
        client: '',
        reference: ''
    };

    saving = false;
    errorMessage = '';

    constructor(
        private api: ApiService,
        private router: Router
    ) {}

    createProject(): void {
        if (this.saving || !this.project.name.trim()) {
            return;
        }

        this.saving = true;
        this.errorMessage = '';

        const data = {
            name: this.project.name.trim(),
            description: this.project.description.trim(),
            client: this.project.client.trim(),
            reference: this.project.reference.trim()
        };

        this.api.createProject(data).subscribe({
            next: response => {
                console.log('Project created:', response.project);

                this.router.navigate(['/dashboard']);
            },
            error: error => {
                this.errorMessage =
                    error.error?.message ||
                    'An error occurred while creating the project.';

                this.saving = false;
            }
        });
    }

    goBack(): void {
        this.router.navigate(['/dashboard']);
    }
}
