import { Component, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';

import { Project } from '../../../core/models/models';

import { NavbarComponent } from '../../../shared/navbar/navbar.component';

@Component({
    selector: 'app-project-selector',
    standalone: true,
    imports: [
        RouterLink,
        NavbarComponent
    ],
    template: `
        <app-navbar></app-navbar>

        <div class="selector-canvas">

            <!-- Soft rotated teal-blue & cornflower shapes in the top-left / upper-middle background -->
            <div class="bg-abstract-layer" aria-hidden="true">
                <span class="bg-square sq-1"></span>
                <span class="bg-square sq-2"></span>
                <span class="bg-square sq-3"></span>
            </div>

            <main class="container py-4 position-relative z-1">

                <div class="mb-4">
                    <div class="d-flex align-items-center gap-2 mb-2">
                        <a routerLink="/" class="btn btn-sm btn-light home-link-btn">
                            <i class="bi bi-house-door me-1"></i>
                            Home
                        </a>
                        <span class="section-pill">
                            <i class="bi bi-camera-video me-1"></i>
                            Workspace
                        </span>
                    </div>

                    <h3 class="mb-1 fw-bold text-dark">Meetings</h3>
                    <p class="text-secondary mb-0">
                        Select a project to continue
                    </p>
                </div>

                @if (loading) {

                    <div class="text-center p-5 selector-card">
                        <div class="spinner-border text-primary"></div>
                    </div>

                } @else {

                    <div class="d-flex flex-column gap-3">

                        @for (project of projects; track project.id) {

                            <button
                                type="button"
                                class="selector-card project-card-btn text-start p-4"
                                (click)="openProject(project.id)"
                            >

                                <div class="d-flex justify-content-between align-items-center gap-3 position-relative z-1">

                                    <div class="d-flex align-items-start gap-3">
                                        <span class="project-icon-wrap mt-1">
                                            <i class="bi bi-folder2-open"></i>
                                        </span>

                                        <div>
                                            <div class="d-flex align-items-center gap-2 flex-wrap mb-1">
                                                <h5 class="mb-0 fw-semibold text-dark">{{ project.name }}</h5>
                                                <span class="badge rounded-pill bg-primary-subtle text-primary small">
                                                    #{{ project.id }}
                                                </span>
                                            </div>

                                            <p class="text-secondary mb-2">
                                                {{ project.description }}
                                            </p>

                                            <small class="client-badge">
                                                <i class="bi bi-building me-1"></i>
                                                Client: {{ project.client }}
                                            </small>
                                        </div>
                                    </div>

                                    <i class="bi bi-arrow-right fs-5 arrow-icon"></i>

                                </div>

                            </button>

                        }

                    </div>

                    @if (!projects.length) {
                        <div class="selector-card p-4 text-center text-secondary">
                            <i class="bi bi-inbox fs-4 d-block mb-2 text-primary"></i>
                            No projects available.
                        </div>
                    }

                }

            </main>

        </div>
    `,
    styles: [`
        .selector-canvas {
            position: relative;
            min-height: calc(100vh - 56px);
            background: linear-gradient(155deg, #ffffff 0%, #f4faff 50%, #e6f3ff 100%);
            overflow: hidden;
        }

        .bg-abstract-layer {
            position: absolute;
            inset: 0;
            pointer-events: none;
            z-index: 0;
            overflow: hidden;
        }

        .bg-square {
            position: absolute;
            border-radius: 36px;
            filter: blur(50px);
            opacity: 0.72;
        }

        /* Positioned in top-left / upper-center with a cyan-blue & cornflower tint */
        .sq-1 {
            width: 330px;
            height: 330px;
            left: -70px;
            top: -55px;
            background: rgba(6, 182, 212, 0.18); /* soft cyan-aqua */
            transform: rotate(32deg);
        }

        .sq-2 {
            width: 260px;
            height: 260px;
            left: 145px;
            top: 45px;
            background: rgba(59, 130, 246, 0.2); /* cornflower blue */
            transform: rotate(16deg);
        }

        .sq-3 {
            width: 210px;
            height: 210px;
            left: 25px;
            top: 185px;
            background: rgba(165, 243, 252, 0.38); /* pale ice cyan */
            transform: rotate(48deg);
        }

        .home-link-btn {
            background: rgba(255, 255, 255, 0.88);
            border: 1px solid rgba(13, 110, 253, 0.2);
            color: #1d4ed8;
            border-radius: 8px;
        }

        .home-link-btn:hover {
            background: #eef5ff;
            color: #0b5ed7;
        }

        .section-pill {
            display: inline-flex;
            align-items: center;
            padding: 4px 10px;
            border-radius: 999px;
            background: #eef6ff;
            border: 1px solid #d4e8ff;
            color: #0369a1;
            font-size: 0.85rem;
            font-weight: 500;
        }

        .selector-card {
            background: rgba(255, 255, 255, 0.9);
            backdrop-filter: blur(8px);
            border: 1px solid rgba(14, 165, 233, 0.16);
            border-radius: 12px;
            box-shadow: 0 6px 20px rgba(13, 71, 161, 0.05);
        }

        .project-card-btn {
            position: relative;
            overflow: hidden;
            width: 100%;
            cursor: pointer;
            transition:
                transform 0.25s cubic-bezier(0.22, 1, 0.36, 1),
                box-shadow 0.25s cubic-bezier(0.22, 1, 0.36, 1),
                border-color 0.25s ease;
        }

        /* Smooth light-blue sweep on hover/press (no dark flash) */
        .project-card-btn::before {
            content: '';
            position: absolute;
            inset: 0;
            background: linear-gradient(90deg, rgba(224, 242, 254, 0.45) 0%, rgba(219, 234, 254, 0.25) 100%);
            transform: scaleX(0);
            transform-origin: left center;
            transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
            z-index: 0;
        }

        .project-card-btn:hover {
            transform: translateY(-2px);
            border-color: rgba(14, 165, 233, 0.38);
            box-shadow: 0 10px 26px rgba(13, 71, 161, 0.09);
        }

        .project-card-btn:hover::before,
        .project-card-btn:active::before {
            transform: scaleX(1);
        }

        .project-card-btn:active {
            background-color: #f0f8ff;
        }

        .project-icon-wrap {
            width: 40px;
            height: 40px;
            border-radius: 10px;
            background: #eef6ff;
            color: #0284c7;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-size: 1.15rem;
            flex-shrink: 0;
            transition: background-color 0.3s ease, color 0.3s ease, transform 0.3s ease;
        }

        .project-card-btn:hover .project-icon-wrap {
            background: #e0f2fe;
            color: #0369a1;
            transform: scale(1.06);
        }

        .client-badge {
            display: inline-flex;
            align-items: center;
            color: #475569;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            padding: 3px 9px;
            border-radius: 6px;
        }

        .arrow-icon {
            color: #64748b;
            transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), color 0.25s ease;
        }

        .project-card-btn:hover .arrow-icon {
            color: #0284c7;
            transform: translateX(4px);
        }
    `]
})
export class ProjectSelectorComponent implements OnInit {

    projects: Project[] = [];
    loading = true;

    constructor(
        private api: ApiService,
        private router: Router,
        public auth: AuthService
    ) {}

    ngOnInit(): void {

        const permission =
            this.auth.getGrant('meetings') ? 'meetings' : 'viewer';

        this.api.getProjects(permission).subscribe({

            next: data => {
                this.projects = data;
                this.loading = false;
            },

            error: () => {
                this.loading = false;
            }

        });
    }

    openProject(id: number): void {

        const permission =
            this.auth.getGrant('meetings') ? 'meetings' : 'viewer';

        this.router.navigate([
            permission === 'meetings' ? '/meetings' : '/viewer',
            id
        ]);
    }
}