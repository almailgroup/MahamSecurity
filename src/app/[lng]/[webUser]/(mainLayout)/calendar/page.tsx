"use client";
import { ContentLayout } from "@/components/layout/contentLayout";
import { Card, CardContent } from "@/components/ui/card";
import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import { useState } from "react";

type Props = {};

const CalenderInitialData = {
    calendarEvents: [
        {
            title: "Atlanta Monster",
            start: new Date("2022-04-04 00:00"),
            id: "1001",
        },
        {
            title: "My Favorite Murder",
            start: new Date("2022-04-05 00:00"),
            id: "1002",
        },
    ],
    events: [
        {
            className: "bg-primary",
            title: "Meeting",
            id: "1",
            icon: "fa fa-birthday-cake",
        },
        { className: "bg-secondary", title: "Party", id: "2", icon: "fa fa-user" },
        { className: "bg-dark", title: "Long Event", id: "3", icon: "fa fa-plane" },
        {
            className: "bg-danger",
            title: "Lunch",
            id: "4",
            icon: "fa fa-file-text",
        },
        {
            className: "bg-success",
            title: "Happy Hour",
            id: "5",
            icon: "fa fa-briefcase",
        },
    ],
};

function Page({ }: Props) {
    const [state, setstate] = useState(CalenderInitialData);
    return (
        <ContentLayout title="Calendar">
            <Card className="[&_.fc-toolbar]:flex-col-reverse sm:[&_.fc-toolbar]:flex-row">
                <CardContent>
                    <FullCalendar
                        // height={710}
                        initialView="dayGridMonth"
                        headerToolbar={{
                            left: "prev,next today",
                            center: "title",
                            right: "dayGridMonth,timeGridWeek,timeGridDay",
                        }}
                        rerenderDelay={10}
                        eventDurationEditable={false}
                        editable={true}
                        droppable={true}
                        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
                        events={state.calendarEvents}
                    />
                </CardContent>
            </Card>
        </ContentLayout>
    );
}

export default Page;
