import 'dart:async';
import 'package:common_extensions/common_extensions.dart';
import 'package:geocoding/geocoding.dart';
import 'package:geolocator/geolocator.dart' hide ServiceStatus;
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:intl/intl.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/exceptions.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/core/permission/permission_helper.dart';
import 'package:security_saas/src/data/data.dart' hide RequestProcessingException;
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/dashboard_data_model.dart';
import 'package:security_saas/src/data/services/network/response/visitor.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'home_event.dart';
import 'home_state.dart';

base class HomeBloc extends BaseBloc<HomeEvent, HomeState> with HydratedMixin {
  HomeBloc({
    required GuardRepository guardRepository,
    required CommonRepository commonRepository,
    required AmazonRepository amazonRepository,
    required LoadingHandler loadingHandler,
    required LocalStorageService localStorageService,
  }) : _guardRepository = guardRepository,
       _commonRepository = commonRepository,
       _amazonRepository = amazonRepository,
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
    on<PrepareSelfieVerificationFromNotification>(_onPrepareSelfieVerificationFromNotification);
    on<ClearAttendanceScanError>(_onClearAttendanceScanError);
    on<FastDebugAttendance>(_onFastDebugAttendance);
  }

  final GuardRepository _guardRepository;
  final AmazonRepository _amazonRepository;
  final CommonRepository _commonRepository;
  final LoadingHandler _loadingHandler;
  final LocalStorageService _localStorageService;
  Timer? _selfieVerificationTimer;
  String? debugMockSelfiePath;

  bool get _isSiteSupervisor => _localStorageService.userData?.userType == UserType.siteSupervisor.value;

  void _onClearAttendanceScanError(ClearAttendanceScanError event, Emitter<HomeState> emit) {
    if (state.attendanceScanError.isEmpty) return;
    emit(state.copyWithState(attendanceScanError: ''));
  }

  void _emitSupervisorScanError(Emitter<HomeState> emit, String message) {
    emit(state.copyWithState(status: const ProgressStatus.initial(), attendanceScanError: message));
  }

  String _attendanceErrorMessage(Object error) {
    final l10n = AppLocalizations.current;
    if (error is InvalidResponseException) {
      final errors = error.errors;
      if (errors != null && errors.isNotEmpty) {
        final values = errors.values
            .where((value) => value != null)
            .map((value) => value.toString().trim())
            .where((value) => value.isNotEmpty)
            .toList();
        if (values.isNotEmpty) return values.join('\n');
      }
      final message = error.message?.trim();
      if (message != null && message.isNotEmpty) return message;
      return l10n.unknownErrorTitle;
    }
    if (error is RequestProcessingException) return error.message;
    if (error is NetworkConnectionException) return l10n.internetErrorDescription;
    if (error is InternalServerException) return l10n.serverErrorDescription;
    if (error is RequestTimeoutException) return l10n.timeoutErrorMessage;
    if (error is AccountInactiveError) {
      return l10n.yourAccountIsCurrentlyInactivePleaseContactSupportToReactivate;
    }
    return l10n.unknownErrorDescription;
  }

  void _captureSupervisorScanError(Object error, StackTrace? stackTrace, void Function(String message) onMessage) {
    if (error is InvalidSessionException || error is SessionExpiredException || error is AccountInactiveError) {
      handleError(error, stackTrace);
      return;
    }
    onMessage(_attendanceErrorMessage(error));
  }

  Future<void> _onFastDebugAttendance(FastDebugAttendance event, Emitter<HomeState> emit) async {
    final latitude = state.position?.latitude ?? 0.0;
    final longitude = state.position?.longitude ?? 0.0;
    final qrKey = event.qrKey;
    final selfiePath = event.selfiePath;

    bool success = false;
    if (!state.isCheckIn) {
      final result = await processRequest(
        () async => _guardRepository.guardCheckIn(
          schedulingId: state.runningScheduleData?.id ?? '',
          deviceInfo: await AppConstants.getDeviceUniqueName ?? '',
          zipcode: state.postalCode,
          coordinates: [state.position?.longitude ?? 0, state.position?.latitude ?? 0],
          street: state.street,
          address: state.fullAddress,
          country: state.country,
          state: state.state,
          city: state.city,
          qrKey: qrKey,
          checkInImage: selfiePath,
          latitude: latitude,
          longitude: longitude,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        success = true;
        _localStorageService.isGuardCheckIn = true;
      }
    } else {
      final result = await processRequest(
        () async => _guardRepository.guardCheckOut(
          attendanceId: _getOngoingAttendanceId(state.guardAttendanceList ?? []),
          deviceInfo: await AppConstants.getDeviceUniqueName ?? '',
          zipcode: state.postalCode,
          coordinates: [state.position?.longitude ?? 0, state.position?.latitude ?? 0],
          street: state.street,
          address: state.fullAddress,
          country: state.country,
          state: state.state,
          city: state.city,
          qrKey: qrKey,
          checkOutImage: selfiePath,
          latitude: latitude,
          longitude: longitude,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        success = true;
        _localStorageService.isGuardCheckIn = false;
      }
    }

    if (success) {
      _selfieVerificationTimer?.cancel();
      emit(
        state.copyWithState(
          status: const ProgressStatus.success(true),
          isSelfieVerificationRequired: false,
          isSelfieVerificationCompleted: true,
          pendingSelfieAttendanceId: '',
          pendingQrKey: '',
          selfieVerificationDeadline: () => null,
        ),
      );
      add(const RunningSchedule());
      add(GuardAttendanceEvent());
    }
  }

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

  Future<void> guardCheckIn(GuardCheckIn event, Emitter<HomeState> emit) async {} // Removed logic

  Future<void> guardCheckOut(GuardCheckOut event, Emitter<HomeState> emit) async {} // Removed logic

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

      String toDate = getLocalCurrentDate(timezone);

      // Always query from Yesterday to Today to correctly handle overnight shifts.
      // If a shift started yesterday (e.g., 7 PM) and is still ongoing today (e.g., 6 AM),
      // querying only "today" will miss the active attendance record, causing the check-in state to incorrectly reset.
      final todayDateTime = DateFormat('yyyy-MM-dd').parse(toDate);
      final yesterdayDateTime = todayDateTime.subtract(const Duration(days: 1));
      String fromDate = DateFormat('yyyy-MM-dd').format(yesterdayDateTime);

      final result = await processRequest(
        () => _guardRepository.getGuardAttendance(fromDate: fromDate, toDate: toDate),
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
            attendanceId: result.isNotEmpty ? result.first.id : null,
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

  String _getOngoingAttendanceId(List<GuardAttendanceData> list) {
    for (final data in list) {
      final attendances = data.attendances ?? <Attendance>[];
      for (final Attendance attendance in attendances) {
        if (attendance.checkIn != null && attendance.checkOut == null) {
          return attendance.id;
        }
      }
    }
    return '';
  }

  Future<void> checkLocationServices(CheckLocationService event, Emitter<HomeState> emit) async {
    final enabled = await Permission.location.serviceStatus == ServiceStatus.enabled;
    emit(state.copyWithState(isLocationService: enabled));
  }

  Future<void> _submitSelfieVerification(SubmitSelfieVerification event, Emitter<HomeState> emit) async {
    emit(state.copyWithState(status: const ProgressStatus.processing()));
    try {
      final selfieFile = event.selfieFile;
      final reasonText = event.reason?.trim() ?? '';
      final reasonOnly = selfieFile == null && reasonText.length >= 5;
      Position? position;
      try {
        position = await getCurrentLocation();
      } catch (error, stackTrace) {
        if (!reasonOnly) {
          emit(state.copyWithState(status: ProgressStatus.failed(error)));
          handleError(error, stackTrace);
          return;
        }
      }
      final latitude = position?.latitude ?? 0;
      final longitude = position?.longitude ?? 0;
      if (selfieFile != null && !_isWithinAllowedRadius(latitude: latitude, longitude: longitude)) {
        emit(
          state.copyWithState(
            status: ProgressStatus.failed(AppLocalizations.current.youAreOutsideTheAllowedSiteLocationRadiusForSelfie),
          ),
        );
        return;
      }

      var selfiePath = '';
      if (selfieFile != null) {
        final uploaded = await processRequest(
          () => _amazonRepository.uploadUserImagesToS3(folderType: 'attendance-selfie', images: [selfieFile]),
          loadingHandler: _loadingHandler.handleLoading,
        );

        selfiePath = uploaded?.firstOrNull?.filename ?? '';
        if (selfiePath.isNullOrEmpty) {
          emit(
            state.copyWithState(
              status: ProgressStatus.failed(AppLocalizations.current.unableToSubmitSelfiePleaseRetry),
            ),
          );
          return;
        }
      }

      bool success = false;

      if (state.pendingSelfieReminderId.isNotEmpty) {
        final verified = await processRequest(
          () => _guardRepository.uploadSelfieReminder(
            selfieReminderId: state.pendingSelfieReminderId,
            selfieImage: selfiePath.isEmpty ? null : selfiePath,
            longitude: longitude,
            latitude: latitude,
            reason: event.reason,
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
        if (verified ?? false) {
          success = true;
        }
      } else if (selfiePath.isEmpty) {
        emit(state.copyWithState(status: ProgressStatus.failed(AppLocalizations.current.pleaseCaptureYourSelfieFirst)));
        return;
      } else if (state.pendingSelfieAttendanceId.isNotEmpty && state.pendingQrKey.isEmpty) {
        // Late selfie verification from notification
        final verified = await processRequest(
          () => _guardRepository.selfieVerification(
            attendanceId: state.pendingSelfieAttendanceId,
            selfieImage: selfiePath,
            longitude: longitude,
            latitude: latitude,
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
        if (verified ?? false) {
          success = true;
        }
      } else {
        // Normal check-in / check-out flow with combined APIs
        if (!state.isCheckIn) {
          final result = await processRequest(
            () async => _guardRepository.guardCheckIn(
              schedulingId: state.runningScheduleData?.id ?? '',
              deviceInfo: await AppConstants.getDeviceUniqueName ?? '',
              zipcode: state.postalCode,
              coordinates: [state.position?.longitude ?? 0, state.position?.latitude ?? 0],
              street: state.street,
              address: state.fullAddress,
              country: state.country,
              state: state.state,
              city: state.city,
              qrKey: state.pendingQrKey.isNotEmpty ? state.pendingQrKey : null,
              checkInImage: selfiePath,
              latitude: latitude,
              longitude: longitude,
            ),
            loadingHandler: _loadingHandler.handleLoading,
          );
          if (result != null) {
            success = true;
            _localStorageService.isGuardCheckIn = true;
          }
        } else {
          final result = await processRequest(
            () async => _guardRepository.guardCheckOut(
              attendanceId: _getOngoingAttendanceId(state.guardAttendanceList ?? []),
              deviceInfo: await AppConstants.getDeviceUniqueName ?? '',
              zipcode: state.postalCode,
              coordinates: [state.position?.longitude ?? 0, state.position?.latitude ?? 0],
              street: state.street,
              address: state.fullAddress,
              country: state.country,
              state: state.state,
              city: state.city,
              qrKey: state.pendingQrKey.isNotEmpty ? state.pendingQrKey : null,
              checkOutImage: selfiePath,
              latitude: latitude,
              longitude: longitude,
            ),
            loadingHandler: _loadingHandler.handleLoading,
          );
          if (result ?? false) {
            success = true;
            _localStorageService.isGuardCheckIn = false;
          }
        }
      }

      if (success) {
        _selfieVerificationTimer?.cancel();
        emit(
          state.copyWithState(
            status: const ProgressStatus.success(true),
            isSelfieVerificationRequired: false,
            isSelfieVerificationCompleted: true,
            pendingSelfieAttendanceId: '',
            pendingSelfieReminderId: '',
            pendingQrKey: '',
            selfieVerificationDeadline: () => null,
          ),
        );
      } else {
        emit(state.copyWithState(status: const ProgressStatus.initial()));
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
        pendingSelfieReminderId: '',
        pendingQrKey: '',
        selfieVerificationDeadline: () => null,
      ),
    );
  }

  void _onResetSelfieVerification(ResetSelfieVerification event, Emitter<HomeState> emit) {
    _selfieVerificationTimer?.cancel();
    emit(
      state.copyWithState(
        status: const ProgressStatus.initial(),
        isSelfieVerificationRequired: false,
        isSelfieVerificationCompleted: false,
        pendingSelfieAttendanceId: '',
        pendingSelfieReminderId: '',
        pendingQrKey: '',
        selfieVerificationDeadline: () => null,
      ),
    );
  }

  void _onPrepareSelfieVerificationFromNotification(
    PrepareSelfieVerificationFromNotification event,
    Emitter<HomeState> emit,
  ) {
    final aId = event.attendanceId?.trim() ?? '';
    final srId = event.selfieReminderId?.trim() ?? '';
    if (aId.isEmpty && srId.isEmpty) return;

    emit(
      state.copyWithState(
        pendingSelfieAttendanceId: aId,
        pendingSelfieReminderId: srId,
        status: const ProgressStatus.initial(),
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

  Future<void> _submitSupervisorQrAttendance(ScanQr event, Emitter<HomeState> emit) async {
    final lastScan = state.lastCheckInTime;
    if (!state.isCheckIn && lastScan != null && DateTime.now().difference(lastScan).inSeconds < 120) {
      _emitSupervisorScanError(emit, AppLocalizations.current.youAlreadyCheckedInRecentlyPleaseWaitBeforeScanningAgain);
      return;
    }

    emit(
      state.copyWithState(
        status: const ProgressStatus.processing(),
        isSelfieVerificationRequired: false,
        pendingQrKey: '',
        selfieVerificationDeadline: () => null,
      ),
    );

    Position? position = state.position;
    try {
      position = await getCurrentLocation() ?? position;
    } catch (_) {}

    if (emit.isDone) return;

    if (position == null) {
      _emitSupervisorScanError(
        emit,
        AppLocalizations.current.pleaseEnableLocationServicesOrGrantPermissionInAppSettings,
      );
      return;
    }

    final fullAddress = await getAddressFromCoordinates(position.latitude, position.longitude);
    if (emit.isDone) return;

    emit(
      state.copyWithState(
        status: const ProgressStatus.processing(),
        position: position,
        fullAddress: fullAddress?['fullAddress'] ?? state.fullAddress,
        country: fullAddress?['country'],
        city: fullAddress?['city'],
        state: fullAddress?['state'],
        postalCode: fullAddress?['postalCode'],
        street: fullAddress?['street'],
      ),
    );

    final latitude = position.latitude;
    final longitude = position.longitude;
    final coordinates = <double>[longitude, latitude];
    var success = false;
    String? failureMessage;
    void onRequestError(Object error, StackTrace? stackTrace) {
      _captureSupervisorScanError(error, stackTrace, (message) => failureMessage = message);
    }

    if (!state.isCheckIn) {
      final result = await processRequest(
        () async => _guardRepository.guardCheckIn(
          schedulingId: state.runningScheduleData?.id ?? '',
          deviceInfo: await AppConstants.getDeviceUniqueName ?? '',
          zipcode: state.postalCode,
          coordinates: coordinates,
          street: state.street,
          address: state.fullAddress,
          country: state.country,
          state: state.state,
          city: state.city,
          qrKey: event.qrKey,
          latitude: latitude,
          longitude: longitude,
        ),
        loadingHandler: _loadingHandler.handleLoading,
        errorHandler: onRequestError,
      );
      if (result != null) {
        success = true;
        _localStorageService.isGuardCheckIn = true;
      }
    } else {
      final result = await processRequest(
        () async => _guardRepository.guardCheckOut(
          attendanceId: _getOngoingAttendanceId(state.guardAttendanceList ?? []),
          deviceInfo: await AppConstants.getDeviceUniqueName ?? '',
          zipcode: state.postalCode,
          coordinates: coordinates,
          street: state.street,
          address: state.fullAddress,
          country: state.country,
          state: state.state,
          city: state.city,
          qrKey: event.qrKey,
          latitude: latitude,
          longitude: longitude,
        ),
        loadingHandler: _loadingHandler.handleLoading,
        errorHandler: onRequestError,
      );
      if (result ?? false) {
        success = true;
        _localStorageService.isGuardCheckIn = false;
      }
    }

    if (emit.isDone) return;

    if (success) {
      _selfieVerificationTimer?.cancel();
      emit(
        state.copyWithState(
          status: const ProgressStatus.success(true),
          isSelfieVerificationRequired: false,
          isSelfieVerificationCompleted: true,
          pendingSelfieAttendanceId: '',
          pendingQrKey: '',
          attendanceScanError: '',
          selfieVerificationDeadline: () => null,
        ),
      );
      add(const RunningSchedule());
      add(GuardAttendanceEvent());
    } else if (failureMessage != null && failureMessage!.isNotEmpty) {
      _emitSupervisorScanError(emit, failureMessage!);
    } else {
      emit(state.copyWithState(status: const ProgressStatus.initial(), attendanceScanError: ''));
    }
  }

  Future<void> scanQr(ScanQr event, Emitter<HomeState> emit) async {
    if (debugMockSelfiePath != null) {
      final selfie = debugMockSelfiePath!;
      debugMockSelfiePath = null;
      add(FastDebugAttendance(selfiePath: selfie, qrKey: event.qrKey));
      return;
    }

    if (_isSiteSupervisor) {
      await _submitSupervisorQrAttendance(event, emit);
      return;
    }

    if (state.isSelfieVerificationRequired && !state.isSelfieVerificationCompleted) {
      _selfieVerificationTimer?.cancel();
    }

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

    final verificationDeadline = DateTime.now().add(const Duration(minutes: 15));
    _selfieVerificationTimer?.cancel();
    _selfieVerificationTimer = Timer(const Duration(minutes: 15), () {
      add(const SelfieVerificationExpired());
    });

    emit(
      state.copyWithState(
        status: const ProgressStatus.success(true),
        isSelfieVerificationRequired: true,
        pendingQrKey: event.qrKey,
        isSelfieVerificationCompleted: false,
        selfieVerificationDeadline: () => verificationDeadline,
      ),
    );
  }

  @override
  HomeState? fromJson(Map<String, dynamic> json) {
    final cachedShiftList = (json['guardShiftList'] as List<dynamic>?)
        ?.map((e) => GuardShiftData.fromJson(e as Map<String, dynamic>))
        .toList();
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
      fullAddress: json['fullAddress'] as String?,
      dashboardData: json['dashboardData'] != null
          ? DashboardDataModel.fromJson(json['dashboardData'] as Map<String, dynamic>)
          : null,
      guardShiftList: cachedShiftList,
      shiftLoading: cachedShiftList == null ? true : false,
      runningScheduleData: json['runningScheduleData'] != null
          ? VisitorRunningScheduleData.fromJson(json['runningScheduleData'] as Map<String, dynamic>)
          : null,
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
      'fullAddress': state.fullAddress,
      'dashboardData': state.dashboardData?.toJson(),
      'guardShiftList': state.guardShiftList?.map((e) => e.toJson()).toList(),
      'runningScheduleData': state.runningScheduleData?.toJson(),
    };
  }

  @override
  Future<void> close() {
    _selfieVerificationTimer?.cancel();
    return super.close();
  }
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
