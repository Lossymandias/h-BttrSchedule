import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, tap } from 'rxjs';

import {
    LoginResponse,
    User,
    PermissionGrant
} from '../models/models';

@Injectable({
    providedIn: 'root'
})
export class AuthService {

    private readonly API = 'http://localhost:3000/api';

    private userSubject = new BehaviorSubject<User | null>(
        this.loadUser()
    );

    private grantsSubject = new BehaviorSubject<PermissionGrant[]>(
        this.loadGrants()
    );

    user$ = this.userSubject.asObservable();
    grants$ = this.grantsSubject.asObservable();

    constructor(
        private http: HttpClient,
        private router: Router
    ) {}

    private loadUser(): User | null {
        const value = localStorage.getItem('user');
        return value ? JSON.parse(value) : null;
    }

    private loadGrants(): PermissionGrant[] {
        const value = localStorage.getItem('grants');
        return value ? JSON.parse(value) : [];
    }

    login(username: string, password: string) {

        return this.http.post<LoginResponse>(
            `${this.API}/auth/login`,
            { username, password }
        ).pipe(
            tap(response => {
                localStorage.setItem(
                    'user',
                    JSON.stringify(response.user)
                );

                localStorage.setItem(
                    'grants',
                    JSON.stringify(response.grants)
                );

                this.userSubject.next(response.user);
                this.grantsSubject.next(response.grants);
            })
        );
    }

    get currentUser(): User | null {
        return this.userSubject.value;
    }

    get grants(): PermissionGrant[] {
        return this.grantsSubject.value;
    }

    getGrant(permission: string): PermissionGrant | undefined {
        return this.grants.find(
            grant => grant.permission === permission
        );
    }

    getToken(permission: string): string | null {
        return this.getGrant(permission)?.token ?? null;
    }

    isLoggedIn(): boolean {
        return !!this.currentUser && this.grants.length > 0;
    }

    logout(): void {
        localStorage.removeItem('user');
        localStorage.removeItem('grants');

        this.userSubject.next(null);
        this.grantsSubject.next([]);

        this.router.navigate(['/login']);
    }
}