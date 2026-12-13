import { Component, Input } from '@angular/core';

@Component({
    selector: 'app-contact-admin',
    standalone: true,
    template: `
        <a
            class="contact-admin"
            [href]="emailLink"
        >
            <i class="bi bi-envelope"></i>
            {{ label }}
        </a>
    `,
    styles: [`
        .contact-admin {
            color: #777;
            text-decoration: none;
            font-size: 13px;
            cursor: pointer;
        }

        .contact-admin:hover {
            color: #222;
            text-decoration: underline;
        }
    `]
})
export class ContactAdminComponent {

    @Input() label = 'Contact administrator';

    @Input() email = 'admin@company.com';

    get emailLink(): string {
        return `mailto:${this.email}?subject=Application%20support`;
    }
}