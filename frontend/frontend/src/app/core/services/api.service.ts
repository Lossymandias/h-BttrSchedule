import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { Observable } from 'rxjs';

import {
    Project,
    Meeting
} from '../models/models';

@Injectable({
    providedIn: 'root'
})
export class ApiService {

    private readonly API = 'http://localhost:3000/api';

    constructor(private http: HttpClient) {}

    getProjects(permission: string): Observable<Project[]> {
        return this.http.get<Project[]>(
            `${this.API}/projects`,
            {
                headers: {
                    'X-Permission': permission
                }
            }
        );
    }

    getProject(id: number, permission: string) {
        return this.http.get<Project>(
            `${this.API}/projects/${id}`,
            {
                headers: {
                    'X-Permission': permission
                }
            }
        );
    }
    
    updateProject(
    projectId: number,
    data: {
        name: string;
        description: string;
        client: string;
        reference: string;
        active: boolean;
    }
    ) {
    return this.http.put<any>(
        `${this.API}/projects/${projectId}`,
        data,
        {
        headers: {
            'X-Permission': 'admin'
        }
        }
    );
    }

    createProject(data: {
        name: string;
        description?: string;
        client?: string;
        reference?: string;
    }) {
        return this.http.post<{
            message: string;
            project: Project;
        }>(
            `${this.API}/projects`,
            data,
            {
                headers: {
                    'X-Permission': 'admin'
                }
            }
        );
    }

    generateSchedule(projectId: number, problem: any) {
    return this.http.post<any>(
        `${this.API}/schedules/${projectId}/generate`,
        problem,
        {
        headers: {
            'X-Permission': 'schedule_upload'
        }
        }
    );
    }
    
    getMeetingDocumentation(
        projectId: number,
        meetingId: number,
        permission: string
    ) {
        return this.http.get<{
            available: boolean;
            message?: string;
            meetingType?: string;
            cycle?: number;
            fileName?: string;
        }>(
            `${this.API}/meetings/${projectId}/${meetingId}/documentation`,
            {
                headers: {
                    'X-Permission': permission
                }
            }
        );
    }

    downloadMeetingDocumentation(
        projectId: number,
        meetingId: number,
        permission: string
    ) {
        return this.http.get(
            `${this.API}/meetings/${projectId}/${meetingId}/documentation/download`,
            {
                headers: {
                    'X-Permission': permission
                },
                responseType: 'blob'
            }
        );
    }

    getMeetings(
        projectId: number,
        permission: string,
        date?: string,
        client?: string
    ) {
        const params: any = {};

        if (date) params.date = date;
        if (client) params.client = client;

        return this.http.get<{
            scheduleId: number | null;
            version: number | null;
            meetings: any[];
        }>(
            `${this.API}/meetings/${projectId}`,
            {
                headers: {
                    'X-Permission': permission
                },
                params
            }
        );
    }

    createScheduledMeeting(
        projectId: number,
        scheduleId: number,
        clientId: string,
        meetingIndex: number
    ) {
        return this.http.post<any>(
            `${this.API}/meetings/${projectId}/schedule/${scheduleId}/${encodeURIComponent(clientId)}/${meetingIndex}/create`,
            {},
            {
                headers: {
                    'X-Permission': 'meetings'
                }
            }
        );
    }

    getClients(projectId: number, permission: string) {
        return this.http.get<string[]>(
            `${this.API}/meetings/${projectId}/clients`,
            {
                headers: {
                    'X-Permission': permission
                }
            }
        );
    }

    getMeeting(
        projectId: number,
        meetingId: number,
        permission: string
    ) {
        return this.http.get<Meeting>(
            `${this.API}/meetings/${projectId}/${meetingId}`,
            {
                headers: {
                    'X-Permission': permission
                }
            }
        );
    }

    updateMeeting(
        projectId: number,
        meetingId: number,
        data: Meeting,
        permission: string
    ) {
        return this.http.put(
            `${this.API}/meetings/${projectId}/${meetingId}`,
            data,
            {
                headers: {
                    'X-Permission': permission
                }
            }
        );
    }
}