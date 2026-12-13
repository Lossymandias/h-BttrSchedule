
import { Routes } from '@angular/router';

import { authGuard, permissionGuard } from './core/guards/auth.guard';

import { LoginComponent } from './features/login/login.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { ProjectSelectorComponent } from './features/meetings/project-selector/project-selector.component';
import { MeetingListComponent } from './features/meetings/meeting-list/meeting-list.component';
import { MeetingDetailComponent } from './features/meetings/meeting-detail/meeting-detail.component';
import { PlaceholderComponent } from './features/placeholder/placeholder.component';
import { ScheduleBuilderComponent } from './features/schedule-builder/schedule-builder.component';
import { CreateProjectComponent } from './features/create-project/create-project.component';
import { AdminComponent } from './features/admin/admin.component';

export const routes: Routes = [
    { path: 'login', component: LoginComponent },

    {
        path: 'dashboard',
        component: DashboardComponent,
        canActivate: [authGuard]
    },

    {
        path: 'meetings',
        component: ProjectSelectorComponent,
        canActivate: [authGuard, permissionGuard],
        data: { permission: 'meetings' }
    },

    {
        path: 'meetings/:projectId',
        component: MeetingListComponent,
        canActivate: [authGuard, permissionGuard],
        data: { permission: 'meetings' }
    },

    {
        path: 'meetings/:projectId/:meetingId',
        component: MeetingDetailComponent,
        canActivate: [authGuard, permissionGuard],
        data: { permission: 'meetings' }
    },

    {
        path: 'viewer',
        component: ProjectSelectorComponent,
        canActivate: [authGuard, permissionGuard],
        data: { permission: 'viewer' }
    },

    {
        path: 'viewer/:projectId',
        component: PlaceholderComponent,
        canActivate: [authGuard, permissionGuard],
        data: { permission: 'viewer' }
    },

    {
        path: 'editor',
        component: PlaceholderComponent,
        canActivate: [authGuard, permissionGuard],
        data: { permission: 'editor' }
    },

    {
        path: 'schedule-builder/:projectId',
        component: ScheduleBuilderComponent,
        canActivate: [authGuard, permissionGuard],
        data: { permission: 'schedule_upload' }
    },
    {
    path: 'admin',
    component: AdminComponent,
    canActivate: [authGuard, permissionGuard],
    data: { permission: 'admin' }
    }
    ,{
        path: 'projects/new',
        component: CreateProjectComponent,
        canActivate: [authGuard, permissionGuard],
        data: { permission: 'admin' }
    },

    { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    { path: '**', redirectTo: 'dashboard' }
];
