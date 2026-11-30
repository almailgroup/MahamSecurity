import 'package:security_saas/src/utils/enum.dart';

sealed class LeaveDetailsEvent {}

final class GetLeaveDetails extends LeaveDetailsEvent {
  final String leaveId;

  GetLeaveDetails({required this.leaveId});
}

final class CancelLeave extends LeaveDetailsEvent {
  final String leaveId;
  final void Function() onSuccess;

  CancelLeave({required this.leaveId, required this.onSuccess});
}

final class ApproveLeave extends LeaveDetailsEvent {
  final String leaveId;
  final UserType? actorType;
  final void Function() onSuccess;

  ApproveLeave({required this.leaveId, required this.onSuccess, this.actorType});
}

final class RejectLeave extends LeaveDetailsEvent {
  final String leaveId;
  final String reason;
  final UserType? actorType;
  final void Function() onSuccess;

  RejectLeave({required this.leaveId, required this.reason, required this.onSuccess, this.actorType});
}

