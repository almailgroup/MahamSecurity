import 'dart:async';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/logic/schedule_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class ScheduleListBloc extends PaginationListBloc<ScheduleResponseData> {
  ScheduleListBloc(
    super.initialState, {
    required this.companyRepository,
    required this.loadingHandler,
    required this.guardRepository,
  }) {
    on<DeleteScheduleList>(_onDeleteSchedule);
    on<CancelScheduleList>(_onCancelSchedule);
    on<SearchScheduleList>(_onSearchScheduleList);
    on<DebouncedSearchScheduleList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<GetSiteList>(_getSiteList);
    on<GetGuardList>(_getGuardList);
  }

  final CompanyRepository companyRepository;
  final GuardRepository guardRepository;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  CancelStatus? selectStatus = CancelStatus.all;
  List<SiteData>? siteList;
  SiteData? selectSite;
  List<GuardResponseData>? guardList;
  GuardResponseData? selectGuard;
  String? fromDate;
  String? toDate;

  Future<void> _getSiteList(GetSiteList event, Emitter<PaginationListState<ScheduleResponseData>> emit) async {
    try {
      final result = await processRequest(companyRepository.getSiteList);
      if (result != null) {
        siteList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _onDeleteSchedule(
    DeleteScheduleList event,
    Emitter<PaginationListState<ScheduleResponseData>> emit,
  ) async {
    try {
      await processRequest(
        () => companyRepository.deleteSchedule(id: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      deleteData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _onCancelSchedule(
    CancelScheduleList event,
    Emitter<PaginationListState<ScheduleResponseData>> emit,
  ) async {
    try {
      final value = await processRequest(
        () => companyRepository.cancelSchedule(id: event.id),
        loadingHandler: loadingHandler.handleLoading,
      );
      if (value ?? false) {
        cancelData(emit, event.id);
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  /// delete locally from list
  void cancelData(Emitter<PaginationListState> emit, String id) {
    final List<ScheduleResponseData> list = List.from(state.data);
    int index = list.indexWhere((e) => e.id == id);
    list[index] = list[index].copyWith(isCancel: list[index].isCancel == 1 ? 2 : 1);
    emit(state.copyWith(data: list));
  }

  /// delete locally from list
  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<ScheduleResponseData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  @override
  Future<List<ScheduleResponseData>> fetchListData(int page) => _getList(page);

  Future<List<ScheduleResponseData>> _getList(int page) async {
    return companyRepository.getScheduleList(
      limit: pageSize,
      page: page,
      search: search,
      isCancel: selectStatus?.value,
      guardId: selectGuard?.id,
      siteId: selectSite?.id,
      fromDate: fromDate,
      toDate: toDate,
    );
  }

  void _onSearchScheduleList(SearchScheduleList event, Emitter<PaginationListState<ScheduleResponseData>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchScheduleList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchScheduleList event,
    Emitter<PaginationListState<ScheduleResponseData>> emit,
  ) async {
    try {
      emit(state.copyWith(loading: true, error: null));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilterEvent(
    OnApplyFilterEvent event,
    Emitter<PaginationListState<ScheduleResponseData>> emit,
  ) {
    if (!event.selectStatus.isNullOrEmpty) {
      selectStatus = CancelStatus.values.firstWhereOrNull((element) {
        return element.title == CancelStatus.values
            .firstWhere((element) => element.getLocalizedValue() == event.selectStatus)
            .title;
      });
    }
    if (!event.selectSite.isNullOrEmpty) {
      selectSite = siteList?.firstWhereOrNull((element) => element.name == event.selectSite);
    }
    if (!event.selectGuard.isNullOrEmpty) {
      selectGuard = guardList?.firstWhereOrNull((element) => element.name == event.selectGuard);
    }
    if (event.fromDate != null) {
      if (event.fromDate!.isEmpty) {
        fromDate = null;
      } else {
        fromDate = event.fromDate;
      }
    }
    if (event.toDate != null) {
      if (event.toDate!.isEmpty) {
        toDate = null;
      } else {
        toDate = event.toDate;
      }
    }
    add(const DebouncedSearchScheduleList());
  }

  Future<void> _getGuardList(GetGuardList event, Emitter<PaginationListState<ScheduleResponseData>> emit) async {
    try {
      final result = await processRequest(guardRepository.getGuardList);
      if (result != null) {
        guardList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
