import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../create_shifting_screen.dart';
import 'create_shifting_event.dart';
import 'create_shifting_state.dart';

base class CreateShiftingBloc extends BaseBloc<CreateShiftingEvent, CreateShiftingState> {
  CreateShiftingBloc({required this.args})
    : super(
        CreateShiftingState(
          selectShiftingType: args?.selectShiftingType,
          fromTime: args?.fromTime,
          toTime: args?.toTime,
        ),
      ) {
    on<SetCreateShiftingList>(_createShiftingList);
    on<ChangeShiftingType>(_onChangeShiftingType);
    on<ChangeTime>(_onChangeTime);
  }

  final CreateShiftingArgs? args;

  void _createShiftingList(SetCreateShiftingList event, Emitter<CreateShiftingState> emit) {
    final shiftingTypeList = ShiftingTypeEnum.values.map((e) => e.title).toList();
    emit(state.copyWith(shiftingTypeList: shiftingTypeList));
  }

  void _onChangeShiftingType(ChangeShiftingType event, Emitter<CreateShiftingState> emit) {
    emit(state.copyWith(selectShiftingType: event.type));
  }

  void _onChangeTime(ChangeTime event, Emitter<CreateShiftingState> emit) {
    if (event.type == TimeType.to) {
      emit(state.copyWith(toTime: event.value));
    } else {
      emit(state.copyWith(fromTime: event.value));
    }
  }
}
