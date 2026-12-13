
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { ApiService } from '../../core/services/api.service';
import { Project } from '../../core/models/models';

@Component({
    selector: 'app-admin',
    standalone: true,
    imports: [FormsModule, NavbarComponent],
    template: `
        <app-navbar></app-navbar>

        <main class="container py-4">

            <div class="d-flex justify-content-between align-items-center mb-4">
                <div>
                    <h2 class="mb-1">Project Administration</h2>
                    <p class="text-secondary mb-0">
                        Manage your application projects.
                    </p>
                </div>

                <span class="badge text-bg-primary">
                    Administrator
                </span>
            </div>

            @if (loading) {
                <div class="text-center py-5">
                    <div class="spinner-border text-primary"></div>
                    <p class="text-secondary mt-2">Loading projects...</p>
                </div>
            } @else {

                <div class="row g-4">

                    <!-- Project list -->
                    <div class="col-lg-4">
                        <div class="card shadow-sm">
                            <div class="card-header bg-white">
                                <h5 class="mb-0">Projects</h5>
                            </div>

                            <div class="list-group list-group-flush">

                                @for (project of projects; track project.id) {
                                    <button
                                        type="button"
                                        class="list-group-item list-group-item-action"
                                        [class.active]="selectedProject?.id === project.id"
                                        (click)="selectProject(project)">

                                        <div class="d-flex justify-content-between align-items-center">
                                            <strong>{{ project.name }}</strong>

                                            <span
                                                class="badge"
                                                [class.text-bg-success]="isActive(project)"
                                                [class.text-bg-secondary]="!isActive(project)">
                                                {{ isActive(project) ? 'Active' : 'Inactive' }}
                                            </span>
                                        </div>

                                        <small
                                            [class.text-white-50]="selectedProject?.id === project.id"
                                            [class.text-secondary]="selectedProject?.id !== project.id">
                                            {{ project.client || 'No client specified' }}
                                        </small>
                                    </button>
                                } @empty {
                                    <div class="p-3 text-secondary">
                                        No projects found.
                                    </div>
                                }

                            </div>
                        </div>
                    </div>

                    <!-- Project editor -->
                    <div class="col-lg-8">

                        @if (selectedProject) {
                            <div class="card shadow-sm">

                                <div class="card-header bg-white">
                                    <h5 class="mb-0">Edit project</h5>
                                    <small class="text-secondary">
                                        Project ID: {{ selectedProject.id }}
                                    </small>
                                </div>

                                <div class="card-body">

                                    @if (successMessage) {
                                        <div class="alert alert-success">
                                            {{ successMessage }}
                                        </div>
                                    }

                                    @if (errorMessage) {
                                        <div class="alert alert-danger">
                                            {{ errorMessage }}
                                        </div>
                                    }

                                    <form (ngSubmit)="saveProject()">

                                        <div class="mb-3">
                                            <label class="form-label">
                                                Project name *
                                            </label>

                                            <input
                                                type="text"
                                                class="form-control"
                                                name="name"
                                                [(ngModel)]="form.name"
                                                maxlength="150"
                                                required>
                                        </div>

                                        <div class="mb-3">
                                            <label class="form-label">
                                                Description
                                            </label>

                                            <textarea
                                                class="form-control"
                                                name="description"
                                                [(ngModel)]="form.description"
                                                rows="3">
                                            </textarea>
                                        </div>

                                        <div class="row">
                                            <div class="col-md-6 mb-3">
                                                <label class="form-label">
                                                    Client
                                                </label>

                                                <input
                                                    type="text"
                                                    class="form-control"
                                                    name="client"
                                                    [(ngModel)]="form.client">
                                            </div>

                                            <div class="col-md-6 mb-3">
                                                <label class="form-label">
                                                    Reference
                                                </label>

                                                <input
                                                    type="text"
                                                    class="form-control"
                                                    name="reference"
                                                    [(ngModel)]="form.reference">
                                            </div>
                                        </div>

                                        <div class="form-check form-switch mb-4">
                                            <input
                                                class="form-check-input"
                                                type="checkbox"
                                                id="projectActive"
                                                name="active"
                                                [(ngModel)]="form.active">

                                            <label
                                                class="form-check-label"
                                                for="projectActive">
                                                Project active
                                            </label>
                                        </div>

                                        <div class="d-flex justify-content-between">
                                            <button
                                                type="button"
                                                class="btn btn-outline-secondary"
                                                (click)="resetForm()">
                                                Reset changes
                                            </button>

                                            <button
                                                type="submit"
                                                class="btn btn-primary"
                                                [disabled]="saving || !form.name.trim()">

                                                @if (saving) {
                                                    <span class="spinner-border spinner-border-sm me-2"></span>
                                                    Saving...
                                                } @else {
                                                    <i class="bi bi-save me-2"></i>
                                                    Save changes
                                                }
                                            </button>
                                        </div>

                                    </form>
                                </div>
                            </div>
                        } @else {
                            <div class="card shadow-sm">
                                <div class="card-body text-center py-5">
                                    <i class="bi bi-folder2-open fs-1 text-secondary"></i>
                                    <h5 class="mt-3">Select a project</h5>
                                    <p class="text-secondary mb-0">
                                        Choose a project from the list to edit its details.
                                    </p>
                                </div>
                            </div>
                        }

                    </div>
                </div>
            }
        </main>
    `
})
export class AdminComponent implements OnInit {

    projects: Project[] = [];
    selectedProject: Project | null = null;

    loading = true;
    saving = false;

    successMessage = '';
    errorMessage = '';

    form = {
        name: '',
        description: '',
        client: '',
        reference: '',
        active: true
    };

    constructor(private api: ApiService) {}

    ngOnInit(): void {
        this.loadProjects();
    }

    loadProjects(): void {
        this.loading = true;

        this.api.getProjects('admin').subscribe({
            next: (projects: Project[]) => {
                this.projects = projects;

                if (projects.length > 0) {
                    this.selectProject(projects[0]);
                }

                this.loading = false;
            },
            error: error => {
                console.error('Could not load projects:', error);
                this.errorMessage = 'Could not load projects.';
                this.loading = false;
            }
        });
    }

    selectProject(project: Project): void {
        this.selectedProject = project;

        this.form = {
            name: project.name,
            description: project.description || '',
            client: project.client || '',
            reference: project.reference || '',
            active: this.isActive(project)
        };

        this.successMessage = '';
        this.errorMessage = '';
    }

    isActive(project: Project): boolean {
        return project.active === true || project.active === 1;
    }

    resetForm(): void {
        if (this.selectedProject) {
            this.selectProject(this.selectedProject);
        }
    }

    saveProject(): void {
        if (!this.selectedProject || !this.form.name.trim()) {
            return;
        }

        this.saving = true;
        this.successMessage = '';
        this.errorMessage = '';

        const projectId = this.selectedProject.id;

        this.api.updateProject(projectId, {
            name: this.form.name.trim(),
            description: this.form.description.trim(),
            client: this.form.client.trim(),
            reference: this.form.reference.trim(),
            active: this.form.active
        }).subscribe({
            next: response => {
                const updatedProject: Project = response.project;

                this.projects = this.projects.map(project =>
                    project.id === projectId ? updatedProject : project
                );

                this.selectedProject = updatedProject;
                this.selectProject(updatedProject);

                this.successMessage = 'Project updated successfully.';
                this.saving = false;
            },
            error: error => {
                console.error('Could not update project:', error);

                this.errorMessage =
                    error.error?.message || 'Could not save project changes.';

                this.saving = false;
            }
        });
    }
}
