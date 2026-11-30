import 'package:geolocator/geolocator.dart';
import 'package:security_saas/src/core/base/base_state.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/services/network/response/dashboard_data_model.dart';
import 'package:security_saas/src/data/services/network/response/visitor.dart';
import 'package:security_saas/src/utils/enum.dart';

final class HomeState extends ListState<GuardShiftData> {
  final MainNavDestination destination;
  final String fullAddress;
  final List<DateTime>? logsList;
  final ProgressStatus<bool> status;
  final VisitorRunningScheduleData? runningScheduleData;
  final Position? position;
  final String city;
  final String state;
  final String country;
  final String postalCode;
  final String street;
  final String attendanceId;
  final String guardAttendanceId;
  final List<GuardAttendanceData>? guardAttendanceList;
  final bool isCheckIn;
  final DateTime? lastCheckInTime;
  final List<GuardShiftData>? guardShiftList;
  final bool shiftLoading;
  final DashboardDataModel? dashboardData;
  final bool? isLocationPermission;
  final bool? isLocationService;
  final bool isSelfieVerificationRequired;
  final bool isSelfieVerificationCompleted;
  final DateTime? selfieVerificationDeadline;
  final String pendingSelfieAttendanceId;
  final String pendingSelfieReminderId;

  final String pendingQrKey;
  final String attendanceScanError;

  const HomeState({
    required this.destination,
    this.isCheckIn = false,
    this.lastCheckInTime,
    this.fullAddress = '',
    this.logsList,
    this.status = const ProgressStatus.processing(),
    this.runningScheduleData,
    this.position,
    this.city = '',
    this.isLocationPermission,
    this.state = '',
    this.country = '',
    this.postalCode = '',
    this.street = '',
    this.attendanceId = '',
    this.guardAttendanceId = '',
    this.guardAttendanceList,
    this.guardShiftList,
    this.shiftLoading = true,
    this.dashboardData,
    this.isLocationService,
    this.isSelfieVerificationRequired = false,
    this.isSelfieVerificationCompleted = false,
    this.selfieVerificationDeadline,
    this.pendingSelfieAttendanceId = '',
    this.pendingSelfieReminderId = '',
    this.pendingQrKey = '',
    this.attendanceScanError = '',
    super.data,
    super.error,
    super.loading,
  });

  @override
  List<Object?> get props => [
    ...super.props,
    destination,
    isLocationPermission,
    isCheckIn,
    lastCheckInTime,
    fullAddress,
    logsList,
    status,
    runningScheduleData,
    position,
    city,
    state,
    country,
    postalCode,
    street,
    attendanceId,
    guardAttendanceId,
    guardAttendanceList,
    guardShiftList,
    shiftLoading,
    dashboardData,
    isLocationService,
    isSelfieVerificationRequired,
    isSelfieVerificationCompleted,
    selfieVerificationDeadline,
    pendingSelfieAttendanceId,
    pendingSelfieReminderId,
    pendingQrKey,
    attendanceScanError,
  ];

  HomeState checkOut() {
    return HomeState(
      destination: destination,
      isLocationPermission: isLocationPermission,
      isCheckIn: isCheckIn,
      lastCheckInTime: null,
      fullAddress: fullAddress,
      logsList: logsList,
      status: status,
      runningScheduleData: runningScheduleData,
      position: position,
      state: state,
      city: city,
      country: country,
      postalCode: postalCode,
      street: street,
      attendanceId: attendanceId,
      guardAttendanceId: guardAttendanceId,
      guardAttendanceList: guardAttendanceList,
      guardShiftList: guardShiftList,
      shiftLoading: shiftLoading,
      dashboardData: dashboardData,
      isLocationService: isLocationService,
      isSelfieVerificationRequired: false,
      isSelfieVerificationCompleted: false,
      selfieVerificationDeadline: null,
      pendingSelfieAttendanceId: '',
      pendingQrKey: '',
      attendanceScanError: '',
    );
  }

  HomeState copyWithState({
    MainNavDestination? destination,
    String? fullAddress,
    List<DateTime>? logsList,
    ProgressStatus<bool>? status,
    VisitorRunningScheduleData? runningScheduleData,
    Position? position,
    String? city,
    String? state,
    bool? isLocationPermission,
    String? country,
    String? postalCode,
    String? street,
    String? attendanceId,
    String? guardAttendanceId,
    List<GuardAttendanceData>? guardAttendanceList,
    bool? isCheckIn,
    DateTime? lastCheckInTime,
    List<GuardShiftData>? guardShiftList,
    bool? shiftLoading,
    DashboardDataModel? dashboardData,
    List<GuardShiftData>? data,
    Object? Function()? error,
    bool? loading,
    bool? isLocationService,
    bool? isSelfieVerificationRequired,
    bool? isSelfieVerificationCompleted,
    DateTime? Function()? selfieVerificationDeadline,
    String? pendingSelfieAttendanceId,
    String? pendingSelfieReminderId,
    String? pendingQrKey,
    String? attendanceScanError,
  }) {
    return HomeState(
      destination: destination ?? this.destination,
      fullAddress: fullAddress ?? this.fullAddress,
      logsList: logsList ?? this.logsList,
      status: status ?? this.status,
      runningScheduleData: runningScheduleData ?? this.runningScheduleData,
      position: position ?? this.position,
      city: city ?? this.city,
      isLocationPermission: isLocationPermission ?? this.isLocationPermission,
      state: state ?? this.state,
      country: country ?? this.country,
      postalCode: postalCode ?? this.postalCode,
      street: street ?? this.street,
      attendanceId: attendanceId ?? this.attendanceId,
      guardAttendanceId: guardAttendanceId ?? this.guardAttendanceId,
      guardAttendanceList: guardAttendanceList ?? this.guardAttendanceList,
      isCheckIn: isCheckIn ?? this.isCheckIn,
      lastCheckInTime: lastCheckInTime ?? this.lastCheckInTime,
      guardShiftList: guardShiftList ?? this.guardShiftList,
      shiftLoading: shiftLoading ?? this.shiftLoading,
      dashboardData: dashboardData ?? this.dashboardData,
      data: data ?? this.data,
      error: error != null ? error() : this.error,
      loading: loading ?? this.loading,
      isLocationService: isLocationService ?? this.isLocationService,
      isSelfieVerificationRequired: isSelfieVerificationRequired ?? this.isSelfieVerificationRequired,
      isSelfieVerificationCompleted: isSelfieVerificationCompleted ?? this.isSelfieVerificationCompleted,
      selfieVerificationDeadline: selfieVerificationDeadline != null
          ? selfieVerificationDeadline()
          : this.selfieVerificationDeadline,
      pendingSelfieAttendanceId: pendingSelfieAttendanceId ?? this.pendingSelfieAttendanceId,
      pendingSelfieReminderId: pendingSelfieReminderId ?? this.pendingSelfieReminderId,
      pendingQrKey: pendingQrKey ?? this.pendingQrKey,
      attendanceScanError: attendanceScanError ?? this.attendanceScanError,
    );
  }
}
