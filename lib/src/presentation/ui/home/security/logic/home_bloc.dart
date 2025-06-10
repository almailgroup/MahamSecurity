import 'dart:async';
import 'package:common_extensions/common_extensions.dart';
import 'package:geocoding/geocoding.dart' as geocoding;
import 'package:geocoding/geocoding.dart';
import 'package:geolocator/geolocator.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/presentation/logic/main_navigation.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/log.dart';
import 'home_event.dart';
import 'home_state.dart';

base class HomeBloc extends BaseBloc<HomeEvent, HomeState> with HydratedMixin {
  HomeBloc({
    required GuardRepository guardRepository,
    required CommonRepository commonRepository,
    required LoadingHandler loadingHandler,
  }) : _guardRepository = guardRepository,
       _commonRepository = commonRepository,
       _loadingHandler = loadingHandler,
       super(const HomeState(destination: MainNavDestination.home)) {
    hydrate();
    on<CheckInEvent>(_checkIn);
    on<CurrentLocation>(getLocation);
    on<RunningSchedule>(getRunningSchedule);
    on<GuardCheckIn>(guardCheckIn);
    on<GuardCheckOut>(guardCheckOut);
    on<GetCountryEvent>(getCountryList);
    on<GetStateEvent>(getStateList);
    on<GetCityEvent>(getCityList);
    on<GuardAttendanceEvent>(getGuardAttendance);
  }

  final GuardRepository _guardRepository;
  final LoadingHandler _loadingHandler;
  final CommonRepository _commonRepository;

  Future<void> _checkIn(CheckInEvent event, Emitter<HomeState> emit) async {
    final isNowCheckedIn = !state.isCheckIn;

    if (isNowCheckedIn) {
      emit(state.copyWith(isCheckIn: true, lastCheckInTime: DateTime.now()));
    } else {
      final checkIn = state.lastCheckInTime;
      final checkOut = DateTime.now();

      if (checkIn != null) {
        final attendance = Attendance(checkIn: checkIn, checkOut: checkOut);
        final newEntry = GuardAttendanceData(attendances: [attendance]);

        final updatedList = List<GuardAttendanceData>.from(state.guardAttendanceList ?? [])..add(newEntry);

        emit(state.copyWith(isCheckIn: false, lastCheckInTime: null, guardAttendanceList: updatedList));
      } else {
        emit(state.copyWith(isCheckIn: false, lastCheckInTime: null));
      }
    }
  }

  Future<void> getRunningSchedule(RunningSchedule event, Emitter<HomeState> emit) async {
    try {
      final result = await processRequest(_guardRepository.getRunningSchedule);
      if (result != null) {
        emit(state.copyWith(runningScheduleData: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> getCountryList(GetCountryEvent event, Emitter<HomeState> emit) async {
    try {
      final result = await processRequest(_commonRepository.getCountryList);
      if (result != null) {
        emit(state.copyWith(countryList: result, stateList: [], cityList: []));
        final countryId =
            state.countryList?.firstWhereOrNull((element) {
              return element.name?.toLowerCase().trim() == state.country.toLowerCase().trim();
            })?.id;

        add(GetStateEvent(countryId ?? ''));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<bool> getStateList(GetStateEvent event, Emitter<HomeState> emit) async {
    try {
      final result = await processRequest(() => _commonRepository.getStateList(countryId: event.countryId));
      if (result != null) {
        emit(state.copyWith(stateList: result));
        final stateId =
            state.stateList?.firstWhereOrNull((element) {
              return element.name?.toLowerCase().trim() == state.state.toLowerCase().trim();
            })?.id;
        add(GetCityEvent(stateId ?? ''));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
    return false;
  }

  Future<void> getCityList(GetCityEvent event, Emitter<HomeState> emit) async {
    try {
      final result = await processRequest(() => _commonRepository.getCityList(stateId: event.stateId));
      if (result != null) {
        emit(state.copyWith(cityList: result));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> guardCheckIn(GuardCheckIn event, Emitter<HomeState> emit) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    final countryId =
        state.countryList
            ?.firstWhereOrNull((element) => element.name?.toLowerCase().trim() == state.country.toLowerCase().trim())
            ?.id;
    final stateId =
        state.stateList
            ?.firstWhereOrNull((element) => element.name?.toLowerCase().trim() == state.state.toLowerCase().trim())
            ?.id;
    final cityId =
        state.cityList
            ?.firstWhereOrNull((element) => element.name?.toLowerCase().trim() == state.city.toLowerCase().trim())
            ?.id;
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
          countryId: countryId ?? '',
          stateId: stateId ?? '',
          cityId: cityId ?? '',
          state: state.state,
          city: state.city,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(attendanceId: result.id, status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> guardCheckOut(GuardCheckOut event, Emitter<HomeState> emit) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    final countryId =
        state.countryList
            ?.firstWhereOrNull((element) => element.name?.toLowerCase().trim() == state.country.toLowerCase().trim())
            ?.id;
    final stateId =
        state.stateList
            ?.firstWhereOrNull((element) => element.name?.toLowerCase().trim() == state.state.toLowerCase().trim())
            ?.id;
    final cityId =
        state.cityList
            ?.firstWhereOrNull((element) => element.name?.toLowerCase().trim() == state.city.toLowerCase().trim())
            ?.id;
    try {
      final result = await processRequest(
        () async => _guardRepository.guardCheckOut(
          attendanceId:
              state.attendanceId.isEmpty
                  ? state.guardAttendanceList?.first.attendances?.last.id ?? ''
                  : state.attendanceId,
          deviceInfo: await AppConstants.getDeviceUniqueName ?? '',
          zipcode: state.postalCode,
          coordinates: [state.position?.latitude ?? 0, state.position?.longitude ?? 0],
          street: state.street,
          address: state.fullAddress,
          country: state.country,
          countryId: countryId ?? '',
          stateId: stateId ?? '',
          cityId: cityId ?? '',
          state: state.state,
          city: state.city,
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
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
        Log.debug('country111111====>$country');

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
      Log.debug('Error fetching address: $e');
      return null;
    }
  }

  Future<void> getLocation(CurrentLocation event, Emitter<HomeState> emit) async {
    try {
      final position = await getCurrentLocation();
      if (emit.isDone) return;

      final fullAddress = await getAddressFromCoordinates(position?.latitude ?? 0, position?.longitude ?? 0);

      /// when billing will be enable in console account comment above code and uncomment below code for get proper address.
      // final api = GoogleGeocodingApi(AppConstants.googleMapKey);
      // final address = await api.reverse('${position?.latitude ?? 0},${position?.longitude ?? 0}', language: 'en');
      // final fullAddress = address.results.first.formattedAddress;

      emit(
        state.copyWith(
          fullAddress: fullAddress?['fullAddress'] ?? '',
          position: position,
          country: fullAddress?['country'],
          city: fullAddress?['city'],
          state: fullAddress?['state'],
          postalCode: fullAddress?['postalCode'],
          street: fullAddress?['street'],
        ),
      );
      if (event.isGuardType) {
        add(const GetCountryEvent());
      }
      Log.debug('country====>${state.country}');
    } catch (error) {
      Log.debug('Location fetch error: $error');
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

        emit(state.copyWith(guardAttendanceList: result, lastCheckInTime: ongoingCheckIn?.toLocal(), isCheckIn: isCheckedIn));
        Log.debug('isCheckIn===>${state.isCheckIn}');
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

  Future<geocoding.Placemark?> getLocationToAddress({required double latitude, required double longitude}) async {
    Log.debug('Latitude: $latitude $longitude');
    try {
      List<geocoding.Placemark> placeMarks = await geocoding.placemarkFromCoordinates(latitude, longitude);
      geocoding.Placemark place = placeMarks[0];
      return place;
    } catch (e) {
      Log.debug('ERROR ::$e');
      return null;
    }
  }

  @override
  HomeState? fromJson(Map<String, dynamic> json) {
    return state.copyWith(
      attendanceId: json['attendanceId'] as String?,
      guardAttendanceId: json['guardAttendanceId'] as String?,
      isCheckIn: json['isCheckIn'] as bool?,
      lastCheckInTime:
          json['lastCheckInTime'] != null ? DateTime.fromMillisecondsSinceEpoch(json['lastCheckInTime'] as int) : null,
      guardAttendanceList:
          (json['guardAttendanceList'] as List<dynamic>?)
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
