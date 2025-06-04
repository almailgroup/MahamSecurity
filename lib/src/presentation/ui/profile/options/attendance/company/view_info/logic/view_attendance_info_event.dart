sealed class ViewAttendanceInfoEvent {}

final class EditManualAttendance extends ViewAttendanceInfoEvent {
  EditManualAttendance();
}

final class DeleteManualAttendance extends ViewAttendanceInfoEvent {
  DeleteManualAttendance();
}
