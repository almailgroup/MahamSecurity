import 'package:security_saas/src/core/base/base_bloc.dart';

import 'shifting_event.dart';
import 'shifting_state.dart';

base class ShiftingBloc extends BaseBloc<ShiftingEvent, ShiftingState> {
  ShiftingBloc() : super(ShiftingState()) {
    on<ShiftingEvent>((event, emit) {});
  }
}
