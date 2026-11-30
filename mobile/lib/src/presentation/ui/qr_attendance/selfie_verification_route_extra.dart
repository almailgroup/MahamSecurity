/// Passed via [GoRouterState.extra] when opening [SelfieVerificationView] from a
/// notification so [HomeBloc] can resolve `pendingSelfieAttendanceId`.
final class SelfieVerificationRouteExtra {
  const SelfieVerificationRouteExtra({
    this.attendanceId,
    this.selfieReminderId,
    this.isWarning = false,
  });

  final String? attendanceId;
  final String? selfieReminderId;

  /// Warning notification: the guard must include a reason with the geotagged selfie.
  final bool isWarning;
}
