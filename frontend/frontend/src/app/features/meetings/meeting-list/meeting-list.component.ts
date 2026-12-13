import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { NavbarComponent } from '../../../shared/navbar/navbar.component';

interface EventBox {
    meeting: any;
    top: number;
    height: number;
    left: string;
    width: string;
}

@Component({
    selector: 'app-meeting-list',
    standalone: true,
    imports: [
        FormsModule,
        NavbarComponent
    ],
template: `
        <app-navbar></app-navbar>

        <div class="meetings-canvas">

            <!-- Soft rotated light-blue & lavender-blue shapes in the bottom-right background -->
            <div class="bg-abstract-layer" aria-hidden="true">
                <span class="bg-square sq-1"></span>
                <span class="bg-square sq-2"></span>
                <span class="bg-square sq-3"></span>
            </div>

            <main class="container-fluid p-4 position-relative z-1">

                <!-- Header -->
                <div class="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
                    <div>
                        <div class="d-flex align-items-center gap-2 mb-2">
                            <a routerLink="/" class="btn btn-sm btn-light home-link-btn">
                                <i class="bi bi-house-door me-1"></i>
                                Home
                            </a>
                            <span class="section-pill">
                                <i class="bi bi-calendar2-check me-1"></i>
                                Schedule & Meetings
                            </span>
                        </div>
                        <h3 class="mb-0 fw-bold text-dark">Project meetings</h3>
                        <p class="text-secondary mb-0">
                            Manage and view project meetings
                        </p>
                    </div>

                    <button
                        class="btn btn-outline-primary builder-secondary-btn"
                        (click)="goBack()">
                        <i class="bi bi-arrow-left me-1"></i>
                        Projects
                    </button>
                </div>

                <!-- Schedule version -->
                @if (scheduleVersion !== null) {
                    <div class="alert alert-info border-0 shadow-sm info-banner">
                        <i class="bi bi-info-circle me-2"></i>
                        Showing generated schedule version {{ scheduleVersion }}
                    </div>
                } @else {
                    <div class="alert alert-warning border-0 shadow-sm">
                        <i class="bi bi-exclamation-triangle me-2"></i>
                        No generated schedule exists for this project yet.
                    </div>
                }

                <!-- View switch -->
                <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
                    <h5 class="mb-0 fw-semibold text-dark">
                        Meetings
                    </h5>

                    <div class="btn-group mode-switch-group">
                        <button
                            class="btn mode-switch-btn"
                            [class.active]="viewMode === 'list'"
                            (click)="setView('list')">
                            <i class="bi bi-list-ul me-1"></i>
                            List
                        </button>

                        <button
                            class="btn mode-switch-btn"
                            [class.active]="viewMode === 'calendar'"
                            (click)="setView('calendar')">
                            <i class="bi bi-calendar3 me-1"></i>
                            Calendar
                        </button>
                    </div>
                </div>

                <!-- LIST VIEW -->
                @if (viewMode === 'list') {

                    <div class="mb-4">
                        <label class="form-label small text-secondary fw-semibold">
                            Order meetings by
                        </label>

                        <div class="btn-group mode-switch-group">
                            <button
                                class="btn mode-switch-btn"
                                [class.active]="order === 'date'"
                                (click)="changeOrder('date')">
                                <i class="bi bi-calendar me-1"></i>
                                Date
                            </button>

                            <button
                                class="btn mode-switch-btn"
                                [class.active]="order === 'client'"
                                (click)="changeOrder('client')">
                                <i class="bi bi-people me-1"></i>
                                Client
                            </button>
                        </div>
                    </div>

                    <div class="row g-4">
                        <div class="col-12 col-lg-8">

                            @if (order === 'date') {
                                <div class="d-flex align-items-center gap-2 mb-3">
                                    <h5 class="mb-0 fw-semibold text-dark">
                                        Meetings for {{ selectedDate }}
                                    </h5>

                                    <button
                                        class="btn btn-sm btn-outline-primary builder-secondary-btn"
                                        (click)="today()">
                                        Today
                                    </button>
                                </div>

                                <input
                                    type="date"
                                    class="form-control mb-3 surface-card"
                                    style="max-width: 250px"
                                    [(ngModel)]="selectedDate"
                                    (change)="loadMeetings()">
                            } @else {
                                <h5 class="mb-3 fw-semibold text-dark">Clients</h5>

                                <div class="list-group mb-3 surface-card overflow-hidden">
                                    @for (client of clients; track client) {
                                        <button
                                            class="list-group-item list-group-item-action client-select-item"
                                            [class.is-selected]="selectedClient === client"
                                            (click)="selectClient(client)">
                                            <i class="bi bi-person me-2"></i>
                                            {{ client }}
                                        </button>
                                    }
                                </div>
                            }

                            <div class="d-flex flex-column gap-2">
                                @for (
                                    meeting of meetings;
                                    track meeting.solver_client_id + ':' + meeting.solver_meeting_index
                                ) {
                                    <div class="surface-card meeting-row-card p-3">
                                        <div class="d-flex justify-content-between align-items-start gap-3">

                                            <div>
                                                <strong class="text-dark">{{ meeting.title }}</strong>

                                                <div class="small fw-medium text-primary">
                                                    {{ meeting.client }}
                                                </div>

                                                <div class="small text-secondary">
                                                    {{ meeting.meeting_date }}
                                                    ·
                                                    {{ meeting.meeting_time }} – {{ meeting.end_time }}
                                                </div>

                                                <div class="small text-secondary">
                                                    Type: {{ meeting.meeting_type }}
                                                    · Cycle: {{ meeting.cycle }}
                                                </div>

                                                <div class="small text-secondary">
                                                    Resources:
                                                    {{ meeting.resources.join(', ') || 'None' }}
                                                </div>
                                            </div>

                                            <div>
                                                @if (meeting.has_been_created) {
                                                    <button
                                                        class="btn btn-outline-primary btn-sm builder-secondary-btn"
                                                        (click)="openMeeting(meeting.id)">
                                                        Open meeting
                                                    </button>
                                                } @else {
                                                    <button
                                                        class="btn btn-primary btn-sm"
                                                        [disabled]="creatingMeeting"
                                                        (click)="createMeeting(meeting)">
                                                        Create meeting
                                                    </button>
                                                }
                                            </div>

                                        </div>
                                    </div>
                                }
                            </div>

                            @if (!meetings.length) {
                                <div class="surface-card p-4 text-center text-secondary mt-3">
                                    No meetings found for this selection.
                                </div>
                            }

                        </div>
                    </div>
                }

                <!-- CALENDAR VIEW -->
                @if (viewMode === 'calendar') {

                    <div class="card surface-card border-0">
                        <div class="card-body">

                            <!-- Calendar toolbar -->
                            <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">

                                <h4 class="mb-0 fw-semibold text-dark">
                                    {{ calendarTitle }}
                                </h4>

                                <div class="d-flex flex-wrap gap-2">

                                    <div class="btn-group mode-switch-group">
                                        <button
                                            class="btn mode-switch-btn"
                                            (click)="moveCalendar(-1)">
                                            <i class="bi bi-chevron-left"></i>
                                        </button>

                                        <button
                                            class="btn mode-switch-btn"
                                            (click)="calendarToday()">
                                            Today
                                        </button>

                                        <button
                                            class="btn mode-switch-btn"
                                            (click)="moveCalendar(1)">
                                            <i class="bi bi-chevron-right"></i>
                                        </button>
                                    </div>

                                    <div class="btn-group mode-switch-group">
                                        <button
                                            class="btn mode-switch-btn"
                                            [class.active]="calendarMode === 'week'"
                                            (click)="setCalendarMode('week')">
                                            Week
                                        </button>

                                        <button
                                            class="btn mode-switch-btn"
                                            [class.active]="calendarMode === 'month'"
                                            (click)="setCalendarMode('month')">
                                            Month
                                        </button>
                                    </div>

                                </div>
                            </div>

                            <!-- Client chips (replaces the dropdown) -->
                            <div class="client-filter mb-3">
                                <button
                                    class="client-pill"
                                    [class.on]="calendarClient === ''"
                                    (click)="calendarClient = ''">
                                    <span class="pill-dot all"></span>
                                    All clients
                                </button>

                                @for (client of clients; track client) {
                                    <button
                                        class="client-pill"
                                        [class.on]="calendarClient === client"
                                        (click)="calendarClient = client">
                                        <span
                                            class="pill-dot"
                                            [style.background]="clientBorder(client)"></span>
                                        {{ client }}
                                    </button>
                                }
                            </div>

                            <!-- WEEK MODE: time grid -->
                            @if (calendarMode === 'week') {

                                <div class="cal-scroll">
                                    <div class="wk">

                                        <div class="wk-head"></div>

                                        @for (day of calendarDays; track day.getTime(); let i = $index) {
                                            <div class="wk-head" [class.today]="isToday(day)">
                                                {{ weekdays[i] }}
                                                <small>{{ dayLabel(day) }}</small>
                                            </div>
                                        }

                                        <div class="wk-hours" [style.height.px]="gridHeight">
                                            @for (h of hourMarks; track h.label) {
                                                <span [style.top.px]="h.top">{{ h.label }}</span>
                                            }
                                        </div>

                                        @for (day of calendarDays; track day.getTime()) {
                                            <div
                                                class="wk-col"
                                                [class.today]="isToday(day)"
                                                [style.height.px]="gridHeight">

                                                @for (h of hourMarks; track h.label) {
                                                    <div class="wk-line" [style.top.px]="h.top"></div>
                                                }

                                                @for (
                                                    box of layoutDay(day);
                                                    track box.meeting.solver_client_id + ':' + box.meeting.solver_meeting_index
                                                ) {
                                                    <button
                                                        class="ev"
                                                        [style.top.px]="box.top"
                                                        [style.height.px]="box.height"
                                                        [style.left]="box.left"
                                                        [style.width]="box.width"
                                                        [style.background]="clientBg(box.meeting.client)"
                                                        [style.border]="eventBorder(box.meeting)"
                                                        [title]="box.meeting.client + ' · ' + box.meeting.meeting_type + ' · cycle ' + box.meeting.cycle"
                                                        (click)="openScheduledMeeting(box.meeting)">

                                                        <span
                                                            class="ev-state"
                                                            [class.created]="box.meeting.has_been_created"></span>

                                                        <strong>{{ box.meeting.meeting_type }}</strong>

                                                        <span class="ev-time">
                                                            {{ time(box.meeting.meeting_time) }}–{{ time(box.meeting.end_time) }}
                                                            @if (!calendarClient) {
                                                                · {{ box.meeting.client }}
                                                            }
                                                        </span>

                                                        <div class="ev-res">
                                                            @for (r of (box.meeting.resources || []); track $index) {
                                                                <i>{{ r }}</i>
                                                            }
                                                        </div>
                                                    </button>
                                                }
                                            </div>
                                        }

                                    </div>
                                </div>
                            }

                            <!-- MONTH MODE -->
                            @if (calendarMode === 'month') {

                                <div class="cal-scroll">
                                    <div class="mo">

                                        @for (dayName of weekdays; track dayName) {
                                            <div class="mo-head">{{ dayName }}</div>
                                        }

                                        @for (day of calendarDays; track day.getTime()) {
                                            <div
                                                class="cell"
                                                [class.out]="!isCurrentMonth(day)"
                                                [class.today]="isToday(day)"
                                                (click)="goToWeek(day)">

                                                <span class="n">{{ day.getDate() }}</span>

                                                @for (
                                                    meeting of monthChips(day).shown;
                                                    track meeting.solver_client_id + ':' + meeting.solver_meeting_index
                                                ) {
                                                    <button
                                                        class="chip"
                                                        [style.background]="clientBg(meeting.client)"
                                                        [style.border]="eventBorder(meeting)"
                                                        [title]="meeting.client + ' · ' + meeting.meeting_type"
                                                        (click)="$event.stopPropagation(); openScheduledMeeting(meeting)">
                                                        {{ time(meeting.meeting_time) }}
                                                        {{ meeting.meeting_type }}
                                                        @if (!calendarClient) {
                                                            · {{ firstName(meeting.client) }}
                                                        }
                                                    </button>
                                                }

                                                @if (monthChips(day).more > 0) {
                                                    <div class="more">+{{ monthChips(day).more }} more</div>
                                                }
                                            </div>
                                        }

                                    </div>
                                </div>
                            }

                            <!-- Legend -->
                            <div class="legend">
                                @if (visibleCycles.length) {
                                    <span>Border = cycle:</span>
                                    @for (c of visibleCycles; track c) {
                                        <span class="legend-item">
                                            <u [style.border]="cycleSample(c)"></u>
                                            cycle {{ c }}
                                        </span>
                                    }
                                }

                                <span class="legend-item">
                                    <span class="legend-dot created"></span>
                                    Created meeting
                                </span>

                                <span class="legend-item">
                                    <span class="legend-dot"></span>
                                    Not yet created
                                </span>
                            </div>

                        </div>
                    </div>
                }

            </main>

        </div>
    `,

    styles: [`
        :host {
            --today-tint: #e5484d;
            --cal-line: #dbeafe;
        }

        .meetings-canvas {
            position: relative;
            min-height: calc(100vh - 56px);
            background: linear-gradient(160deg, #ffffff 0%, #f5f9ff 55%, #e8f1ff 100%);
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

        /* Positioned in bottom-right with a soft cobalt-blue & periwinkle-lavender tint */
        .sq-1 {
            width: 340px;
            height: 340px;
            right: -80px;
            bottom: -90px;
            background: rgba(37, 99, 235, 0.2); /* soft cobalt blue */
            transform: rotate(22deg);
        }

        .sq-2 {
            width: 270px;
            height: 270px;
            right: 115px;
            bottom: -45px;
            background: rgba(129, 140, 248, 0.22); /* soft periwinkle */
            transform: rotate(44deg);
        }

        .sq-3 {
            width: 215px;
            height: 215px;
            right: 25px;
            bottom: 145px;
            background: rgba(147, 197, 253, 0.36); /* pale sky blue */
            transform: rotate(15deg);
        }

        .home-link-btn {
            background: rgba(255, 255, 255, 0.88);
            border: 1px solid rgba(37, 99, 235, 0.2);
            color: #1d4ed8;
            border-radius: 8px;
        }

        .home-link-btn:hover {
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

        .builder-secondary-btn {
            background: rgba(255, 255, 255, 0.88);
            border-color: rgba(37, 99, 235, 0.3);
            color: #1d4ed8;
        }

        .builder-secondary-btn:hover {
            background: #eef5ff;
            border-color: rgba(37, 99, 235, 0.45);
            color: #1e40af;
        }

        .info-banner {
            background: rgba(224, 242, 254, 0.88);
            color: #0c4a6e;
        }

        .surface-card {
            background: rgba(255, 255, 255, 0.92);
            backdrop-filter: blur(8px);
            border: 1px solid rgba(37, 99, 235, 0.14);
            border-radius: 10px;
            box-shadow: 0 6px 20px rgba(13, 71, 161, 0.05);
        }

        .meeting-row-card {
            transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
        }

        .meeting-row-card:hover {
            transform: translateY(-1px);
            border-color: rgba(37, 99, 235, 0.3);
            box-shadow: 0 10px 24px rgba(13, 71, 161, 0.08);
        }

        .mode-switch-group .mode-switch-btn {
            background: rgba(255, 255, 255, 0.88);
            color: #334155;
            border: 1px solid rgba(37, 99, 235, 0.2);
            transition: background-color 0.25s ease, color 0.25s ease, border-color 0.25s ease;
        }

        .mode-switch-group .mode-switch-btn:hover {
            background: #eef5ff;
            color: #1d4ed8;
        }

        .mode-switch-group .mode-switch-btn.active {
            background: #dbeafe;
            color: #1d4ed8;
            border-color: rgba(37, 99, 235, 0.35);
            font-weight: 600;
        }

        .client-select-item {
            position: relative;
            overflow: hidden;
            background: #ffffff;
            color: #1e293b;
            border-color: #edf2f7;
            transition: background-color 0.3s cubic-bezier(0.22, 1, 0.36, 1), color 0.3s cubic-bezier(0.22, 1, 0.36, 1), padding-left 0.25s ease;
        }

        .client-select-item:hover {
            background: #f4f8ff;
            color: #1d4ed8;
            padding-left: 1.15rem;
        }

        .client-select-item.is-selected {
            background: #dbeafe;
            color: #1d4ed8;
            font-weight: 600;
            border-left: 4px solid #3b82f6;
        }

        /* ---------- Client filter ---------- */
        .client-filter {
            display: flex;
            flex-wrap: wrap;
            gap: 6px;
        }

        .client-pill {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            padding: 5px 12px;
            border: 1px solid var(--cal-line);
            border-radius: 999px;
            background: #fff;
            font-size: 13px;
            color: #1e293b;
            cursor: pointer;
            transition: background-color 0.25s ease, color 0.25s ease, border-color 0.25s ease;
        }

        .client-pill:hover {
            background: #eef5ff;
            color: #1d4ed8;
        }

        .client-pill.on {
            background: #dbeafe;
            border-color: rgba(37, 99, 235, 0.38);
            color: #1d4ed8;
            font-weight: 600;
        }

        .pill-dot {
            width: 10px;
            height: 10px;
            border-radius: 50%;
        }

        .pill-dot.all {
            background: conic-gradient(#e55, #ec4, #5c5, #4ae, #a5e, #e55);
        }

        /* ---------- Shared ---------- */
        .cal-scroll {
            overflow: auto;
            max-height: 72vh;
            background: #ffffff;
            border: 1px solid var(--cal-line);
            border-radius: 10px;
        }

        /* ---------- Week (time grid) ---------- */
        .wk {
            display: grid;
            grid-template-columns: 52px repeat(7, minmax(120px, 1fr));
            min-width: 900px;
        }

        .wk-head {
            position: sticky;
            top: 0;
            z-index: 5;
            padding: 8px;
            text-align: center;
            font-weight: 600;
            background: #fff;
            border-bottom: 1px solid var(--cal-line);
        }

        .wk-head small {
            display: block;
            font-weight: 400;
            color: #6c757d;
        }

        .wk-head.today {
            background: color-mix(in srgb, var(--today-tint) 20%, #fff);
            color: var(--today-tint);
        }

        .wk-head.today small {
            color: var(--today-tint);
        }

        .wk-hours {
            position: relative;
        }

        .wk-hours span {
            position: absolute;
            right: 6px;
            font-size: 11px;
            color: #6c757d;
            transform: translateY(-50%);
        }

        .wk-col {
            position: relative;
            border-left: 1px solid var(--cal-line);
        }

        .wk-col.today {
            background: color-mix(in srgb, var(--today-tint) 10%, #fff);
        }

        .wk-line {
            position: absolute;
            left: 0;
            right: 0;
            border-top: 1px solid var(--cal-line);
            opacity: .7;
        }

        .ev {
            position: absolute;
            display: block;
            padding: 3px 6px 16px 6px;
            overflow: hidden;
            text-align: left;
            font-size: 12px;
            line-height: 1.2;
            color: #1c2330;
            border-radius: 6px;
            cursor: pointer;
        }

        .ev:hover {
            filter: brightness(.96);
            z-index: 3;
        }

        .ev strong,
        .ev-time {
            display: block;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .ev-time {
            font-size: 11px;
            opacity: .75;
        }

        .ev-res {
            position: absolute;
            left: 4px;
            right: 4px;
            bottom: 2px;
            display: flex;
            gap: 3px;
            overflow: hidden;
            font-size: 10px;
        }

        .ev-res i {
            font-style: normal;
            padding: 0 4px;
            white-space: nowrap;
            background: rgba(0, 0, 0, .14);
            border-radius: 3px;
        }

        .ev-state {
            position: absolute;
            top: 4px;
            right: 4px;
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #f59f00;
        }

        .ev-state.created {
            background: #2f9e44;
        }

        /* ---------- Month ---------- */
        .mo {
            display: grid;
            grid-template-columns: repeat(7, minmax(110px, 1fr));
            min-width: 800px;
        }

        .mo-head {
            position: sticky;
            top: 0;
            z-index: 2;
            padding: 8px;
            text-align: center;
            font-weight: 600;
            background: #fff;
            border-bottom: 1px solid var(--cal-line);
        }

        .cell {
            min-height: 115px;
            padding: 4px;
            border-left: 1px solid var(--cal-line);
            border-bottom: 1px solid var(--cal-line);
            cursor: pointer;
        }

        .cell.out {
            opacity: .45;
        }

        .cell.today {
            background: color-mix(in srgb, var(--today-tint) 10%, #fff);
        }

        .cell .n {
            display: inline-block;
            min-width: 22px;
            margin-bottom: 3px;
            text-align: center;
            font-size: 12px;
            border-radius: 11px;
        }

        .cell.today .n {
            background: var(--today-tint);
            color: #fff;
        }

        .chip {
            display: block;
            width: 100%;
            margin: 2px 0;
            padding: 1px 5px;
            overflow: hidden;
            text-align: left;
            text-overflow: ellipsis;
            white-space: nowrap;
            font-size: 11px;
            color: #1c2330;
            border-radius: 4px;
            cursor: pointer;
        }

        .chip:hover {
            filter: brightness(.95);
        }

        .more {
            font-size: 11px;
            color: #6c757d;
        }

        /* ---------- Legend ---------- */
        .legend {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 14px;
            margin-top: 12px;
            font-size: 12px;
            color: #6c757d;
        }

        .legend-item {
            display: inline-flex;
            align-items: center;
            gap: 5px;
        }

        .legend-item u {
            display: inline-block;
            width: 26px;
            height: 14px;
            text-decoration: none;
        }

        .legend-dot {
            display: inline-block;
            width: 9px;
            height: 9px;
            border-radius: 50%;
            background: #f59f00;
        }

        .legend-dot.created {
            background: #2f9e44;
        }
    `]
})
export class MeetingListComponent implements OnInit {

    projectId!: number;

    scheduleId: number | null = null;
    scheduleVersion: number | null = null;

    creatingMeeting = false;

    meetings: any[] = [];
    clients: string[] = [];

    selectedDate = this.getToday();
    selectedClient = '';

    order: 'date' | 'client' = 'date';

    viewMode: 'list' | 'calendar' = 'list';

    calendarMode: 'week' | 'month' = 'week';
    calendarDate = new Date();
    calendarDays: Date[] = [];

    calendarClient = '';

    weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    /** Pixels per minute in the week time grid. */
    private readonly PX = 1.1;

    /** Border [style, width] for each cycle (cycles beyond the list wrap around). */
    private readonly cycleStyles: [string, number][] = [
        ['solid', 2],
        ['dashed', 2],
        ['dotted', 3],
        ['double', 5],
        ['solid', 5],
        ['dashed', 5]
    ];

    /** Jump to the schedule's first meeting the first time the calendar opens. */
    private jumpedToSchedule = false;

    constructor(
        private route: ActivatedRoute,
        private router: Router,
        private api: ApiService,
        private auth: AuthService
    ) {}

    ngOnInit(): void {
        this.projectId = Number(
            this.route.snapshot.paramMap.get('projectId')
        );

        this.rebuildCalendar();
        this.loadMeetings();
        this.loadClients();
    }

    get permission(): string {
        return 'meetings';
    }

    getToday(): string {
        const date = new Date();

        return [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, '0'),
            String(date.getDate()).padStart(2, '0')
        ].join('-');
    }

    get calendarTitle(): string {
        const options: Intl.DateTimeFormatOptions = {
            month: 'long',
            year: 'numeric'
        };

        if (this.calendarMode === 'month') {
            return this.calendarDate.toLocaleDateString('en', options);
        }

        const monday = this.getMonday(this.calendarDate);
        const sunday = this.addDays(monday, 6);

        return `${monday.toLocaleDateString('en', {
            day: 'numeric',
            month: 'short'
        })} – ${sunday.toLocaleDateString('en', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        })}`;
    }

    setView(mode: 'list' | 'calendar'): void {
        this.viewMode = mode;

        // Calendar needs the complete schedule, not just one selected date.
        this.loadMeetings();
    }

    setCalendarMode(mode: 'week' | 'month'): void {
        this.calendarMode = mode;
        this.rebuildCalendar();
    }

    moveCalendar(direction: number): void {
        if (this.calendarMode === 'week') {
            this.calendarDate = this.addDays(
                this.calendarDate,
                direction * 7
            );
        } else {
            this.calendarDate = new Date(
                this.calendarDate.getFullYear(),
                this.calendarDate.getMonth() + direction,
                1
            );
        }

        this.rebuildCalendar();
    }

    calendarToday(): void {
        this.calendarDate = new Date();
        this.rebuildCalendar();
    }

    /** Clicking a day in month mode opens that week. */
    goToWeek(day: Date): void {
        this.calendarDate = day;
        this.calendarMode = 'week';
        this.rebuildCalendar();
    }

    private rebuildCalendar(): void {
        if (this.calendarMode === 'week') {
            const monday = this.getMonday(this.calendarDate);

            this.calendarDays = Array.from(
                { length: 7 },
                (_, index) => this.addDays(monday, index)
            );

            return;
        }

        const firstDay = new Date(
            this.calendarDate.getFullYear(),
            this.calendarDate.getMonth(),
            1
        );

        const monday = this.getMonday(firstDay);

        this.calendarDays = Array.from(
            { length: 42 },
            (_, index) => this.addDays(monday, index)
        );
    }

    private getMonday(date: Date): Date {
        const result = new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate()
        );

        const day = (result.getDay() + 6) % 7;

        result.setDate(result.getDate() - day);

        return result;
    }

    private addDays(date: Date, amount: number): Date {
        const result = new Date(
            date.getFullYear(),
            date.getMonth(),
            date.getDate()
        );

        result.setDate(result.getDate() + amount);

        return result;
    }

    private dateKey(date: Date): string {
        return [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, '0'),
            String(date.getDate()).padStart(2, '0')
        ].join('-');
    }

    isCurrentMonth(date: Date): boolean {
        return date.getMonth() === this.calendarDate.getMonth() &&
            date.getFullYear() === this.calendarDate.getFullYear();
    }

    isToday(date: Date): boolean {
        return this.dateKey(date) === this.getToday();
    }

    dayLabel(date: Date): string {
        return date.toLocaleDateString('en', {
            day: 'numeric',
            month: 'short'
        });
    }

    firstName(client: string): string {
        return (client || '').split(' ')[0];
    }

    /** "08:30:00" -> "08:30" */
    time(value: string): string {
        return (value || '').slice(0, 5);
    }

    private minutes(value: string): number {
        const [h, m] = (value || '0:0').split(':');
        return Number(h) * 60 + (Number(m) || 0);
    }

    getMeetingsForDay(date: Date): any[] {
        const key = this.dateKey(date);

        return this.meetings
            .filter(meeting =>
                meeting.meeting_date === key &&
                (!this.calendarClient ||
                    meeting.client === this.calendarClient)
            )
            .sort((a, b) =>
                a.meeting_time.localeCompare(b.meeting_time)
            );
    }

    monthChips(date: Date): { shown: any[]; more: number } {
        const all = this.getMeetingsForDay(date);

        return {
            shown: all.slice(0, 4),
            more: Math.max(0, all.length - 4)
        };
    }

    // ---------- Colours and borders ----------

    private clientHue(client: string): number {
        const index = Math.max(0, this.clients.indexOf(client));
        return (index * 137.5 + 10) % 360;
    }

    /** Solid colour for a client (borders, filter dots). */
    clientBorder(client: string): string {
        return `hsl(${this.clientHue(client)}, 60%, 42%)`;
    }

    /** Light tint of the client colour (event background). */
    clientBg(client: string): string {
        return `hsl(${this.clientHue(client)}, 75%, 90%)`;
    }

    /** The cycle decides the border style, the client decides its colour. */
    eventBorder(meeting: any): string {
        const [style, width] = this.cycleStyle(meeting.cycle);
        return `${width}px ${style} ${this.clientBorder(meeting.client)}`;
    }

    cycleSample(cycle: number): string {
        const [style, width] = this.cycleStyle(cycle);
        return `${width}px ${style} currentColor`;
    }

    private cycleStyle(cycle: any): [string, number] {
        const index = (Number(cycle) || 0) % this.cycleStyles.length;
        return this.cycleStyles[Math.abs(index)];
    }

    get visibleCycles(): number[] {
        return [
            ...new Set(
                this.meetings
                    .filter(m => !this.calendarClient || m.client === this.calendarClient)
                    .map(m => Number(m.cycle) || 0)
            )
        ].sort((a, b) => a - b);
    }

    // ---------- Week time grid ----------

    /** Visible hour range, kept stable across weeks (default 08:00 - 18:00). */
    private get timeBounds(): { start: number; end: number } {
        const list = this.meetings.filter(m =>
            !this.calendarClient || m.client === this.calendarClient
        );

        if (!list.length) {
            return { start: 8 * 60, end: 18 * 60 };
        }

        let start = Math.min(...list.map(m => this.minutes(m.meeting_time)));
        let end = Math.max(...list.map(m => this.minutes(m.end_time)));

        start = Math.floor(start / 60) * 60;
        end = Math.ceil(end / 60) * 60;

        if (end <= start) {
            end = start + 60;
        }

        return { start, end };
    }

    get gridHeight(): number {
        const { start, end } = this.timeBounds;
        return (end - start) * this.PX;
    }

    get hourMarks(): { label: string; top: number }[] {
        const { start, end } = this.timeBounds;
        const marks: { label: string; top: number }[] = [];

        for (let t = start; t <= end; t += 60) {
            marks.push({
                label: String(Math.floor(t / 60)).padStart(2, '0') + ':00',
                top: (t - start) * this.PX
            });
        }

        return marks;
    }

    /**
     * Positions one day's meetings on the time grid. Meetings that overlap
     * share the column width side by side, like a normal calendar.
     */
    layoutDay(day: Date): EventBox[] {
        const { start } = this.timeBounds;

        const list = this.getMeetingsForDay(day)
            .map(meeting => {
                const s = this.minutes(meeting.meeting_time);
                let e = this.minutes(meeting.end_time);

                if (e <= s) {
                    e = s + 30;
                }

                return { meeting, s, e, col: 0, n: 1 };
            })
            .sort((a, b) => a.s - b.s || b.e - a.e);

        let cluster: typeof list = [];
        let clusterEnd = -1;

        const flush = () => {
            const n = Math.max(1, ...cluster.map(x => x.col + 1));
            cluster.forEach(x => x.n = n);
            cluster = [];
        };

        for (const ev of list) {
            if (ev.s >= clusterEnd) {
                flush();
                clusterEnd = -1;
            }

            const used = new Set(
                cluster.filter(x => x.e > ev.s).map(x => x.col)
            );

            let col = 0;
            while (used.has(col)) {
                col++;
            }

            ev.col = col;
            cluster.push(ev);
            clusterEnd = Math.max(clusterEnd, ev.e);
        }

        flush();

        return list.map(ev => {
            const width = 100 / ev.n;

            return {
                meeting: ev.meeting,
                top: (ev.s - start) * this.PX,
                height: (ev.e - ev.s) * this.PX,
                left: `calc(${ev.col * width}% + 1px)`,
                width: `calc(${width}% - 2px)`
            };
        });
    }

    // ---------- Data ----------

    loadMeetings(): void {
        const date =
            this.viewMode === 'list' && this.order === 'date'
                ? this.selectedDate
                : undefined;

        const client =
            this.viewMode === 'list' && this.order === 'client'
                ? this.selectedClient || undefined
                : undefined;

        this.api.getMeetings(
            this.projectId,
            'viewer',
            date,
            client
        ).subscribe({
            next: response => {
                this.scheduleId = response.scheduleId;
                this.scheduleVersion = response.version;
                this.meetings = response.meetings || [];

                this.jumpToScheduleStart();
            },
            error: err => {
                console.error('Could not load schedule:', err);
            }
        });
    }

    /** First time the full schedule is shown, open the week of its first meeting. */
    private jumpToScheduleStart(): void {
        if (this.viewMode !== 'calendar' || this.jumpedToSchedule || !this.meetings.length) {
            return;
        }

        this.jumpedToSchedule = true;

        const first = this.meetings
            .map(m => m.meeting_date as string)
            .sort()[0];

        const [y, m, d] = first.split('-').map(Number);

        this.calendarDate = new Date(y, m - 1, d);
        this.rebuildCalendar();
    }

    loadClients(): void {
        this.api.getClients(
            this.projectId,
            'viewer'
        ).subscribe({
            next: data => {
                this.clients = data;
            },
            error: err => {
                console.error('Could not load clients:', err);
            }
        });
    }

    changeOrder(order: 'date' | 'client'): void {
        this.order = order;
        this.selectedClient = '';
        this.loadMeetings();
    }

    selectClient(client: string): void {
        this.selectedClient = client;
        this.loadMeetings();
    }

    today(): void {
        this.selectedDate = this.getToday();
        this.order = 'date';
        this.loadMeetings();
    }

    createMeeting(meeting: any): void {
        if (
            !this.scheduleId ||
            meeting.has_been_created ||
            this.creatingMeeting
        ) {
            return;
        }

        this.creatingMeeting = true;

        this.api.createScheduledMeeting(
            this.projectId,
            this.scheduleId,
            meeting.solver_client_id,
            meeting.solver_meeting_index
        ).subscribe({
            next: response => {
                this.creatingMeeting = false;
                this.loadMeetings();

                if (response.meeting?.id) {
                    this.openMeeting(response.meeting.id);
                }
            },
            error: err => {
                this.creatingMeeting = false;
                console.error('Could not create meeting:', err);
            }
        });
    }

    openScheduledMeeting(meeting: any): void {
        if (meeting.id) {
            this.openMeeting(meeting.id);
        } else {
            this.createMeeting(meeting);
        }
    }

    openMeeting(id: number): void {
        this.router.navigate([
            '/meetings',
            this.projectId,
            id
        ]);
    }

    goBack(): void {
        this.router.navigate(['/meetings']);
    }
}