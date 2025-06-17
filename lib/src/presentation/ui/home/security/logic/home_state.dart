import 'package:equatable/equatable.dart';
import 'package:geolocator/geolocator.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/data/services/network/response/dashboard_data_model.dart';
import 'package:security_saas/src/data/services/network/response/visitor.dart';
import 'package:security_saas/src/presentation/logic/main_navigation/main_navigation_state.dart';

class HomeState extends Equatable {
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
  final List<CountryModel>? countryList;
  final List<StateModel>? stateList;
  final List<CityModel>? cityList;
  final String attendanceId;
  final String guardAttendanceId;
  final List<GuardAttendanceData>? guardAttendanceList;
  final bool isCheckIn;
  final DateTime? lastCheckInTime;
  final List<GuardShiftData>? guardShiftList;
  final bool shiftLoading;
  final DashboardDataModel? dashboardData;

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
    this.state = '',
    this.country = '',
    this.postalCode = '',
    this.street = '',
    this.countryList,
    this.stateList,
    this.cityList,
    this.attendanceId = '',
    this.guardAttendanceId = '',
    this.guardAttendanceList,
    this.guardShiftList,
    this.shiftLoading = true,
    this.dashboardData,
  });

  @override
  List<Object?> get props => [
    destination,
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
    countryList,
    stateList,
    cityList,
    attendanceId,
    guardAttendanceId,
    guardAttendanceList,
    guardShiftList,
    shiftLoading,
    dashboardData,
  ];

  HomeState checkOut() {
    return HomeState(
      destination: destination,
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
      cityList: cityList,
      stateList: stateList,
      countryList: countryList,
      attendanceId: attendanceId,
      guardAttendanceId: guardAttendanceId,
      guardAttendanceList: guardAttendanceList,
      guardShiftList: guardShiftList,
      shiftLoading: shiftLoading,
      dashboardData: dashboardData,
    );
  }

  HomeState copyWith({
    MainNavDestination? destination,
    String? fullAddress,
    List<DateTime>? logsList,
    ProgressStatus<bool>? status,
    VisitorRunningScheduleData? runningScheduleData,
    Position? position,
    String? city,
    String? state,
    String? country,
    String? postalCode,
    String? street,
    List<CountryModel>? countryList,
    List<StateModel>? stateList,
    List<CityModel>? cityList,
    String? attendanceId,
    String? guardAttendanceId,
    List<GuardAttendanceData>? guardAttendanceList,
    bool? isCheckIn,
    DateTime? lastCheckInTime,
    List<GuardShiftData>? guardShiftList,
    bool? shiftLoading,
    DashboardDataModel? dashboardData,
  }) {
    return HomeState(
      destination: destination ?? this.destination,
      fullAddress: fullAddress ?? this.fullAddress,
      logsList: logsList ?? this.logsList,
      status: status ?? this.status,
      runningScheduleData: runningScheduleData ?? this.runningScheduleData,
      position: position ?? this.position,
      city: city ?? this.city,
      state: state ?? this.state,
      country: country ?? this.country,
      postalCode: postalCode ?? this.postalCode,
      street: street ?? this.street,
      countryList: countryList ?? this.countryList,
      stateList: stateList ?? this.stateList,
      cityList: cityList ?? this.cityList,
      attendanceId: attendanceId ?? this.attendanceId,
      guardAttendanceId: guardAttendanceId ?? this.guardAttendanceId,
      guardAttendanceList: guardAttendanceList ?? this.guardAttendanceList,
      isCheckIn: isCheckIn ?? this.isCheckIn,
      lastCheckInTime: lastCheckInTime ?? this.lastCheckInTime,
      guardShiftList: guardShiftList ?? this.guardShiftList,
      shiftLoading: shiftLoading ?? this.shiftLoading,
      dashboardData: dashboardData ?? this.dashboardData,
    );
  }
}
