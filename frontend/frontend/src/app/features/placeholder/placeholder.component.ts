import { Component } from '@angular/core';

import { ActivatedRoute } from '@angular/router';

import { NavbarComponent } from '../../shared/navbar/navbar.component';

@Component({
    selector: 'app-placeholder',
    standalone: true,
    imports: [NavbarComponent],
    template: `
        <app-navbar></app-navbar>

        <main class="container p-5">

            <h3>{{ title }}</h3>

            <hr>

            <div class="text-secondary py-5 text-center">
                <i class="bi bi-cone-striped fs-1"></i>

                <p class="mt-3">
                    This section is under development.
                </p>
            </div>

        </main>
    `
})
export class PlaceholderComponent {

    title = '';

    constructor(route: ActivatedRoute) {

        this.title =
            route.snapshot.data['permission'] || 'Section';
    }
}