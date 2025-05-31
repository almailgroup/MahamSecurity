import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/visitor_entry/widgets/visitor_entry_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_log_view.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/log.dart';
import 'visitor_entry_state.dart';

base class VisitorEntryCubit extends BaseCubit<VisitorEntryState> {
  VisitorEntryCubit({required GuardRepository guardRepository, required LoadingHandler loadingHandler, this.args})
    : _guardRepository = guardRepository,
      _loadingHandler = loadingHandler,
      super(
        VisitorEntryState(
          args: args,
          checkInDate: ExtraInput.pure(args?.checkIn?.toLocalString('yyyy-MM-dd')),
          checkOutDate: ExtraInput.pure(args?.checkOut?.toLocalString('yyyy-MM-dd')),
          mobile: MobileInput.pure(
            _getCountry(args?.mobile ?? '').mobile ?? '',
            _getCountry(args?.mobile ?? '').country?.phoneDetail,
          ),
          firstName: UserNameInput.pure(args?.name),
          notes: ExtraInput.pure(args?.notes ?? ''),
          purpose: ExtraInput.pure(
            VisitOfPurpose.values.firstWhereOrNull((element) => element.type == args?.purpose)?.value,
          ),
          vehicleNumber: ExtraInput.pure(args?.vehicleNo),
        ),
      ) {
    Log.debug('args===>${args?.visitorId}');
  }

  final GuardRepository _guardRepository;
  final LoadingHandler _loadingHandler;
  final AddVisitorArgs? args;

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

  void onCheckOutDateChanged(String value) {
    emit(state.copyWith(checkOutDate: ExtraInput.dirty(value)));
  }

  void onMobileChanged(String value, PhoneDetail phoneDetail) {
    emit(state.copyWith(mobile: MobileInput.dirty(value, phoneDetail)));
  }

  void onPurposeChanged(String value) {
    emit(state.copyWith(purpose: ExtraInput.dirty(value)));
  }

  void onVehicleNumberChanged(String value) {
    emit(state.copyWith(vehicleNumber: ExtraInput.dirty(value)));
  }

  void onNotesChanged(String value) {
    emit(state.copyWith(notes: ExtraInput.dirty(value)));
  }

  Future<void> onCreateSite() async {
    final purpose =
        VisitOfPurpose.values
            .firstWhereOrNull(
              (element) => element.value?.toLowerCase().trim() == state.purpose.value.toLowerCase().trim(),
            )
            ?.type;
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _guardRepository.createVisitor(
          name: state.firstName.value,
          notes: state.notes.value,
          mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}',
          purpose: purpose ?? 0,
          vehicleNo: state.vehicleNumber.value,
          site: args?.visitorId ?? '',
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
    if (state.isNotValid) return;
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _guardRepository.updateVisitor(
          visitorId: args?.visitorId ?? '',
          name: state.firstName.value,
          mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}',
          notes: state.notes.value,
          purpose: purpose ?? 0,
          checkIn: '${DateTime.parse(state.checkInDate.value).toIso8601String()}Z',
          checkOut: '${DateTime.parse(state.checkOutDate.value).toIso8601String()}Z',
          vehicleNo: state.vehicleNumber.value,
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
