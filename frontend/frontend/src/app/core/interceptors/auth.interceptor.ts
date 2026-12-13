import {
    HttpInterceptorFn
} from '@angular/common/http';

import { inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {

    const auth = inject(AuthService);

    if (req.url.includes('/auth/login')) {
        return next(req);
    }

    const permission =
        req.headers.get('X-Permission') || 'viewer';

    const token = auth.getToken(permission);

    if (!token) {
        return next(req);
    }

    const authenticatedRequest = req.clone({
        setHeaders: {
            Authorization: `Bearer ${token}`
        },
        headers: req.headers.delete('X-Permission')
    });

    return next(authenticatedRequest);
};