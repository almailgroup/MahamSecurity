import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shift/logic/shift_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shift/logic/shift_state.dart';

base class ShiftBloc extends BaseBloc<ShiftEvent, ShiftState> {
  ShiftBloc() : super(const ShiftState()) {
    on<SetShiftList>(shiftList);
  }

  void shiftList(SetShiftList event, Emitter<ShiftState> emit) {
    final list = [
      const ShiftModel(time: '08:00 AM to 10:00 AM', address: 'Rjd business hub, Katargam, Surat'),
      const ShiftModel(time: '11:00 AM to 01:00 PM', address: 'G-2/101,Star Homes, Amroli'),
      const ShiftModel(time: '02:00 AM to 03:00 PM', address: 'Elaunch solution, Vesu, Surat'),
      const ShiftModel(time: '04:00 AM to 05:00 PM', address: 'Rjd business hub, Katargam, Surat'),
      const ShiftModel(time: '06:00 AM to 08:00 PM', address: 'G-2/101,Star Homes, Amroli'),
      const ShiftModel(time: '09:00 AM to 11:00 PM', address: 'Rjd business hub, Katargam, Surat'),
    ];
    emit(state.copyWith(shiftList: list));
  }
}
