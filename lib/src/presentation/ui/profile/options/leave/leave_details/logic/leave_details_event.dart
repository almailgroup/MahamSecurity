sealed class LeaveDetailsEvent {}

final class GetLeaveDetails extends LeaveDetailsEvent {
  final String leaveId;

  GetLeaveDetails({required this.leaveId});
}
