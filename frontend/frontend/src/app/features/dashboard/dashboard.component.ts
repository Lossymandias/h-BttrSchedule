import { Component, OnInit } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { ApiService } from '../../core/services/api.service';

import { Project } from '../../core/models/models';

import { NavbarComponent } from '../../shared/navbar/navbar.component';
import { ContactAdminComponent } from '../../shared/contact-admin/contact-admin.component';

@Component({
    selector: 'app-dashboard',
    standalone: true,
    imports: [
        RouterLink,
        TitleCasePipe,
        NavbarComponent,
        ContactAdminComponent
    ],
    template: `
        <app-navbar></app-navbar>

        <div class="dashboard-canvas">

            <!-- Pure CSS rotated abstract blue shapes in the bottom-left background -->
            <div class="bg-abstract-layer" aria-hidden="true">
                <span class="bg-square sq-1"></span>
                <span class="bg-square sq-2"></span>
                <span class="bg-square sq-3"></span>
            </div>

            <main class="container-fluid p-4 position-relative z-1">

                <div class="text-center my-5">
                    <h1 class="fw-bold text-dark">BttrSchedule</h1>
                    <p class="text-secondary">
                        Make Patient Indexing Easy
                    </p>
                </div>

                <div class="container">

                  <div class="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">

                        <h5 class="fw-semibold text-dark mb-0">
                            Available permissions
                        </h5>

                        @if (isAdmin) {
                            <a
                                routerLink="/projects/new"
                                class="btn btn-primary">
                                <i class="bi bi-plus-circle me-2"></i>
                                Create Project
                            </a>
                        }

                    </div>

                    <div class="row g-4">

                        @for (grant of auth.grants; track grant.permission) {

                            <div class="col-12 col-md-6 col-lg-4">

                                <div class="card permission-card h-100">

                                    <div class="card-body">

                                        <h5 class="card-title fw-semibold text-dark">
                                            {{ grant.permission | titlecase }}
                                        </h5>

                                        <p class="text-secondary">
                                            {{ grant.description }}
                                        </p>

                                        <hr class="border-light-subtle">
                                            @if (grant.permission === 'admin') {

                                                <a
                                                    class="project-item project-link"
                                                    routerLink="/admin">

                                                    <span>
                                                        Manage Projects
                                                    </span>

                                                    <i class="bi bi-arrow-right"></i>
                                                </a>

                                            } @else {

                                                <h6 class="mb-3 text-secondary fw-semibold">
                                                    Accessible projects
                                                </h6>

                                                @if (grant.projects.length) {

                                                    @for (projectId of getProjectsForGrant(grant); track projectId) {

                                                        <a
                                                            class="project-item project-link"
                                                            [routerLink]="getProjectRoute(grant.permission, projectId)">

                                                            <span>
                                                                {{ getProjectName(projectId) }}
                                                            </span>

                                                            <i class="bi bi-arrow-right"></i>
                                                        </a>

                                                    }

                                                } @else {

                                                    <p class="text-secondary small mb-0">
                                                        No assigned projects
                                                    </p>

                                                }

                                            }

                                    </div>

                                </div>

                            </div>

                        }

                    </div>

                    <div class="text-center mt-5">
                        <app-contact-admin
                            label="Didn't find the permission you need? Contact administrator">
                        </app-contact-admin>
                    </div>

                </div>

            </main>

        </div>
    `,
    styles: [`
        .dashboard-canvas {
            position: relative;
            min-height: calc(100vh - 56px);
            background: linear-gradient(160deg, #ffffff 0%, #f5f9ff 55%, #eaf2ff 100%);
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
            filter: blur(46px);
            opacity: 0.72;
        }

        .sq-1 {
            width: 340px;
            height: 340px;
            left: -75px;
            bottom: -95px;
            background: rgba(13, 110, 253, 0.22);
            transform: rotate(24deg);
        }

        .sq-2 {
            width: 270px;
            height: 270px;
            left: 115px;
            bottom: -55px;
            background: rgba(56, 152, 255, 0.28);
            transform: rotate(45deg);
        }

        .sq-3 {
            width: 210px;
            height: 210px;
            left: 20px;
            bottom: 135px;
            background: rgba(147, 197, 253, 0.36);
            transform: rotate(14deg);
        }

        .permission-card {
            background: rgba(255, 255, 255, 0.9);
            backdrop-filter: blur(8px);
            border: 1px solid rgba(13, 110, 253, 0.14);
            border-radius: 10px;
            box-shadow: 0 6px 20px rgba(13, 71, 161, 0.05);
            transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
        }

        .permission-card:hover {
            transform: translateY(-2px);
            border-color: rgba(13, 110, 253, 0.32);
            box-shadow: 0 10px 26px rgba(13, 71, 161, 0.1);
        }

        .project-item {
            padding: 9px 10px;
            border-bottom: 1px solid #edf2f7;
            border-radius: 6px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 14px;
            transition: background-color .15s ease, color .15s ease, padding-left .15s ease;
        }

        .project-item:last-child {
            border-bottom: none;
        }

        .project-link {
            color: #1e293b;
            text-decoration: none;
            cursor: pointer;
        }

        .project-link:hover {
            color: #0b5ed7;
            background: #eef5ff;
            padding-left: 14px;
        }

        .permission-btn {
            border-color: rgba(13, 110, 253, 0.35);
            color: #0b5ed7;
        }

        .permission-btn:hover {
            background-color: #0d6efd;
            border-color: #0d6efd;
            color: #ffffff;
        }
    `]
})
export class DashboardComponent implements OnInit {

    projects: Project[] = [];

    constructor(
        public auth: AuthService,
        private api: ApiService
    ) {}
    
    get isAdmin(): boolean {
        return this.auth.grants.some(
            grant => grant.permission === 'admin'
        );
    }
    
    ngOnInit(): void {
        const permission = this.isAdmin ? 'admin' : 'viewer';

        this.api.getProjects(permission).subscribe({
            next: projects => {
                this.projects = projects;
                console.log('Loaded projects:', projects);
            },
            error: error => {
                console.error('Could not load projects:', error);
                this.projects = [];
            }
        });
    }

    getProjectsForGrant(grant: any): (number | string)[] {
    if (grant.permission === 'admin') {
        return this.projects.map(project => project.id);
    }

    return grant.projects || [];
    }

    getProjectName(projectId: number | string): string {
        const project = this.projects.find(
            p => Number(p.id) === Number(projectId)
        );

        return project?.name || `Project #${projectId}`;
    }

    getRoute(permission: string): string {
        const routes: Record<string, string> = {
            meetings: '/meetings',
            viewer: '/viewer',
            editor: '/editor',
            admin: '/admin'
        };

        return routes[permission] || `/${permission}`;
    }

    getProjectRoute(permission: string, projectId: number | string): any[] {

        if (permission === 'schedule_upload') {
            return ['/schedule-builder', projectId];
        }

        if (permission === 'admin') {
            return ['/admin'];
        }

        return [this.getRoute(permission), projectId];
    }
}