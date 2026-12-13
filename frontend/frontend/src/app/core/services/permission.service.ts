import { Injectable } from '@angular/core';
import { AuthService } from './auth.service';

@Injectable({
    providedIn: 'root'
})
export class PermissionService {

    constructor(private auth: AuthService) {}

    hasPermission(permission: string): boolean {
        return !!(
            this.auth.getGrant(permission) ||
            this.auth.getGrant('admin')
        );
    }

    canEditMeetings(): boolean {
        return this.hasPermission('meetings');
    }

    getProjects(permission: string): number[] {
        return this.auth.getGrant(permission)?.projects ?? [];
    }
}