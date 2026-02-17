import 'dart:async';
import 'package:common_extensions/common_extensions.dart';
import 'package:geocoding/geocoding.dart';
import 'package:geolocator/geolocator.dart' hide ServiceStatus;
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/core/permission/permission_helper.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'home_event.dart';
import 'home_state.dart';

base class HomeBloc extends BaseBloc<HomeEvent, HomeState> with HydratedMixin {
  HomeBloc({
    required GuardRepository guardRepository,
    required CommonRepository commonRepository,
    required LoadingHandler loadingHandler,
    required LocalStorageService localStorageService,
  }) : _guardRepository = guardRepository,
       _commonRepository = commonRepository,
       _loadingHandler = loadingHandler,
       _localStorageService = localStorageService,
       super(const HomeState(destination: MainNavDestination.home)) {
    hydrate();
    on<CurrentLocation>(getLocation);
    on<RunningSchedule>(getRunningSchedule);
    on<GuardCheckIn>(guardCheckIn);
    on<GuardCheckOut>(guardCheckOut);
    on<GuardAttendanceEvent>(getGuardAttendance);
    on<TodayShiftListEvent>(todayShiftListData);
    on<GetDashboardData>(_onGetDashboardData);
    on<IsLocationPermission>(isLocationPermission);
    on<CheckLocationService>(checkLocationServices);
  }

  final GuardRepository _guardRepository;
  final CommonRepository _commonRepository;
  final LoadingHandler _loadingHandler;
  final LocalStorageService _localStorageService;

  Future<void> _onGetDashboardData(GetDashboardData event, Emitter<HomeState> emit) async {
    try {
      final result = await processRequest(_commonRepository.getDashboardData);
      if (result != null) {
        emit(state.copyWithState(dashboardData: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> getRunningSchedule(RunningSchedule event, Emitter<HomeState> emit) async {
    try {
      final result = await processRequest(_guardRepository.getRunningSchedule);
      if (result != null) {
        emit(state.copyWithState(runningScheduleData: result));
        _localStorageService.userAlreadyCheckIn = true;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<List<GuardShiftData>?> todayShiftListData(TodayShiftListEvent event, Emitter<HomeState> emit) async {
    emit(state.copyWithState(shiftLoading: true, error: () => null));

    final result = await processRequest<List<GuardShiftData>?>(
      () => _guardRepository.getGuardShift(
        fromDate: DateTime.now().toLocalString('yyyy-MM-dd'),
        toDate: DateTime.now().toLocalString('yyyy-MM-dd'),
      ),
      errorHandler: (error, stackTrace) {
        emit(state.copyWithState(shiftLoading: false, error: () => error));
      },
    );

    if (result != null) {
      emit(state.copyWithState(shiftLoading: false, guardShiftList: result));
    } else {
      emit(state.copyWithState(shiftLoading: false));
    }

    return result;
  }

  Future<void> guardCheckIn(GuardCheckIn event, Emitter<HomeState> emit) async {
    emit(state.copyWithState(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () async => _guardRepository.guardCheckIn(
          schedulingId: state.runningScheduleData?.id ?? '',
          deviceInfo: await AppConstants.getDeviceUniqueName ?? '',
          zipcode: state.postalCode,
          coordinates: [state.position?.latitude ?? 0, state.position?.longitude ?? 0],
          street: state.street,
          address: state.fullAddress,
          country: state.country,
          state: state.state,
          city: state.city,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWithState(attendanceId: result.id, status: const ProgressStatus.success(true)));
        _localStorageService.isGuardCheckIn = true;
      }
    } catch (error, stackTrace) {
      emit(state.copyWithState(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> guardCheckOut(GuardCheckOut event, Emitter<HomeState> emit) async {
    emit(state.copyWithState(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () async => _guardRepository.guardCheckOut(
          attendanceId: state.guardAttendanceList?.first.attendances?.last.id ?? '',
          deviceInfo: await AppConstants.getDeviceUniqueName ?? '',
          zipcode: state.postalCode,
          coordinates: [state.position?.latitude ?? 0, state.position?.longitude ?? 0],
          street: state.street,
          address: state.fullAddress,
          country: state.country,
          state: state.state,
          city: state.city,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWithState(status: const ProgressStatus.success(true)));
        _localStorageService.isGuardCheckIn = false;
      }
    } catch (error, stackTrace) {
      emit(state.copyWithState(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<Position?> getCurrentLocation() {
    final completer = Completer<Position?>();

    () async {
      try {
        LocationPermission permission = await Geolocator.checkPermission();
        if (permission == LocationPermission.denied) {
          permission = await Geolocator.requestPermission();
          if (permission == LocationPermission.denied) {
            return completer.completeError('Location permissions are denied.');
          }
        }

        if (permission == LocationPermission.deniedForever) {
          return completer.completeError('Location permissions are permanently denied.');
        }

        bool serviceEnabled = await Geolocator.isLocationServiceEnabled();
        if (!serviceEnabled) {
          return completer.completeError('Location services are disabled.');
        }

        final position = await Geolocator.getCurrentPosition(
          locationSettings: const LocationSettings(accuracy: LocationAccuracy.high),
        );
        add(const IsLocationPermission());
        completer.complete(position);
      } catch (e) {
        final fallbackPosition = await Geolocator.getLastKnownPosition();
        completer.complete(fallbackPosition);
      }
    }();
    return completer.future;
  }

  Future<Map<String, String>?> getAddressFromCoordinates(double latitude, double longitude) async {
    try {
      List<Placemark> placeMarks = await placemarkFromCoordinates(latitude, longitude);
      if (placeMarks.isNotEmpty) {
        Placemark place = placeMarks[0];
        String street = place.street ?? '';
        String name = place.name ?? '';
        String subLocality = place.subLocality ?? '';
        String locality = place.locality ?? '';
        String administrativeArea = place.administrativeArea ?? '';
        String postalCode = place.postalCode ?? '';
        String country = place.country ?? '';

        List<String> addressParts = [name, street, subLocality, locality, administrativeArea, postalCode, country];

        return {
          'fullAddress': addressParts.where((part) => part.isNotEmpty).join(', '),
          'city': locality,
          'state': administrativeArea,
          'country': country,
          'postalCode': postalCode,
          'street': street,
        };
      } else {
        return null;
      }
    } catch (e) {
      return null;
    }
  }

  Future<void> isLocationPermission(IsLocationPermission event, Emitter<HomeState> emit) async {
    final isPermission = await PermissionHelper.location.permission.isGranted;
    emit(state.copyWithState(isLocationPermission: isPermission));
  }

  Future<void> getLocation(CurrentLocation event, Emitter<HomeState> emit) async {
    try {
      final position = (event.isHome ?? false) ? await getCurrentLocation() : event.position;
      if (emit.isDone) return;

      final fullAddress = await getAddressFromCoordinates(position?.latitude ?? 0, position?.longitude ?? 0);

      /// when billing will be enable in console account comment above code and uncomment below code for get proper address.
      // final api = GoogleGeocodingApi(AppConstants.googleMapKey);
      // final address = await api.reverse('${position?.latitude ?? 0},${position?.longitude ?? 0}', language: 'en');
      // final fullAddress = address.results.first.formattedAddress;

      emit(
        state.copyWithState(
          fullAddress: fullAddress?['fullAddress'] ?? '',
          position: position,
          country: fullAddress?['country'],
          city: fullAddress?['city'],
          state: fullAddress?['state'],
          postalCode: fullAddress?['postalCode'],
          street: fullAddress?['street'],
        ),
      );
    } catch (error) {
      return;
    }
  }

  Future<void> getGuardAttendance(GuardAttendanceEvent event, Emitter<HomeState> emit) async {
    try {
      final result = await processRequest(
        () => _guardRepository.getGuardAttendance(
          fromDate: DateTime.now().toLocalString('yyyy-MM-dd'),
          toDate: DateTime.now().toLocalString('yyyy-MM-dd'),
        ),
      );

      if (result != null) {
        final ongoingCheckIn = getOngoingCheckInTime(result);
        final isCheckedIn = ongoingCheckIn != null;
        _localStorageService.isGuardCheckIn = isCheckedIn;
        emit(
          state.copyWithState(
            guardAttendanceList: result,
            lastCheckInTime: ongoingCheckIn?.toLocal(),
            isCheckIn: isCheckedIn,
            attendanceId: result.first.id,
          ),
        );
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  DateTime? getOngoingCheckInTime(List<GuardAttendanceData> list) {
    for (final data in list) {
      final attendances = data.attendances ?? <Attendance>[];
      for (final Attendance attendance in attendances) {
        if (attendance.checkIn != null && attendance.checkOut == null) {
          return attendance.checkIn!;
        }
      }
    }
    return null;
  }

  Future<void> checkLocationServices(CheckLocationService event, Emitter<HomeState> emit) async {
    final enabled = await Permission.location.serviceStatus == ServiceStatus.enabled;
    emit(state.copyWithState(isLocationService: enabled));
  }

  @override
  HomeState? fromJson(Map<String, dynamic> json) {
    return state.copyWithState(
      attendanceId: json['attendanceId'] as String?,
      guardAttendanceId: json['guardAttendanceId'] as String?,
      isCheckIn: json['isCheckIn'] as bool?,
      lastCheckInTime: json['lastCheckInTime'] != null
          ? DateTime.fromMillisecondsSinceEpoch(json['lastCheckInTime'] as int)
          : null,
      guardAttendanceList: (json['guardAttendanceList'] as List<dynamic>?)
          ?.map((e) => GuardAttendanceData.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  @override
  Map<String, dynamic>? toJson(HomeState state) {
    return {
      'attendanceId': state.attendanceId,
      'guardAttendanceId': state.guardAttendanceId,
      'isCheckIn': state.isCheckIn,
      'lastCheckInTime': state.lastCheckInTime?.millisecondsSinceEpoch,
      'guardAttendanceList': state.guardAttendanceList?.map((e) => e.toJson()).toList(),
    };
  }
}
