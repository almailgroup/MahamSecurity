import 'dart:async';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/cupertino.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_event.dart';
import 'package:security_saas/src/utils/enum.dart';

base class GuardListBloc extends PaginationListBloc<GuardResponseData> {
  GuardListBloc(
    super.initialState, {
    required this.guardRepository,
    required this.companyRepository,
    required this.loadingHandler,
  }) {
    on<DeleteGuardList>(onDeleteGuard);
    on<ActiveDeActiveGuardList>(activeInactiveGuard);
    on<SearchGuardList>(_onSearchGuardList);
    on<DebouncedSearchGuardList>(_performSearch);
    on<ChangeStatusEvent>(_changeStatusEvent);
    on<FilterGuardList>(_onFilterGuardList);
    on<GetFilterData>(_onGetFilterData);
  }

  final GuardRepository guardRepository;
  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;
  Timer? _debounce;
  String? search;
  ActiveStatus? selectStatus = ActiveStatus.all;
  String? siteId;
  String? guardTypeId;
  List<SiteData> siteList = [];
  List<GuardType> guardTypeList = [];

  FutureOr<void> _onGetFilterData(GetFilterData event, Emitter<PaginationListState<GuardResponseData>> emit) async {
    await getFilterData();
  }

  Future<void> getFilterData() async {
    if (siteList.isNotEmpty && guardTypeList.isNotEmpty) return;
    try {
      await processRequest(() async {
        final typeResult = await guardRepository.getGuardType();
        guardTypeList = typeResult;
        final siteResult = await companyRepository.getSiteList();
        siteList = siteResult;
      }, loadingHandler: loadingHandler.handleLoading);
    } catch (e) {
      // ignore
    }
  }

  @override
  Future<List<GuardResponseData>> fetchListData(int page) => _getList(page);

  Future<List<GuardResponseData>> _getList(int page) async {
    return guardRepository.getGuardList(
      limit: pageSize,
      page: page,
      search: search,
      isActive: selectStatus?.value,
      siteId: siteId,
      guardTypeId: guardTypeId,
    );
  }

  Future<void> onDeleteGuard(DeleteGuardList event, Emitter<PaginationListState<GuardResponseData>> emit) async {
    try {
      await processRequest(
        () => guardRepository.deleteGuard(guardId: event.id).then((value) => RefreshIndicatorMode.refresh),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      deleteData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> activeInactiveGuard(
    ActiveDeActiveGuardList event,
    Emitter<PaginationListState<GuardResponseData>> emit,
  ) async {
    try {
      final result = await processRequest(() {
        return guardRepository.activeInactiveGuard(guardId: event.id);
      }, loadingHandler: loadingHandler.handleLoading);
      if (result ?? false) {
        activeDeActiveGuard(emit, event.id, event.index);
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<GuardResponseData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  void activeDeActiveGuard(Emitter<PaginationListState> emit, String id, int index) {
    final List<GuardResponseData> list = List.from(state.data);
    list[index] = list[index].copyWith(
      isActive: list[index].isActive == 1 ? ActiveStatus.inactive.value : ActiveStatus.active.value,
    );
    emit(state.copyWith(data: list));
  }

  void _onSearchGuardList(SearchGuardList event, Emitter<PaginationListState<GuardResponseData>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchGuardList());
    });
  }

  Future<void> _performSearch(
    DebouncedSearchGuardList event,
    Emitter<PaginationListState<GuardResponseData>> emit,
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

  FutureOr<void> _changeStatusEvent(ChangeStatusEvent event, Emitter<PaginationListState<GuardResponseData>> emit) {
    if (!event.selectStatus.isNullOrEmpty) {
      selectStatus =
          ActiveStatus.values.firstWhereOrNull(
            (element) =>
                element.title ==
                ActiveStatus.values.firstWhere((element) => element.getLocalizedValue() == event.selectStatus).title,
          ) ??
          ActiveStatus.all;
      add(const DebouncedSearchGuardList());
    }
  }

  FutureOr<void> _onFilterGuardList(FilterGuardList event, Emitter<PaginationListState<GuardResponseData>> emit) {
    siteId = event.siteId;
    guardTypeId = event.guardTypeId;
    if (!event.selectStatus.isNullOrEmpty) {
      selectStatus =
          ActiveStatus.values.firstWhereOrNull(
            (element) =>
                element.title ==
                ActiveStatus.values.firstWhere((element) => element.getLocalizedValue() == event.selectStatus).title,
          ) ??
          ActiveStatus.all;
    }
    add(const DebouncedSearchGuardList());
  }
}
