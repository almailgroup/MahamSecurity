import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/widgets/visitor_entry_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_log_view.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'visitor_entry_state.dart';

base class VisitorEntryCubit extends BaseCubit<VisitorEntryState> {
  VisitorEntryCubit({
    required GuardRepository guardRepository,
    required LoadingHandler loadingHandler,
    this.args,
    required this.timezone,
  }) : _guardRepository = guardRepository,
       _loadingHandler = loadingHandler,
       super(
         VisitorEntryState(
           args: args,
           checkInDate: ExtraInput.pure(args?.checkIn?.convertUtcToZone(timezone)),
           checkInTime: ExtraInput.pure(args?.checkIn?.toCompanyTimeZone(timezone).dateFormat('h:mm a')),
           checkOutDate: ExtraInput.pure(args?.checkOut?.convertUtcToZone(timezone)),
           checkOutTime: ExtraInput.pure(args?.checkOut?.toCompanyTimeZone(timezone).dateFormat('h:mm a')),
           mobile: MobileInput.pure(
             _getCountry(args?.mobile ?? '').mobile ?? '',
             _getCountry(args?.mobile ?? '').country?.phoneDetail,
           ),
           firstName: UserNameInput.pure(args?.name),
           notes: ExtraInput.pure(args?.notes ?? ''),
           purpose: ExtraInput.pure(
             VisitOfPurpose.values.firstWhereOrNull((element) => element.type == args?.purpose)?.value,
           ),
           vehicleNumber: ExtraInput.pure(args?.vehicleNo, 2, 10000, false, false),
           civilId: ExtraInput.pure(args?.civilId, 8, 20, false, false),
           passportNumber: ExtraInput.pure(args?.passportNumber, 7, 10, false, false),
         ),
       );

  final GuardRepository _guardRepository;
  final LoadingHandler _loadingHandler;
  final AddVisitorArgs? args;
  final String timezone;

  static ({String? mobile, Country? country}) _getCountry(String? mobile) {
    String? countryCode;
    String? mobileNumber;
    final phoneNumber = mobile ?? '';
    int spaceIndex = phoneNumber.indexOf(' ');

    if (spaceIndex != -1) {
      countryCode = phoneNumber.substring(1, spaceIndex);
      mobileNumber = phoneNumber.substring(spaceIndex + 1);
    }

    final country = CountryPickerHelper.getCountryByPhoneCode(countryCode ?? '');
    return (mobile: mobileNumber, country: country);
  }

  void onFirstNameChanged(String value) {
    emit(state.copyWith(firstName: UserNameInput.dirty(value)));
  }

  void onCheckInDateChanged(String value) {
    emit(state.copyWith(checkInDate: ExtraInput.dirty(value)));
  }

  void onCheckInTimeChanged(String value) {
    emit(state.copyWith(checkInTime: ExtraInput.dirty(value, minLength: 0)));
  }

  void onCheckOutTimeChanged(String value) {
    emit(state.copyWith(checkOutTime: ExtraInput.dirty(value, minLength: 0)));
  }

  void onCheckOutDateChanged(String value) {
    emit(state.copyWith(checkOutDate: ExtraInput.dirty(value, minLength: 0)));
  }

  void onMobileChanged(String value, PhoneDetail phoneDetail) {
    emit(state.copyWith(mobile: MobileInput.dirty(value, phoneDetail)));
  }

  void onPurposeChanged(String value) {
    emit(state.copyWith(purpose: ExtraInput.dirty(value)));
  }

  void onVehicleNumberChanged(String value) {
    emit(state.copyWith(vehicleNumber: ExtraInput.dirty(value, isRequired: false)));
  }

  void onCivilIdChanged(String value) {
    emit(state.copyWith(civilId: ExtraInput.dirty(value, minLength: 8, maxLength: 20, isRequired: false)));
  }

  void onPassportNumberChanged(String value) {
    emit(state.copyWith(passportNumber: ExtraInput.dirty(value, minLength: 7, maxLength: 10, isRequired: false)));
  }

  void onNotesChanged(String value) {
    emit(state.copyWith(notes: ExtraInput.dirty(value, atleastOneLetter: true)));
  }

  Future<void> onCreateSite() async {
    final purpose = VisitOfPurpose.values
        .firstWhereOrNull((element) => element.value?.toLowerCase().trim() == state.purpose.value.toLowerCase().trim())
        ?.type;
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _guardRepository.createVisitor(
          name: state.firstName.value.trim(),
          notes: state.notes.value.trim(),
          mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}'.trim(),
          purpose: purpose ?? 0,
          vehicleNo: state.vehicleNumber.value.trim(),
          site: args?.visitorId ?? '',
          civilId: state.civilId.value.trim(),
          passportNumber: state.passportNumber.value.trim(),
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

  Future<void> onUpdateVisitor() async {
    final purpose = VisitOfPurpose.values.firstWhereOrNull((element) => element.value == state.purpose.value)?.type;
    final checkInDate = DateTime.parse(state.checkInDate.value);
    final checkInTime = DateFormat.jm('en_US').parse(state.checkInTime.value);
    final checkInDateTime = DateTime(
      checkInDate.year,
      checkInDate.month,
      checkInDate.day,
      checkInTime.hour,
      checkInTime.minute,
    );
    DateTime? checkOutDateTime;

    if (!state.checkOutDate.value.replaceAll('-', '').isNullOrEmpty &&
        !state.checkOutTime.value.replaceAll('-', '').isNullOrEmpty) {
      DateTime? checkOutDate = DateTime.parse(state.checkOutDate.value);
      final checkOutTime = DateFormat.jm().parse(state.checkOutTime.value);
      checkOutDateTime = DateTime(
        checkOutDate.year,
        checkOutDate.month,
        checkOutDate.day,
        checkOutTime.hour,
        checkOutTime.minute,
      );
    }
    if (state.isNotValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _guardRepository.updateVisitor(
          visitorId: args?.visitorId ?? '',
          name: state.firstName.value.trim(),
          mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}'.trim(),
          notes: state.notes.value.trim(),
          purpose: purpose ?? 0,
          checkIn: checkInDateTime.toIso8601String(),
          checkOut: (checkOutDateTime != null) ? checkOutDateTime.toIso8601String() : null,
          vehicleNo: state.vehicleNumber.value.trim(),
          civilId: state.civilId.value.trim(),
          passportNumber: state.passportNumber.value.trim(),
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
}
