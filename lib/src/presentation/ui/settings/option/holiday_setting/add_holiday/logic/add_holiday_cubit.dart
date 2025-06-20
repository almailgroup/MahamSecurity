import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/services/network/request/holiday.dart';
import 'package:security_saas/src/data/services/network/response/holiday_response.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

import 'add_holiday_state.dart';

base class AddHolidayCubit extends BaseCubit<AddHolidayState> {
  AddHolidayCubit({this.args, required CompanyRepository companyRepository, required LoadingHandler loadingHandler})
    : _loadingHandler = loadingHandler,
      _companyRepository = companyRepository,
      super(AddHolidayState(args: args));

  final HolidayResponseData? args;
  final CompanyRepository _companyRepository;

  final LoadingHandler _loadingHandler;

  void onHolidayDateChanged(String value) {
    emit(state.copyWith(holidayDate: ExtraInput.dirty(value)));
  }

  void onTitleChanged(String value) {
    emit(state.copyWith(title: ExtraInput.dirty(value,atleastOneLetter: true)));

  }
  void setSelectedDay(DateTime value) {
    emit(state.copyWith(selectedDay: value));
  }
  void setFocusedDay(DateTime value) {
    emit(state.copyWith(focusedDay: value));
  }

  Future<void> addHoliday() async {
    // if (!state.isValid) return;
    final updatedHolidays = <HolidayRequest>[];
    updatedHolidays.add(HolidayRequest(title: state.title.value, date: state.holidayDate.value));
    emit(state.copyWith(status: const ProgressStatus.processing()));

    try {
      final result = await processRequest(
        () => _companyRepository.addHoliday(holidaysList: updatedHolidays),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
