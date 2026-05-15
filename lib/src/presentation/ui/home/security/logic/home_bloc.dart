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
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'home_event.dart';
import 'home_state.dart';

base class HomeBloc extends BaseBloc<HomeEvent, HomeState> with HydratedMixin {
  HomeBloc({
    required GuardRepository guardRepository,
    required UserRepository userRepository,
    required CommonRepository commonRepository,
    required LoadingHandler loadingHandler,
    required LocalStorageService localStorageService,
  }) : _guardRepository = guardRepository,
       _userRepository = userRepository,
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
    on<ScanQr>(scanQr);
    on<SubmitSelfieVerification>(_submitSelfieVerification);
    on<SelfieVerificationExpired>(_onSelfieVerificationExpired);
    on<ResetSelfieVerification>(_onResetSelfieVerification);
  }

  final GuardRepository _guardRepository;
  final UserRepository _userRepository;
  final CommonRepository _commonRepository;
  final LoadingHandler _loadingHandler;
  final LocalStorageService _localStorageService;
  Timer? _selfieVerificationTimer;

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
    final timezone = _commonRepository.getCompanyTimeZone();

    final result = await processRequest<List<GuardShiftData>?>(
      () => _guardRepository.getGuardShift(
        fromDate: getLocalCurrentDate(timezone),
        toDate: getLocalCurrentDate(timezone),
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
          qrKey: event.qrKey,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        final verificationDeadline = DateTime.now().add(const Duration(minutes: 15));
        _selfieVerificationTimer?.cancel();
        _selfieVerificationTimer = Timer(const Duration(minutes: 15), () {
          add(const SelfieVerificationExpired());
        });
        emit(
          state.copyWithState(
            attendanceId: result.id,
            status: const ProgressStatus.success(true),
            isSelfieVerificationRequired: true,
            isSelfieVerificationCompleted: false,
            pendingSelfieAttendanceId: result.id,
            selfieVerificationDeadline: () => verificationDeadline,
          ),
        );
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
          qrKey: event.qrKey,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        _selfieVerificationTimer?.cancel();
        emit(
          state.copyWithState(
            status: const ProgressStatus.success(true),
            isSelfieVerificationRequired: false,
            pendingSelfieAttendanceId: '',
            selfieVerificationDeadline: () => null,
          ),
        );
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
          locationSettings: const LocationSettings(accuracy: LocationAccuracy.high, timeLimit: Duration(seconds: 15)),
        );
        add(const IsLocationPermission());
        completer.complete(position);
      } catch (e) {
        try {
          final position = await Geolocator.getCurrentPosition(
            locationSettings: const LocationSettings(
              accuracy: LocationAccuracy.medium,
              timeLimit: Duration(seconds: 8),
            ),
          );
          add(const IsLocationPermission());
          completer.complete(position);
        } catch (e) {
          final fallbackPosition = await Geolocator.getLastKnownPosition();
          completer.complete(fallbackPosition);
        }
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
      final timezone = _commonRepository.getCompanyTimeZone();
      final result = await processRequest(
        () => _guardRepository.getGuardAttendance(
          fromDate: getLocalCurrentDate(timezone),
          toDate: getLocalCurrentDate(timezone),
        ),
      );

      if (result != null) {
        final ongoingCheckIn = getOngoingCheckInTime(result);
        final isCheckedIn = ongoingCheckIn != null;
        _localStorageService.isGuardCheckIn = isCheckedIn;
        emit(
          state.copyWithState(
            guardAttendanceList: result,
            lastCheckInTime: ongoingCheckIn?.toCompanyTimeZone(timezone),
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

  Future<void> _submitSelfieVerification(SubmitSelfieVerification event, Emitter<HomeState> emit) async {
    emit(state.copyWithState(status: const ProgressStatus.processing()));
    try {
      final position = await getCurrentLocation();
      final latitude = position?.latitude ?? 0;
      final longitude = position?.longitude ?? 0;
      final attendanceId = state.pendingSelfieAttendanceId.isNotEmpty
          ? state.pendingSelfieAttendanceId
          : state.attendanceId;

      if (!_isWithinAllowedRadius(latitude: latitude, longitude: longitude)) {
        emit(
          state.copyWithState(
            status: ProgressStatus.failed(AppLocalizations.current.youAreOutsideTheAllowedSiteLocationRadiusForSelfie),
          ),
        );
        return;
      }

      final uploaded = await processRequest(
        () => _userRepository.uploadFiles(type: 'attendance-selfie', upload: event.selfieFile),
        loadingHandler: _loadingHandler.handleLoading,
      );

      final selfiePath = uploaded?.firstOrNull?.path;
      if (selfiePath.isNullOrEmpty || attendanceId.isEmpty) {
        emit(
          state.copyWithState(status: ProgressStatus.failed(AppLocalizations.current.unableToSubmitSelfiePleaseRetry)),
        );
        return;
      }

      final verified = await processRequest(
        () => _guardRepository.selfieVerification(
          attendanceId: attendanceId,
          selfieImage: selfiePath!,
          longitude: longitude,
          latitude: latitude,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );

      if (verified ?? false) {
        _selfieVerificationTimer?.cancel();
        emit(
          state.copyWithState(
            status: const ProgressStatus.success(true),
            isSelfieVerificationRequired: false,
            isSelfieVerificationCompleted: true,
            pendingSelfieAttendanceId: '',
            selfieVerificationDeadline: () => null,
          ),
        );
      }
    } catch (error, stackTrace) {
      emit(state.copyWithState(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  void _onSelfieVerificationExpired(SelfieVerificationExpired event, Emitter<HomeState> emit) {
    if (!state.isSelfieVerificationRequired || state.isSelfieVerificationCompleted) return;
    emit(
      state.copyWithState(
        status: ProgressStatus.failed(
          AppLocalizations.current.selfieVerificationNotSubmittedWithin15MinutesMarkedAsNoncompliance,
        ),
        isSelfieVerificationRequired: false,
        pendingSelfieAttendanceId: '',
        selfieVerificationDeadline: () => null,
      ),
    );
  }

  void _onResetSelfieVerification(ResetSelfieVerification event, Emitter<HomeState> emit) {
    emit(
      state.copyWithState(
        isSelfieVerificationRequired: false,
        pendingSelfieAttendanceId: '',
        selfieVerificationDeadline: () => null,
      ),
    );
  }

  bool _isWithinAllowedRadius({required double latitude, required double longitude}) {
    final siteCoordinates = state.guardShiftList?.firstOrNull?.site?.location?.coordinates;
    final allowedRadius = state.runningScheduleData?.site?.allowedRadius ?? 0;
    if (siteCoordinates == null || siteCoordinates.length < 2) {
      return true;
    }

    final siteLongitude = siteCoordinates[0];
    final siteLatitude = siteCoordinates[1];
    final distanceInMeters = Geolocator.distanceBetween(latitude, longitude, siteLatitude, siteLongitude);
    final distanceInKm = distanceInMeters / 1000;
    return distanceInKm <= allowedRadius;
  }

  /// Handles a QR code scan: validates the cooldown window (2 min) to prevent
  /// duplicate check-ins, then delegates to [GuardRepository.guardQrCheckIn].
  Future<void> scanQr(ScanQr event, Emitter<HomeState> emit) async {
    emit(state.copyWithState(status: const ProgressStatus.processing()));

    // ── Client-side duplicate-scan guard (2-minute window) ──────
    final lastScan = state.lastCheckInTime;
    if (lastScan != null && DateTime.now().difference(lastScan).inSeconds < 120) {
      emit(
        state.copyWithState(
          status: ProgressStatus.failed(
            AppLocalizations.current.youAlreadyCheckedInRecentlyPleaseWaitBeforeScanningAgain,
          ),
        ),
      );

      return;
    }
    if (!state.isCheckIn) {
      add(GuardCheckIn(event.qrKey));
    } else {
      add(GuardCheckOut(event.qrKey));
    }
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
      isSelfieVerificationRequired: json['isSelfieVerificationRequired'] as bool?,
      isSelfieVerificationCompleted: json['isSelfieVerificationCompleted'] as bool?,
      selfieVerificationDeadline: () => json['selfieVerificationDeadline'] != null
          ? DateTime.fromMillisecondsSinceEpoch(json['selfieVerificationDeadline'] as int)
          : null,
      pendingSelfieAttendanceId: json['pendingSelfieAttendanceId'] as String?,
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
      'isSelfieVerificationRequired': state.isSelfieVerificationRequired,
      'isSelfieVerificationCompleted': state.isSelfieVerificationCompleted,
      'selfieVerificationDeadline': state.selfieVerificationDeadline?.millisecondsSinceEpoch,
      'pendingSelfieAttendanceId': state.pendingSelfieAttendanceId,
    };
  }

  @override
  Future<void> close() {
    _selfieVerificationTimer?.cancel();
    return super.close();
  }
}
