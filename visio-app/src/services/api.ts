import { authFetch } from './auth';
const API_URL = import.meta.env.VITE_API_URL || `${window.location.protocol}//${window.location.hostname}:3000`;

export interface FormCompletionFieldInput {
    name: string;
    label: string;
    type: string;
    required: boolean;
    semantic_hint?: string;
}

export interface FormCompletionResponse {
    data?: Record<string, string | number | boolean | null>;
}

export const api = {
    login: async (email: string, password: string) => {
        const response = await authFetch(`${API_URL}/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password }),
        });
        if (!response.ok) {
            const text = await response.text();
            try {
                const error = JSON.parse(text);
                throw new Error(error.message || "Login failed");
            } catch (e) {
                throw new Error(text || "Login failed");
            }
        }
        return response.json();
    },

    register: async (userData: any) => {
        const response = await authFetch(`${API_URL}/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(userData),
        });
        if (!response.ok) {
            try {
                const error = await response.json();
                throw new Error(error.message || "Registration failed");
            } catch {
                throw new Error("Registration failed");
            }
        }
        return response.json();
    },

    getProfessions: async () => {
        const response = await authFetch(`${API_URL}/professions`);
        if (!response.ok) throw new Error('Failed to fetch professions');
        return response.json();
    },

    // ---- EPIC 8 : administration ----
    createProfession: async (data: { name: string; description?: string; color?: string; isActive?: boolean }) => {
        const response = await authFetch(`${API_URL}/professions`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error("Impossible de créer la spécialité");
        return response.json();
    },

    updateProfession: async (id: string, data: { name?: string; description?: string; color?: string; isActive?: boolean }) => {
        const response = await authFetch(`${API_URL}/professions/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error("Impossible de modifier la spécialité");
        return response.json();
    },

    deleteProfession: async (id: string) => {
        const response = await authFetch(`${API_URL}/professions/${id}`, { method: "DELETE" });
        if (!response.ok) throw new Error("Impossible de supprimer la spécialité (utilisée ?)");
        return response.json().catch(() => ({}));
    },

    deleteUser: async (id: string) => {
        const response = await authFetch(`${API_URL}/users/${id}`, { method: "DELETE" });
        if (!response.ok) throw new Error("Impossible de supprimer l'utilisateur");
        return response.json().catch(() => ({}));
    },

    getAllGroups: async () => {
        const response = await authFetch(`${API_URL}/groups`);
        if (!response.ok) throw new Error("Impossible de charger les groupes");
        return response.json();
    },

    updateGroup: async (id: string, data: { name: string }) => {
        const response = await authFetch(`${API_URL}/groups/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error("Impossible de renommer le groupe");
        return response.json();
    },

    deleteGroup: async (id: string) => {
        const response = await authFetch(`${API_URL}/groups/${id}`, { method: "DELETE" });
        if (!response.ok) throw new Error("Impossible de supprimer le groupe");
        return response.json();
    },

    getPatientRecords: async () => {
        const response = await authFetch(`${API_URL}/patient-records`);
        if (!response.ok) throw new Error("Failed to fetch patient records");
        return response.json();
    },

    getPatientRecord: async (id: string) => {
        const response = await authFetch(`${API_URL}/patient-records/${id}`);
        if (!response.ok) throw new Error("Failed to fetch patient record");
        return response.json();
    },

    createPatientRecord: async (data: any) => {
        const response = await authFetch(`${API_URL}/patient-records`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        if (!response.ok) {
            const body = await response.json().catch(() => ({}));
            throw new Error(body.message || "Failed to create patient record");
        }
        return response.json();
    },

    updatePatientRecord: async (id: string, data: any) => {
        const response = await authFetch(`${API_URL}/patient-records/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error("Failed to update patient record");
        return response.json();
    },

    deletePatientRecord: async (id: string) => {
        const response = await authFetch(`${API_URL}/patient-records/${id}`, {
            method: "DELETE",
        });
        if (!response.ok) throw new Error("Failed to delete patient record");
        return response.json();
    },

    getMeetings: async () => {
        const response = await authFetch(`${API_URL}/meetings`);
        if (!response.ok) throw new Error("Failed to fetch meetings");
        return response.json();
    },

    getMeeting: async (id: string) => {
        const response = await authFetch(`${API_URL}/meetings/${id}`);
        if (!response.ok) throw new Error("Failed to fetch meeting");
        return response.json();
    },

    getMeetingByRoomId: async (roomId: string) => {
        const response = await authFetch(`${API_URL}/meetings/room/${roomId}`);
        if (!response.ok) throw new Error("Failed to fetch meeting");
        return response.json();
    },

    getPendingMeetings: async () => {
        const response = await authFetch(`${API_URL}/meetings/pending`);
        if (!response.ok) throw new Error("Failed to fetch pending meetings");
        return response.json();
    },

    getMeetingsByParticipant: async (participantId: string) => {
        const response = await authFetch(`${API_URL}/meetings/participant/${participantId}`);
        if (!response.ok) throw new Error("Failed to fetch meetings");
        return response.json();
    },

    createMeeting: async (data: any) => {
        const response = await authFetch(`${API_URL}/meetings`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error("Failed to create meeting");
        return response.json();
    },

    updateMeeting: async (id: string, data: any, requesterId?: string) => {
        const url = requesterId 
            ? `${API_URL}/meetings/${id}?requesterId=${requesterId}`
            : `${API_URL}/meetings/${id}`;
        const response = await authFetch(url, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error("Failed to update meeting");
        return response.json();
    },

    deleteMeeting: async (id: string) => {
        const response = await authFetch(`${API_URL}/meetings/${id}`, {
            method: "DELETE",
        });
        if (!response.ok) throw new Error("Failed to delete meeting");
        return response.json();
    },

    markFormFilled: async (meetingId: string, participantId: string, patientRecordId: string) => {
        const response = await authFetch(`${API_URL}/meetings/${meetingId}/form-filled`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ participantId, patientRecordId }),
        });
        if (!response.ok) throw new Error("Failed to mark form as filled");
        return response.json();
    },

    getMeetingPatient: async (meetingId: string) => {
        const response = await authFetch(`${API_URL}/meetings/${meetingId}/patient`);
        if (!response.ok) throw new Error("Failed to fetch meeting patient");
        return response.json();
    },

    getMeetingParticipantsStatus: async (meetingId: string) => {
        const response = await authFetch(`${API_URL}/meetings/${meetingId}/participants-status`);
        if (!response.ok) throw new Error("Failed to fetch participants status");
        return response.json();
    },

    getMeetingPatientRecords: async (meetingId: string) => {
        const response = await authFetch(`${API_URL}/meetings/${meetingId}/patient-records`);
        if (!response.ok) throw new Error("Failed to fetch patient records");
        return response.json();
    },

    startMeeting: async (id: string) => {
        const response = await authFetch(`${API_URL}/meetings/${id}/start`, {
            method: "PATCH",
        });
        if (!response.ok) throw new Error("Failed to start meeting");
        return response.json();
    },

    completeMeeting: async (id: string) => {
        const response = await authFetch(`${API_URL}/meetings/${id}/complete`, {
            method: "PATCH",
        });
        if (!response.ok) throw new Error("Failed to complete meeting");
        return response.json();
    },

    cancelMeeting: async (id: string) => {
        const response = await authFetch(`${API_URL}/meetings/${id}/cancel`, {
            method: "PATCH",
        });
        if (!response.ok) throw new Error("Failed to cancel meeting");
        return response.json();
    },

    getUsers: async () => {
        const response = await authFetch(`${API_URL}/users`);
        if (!response.ok) throw new Error("Failed to fetch users");
        return response.json();
    },

    getUser: async (id: string) => {
        const response = await authFetch(`${API_URL}/users/${id}`);
        if (!response.ok) throw new Error("Failed to fetch user");
        return response.json();
    },

    updateUser: async (id: string, data: any) => {
        const response = await authFetch(`${API_URL}/users/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        if (!response.ok) {
            const body = await response.json().catch(() => ({}));
            const message = Array.isArray(body.message) ? body.message.join(', ') : body.message;
            throw new Error(message || "Impossible de modifier l'utilisateur");
        }
        return response.json();
    },

    getMessages: async (roomId: string) => {
        const response = await authFetch(`${API_URL}/messages/room/${encodeURIComponent(roomId)}`);
        if (!response.ok) throw new Error("Failed to fetch messages");
        return response.json();
    },

    addParticipantToMeeting: async (meetingId: string, participantId: string, professionId: string) => {
        const response = await authFetch(`${API_URL}/meetings/${meetingId}/participants`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ participantId, professionId }),
        });
        if (!response.ok) throw new Error("Failed to add participant");
        return response.json();
    },

    updateParticipantVisibility: async (meetingId: string, participantId: string, isVisible: boolean, showProfession: boolean) => {
        const response = await authFetch(`${API_URL}/meetings/${meetingId}/participants/${participantId}/visibility`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isVisible, showProfession }),
        });
        if (!response.ok) throw new Error("Failed to update participant visibility");
        return response.json();
    },

    removeParticipantFromMeeting: async (meetingId: string, participantId: string) => {
        const response = await authFetch(`${API_URL}/meetings/${meetingId}/participants/${participantId}`, {
            method: "DELETE",
        });
        if (!response.ok) throw new Error("Failed to remove participant");
        return response.json();
    },

    // Groups
    getGroupsByUser: async (userId: string) => {
        const response = await authFetch(`${API_URL}/groups/user/${userId}`);
        if (!response.ok) throw new Error("Failed to fetch groups");
        return response.json();
    },

    getGroup: async (id: string) => {
        const response = await authFetch(`${API_URL}/groups/${id}`);
        if (!response.ok) throw new Error("Failed to fetch group");
        return response.json();
    },

    createGroup: async (data: { name: string; createdById: string; memberIds: string[] }) => {
        const response = await authFetch(`${API_URL}/groups`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error("Failed to create group");
        return response.json();
    },

    addGroupMember: async (groupId: string, userId: string) => {
        const response = await authFetch(`${API_URL}/groups/${groupId}/members/${userId}`, {
            method: "POST",
        });
        if (!response.ok) throw new Error("Failed to add group member");
        return response.json();
    },

    removeGroupMember: async (groupId: string, userId: string) => {
        const response = await authFetch(`${API_URL}/groups/${groupId}/members/${userId}`, {
            method: "DELETE",
        });
        if (!response.ok) throw new Error("Failed to remove group member");
        return response.json();
    },

    getFormById: async (id: string) => {
        const response = await authFetch(`${API_URL}/forms/${id}`);
        if (!response.ok) return null;
        return response.json();
    },

    extractFormFromTranscript: async (payload: { form: { fields: FormCompletionFieldInput[] }; text: string }): Promise<FormCompletionResponse> => {
        const response = await authFetch(`${API_URL}/forms/extract`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        if (!response.ok) {
            const bodyText = await response.text();
            try {
                const body = JSON.parse(bodyText);
                const message = body?.message || body?.error || bodyText;
                throw new Error(message || `Completion formulaire indisponible (${response.status})`);
            } catch {
                throw new Error(bodyText || `Completion formulaire indisponible (${response.status})`);
            }
        }
        return response.json();
    },

    ensureCollaborationRoom: async (meetingId: string): Promise<{ collaborationId: string } | null> => {
        const response = await authFetch(`${API_URL}/meetings/${meetingId}/ensure-collaboration-room`, {
            method: 'POST',
        }).catch(() => null);
        if (!response?.ok) return null;
        return response.json().catch(() => null);
    },

    uploadDicomToMeeting: async (meetingId: string, file: File): Promise<{ imageId: string }> => {
        const formData = new FormData();
        formData.append('file', file);
        const response = await authFetch(`${API_URL}/meetings/${meetingId}/dicom`, { method: 'POST', body: formData });
        if (!response.ok) {
            const body = await response.json().catch(() => ({}));
            throw new Error(body.message || 'DICOM upload to OncoVision failed');
        }
        return response.json();
    },

    uploadPatientFile: async (file: File): Promise<{ url: string; originalName: string }> => {
        const formData = new FormData();
        formData.append('file', file);
        const response = await authFetch(`${API_URL}/patient-records/upload`, { method: 'POST', body: formData });
        if (!response.ok) throw new Error('Upload échoué');
        return response.json();
    },

    /** Les fichiers exigent un jeton : on les télécharge puis on les propose à l'enregistrement. */
    downloadFile: async (path: string, name: string) => {
        const response = await authFetch(`${API_URL}${path}`);
        if (!response.ok) throw new Error(response.status === 403 ? "Vous n'avez pas accès à ce fichier" : 'Téléchargement impossible');
        const url = URL.createObjectURL(await response.blob());
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    },

    // ---- Suivi de la RCP ----
    rcp: async (meetingId: string, path: string, method = 'GET', body?: unknown) => {
        const response = await authFetch(`${API_URL}/meetings/${meetingId}/${path}`, {
            method,
            ...(body instanceof FormData
                ? { body }
                : body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
        });
        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            const message = Array.isArray(error.message) ? error.message.join(', ') : error.message;
            throw new Error(message || `Action impossible (${response.status})`);
        }
        return response.json();
    },
};
