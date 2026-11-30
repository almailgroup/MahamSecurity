import 'package:geolocator/geolocator.dart';
import 'package:image_picker/image_picker.dart';

sealed class HomeEvent {
  const HomeEvent();
}

class CurrentLocation extends HomeEvent {
  final bool isGuardType;
  final Position? position;
  final bool? isHome;

  const CurrentLocation(this.isGuardType, this.position, this.isHome);
}

final class GuardCheckIn extends HomeEvent {
  final String qrKey;
  final XFile? selfieFile;

  const GuardCheckIn(this.qrKey, {this.selfieFile});
}

final class GuardCheckOut extends HomeEvent {
  final String qrKey;
  final XFile? selfieFile;

  const GuardCheckOut(this.qrKey, {this.selfieFile});
}

final class RunningSchedule extends HomeEvent {
  const RunningSchedule();
}

final class GuardAttendanceEvent extends HomeEvent {
  GuardAttendanceEvent();
}

final class TodayShiftListEvent extends HomeEvent {
  TodayShiftListEvent();
}

final class GetDashboardData extends HomeEvent {
  GetDashboardData();
}

class IsLocationPermission extends HomeEvent {
  const IsLocationPermission();
}

class CheckLocationService extends HomeEvent {
  const CheckLocationService();
}

/// Fired when a guard scans a site QR code.
final class ScanQr extends HomeEvent {
  const ScanQr({required this.qrKey});

  final String qrKey;
}

final class SubmitSelfieVerification extends HomeEvent {
  const SubmitSelfieVerification({this.selfieFile, this.reason});

  final XFile? selfieFile;
  final String? reason;
}

final class SelfieVerificationExpired extends HomeEvent {
  const SelfieVerificationExpired();
}

final class ResetSelfieVerification extends HomeEvent {
  const ResetSelfieVerification();
}

/// Seeds selfie verification state when the user opens the flow from a push /
/// in-app notification that carries an attendance id (no active QR check-in bloc).
final class PrepareSelfieVerificationFromNotification extends HomeEvent {
  const PrepareSelfieVerificationFromNotification({this.attendanceId, this.selfieReminderId});

  final String? attendanceId;
  final String? selfieReminderId;
}

final class ClearAttendanceScanError extends HomeEvent {
  const ClearAttendanceScanError();
}

final class FastDebugAttendance extends HomeEvent {
  final String selfiePath;
  final String qrKey;

  const FastDebugAttendance({required this.selfiePath, required this.qrKey});
}
