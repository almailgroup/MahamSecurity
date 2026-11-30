import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/utils/form_inputs/email_mobile.dart';
import 'add_mobile_email_event.dart';
import 'add_mobile_email_state.dart';

base class AddMobileEmailBloc extends BaseBloc<AddMobileEmailEvent, AddMobileEmailState> {
  AddMobileEmailBloc() : super(const AddMobileEmailState()) {
    on<OnValidate>(onEmailAddressChanged);
  }

  void onEmailAddressChanged(OnValidate event, Emitter<AddMobileEmailState> emit) {
    emit(state.copyWith(emailMobileInput: EmailMobileInput.dirty(event.value, event.phoneDetail)));
  }
}
