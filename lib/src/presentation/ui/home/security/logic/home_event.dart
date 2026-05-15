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

  const GuardCheckIn(this.qrKey);
}

final class GuardCheckOut extends HomeEvent {
  final String qrKey;

  const GuardCheckOut(this.qrKey);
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
  const SubmitSelfieVerification({required this.selfieFile});

  final XFile selfieFile;
}

final class SelfieVerificationExpired extends HomeEvent {
  const SelfieVerificationExpired();
}

final class ResetSelfieVerification extends HomeEvent {
  const ResetSelfieVerification();
}
