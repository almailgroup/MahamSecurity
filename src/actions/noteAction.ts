"use server";

import { ADMIN_API_URL } from "@/security/axios";
import { createAxiosPrivate } from "@/security/useAxios";
import type { AddNotePayload, NoteDataResponse, NoteListPayload } from "@/actions/noteTypes";

export async function listNotesApi(params: NoteListPayload): Promise<NoteDataResponse> {
    try {
        const response = await createAxiosPrivate().get(ADMIN_API_URL.getNotes, { params });
        return response.data;
    } catch (error: any) {
        return JSON.parse(
            JSON.stringify({
                error: error.response?.data,
                status: 2,
                errorCode: error.response?.status,
            })
        );
    }
}

export async function addNoteApi(payload: AddNotePayload): Promise<NoteDataResponse> {
    try {
        const response = await createAxiosPrivate().post(ADMIN_API_URL.addNote, payload);
        return response.data;
    } catch (error: any) {
        return JSON.parse(
            JSON.stringify({
                error: error.response?.data,
                status: 2,
                errorCode: error.response?.status,
            })
        );
    }
}
