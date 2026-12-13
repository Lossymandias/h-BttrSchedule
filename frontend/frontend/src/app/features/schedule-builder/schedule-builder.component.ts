import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { NavbarComponent } from '../../shared/navbar/navbar.component';

const DAYS = 5;
const SLOTS = 42;

interface MeetingRef { id: string; type: string; cycle: string; }
interface Client {
    id: string;
    name: string;
    minDayD0: number;
    maxDayD0: number;
    maxTimeMeetingDay: number;
    schedule: string[];
    meetings: MeetingRef[];
}
interface ResourceInstance { id: string; schedules: string[]; }
interface ResourceGroup { type: string; instances: ResourceInstance[]; }
interface CycleRow { name: string; min: number; max: number; }
interface MeetingType { id: string; durationMinutes: number; }
interface Pair { resourceId: string; meetingId: string; }

type Tab = 'clients' | 'resources' | 'cycles' | 'meetings' | 'links' | 'json';

@Component({
    selector: 'app-schedule-builder',
    standalone: true,
    imports: [CommonModule, FormsModule, NavbarComponent],
    templateUrl: './schedule-builder.component.html',
    styleUrl: './schedule-builder.component.css'
})
export class ScheduleBuilderComponent implements OnInit {

    projectId: number | null = null;
    error = '';
    message = '';
    loading = false;
    dragging = false;
    tab: Tab = 'clients';
    expanded = new Set<any>();

    // ---- model: "added segment" (per-project data) ----
    clients: Client[] = [];

    // ---- model: "last part" (configuration) ----
    resources: ResourceGroup[] = [];
    cycleRows: CycleRow[] = [
        { name: 'S', min: -28, max: -1 },
        { name: 'B', min: -2, max: 2 },
        { name: 'W4', min: 24, max: 32 },
        { name: 'W8', min: 52, max: 60 },
        { name: 'W12', min: 77, max: 91 },
        { name: 'W16', min: 105, max: 119 },
        { name: 'W20', min: 133, max: 147 },
        { name: 'W24', min: 158, max: 178 }
    ];
    closingType = 'A10';
    anchorType = 'A09';
    anchorCycle = 'B';

    quantum = 10;
    meetingTypes: MeetingType[] = [
        ['A01', 30], ['A02', 45], ['A03', 30], ['A04', 75], ['A05', 50],
        ['A06', 120], ['A07', 120], ['A08', 20], ['A09', 120], ['A10', 20]
    ].map(([id, d]) => ({ id: id as string, durationMinutes: d as number }));
    depsText = JSON.stringify([
        { before: 'A01', after: '*', cycles: ['S'] },
        { before: 'A03', after: 'A02', cycles: '*' },
        { before: 'A02', after: 'A08', cycles: '*' },
        { before: 'A03', after: 'A08', cycles: '*' },
        { before: 'A03', after: 'A08', cycles: ['S'], minDays: 2 },
        { before: 'A05', after: 'A08', cycles: '*', minDays: 1 },
        { before: 'A06', after: 'A08', cycles: ['S'], minDays: 1 },
        { before: 'A08', after: 'A09', cycles: '*' },
        { before: '*', after: 'A10', cycles: '*' },
        { kind: 'differentDay', a: 'A06', b: 'A07', cycles: ['S'] }
    ], null, 1);

    sameGap = 1;
    diffGap = 2;
    pairs: Pair[] = [
        ['NEU', 'A01'], ['CONS', 'A01'], ['NEU', 'A02'], ['CONS', 'A02'],
        ['ENF', 'A03'], ['BOX', 'A03'], ['NPS', 'A04'], ['SALA_NPS', 'A04'],
        ['RM', 'A05'], ['SALA_RM', 'A05'], ['PET', 'A06'], ['SALA_PET', 'A06'],
        ['PET', 'A07'], ['SALA_PET', 'A07'], ['NEU', 'A08'], ['CONS', 'A08'],
        ['ENF', 'A09'], ['CADIRA', 'A09'], ['NEU', 'A10'], ['CONS', 'A10']
    ].map(([resourceId, meetingId]) => ({ resourceId, meetingId }));

    jsonText = '';

    constructor(
        private api: ApiService,
        private route: ActivatedRoute
    ) {}

    ngOnInit(): void {
        const id = Number(this.route.snapshot.paramMap.get('projectId'));

        if (!Number.isInteger(id) || id <= 0) {
            this.error = 'No valid project was selected.';
            return;
        }

        this.projectId = id;
    }

    // ------------------------------------------------------------------
    // Template helpers
    // ------------------------------------------------------------------
    get cycleNames(): string[] { return this.cycleRows.map(c => c.name); }
    get typeIds(): string[] { return this.meetingTypes.map(t => t.id); }
    get resourceTypes(): string[] { return this.resources.map(r => r.type); }

    byIndex = (i: number) => i;
    chars(row: string): string[] { return row.split(''); }

    toggleExpanded(o: any): void {
        this.expanded.has(o) ? this.expanded.delete(o) : this.expanded.add(o);
    }

    // ------------------------------------------------------------------
    // Schedule grids (5 days x 42 slots, '1' = available)
    // ------------------------------------------------------------------
    private newGrid(v: '0' | '1' = '1'): string[] {
        return Array.from({ length: DAYS }, () => v.repeat(SLOTS));
    }

/** The UI shows 30-minute cells; the model keeps one char per quantum. */
private readonly CELL_MINUTES = 30;

private get cellSize(): number {
    return Math.max(1, Math.round(this.CELL_MINUTES / (+this.quantum || 10)));
}

/** One entry per UI cell: all quanta free = 'on', some free = 'partial'. */
cells(row: string): ('on' | 'partial' | 'off')[] {
    const n = this.cellSize;
    const out: ('on' | 'partial' | 'off')[] = [];

    for (let i = 0; i < row.length; i += n) {
        const part = row.slice(i, i + n);
        out.push(!part.includes('0') ? 'on' : part.includes('1') ? 'partial' : 'off');
    }
    return out;
}

toggleCell(rows: string[], d: number, s: number): void {
    const n = this.cellSize;
    const row = rows[d];
    const start = s * n;
    const end = Math.min(start + n, row.length);
    const value = row.slice(start, end).includes('0') ? '1' : '0';

    rows[d] = row.slice(0, start) + value.repeat(end - start) + row.slice(end);
}

slotTitle(s: number): string {
    return `${s * this.CELL_MINUTES}–${(s + 1) * this.CELL_MINUTES} min from day start`;
}

    fillGrid(rows: string[], v: '0' | '1'): void {
        for (let d = 0; d < rows.length; d++) {
            rows[d] = v.repeat(rows[d].length || SLOTS);
        }
    }

    // ------------------------------------------------------------------
    // Clients (protocols)
    // ------------------------------------------------------------------
    addClient(): void {
        const n = this.clients.length + 1;
        const id = this.uniqueId('P', n, this.clients.map(c => c.id));
        const c: Client = {
            id,
            name: `Participant ${id.replace(/\D/g, '')}`,
            minDayD0: 0,
            maxDayD0: 15,
            maxTimeMeetingDay: 240,
            schedule: this.newGrid('1'),
            meetings: []
        };
        this.clients.push(c);
        this.expanded.add(c);
    }

    cloneClient(src: Client): void {
        const copy: Client = JSON.parse(JSON.stringify(src));
        copy.id = this.uniqueId('P', this.clients.length + 1, this.clients.map(c => c.id));
        copy.name = `Participant ${copy.id.replace(/\D/g, '')}`;
        // meeting ids are "<type>_<cycle>" and stay the same per participant
        this.clients.push(copy);
        this.expanded.add(copy);
    }

    removeClient(i: number): void {
        this.clients.splice(i, 1);
    }

    private uniqueId(prefix: string, start: number, taken: string[]): string {
        let n = start;
        let id = prefix + String(n).padStart(2, '0');
        while (taken.includes(id)) {
            n++;
            id = prefix + String(n).padStart(2, '0');
        }
        return id;
    }

    // Protocol matrix: rows = cycles, columns = meeting types
    hasMeeting(c: Client, type: string, cycle: string): boolean {
        return c.meetings.some(m => m.type === type && m.cycle === cycle);
    }

    toggleMeeting(c: Client, type: string, cycle: string): void {
        const id = `${type}_${cycle}`;
        const idx = c.meetings.findIndex(m => m.id === id);

        if (idx >= 0) {
            c.meetings.splice(idx, 1);
        } else {
            c.meetings.push({ id, type, cycle });
            this.sortMeetings(c);
        }
    }

    toggleCycleRow(c: Client, cycle: string): void {
        const allOn = this.typeIds.every(t => this.hasMeeting(c, t, cycle));

        c.meetings = c.meetings.filter(m => m.cycle !== cycle);

        if (!allOn) {
            this.typeIds.forEach(type =>
                c.meetings.push({ id: `${type}_${cycle}`, type, cycle })
            );
        }
        this.sortMeetings(c);
    }

    private sortMeetings(c: Client): void {
        const ci = (x: string) => this.cycleNames.indexOf(x);
        const ti = (x: string) => this.typeIds.indexOf(x);
        c.meetings.sort((a, b) => ci(a.cycle) - ci(b.cycle) || ti(a.type) - ti(b.type));
    }

    copyProtocolTo(from: Client, to: Client): void {
        to.meetings = from.meetings.map(m => ({ ...m }));
    }

    // ------------------------------------------------------------------
    // Resources
    // ------------------------------------------------------------------
    addResourceType(): void {
        const r: ResourceGroup = { type: `TYPE${this.resources.length + 1}`, instances: [] };
        this.resources.push(r);
        this.addInstance(r);
        this.expanded.add(r);
    }

    removeResourceType(i: number): void {
        this.resources.splice(i, 1);
    }

    addInstance(r: ResourceGroup): void {
        const id = `${r.type}${String(r.instances.length + 1).padStart(2, '0')}`;
        const inst: ResourceInstance = { id, schedules: this.newGrid('1') };
        r.instances.push(inst);
    }

    removeInstance(r: ResourceGroup, i: number): void {
        r.instances.splice(i, 1);
    }

    // ------------------------------------------------------------------
    // Cycles / meeting types / links
    // ------------------------------------------------------------------
    addCycle(): void {
        this.cycleRows.push({ name: `C${this.cycleRows.length + 1}`, min: 0, max: 0 });
    }

    removeCycle(i: number): void {
        const name = this.cycleRows[i].name;
        this.cycleRows.splice(i, 1);
        this.clients.forEach(c => (c.meetings = c.meetings.filter(m => m.cycle !== name)));
    }

    moveCycle(i: number, dir: -1 | 1): void {
        const j = i + dir;
        if (j < 0 || j >= this.cycleRows.length) return;
        [this.cycleRows[i], this.cycleRows[j]] = [this.cycleRows[j], this.cycleRows[i]];
    }

    addMeetingType(): void {
        const id = this.uniqueId('A', this.meetingTypes.length + 1, this.typeIds);
        this.meetingTypes.push({ id, durationMinutes: 30 });
    }

    removeMeetingType(i: number): void {
        const id = this.meetingTypes[i].id;
        this.meetingTypes.splice(i, 1);
        this.clients.forEach(c => (c.meetings = c.meetings.filter(m => m.type !== id)));
        this.pairs = this.pairs.filter(p => p.meetingId !== id);
    }

    addPair(): void {
        this.pairs.push({
            resourceId: this.resourceTypes[0] || '',
            meetingId: this.typeIds[0] || ''
        });
    }

    removePair(i: number): void {
        this.pairs.splice(i, 1);
    }

    // ------------------------------------------------------------------
    // Build / apply the payload
    // ------------------------------------------------------------------
    buildProblem(): any {
        let dependencies: any[] = [];
        try {
            dependencies = JSON.parse(this.depsText || '[]');
        } catch {
            throw new Error('Dependencies is not valid JSON.');
        }

        const ranges: any = {};
        this.cycleRows.forEach(c => (ranges[c.name] = { min: +c.min, max: +c.max }));

        return {
            clients: this.clients.map(c => ({
                id: c.id,
                name: c.name,
                minDayD0: +c.minDayD0,
                maxDayD0: +c.maxDayD0,
                maxTimeMeetingDay: +c.maxTimeMeetingDay,
                schedule: c.schedule,
                meetings: c.meetings.map(m => ({ id: m.id, type: m.type, cycle: m.cycle }))
            })),
            resources: this.resources,
            cycles: {
                ranges,
                order: this.cycleNames,
                closingTypeMeeting: this.closingType,
                anchorTypeMeeting: this.anchorType,
                anchorCycleMeeting: this.anchorCycle
            },
            meetings: {
                quantumMinutes: +this.quantum,
                types: this.meetingTypes.map(t => ({ id: t.id, durationMinutes: +t.durationMinutes })),
                dependencies
            },
            resourceLinks: {
                sameTypeGapQuanta: +this.sameGap,
                diffTypeGapQuanta: +this.diffGap,
                pairs: this.pairs
            }
        };
    }

    /** Loads a full problem object into the form; every segment is created from the data. */
    applyProblem(p: any): void {
        this.clients = (p.clients || []).map((c: any): Client => ({
            id: c.id,
            name: c.name ?? c.id,
            minDayD0: c.minDayD0 ?? 0,
            maxDayD0: c.maxDayD0 ?? 0,
            maxTimeMeetingDay: c.maxTimeMeetingDay ?? 240,
            schedule: c.schedule?.length ? [...c.schedule] : this.newGrid('1'),
            meetings: (c.meetings || []).map((m: any) => ({ id: m.id, type: m.type, cycle: m.cycle }))
        }));

        this.resources = (p.resources || []).map((r: any): ResourceGroup => ({
            type: r.type,
            instances: (r.instances || []).map((i: any) => ({
                id: i.id,
                schedules: i.schedules?.length ? [...i.schedules] : this.newGrid('1')
            }))
        }));

        const cy = p.cycles || {};
        const order: string[] = cy.order || Object.keys(cy.ranges || {});
        this.cycleRows = order.map(n => ({
            name: n,
            min: cy.ranges?.[n]?.min ?? 0,
            max: cy.ranges?.[n]?.max ?? 0
        }));
        this.closingType = cy.closingTypeMeeting ?? '';
        this.anchorType = cy.anchorTypeMeeting ?? '';
        this.anchorCycle = cy.anchorCycleMeeting ?? '';

        const mt = p.meetings || {};
        this.quantum = mt.quantumMinutes ?? 10;
        this.meetingTypes = (mt.types || []).map((t: any) => ({ id: t.id, durationMinutes: t.durationMinutes }));
        this.depsText = JSON.stringify(mt.dependencies || [], null, 1);

        const rl = p.resourceLinks || {};
        this.sameGap = rl.sameTypeGapQuanta ?? 1;
        this.diffGap = rl.diffTypeGapQuanta ?? 2;
        this.pairs = (rl.pairs || []).map((x: any) => ({ resourceId: x.resourceId, meetingId: x.meetingId }));

        this.expanded.clear();
        this.message =
            `Loaded ${this.clients.length} participants, ${this.resources.length} resource types, ` +
            `${this.cycleRows.length} cycles, ${this.meetingTypes.length} meeting types, ${this.pairs.length} links.`;
    }

    /** Returns a list of human-readable problems; empty = OK. */
    check(): string[] {
        const errs: string[] = [];
        const types = new Set(this.typeIds);
        const cycles = new Set(this.cycleNames);
        const resTypes = new Set(this.resourceTypes);

        if (!this.clients.length) errs.push('Add at least one participant.');
        if (new Set(this.clients.map(c => c.id)).size !== this.clients.length) errs.push('Participant ids must be unique.');
        if (cycles.size !== this.cycleRows.length) errs.push('Cycle names must be unique.');
        if (types.size !== this.meetingTypes.length) errs.push('Meeting type ids must be unique.');

        this.clients.forEach(c => {
            if (c.maxDayD0 < c.minDayD0) errs.push(`${c.id}: max day is before min day.`);
            c.meetings.forEach(m => {
                if (!types.has(m.type)) errs.push(`${c.id}: unknown meeting type ${m.type}.`);
                if (!cycles.has(m.cycle)) errs.push(`${c.id}: unknown cycle ${m.cycle}.`);
            });
        });

        this.pairs.forEach(p => {
            if (!resTypes.has(p.resourceId)) errs.push(`Link ${p.resourceId} → ${p.meetingId}: resource type does not exist.`);
            if (!types.has(p.meetingId)) errs.push(`Link ${p.resourceId} → ${p.meetingId}: meeting type does not exist.`);
        });

        [this.closingType, this.anchorType].forEach(t => {
            if (t && !types.has(t)) errs.push(`Meeting type ${t} (closing/anchor) does not exist.`);
        });
        if (this.anchorCycle && !cycles.has(this.anchorCycle)) errs.push(`Anchor cycle ${this.anchorCycle} does not exist.`);

        return errs;
    }

    refreshJson(): void {
        this.error = '';
        try {
            this.jsonText = JSON.stringify(this.buildProblem(), null, 1);
        } catch (e: any) {
            this.error = e.message;
        }
    }

    applyJsonText(): void {
        this.error = '';
        try {
            const p = JSON.parse(this.jsonText);
            if (!Array.isArray(p.clients) || !Array.isArray(p.resources) || !p.cycles || !p.meetings || !p.resourceLinks) {
                throw new Error('Missing required sections in the JSON.');
            }
            this.applyProblem(p);
        } catch (e: any) {
            this.error = e.message || 'Invalid JSON.';
        }
    }

    downloadJson(): void {
        try {
            const blob = new Blob([JSON.stringify(this.buildProblem(), null, 1)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = `schedule-problem-${this.projectId ?? 'new'}.json`;
            a.click();
            URL.revokeObjectURL(a.href);
        } catch (e: any) {
            this.error = e.message;
        }
    }

    // ------------------------------------------------------------------
    // Optional: drag & drop / file import
    // ------------------------------------------------------------------
    onFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (file) this.readFile(file);
        input.value = '';
    }

    onDrop(event: DragEvent): void {
        event.preventDefault();
        this.dragging = false;
        const file = event.dataTransfer?.files?.[0];
        if (file) this.readFile(file);
    }

    onDragOver(event: DragEvent): void {
        event.preventDefault();
        this.dragging = true;
    }

    onDragLeave(): void {
        this.dragging = false;
    }

    private readFile(file: File): void {
        this.error = '';
        this.message = '';

        if (!file.name.toLowerCase().endsWith('.json')) {
            this.error = 'Please select a .json file.';
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            this.jsonText = String(reader.result || '');
            this.applyJsonText();
            if (!this.error) this.tab = 'clients';
        };
        reader.onerror = () => (this.error = 'Could not read the selected file.');
        reader.readAsText(file);
    }

    getTabIcon(tabName: string): string {
        const icons: Record<string, string> = {
            clients: 'bi-people',
            resources: 'bi-hdd-stack',
            cycles: 'bi-arrow-repeat',
            meetings: 'bi-calendar-event',
            links: 'bi-link-45deg',
            json: 'bi-filetype-json'
        };

        return icons[tabName] || 'bi-grid';
    }
    // ------------------------------------------------------------------
    // Send
    // ------------------------------------------------------------------
    sendToSolver(): void {
        if (this.projectId === null) {
            this.error = 'No project was selected.';
            return;
        }

        const problems = this.check();
        if (problems.length) {
            this.error = problems.slice(0, 5).join(' ');
            return;
        }

        let problem: any;
        try {
            problem = this.buildProblem();
        } catch (e: any) {
            this.error = e.message;
            return;
        }

        this.loading = true;
        this.error = '';
        this.message = '';

        this.api.generateSchedule(this.projectId, problem).subscribe({
            next: (response: any) => {
                this.loading = false;
                this.message =
                    `Schedule saved successfully for project #${this.projectId}. ` +
                    `Version ${response.version}. ` +
                    `Solver status: ${response.status || 'unknown'}.`;
            },
            error: (err: any) => {
                this.loading = false;
                this.error = err.error?.error || 'Could not generate the schedule.';
            }
        });
    }
}