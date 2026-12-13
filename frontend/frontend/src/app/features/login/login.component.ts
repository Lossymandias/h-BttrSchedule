import { Component } from '@angular/core';

import {
    FormBuilder,
    ReactiveFormsModule,
    Validators
} from '@angular/forms';

import { Router } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { ContactAdminComponent } from '../../shared/contact-admin/contact-admin.component';

@Component({
    selector: 'app-login',
    standalone: true,
    imports: [
        ReactiveFormsModule,
        ContactAdminComponent
    ],
    template: `
        <div class="login-page">

            <!-- Soft rotated light-blue & sky-aqua shapes in the bottom-left background -->
            <div class="bg-abstract-layer" aria-hidden="true">
                <span class="bg-square sq-1"></span>
                <span class="bg-square sq-2"></span>
                <span class="bg-square sq-3"></span>
            </div>

            <div class="login-top position-relative z-1">
                <span class="company-name">BttrSchedule</span>
            </div>

            <div class="login-container position-relative z-1 px-3">

                <div class="login-card">

                    <h3 class="mb-2 fw-bold text-dark">Welcome</h3>

                    <p class="text-secondary mb-4">
                        Sign in to your account
                    </p>

                    <form
                        [formGroup]="form"
                        (ngSubmit)="login()"
                    >

                        <div class="mb-3">

                            <label class="form-label fw-medium text-dark">
                                Username
                            </label>

                            <input
                                type="text"
                                class="form-control login-input"
                                formControlName="username"
                                placeholder="Username"
                            >

                        </div>

                        <div class="mb-4">

                            <label class="form-label fw-medium text-dark">
                                Password
                            </label>

                            <input
                                type="password"
                                class="form-control login-input"
                                formControlName="password"
                                placeholder="Password"
                            >

                        </div>

                        @if (error) {
                            <div class="alert alert-danger border-0 shadow-sm">
                                <i class="bi bi-exclamation-circle me-2"></i>
                                {{ error }}
                            </div>
                        }

                        <button
                            class="btn btn-primary login-submit-btn w-100 py-2"
                            type="submit"
                            [disabled]="form.invalid || loading"
                        >
                            @if (loading) {
                                <span class="spinner-border spinner-border-sm me-2"></span>
                            } @else {
                                <i class="bi bi-box-arrow-in-right me-1"></i>
                            }
                            {{ loading ? 'Signing in...' : 'Login' }}
                        </button>

                    </form>

                </div>

            </div>

            <div class="login-footer position-relative z-1 flex-wrap gap-2">
                <app-contact-admin
                    label="Need help? Contact administrator"
                ></app-contact-admin>

                <span class="text-secondary small">
                    Make Patient Indexing Easy
                </span>
            </div>

        </div>
    `,
    styles: [`
        .login-page {
            position: relative;
            min-height: 100vh;
            background: linear-gradient(155deg, #ffffff 0%, #f4f9ff 52%, #e6f2ff 100%);
            display: flex;
            flex-direction: column;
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

        /* Positioned in bottom-left with a sky-blue & aqua-tint mix */
        .sq-1 {
            width: 340px;
            height: 340px;
            left: -80px;
            bottom: -85px;
            background: rgba(14, 165, 233, 0.2);
            transform: rotate(24deg);
        }

        .sq-2 {
            width: 270px;
            height: 270px;
            left: 115px;
            bottom: -45px;
            background: rgba(56, 189, 248, 0.24);
            transform: rotate(46deg);
        }

        .sq-3 {
            width: 215px;
            height: 215px;
            left: 20px;
            bottom: 145px;
            background: rgba(165, 243, 252, 0.36);
            transform: rotate(15deg);
        }

        .login-top {
            padding: 30px 45px;
            text-align: center;
        }

        .company-name {
            font-size: 27px;
            font-weight: 700;
            letter-spacing: 3px;
            color: #0f172a;
        }

        .login-container {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .login-card {
            background: rgba(255, 255, 255, 0.92);
            backdrop-filter: blur(8px);
            width: 100%;
            max-width: 410px;
            padding: 40px;
            border: 1px solid rgba(37, 99, 235, 0.14);
            border-radius: 12px;
            box-shadow: 0 10px 28px rgba(13, 71, 161, 0.06);
        }

        .login-input {
            background-color: rgba(255, 255, 255, 0.96);
            border-color: #dbeafe;
            transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }

        .login-input:focus {
            border-color: #3b82f6;
            box-shadow: 0 0 0 0.2rem rgba(59, 130, 246, 0.16);
        }

        .login-submit-btn {
            transition: transform 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
        }

        .login-submit-btn:hover:not(:disabled) {
            transform: translateY(-1px);
            box-shadow: 0 6px 16px rgba(37, 99, 235, 0.22);
        }

        .login-footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 25px 35px;
        }
    `]
})
export class LoginComponent {

    loading = false;
    error = '';

    form!: ReturnType<FormBuilder['group']>;

    constructor(
        private fb: FormBuilder,
        private auth: AuthService,
        private router: Router
    ) {
        this.form = this.fb.group({
            username: ['', Validators.required],
            password: ['', Validators.required]
        });
    }

    login(): void {

        if (this.form.invalid) return;

        this.loading = true;
        this.error = '';

        const { username, password } = this.form.getRawValue();

        this.auth.login(username!, password!).subscribe({

            next: () => {
                this.router.navigate(['/dashboard']);
            },

            error: (err: any) => {
                this.error =
                    err.error?.message || 'Unable to login';

                this.loading = false;
            }

        });
    }
}