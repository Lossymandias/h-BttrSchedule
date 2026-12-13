import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
import { AuthService } from '../../core/services/auth.service';

import { ContactAdminComponent } from '../contact-admin/contact-admin.component';

@Component({
    selector: 'app-navbar',
    standalone: true,
    template: `
        <nav class="navbar bg-white border-bottom px-4 py-3">

            <div class="d-flex align-items-center gap-3">

                <button
                    class="btn btn-light"
                    (click)="toggleMenu()"
                >
                    <i [class]="menuOpen ? 'bi bi-x-lg fs-5' : 'bi bi-list fs-4'"></i>
                </button>

                <span class="brand-badge">
                    <i class="bi bi-calendar2-heart-fill"></i>
                </span>

                <strong class="fs-5">BttrSchedule</strong>

            </div>

            <div class="d-flex align-items-center gap-3">

                <span class="user-pill text-secondary">
                    <i class="bi bi-person-circle text-primary"></i>
                    {{ auth.currentUser?.username }}
                </span>

                <button
                    class="btn btn-light"
                    (click)="logout()"
                >
                    <i class="bi bi-box-arrow-right"></i>
                    Logout
                </button>

            </div>
        </nav>

        <div
            class="sidebar-overlay"
            [class.visible]="menuOpen"
            (click)="menuOpen = false"
        ></div>

        <aside
            class="sidebar"
            [class.open]="menuOpen"
        >
            <div class="p-4 border-bottom d-flex align-items-center justify-content-between">
                <span class="fw-semibold small text-uppercase text-secondary tracking-wide">
                    <i class="bi bi-compass text-primary me-2"></i>Application Menu
                </span>
                <button
                    type="button"
                    class="btn btn-sm btn-light border-0"
                    (click)="menuOpen = false"
                    aria-label="Close menu"
                >
                    <i class="bi bi-x-lg"></i>
                </button>
            </div>

            <div class="list-group list-group-flush">

                @for (grant of auth.grants; track grant.permission) {

                    <a
                        class="list-group-item list-group-item-action menu-item py-3 d-flex align-items-center justify-content-between"
                        [routerLink]="getRoute(grant.permission)"
                        routerLinkActive="is-selected"
                        (click)="menuOpen = false"
                    >
                        <span class="d-flex align-items-center gap-3 position-relative z-1">
                            <span class="menu-icon-wrap">
                                <i class="bi" [class]="getPermissionIcon(grant.permission)"></i>
                            </span>
                            <span class="menu-label">{{ grant.permission | titlecase }}</span>
                        </span>
                        <i class="bi bi-chevron-right menu-arrow small position-relative z-1"></i>
                    </a>

                }

            </div>

            <div class="p-3 mt-3">
                <app-contact-admin></app-contact-admin>
            </div>

        </aside>
    `,
    styles: [`
        .brand-badge {
            width: 34px;
            height: 34px;
            border-radius: 9px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            background: #eef5ff;
            color: #0d6efd;
            font-size: 1.05rem;
        }

        .user-pill {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 5px 10px;
            border-radius: 999px;
            background: #f5f9ff;
            border: 1px solid #e2ecfc;
            font-size: 0.9rem;
        }

        .menu-item {
            position: relative;
            overflow: hidden;
            border-color: #f1f5f9;
            background-color: #ffffff;
            color: #1e293b;
            transition:
                background-color 0.35s cubic-bezier(0.22, 1, 0.36, 1),
                color 0.35s cubic-bezier(0.22, 1, 0.36, 1),
                padding-left 0.3s cubic-bezier(0.22, 1, 0.36, 1);
        }

        /* Soft left-to-right light-blue wash on hover/active/selected */
        .menu-item::before {
            content: '';
            position: absolute;
            inset: 0;
            background: linear-gradient(90deg, rgba(13, 110, 253, 0.14) 0%, rgba(147, 197, 253, 0.22) 100%);
            transform: scaleX(0);
            transform-origin: left center;
            transition: transform 0.38s cubic-bezier(0.22, 1, 0.36, 1);
            z-index: 0;
        }

        /* Left accent bar that smoothly grows in when selected */
        .menu-item::after {
            content: '';
            position: absolute;
            left: 0;
            top: 18%;
            bottom: 18%;
            width: 4px;
            border-radius: 0 4px 4px 0;
            background: #3b82f6;
            transform: scaleY(0);
            transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
            z-index: 1;
        }

        .menu-icon-wrap {
            width: 30px;
            height: 30px;
            border-radius: 8px;
            background: #f0f6ff;
            color: #2563eb;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-size: 0.95rem;
            flex-shrink: 0;
            transition:
                background-color 0.35s cubic-bezier(0.22, 1, 0.36, 1),
                color 0.35s cubic-bezier(0.22, 1, 0.36, 1),
                transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .menu-arrow {
            color: #94a3b8;
            transition:
                transform 0.3s cubic-bezier(0.22, 1, 0.36, 1),
                color 0.35s cubic-bezier(0.22, 1, 0.36, 1);
        }

        /* Hover & press states: smooth light-blue sweep, never a sudden dark blue flash */
        .menu-item:hover,
        .menu-item:focus-visible {
            background-color: #f8fbff;
            color: #1d4ed8;
            padding-left: 1.25rem;
        }

        .menu-item:hover::before,
        .menu-item:focus-visible::before,
        .menu-item:active::before,
        .menu-item.is-selected::before {
            transform: scaleX(1);
        }

        .menu-item:hover .menu-icon-wrap,
        .menu-item.is-selected .menu-icon-wrap {
            background-color: #dbeafe;
            color: #1d4ed8;
            transform: scale(1.06);
        }

        .menu-item:hover .menu-arrow,
        .menu-item.is-selected .menu-arrow {
            color: #2563eb;
            transform: translateX(3px);
        }

        /* Active route / selected state */
        .menu-item.is-selected {
            background-color: #f4f8ff;
            color: #1d4ed8;
            font-weight: 600;
            padding-left: 1.25rem;
        }

        .menu-item.is-selected::after {
            transform: scaleY(1);
        }

        /* Override Bootstrap's instant dark blue :active flash */
        .menu-item:active {
            background-color: #eef5ff !important;
            color: #1d4ed8 !important;
        }

        .sidebar {
            position: fixed;
            left: -280px;
            top: 0;
            width: 280px;
            height: 100vh;
            background: white;
            z-index: 1050;
            transition: left .25s ease;
            box-shadow: 2px 0 10px rgba(0,0,0,.1);
        }

        .sidebar.open {
            left: 0;
        }

        .sidebar-overlay {
            display: none;
            position: fixed;
            inset: 0;
            background: rgba(0,0,0,.3);
            z-index: 1040;
        }

        .sidebar-overlay.visible {
            display: block;
        }
    `],
    imports: [
        RouterLink,
        RouterLinkActive,
        TitleCasePipe,
        ContactAdminComponent
    ]
})
export class NavbarComponent {

    menuOpen = false;

    constructor(
        public auth: AuthService,
        private router: Router
    ) {}

    toggleMenu(): void {
        this.menuOpen = !this.menuOpen;
    }

    getPermissionIcon(permission: string): string {
        const icons: Record<string, string> = {
            schedule_upload: 'bi-calendar-plus',
            meetings: 'bi-camera-video',
            viewer: 'bi-eye',
            editor: 'bi-pencil-square',
            admin: 'bi-shield-lock',
            users: 'bi-people',
            reports: 'bi-bar-chart-line',
            settings: 'bi-sliders'
        };

        return icons[permission] || 'bi-grid';
    }

    getRoute(permission: string): string {
        return permission === 'meetings'
            ? '/meetings'
            : `/${permission}`;
    }

    logout(): void {
        this.auth.logout();
    }
}