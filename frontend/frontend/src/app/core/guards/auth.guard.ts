import { inject } from '@angular/core';
import {
    CanActivateFn,
    Router
} from '@angular/router';

import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {

    const auth = inject(AuthService);
    const router = inject(Router);

    if (auth.isLoggedIn()) {
        return true;
    }

    return router.createUrlTree(['/login']);
};

export const permissionGuard: CanActivateFn = (route) => {

    const auth = inject(AuthService);
    const router = inject(Router);

    const permission = route.data['permission'];

    if (
        auth.isLoggedIn() &&
        (
            auth.getGrant(permission) ||
            auth.getGrant('admin')
        )
    ) {
        return true;
    }

    return router.createUrlTree(['/dashboard']);
};