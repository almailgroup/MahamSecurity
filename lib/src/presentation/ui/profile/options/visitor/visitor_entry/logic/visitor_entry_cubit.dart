import 'package:country_picker/country_picker.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';

import 'visitor_entry_state.dart';

base class VisitorEntryCubit extends BaseCubit<VisitorEntryState> {
  VisitorEntryCubit({
    // required VisitorRepository visitorRepository,
    required LoadingHandler loadingHandler,
  }) : /*_visitorRepository = visitorRepository,*/
       _loadingHandler = loadingHandler,
       super(const VisitorEntryState());

  // final VisitorRepository _visitorRepository;
  final LoadingHandler _loadingHandler;

  void onFirstNameChanged(String value) {
    emit(state.copyWith(firstName: UserNameInput.dirty(value)));
  }

  void onLastNameChanged(String value) {
    emit(state.copyWith(lastName: UserNameInput.dirty(value)));
  }

  void onMobileChanged(String value, PhoneDetail phoneDetail) {
    emit(state.copyWith(mobile: MobileInput.dirty(value, phoneDetail)));
  }

  void onPurposeChanged(String value) {
    emit(state.copyWith(purpose: ExtraInput.dirty(value)));
  }

  void onVehicleTypeChanged(String value) {
    emit(state.copyWith(vehicleType: ExtraInput.dirty(value)));
  }

  void onVehicleNumberChanged(String value) {
    emit(state.copyWith(vehicleNumber: ExtraInput.dirty(value)));
  }

  Future<void> submitEntry() async {
    if (state.isNotValid) return;
    if (state.vehicleNumber.value.isEmpty) return;

    /* await handleLoading(
      handler: _loadingHandler,
      emit: emit,
      future: () async {
        final visitorData = VisitorData(
          name: state.name.value,
          mobileNumber: state.mobile.value,
          countryCode: state.mobile.phoneDetail.countryCode,
          isoCode: state.mobile.phoneDetail.isoCode,
          purpose: state.purpose.value,
          vehicleType: state.vehicleType.value,
          vehicleNumber: state.vehicleNumber.value,
        );
        await _visitorRepository.submitVisitorEntry(visitorData);
        return visitorData;
      },
      onSuccess: (data) => state.copyWith(status: ProgressStatus.success(data)),
      onFailure: (e) => state.copyWith(status: ProgressStatus.failure(e)),
    );*/
  }
}
