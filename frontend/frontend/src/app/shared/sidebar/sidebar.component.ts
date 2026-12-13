import { Component } from '@angular/core';

@Component({
    selector: 'app-sidebar',
    standalone: true,
    template: `
        <div class="border-end bg-white h-100 p-3">
            <h6 class="text-secondary">NAVIGATION</h6>
            <ng-content></ng-content>
        </div>
    `
})
export class SidebarComponent {}