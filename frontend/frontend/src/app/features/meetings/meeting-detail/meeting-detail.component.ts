
import {
    Component,
    OnInit
} from '@angular/core';

import {
    ActivatedRoute,
    Router,
    RouterLink
} from '@angular/router';

import { FormsModule } from '@angular/forms';

import { ApiService } from '../../../core/services/api.service';
import { PermissionService } from '../../../core/services/permission.service';
import { Meeting } from '../../../core/models/models';
import { NavbarComponent } from '../../../shared/navbar/navbar.component';

interface MeetingDocumentation {
    available: boolean;
    message?: string;
    meetingType?: string;
    cycle?: number;
    fileName?: string;
}

@Component({
    selector: 'app-meeting-detail',
    standalone: true,
    imports: [
        FormsModule,
        RouterLink,
        NavbarComponent
    ],
    template: `
        <app-navbar></app-navbar>

        <div class="detail-canvas">

            <div class="bg-abstract-layer" aria-hidden="true">
                <span class="bg-square sq-1"></span>
                <span class="bg-square sq-2"></span>
                <span class="bg-square sq-3"></span>
            </div>

            <main class="container py-4 position-relative z-1">

                <div class="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-4">

                    <div>
                        <div class="d-flex align-items-center gap-2 mb-2">

                            <a routerLink="/" class="btn btn-sm btn-light home-link-btn">
                                <i class="bi bi-house-door me-1"></i>
                                Home
                            </a>

                            <span class="section-pill">
                                <i class="bi bi-journal-text me-1"></i>
                                Project #{{ projectId }}
                            </span>

                        </div>

                        <h3 class="mb-0 fw-bold text-dark">
                            Meeting details
                        </h3>

                        <p class="text-secondary mb-0">
                            Meeting #{{ meeting?.id }}
                        </p>
                    </div>

                    <div class="d-flex gap-2 flex-wrap">

                        @if (meeting) {
                            <button
                                type="button"
                                class="btn btn-outline-primary builder-secondary-btn"
                                (click)="exportMeetingCsv()">

                                <i class="bi bi-filetype-csv me-1"></i>
                                Export CSV
                            </button>
                        }

                        @if (canEdit) {
                            <label class="btn btn-outline-primary builder-secondary-btn mb-0">

                                <i class="bi bi-upload me-1"></i>
                                Import CSV

                                <input
                                    type="file"
                                    accept=".csv,text/csv"
                                    hidden
                                    (change)="onMeetingCsvSelected($event)">
                            </label>
                        }

                        <button
                            type="button"
                            class="btn btn-outline-primary builder-secondary-btn"
                            (click)="goBack()">

                            <i class="bi bi-arrow-left me-1"></i>
                            Back
                        </button>

                    </div>
                </div>

                @if (meeting) {

                    <div class="row g-4">

                        <!-- LEFT: DOCUMENTATION -->
                        <div class="col-lg-4">

                            <div class="card documentation-card border-0">

                                <div class="card-body p-4">

                                    <div class="documentation-heading mb-3">

                                        <div class="documentation-icon">
                                            <i class="bi bi-file-earmark-pdf"></i>
                                        </div>

                                        <div>
                                            <h5 class="fw-bold mb-0">
                                                Documentation
                                            </h5>

                                            <small class="text-secondary">
                                                Session reference material
                                            </small>
                                        </div>

                                    </div>

                                    @if (documentationLoading) {

                                        <div class="text-center py-4">
                                            <div class="spinner-border text-primary"></div>
                                            <p class="text-secondary mt-2 mb-0">
                                                Looking for documentation...
                                            </p>
                                        </div>

                                    } @else if (documentation?.available) {

                                        <div class="document-info">

                                            <div class="mb-3">
                                                <small class="text-secondary d-block">
                                                    Session type
                                                </small>

                                                <strong>
                                                    {{ documentation?.meetingType }}
                                                </strong>
                                            </div>

                                            <div class="mb-3">
                                                <small class="text-secondary d-block">
                                                    Cycle
                                                </small>

                                                <strong>
                                                    {{ documentation?.cycle }}
                                                </strong>
                                            </div>

                                            <div class="pdf-file mb-3">
                                                <i class="bi bi-file-earmark-pdf"></i>

                                                <span>
                                                    {{ documentation?.fileName }}
                                                </span>
                                            </div>

                                            <button
                                                type="button"
                                                class="btn btn-primary w-100 download-btn"
                                                (click)="downloadDocumentation()"
                                                [disabled]="downloadingDocumentation">

                                                @if (downloadingDocumentation) {
                                                    <span class="spinner-border spinner-border-sm me-2"></span>
                                                    Downloading...
                                                } @else {
                                                    <i class="bi bi-download me-2"></i>
                                                    Download PDF
                                                }

                                            </button>

                                        </div>

                                    } @else {

                                        <div class="no-documentation text-center py-4">

                                            <i class="bi bi-file-earmark-x"></i>

                                            <p class="fw-semibold mt-3 mb-1">
                                                No documentation available
                                            </p>

                                            <small class="text-secondary">
                                                There is no PDF for this session type and cycle.
                                            </small>

                                            @if (documentation?.meetingType) {
                                                <div class="mt-3 small text-secondary">
                                                    {{ documentation?.meetingType }}
                                                    · Cycle {{ documentation?.cycle }}
                                                </div>
                                            }

                                        </div>

                                    }

                                    @if (documentationError) {
                                        <div class="alert alert-danger mt-3 mb-0">
                                            {{ documentationError }}
                                        </div>
                                    }

                                </div>
                            </div>

                        </div>

                        <!-- RIGHT: MEETING DETAILS -->
                        <div class="col-lg-8">

                            <div class="card detail-card border-0">

                                <div class="card-body p-4">

                                    <div class="mb-3">
                                        <label class="form-label fw-medium text-dark">
                                            Title
                                        </label>

                                        <input
                                            class="form-control detail-input"
                                            [(ngModel)]="meeting.title"
                                            [disabled]="!canEdit">
                                    </div>

                                    <div class="mb-3">
                                        <label class="form-label fw-medium text-dark">
                                            Client
                                        </label>

                                        <input
                                            class="form-control detail-input"
                                            [(ngModel)]="meeting.client"
                                            [disabled]="!canEdit">
                                    </div>

                                    <div class="mb-3">
                                        <label class="form-label fw-medium text-dark">
                                            Description
                                        </label>

                                        <textarea
                                            class="form-control detail-input"
                                            rows="4"
                                            [(ngModel)]="meeting.description"
                                            [disabled]="!canEdit"></textarea>
                                    </div>

                                    <div class="row">

                                        <div class="col-md-6 mb-3">
                                            <label class="form-label fw-medium text-dark">
                                                Date
                                            </label>

                                            <input
                                                type="date"
                                                class="form-control detail-input"
                                                [(ngModel)]="meeting.meeting_date"
                                                [disabled]="!canEdit">
                                        </div>

                                        <div class="col-md-6 mb-3">
                                            <label class="form-label fw-medium text-dark">
                                                Time
                                            </label>

                                            <input
                                                type="time"
                                                class="form-control detail-input"
                                                [(ngModel)]="meeting.meeting_time"
                                                [disabled]="!canEdit">
                                        </div>

                                    </div>

                                    <div class="row">

                                        <div class="col-md-6 mb-3">
                                            <label class="form-label fw-medium text-dark">
                                                Session type
                                            </label>

                                            <input
                                                class="form-control detail-input"
                                                [value]="meetingData.meeting_type || ''"
                                                disabled>
                                        </div>

                                        <div class="col-md-6 mb-3">
                                            <label class="form-label fw-medium text-dark">
                                                Cycle
                                            </label>

                                            <input
                                                class="form-control detail-input"
                                                [value]="displayCycle"
                                                disabled>
                                        </div>

                                    </div>

                                    <div class="mb-3">
                                        <label class="form-label fw-medium text-dark">
                                            Location
                                        </label>

                                        <input
                                            class="form-control detail-input"
                                            [(ngModel)]="meeting.location"
                                            [disabled]="!canEdit">
                                    </div>

                                    <div class="form-check mb-4">

                                        <input
                                            type="checkbox"
                                            class="form-check-input detail-checkbox"
                                            id="happened"
                                            [(ngModel)]="meeting.has_happened"
                                            [disabled]="!canEdit">

                                        <label
                                            class="form-check-label text-dark"
                                            for="happened">

                                            Meeting has happened
                                        </label>

                                    </div>

                                    @if (canEdit) {

                                        <button
                                            type="button"
                                            class="btn btn-primary save-btn"
                                            (click)="save()"
                                            [disabled]="saving">

                                            @if (saving) {
                                                <span class="spinner-border spinner-border-sm me-2"></span>
                                            } @else {
                                                <i class="bi bi-check2-circle me-1"></i>
                                            }

                                            {{ saving ? 'Saving...' : 'Save changes' }}

                                        </button>

                                    } @else {

                                        <div class="alert alert-info border-0 info-banner mb-0">
                                            <i class="bi bi-eye me-2"></i>
                                            Viewer mode. You cannot modify this meeting.
                                        </div>

                                    }

                                    @if (message) {
                                        <div class="alert alert-success border-0 shadow-sm mt-3 mb-0">
                                            <i class="bi bi-check-circle me-2"></i>
                                            {{ message }}
                                        </div>
                                    }

                                    @if (error) {
                                        <div class="alert alert-danger border-0 shadow-sm mt-3 mb-0">
                                            <i class="bi bi-exclamation-circle me-2"></i>
                                            {{ error }}
                                        </div>
                                    }

                                </div>
                            </div>

                        </div>

                    </div>
                }

            </main>
        </div>
    `,

    styles: [`
        .detail-canvas {
            position: relative;
            min-height: calc(100vh - 56px);
            background: linear-gradient(155deg, #ffffff 0%, #f4f9ff 52%, #e7f1ff 100%);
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

        .sq-1 {
            width: 340px;
            height: 340px;
            right: -75px;
            top: 25px;
            background: rgba(14, 165, 233, 0.2);
            transform: rotate(26deg);
        }

        .sq-2 {
            width: 275px;
            height: 275px;
            right: 115px;
            top: 175px;
            background: rgba(99, 102, 241, 0.17);
            transform: rotate(48deg);
        }

        .sq-3 {
            width: 215px;
            height: 215px;
            right: 15px;
            top: 325px;
            background: rgba(125, 211, 252, 0.35);
            transform: rotate(16deg);
        }

        .home-link-btn,
        .builder-secondary-btn {
            background: rgba(255, 255, 255, 0.88);
            border: 1px solid rgba(37, 99, 235, 0.25);
            color: #1d4ed8;
            border-radius: 8px;
        }

        .home-link-btn:hover,
        .builder-secondary-btn:hover {
            background: #eef5ff;
            color: #0b5ed7;
        }

        .section-pill {
            display: inline-flex;
            align-items: center;
            padding: 4px 10px;
            border-radius: 999px;
            background: #eef5ff;
            border: 1px solid #d6e6ff;
            color: #1d4ed8;
            font-size: 0.85rem;
            font-weight: 500;
        }

        .detail-card,
        .documentation-card {
            background: rgba(255, 255, 255, 0.94);
            backdrop-filter: blur(8px);
            border: 1px solid rgba(37, 99, 235, 0.14);
            border-radius: 12px;
            box-shadow: 0 6px 20px rgba(13, 71, 161, 0.05);
        }

        .detail-input {
            background-color: rgba(255, 255, 255, 0.95);
            border-color: #dbeafe;
            transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }

        .detail-input:focus {
            border-color: #3b82f6;
            box-shadow: 0 0 0 0.2rem rgba(59, 130, 246, 0.16);
        }

        .detail-checkbox:checked {
            background-color: #2563eb;
            border-color: #2563eb;
        }

        .info-banner {
            background: rgba(224, 242, 254, 0.88);
            color: #0c4a6e;
        }

        .documentation-heading {
            display: flex;
            align-items: center;
            gap: 12px;
        }

        .documentation-icon {
            width: 44px;
            height: 44px;
            border-radius: 12px;
            background: #eff6ff;
            color: #2563eb;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 1.5rem;
        }

        .document-info {
            background: #f8fbff;
            border: 1px solid #e0ecff;
            border-radius: 10px;
            padding: 16px;
        }

        .pdf-file {
            display: flex;
            align-items: center;
            gap: 10px;
            overflow-wrap: anywhere;
            color: #334155;
            font-size: 0.9rem;
        }

        .pdf-file i {
            color: #dc2626;
            font-size: 1.5rem;
            flex-shrink: 0;
        }

        .download-btn {
            border-radius: 8px;
            padding: 10px;
        }

        .no-documentation > i {
            color: #94a3b8;
            font-size: 2.5rem;
        }

        .save-btn {
            background: #2563eb;
            border-color: #2563eb;
            border-radius: 8px;
            padding: 10px 20px;
        }

        @media (max-width: 991px) {
            .documentation-card {
                margin-bottom: 0;
            }
        }
    `]
})
export class MeetingDetailComponent implements OnInit {

    projectId!: number;
    meetingId!: number;

    meeting: Meeting | null = null;

    saving = false;
    downloadingDocumentation = false;
    documentationLoading = false;

    message = '';
    error = '';

    documentation: MeetingDocumentation | null = null;
    documentationError = '';

    get canEdit(): boolean {
        return this.permissions.canEditMeetings();
    }

    get meetingData(): any {
        return this.meeting as any;
    }

    get displayCycle(): number | string {
        const cycle = Number(this.meetingData?.cycle);

        return Number.isInteger(cycle) && cycle >= 0
            ? cycle + 1
            : '';
    }

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private api: ApiService,
        private permissions: PermissionService
    ) {}

    ngOnInit(): void {
        this.projectId = Number(
            this.route.snapshot.paramMap.get('projectId')
        );

        this.meetingId = Number(
            this.route.snapshot.paramMap.get('meetingId')
        );

        this.loadMeeting();
    }

    loadMeeting(): void {
        this.api.getMeeting(
            this.projectId,
            this.meetingId,
            this.canEdit ? 'meetings' : 'viewer'
        ).subscribe({
            next: (data: Meeting) => {
                this.meeting = data;
                this.loadDocumentation();
            },
            error: () => {
                this.error = 'Unable to load meeting.';
            }
        });
    }

    loadDocumentation(): void {
        this.documentationLoading = true;
        this.documentationError = '';
        this.documentation = null;

        this.api.getMeetingDocumentation(
            this.projectId,
            this.meetingId,
            this.canEdit ? 'meetings' : 'viewer'
        ).subscribe({
            next: (data) => {
                this.documentation = data;
                this.documentationLoading = false;
            },
            error: () => {
                this.documentationError =
                    'Unable to check meeting documentation.';
                this.documentationLoading = false;
            }
        });
    }

    downloadDocumentation(): void {
        if (!this.documentation?.available) return;

        this.downloadingDocumentation = true;
        this.documentationError = '';

        this.api.downloadMeetingDocumentation(
            this.projectId,
            this.meetingId,
            this.canEdit ? 'meetings' : 'viewer'
        ).subscribe({
            next: (blob: Blob) => {
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement('a');

                link.href = url;
                link.download =
                    this.documentation?.fileName || 'documentation.pdf';

                document.body.appendChild(link);
                link.click();
                link.remove();

                window.URL.revokeObjectURL(url);

                this.downloadingDocumentation = false;
            },
            error: () => {
                this.documentationError =
                    'Unable to download the PDF documentation.';
                this.downloadingDocumentation = false;
            }
        });
    }

    private escapeCsv(val: unknown): string {
        return `"${String(val ?? '').replace(/"/g, '""')}"`;
    }

    private parseCsvRow(line: string): string[] {
        const cells: string[] = [];
        let current = '';
        let inQuotes = false;

        for (let i = 0; i < line.length; i++) {
            const ch = line[i];

            if (ch === '"') {
                if (inQuotes && line[i + 1] === '"') {
                    current += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (ch === ',' && !inQuotes) {
                cells.push(current);
                current = '';
            } else {
                current += ch;
            }
        }

        cells.push(current);
        return cells;
    }

    exportMeetingCsv(): void {
        if (!this.meeting) return;

        const m = this.meeting as any;

        const headers = [
            'title',
            'client',
            'description',
            'meeting_date',
            'meeting_time',
            'end_time',
            'meeting_type',
            'cycle',
            'resources',
            'location',
            'has_happened'
        ];

        const values = [
            m.title ?? '',
            m.client ?? '',
            m.description ?? '',
            m.meeting_date ?? '',
            m.meeting_time ?? '',
            m.end_time ?? '',
            m.meeting_type ?? '',
            m.cycle ?? '',
            Array.isArray(m.resources)
                ? m.resources.join('; ')
                : (m.resources ?? ''),
            m.location ?? '',
            Boolean(m.has_happened)
        ];

        const csv = [
            headers.map(h => this.escapeCsv(h)).join(','),
            values.map(v => this.escapeCsv(v)).join(',')
        ].join('\n');

        const blob = new Blob(
            [csv],
            { type: 'text/csv;charset=utf-8;' }
        );

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');

        a.href = url;
        a.download = `meeting-${m.id ?? this.meetingId}.csv`;
        a.click();

        URL.revokeObjectURL(url);
    }

    importMeetingCsv(file: File): void {
        if (!this.canEdit) {
            this.error = 'Viewer mode. You cannot modify this meeting.';
            return;
        }

        const reader = new FileReader();

        reader.onload = (e: ProgressEvent<FileReader>) => {
            try {
                const raw = String(e.target?.result ?? '').trim();

                const lines = raw
                    .split(/\r?\n/)
                    .filter(l => l.trim().length > 0);

                if (lines.length < 2) {
                    this.error =
                        'CSV file must contain a header row and a data row.';
                    return;
                }

                const headers = this.parseCsvRow(lines[0])
                    .map(h => h.trim());

                const row = this.parseCsvRow(lines[1]);

                const data: Record<string, string> = {};

                headers.forEach((h, idx) => {
                    data[h] = (row[idx] ?? '').trim();
                });

                if (!this.meeting) return;

                const target = this.meeting as any;

                if ('title' in data) target.title = data['title'];
                if ('client' in data) target.client = data['client'];
                if ('description' in data) target.description = data['description'];
                if ('meeting_date' in data) target.meeting_date = data['meeting_date'];
                if ('meeting_time' in data) target.meeting_time = data['meeting_time'];
                if ('end_time' in data) target.end_time = data['end_time'];
                if ('meeting_type' in data) target.meeting_type = data['meeting_type'];

                if ('cycle' in data) {
                    const cycle = Number(data['cycle']);
                    if (Number.isInteger(cycle) && cycle >= 0) {
                        target.cycle = cycle;
                    }
                }

                if ('resources' in data) {
                    target.resources = data['resources']
                        ? data['resources']
                            .split(/[;,]/)
                            .map(r => r.trim())
                            .filter(Boolean)
                        : [];
                }

                if ('location' in data) target.location = data['location'];

                if ('has_happened' in data) {
                    target.has_happened = [
                        'true',
                        '1',
                        'yes'
                    ].includes(data['has_happened'].toLowerCase());
                }

                this.message =
                    'Meeting data loaded from CSV. Review and click Save changes.';

                this.error = '';

            } catch {
                this.error = 'Could not read the meeting CSV file.';
            }
        };

        reader.readAsText(file);
    }

    onMeetingCsvSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];

        if (file) {
            this.importMeetingCsv(file);
        }

        input.value = '';
    }

    save(): void {
        if (!this.meeting || !this.canEdit) return;

        this.saving = true;
        this.message = '';
        this.error = '';

        this.api.updateMeeting(
            this.projectId,
            this.meetingId,
            this.meeting,
            'meetings'
        ).subscribe({
            next: () => {
                this.message = 'Meeting successfully updated.';
                this.saving = false;

                // Refresh the documentation lookup in case
                // the meeting's type or cycle was changed.
                this.loadDocumentation();
            },
            error: () => {
                this.error = 'Unable to save meeting.';
                this.saving = false;
            }
        });
    }

    goBack(): void {
        this.router.navigate([
            '/meetings',
            this.projectId
        ]);
    }
}
