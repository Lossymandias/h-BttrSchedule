export interface User {
    id: number;
    username: string;
    email: string;
}

export interface PermissionGrant {
    permission: string;
    description: string;
    projects: number[];
    token: string;
}

export interface LoginResponse {
    user: User;
    grants: PermissionGrant[];
}

export interface Project {
    id: number;
    name: string;
    description: string;
    client: string;
    reference: string;
    active?: number | boolean;
}

export interface Meeting {
    id: number;
    project_id: number;
    client: string;
    title: string;
    description: string;
    meeting_date: string;
    meeting_time: string;
    
    meeting_type?: string;
    cycle?: number;
    location: string;
    has_happened: boolean;
}