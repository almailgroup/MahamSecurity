import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/services/network/response/holiday_response.dart';
import 'package:security_saas/src/presentation/ui/settings/option/holiday_setting/logic/holiday_list_event.dart';

base class HolidayListBloc extends PaginationListBloc<HolidayResponseData> {
  HolidayListBloc(super.initialState, {required this.companyRepository, required this.loadingHandler}) {
    on<DeleteHoliday>(_onDeleteHoliday);
  }

  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;

  Future<void> _onDeleteHoliday(DeleteHoliday event, Emitter<PaginationListState<HolidayResponseData>> emit) async {
    try {
      await processRequest(
        () => companyRepository.deleteHoliday(removeHolidays: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      deleteData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  /// delete locally from list
  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<HolidayResponseData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  @override
  Future<List<HolidayResponseData>> fetchListData(int page) async {
    return await companyRepository.getHolidayList(limit: pageSize, page: page);
  }
}
