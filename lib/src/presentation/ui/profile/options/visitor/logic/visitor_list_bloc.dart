import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_event.dart';

import '../../../../../../data/services/network/response/response.dart';

base class VisitorListBloc extends PaginationListBloc<VisitorData> {
  VisitorListBloc(
    super.initialState, {
    required this.guardRepository,
    required this.loadingHandler,
    required this.companyRepository,
  }) {
    on<DeleteVisitor>(_deleteVisitor);
    on<SearchVisitorList>(_onSearchVisitorList);
    on<DebouncedSearchVisitorList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<GetSiteList>(_getSiteList);
    on<GetGuardList>(_getGuardList);
    on<ClearVisitorFilters>(_onClearFilters);
  }

  final GuardRepository guardRepository;
  final LoadingHandler loadingHandler;
  final CompanyRepository companyRepository;
  Timer? _debounce;
  String? search;
  List<SiteData>? siteList;
  SiteData? selectSite;
  List<GuardResponseData>? guardList;
  GuardResponseData? selectGuard;
  String? fromDate;
  String? toDate;

  @override
  Future<List<VisitorData>> fetchListData(int page) => _getList(page);

  Future<List<VisitorData>> _getList(int page) async {
    return guardRepository.getVisitorList(
      limit: pageSize,
      page: page,
      search: search,
      guardId: selectGuard?.id,
      siteId: selectSite?.id,
      fromDate: fromDate,
      toDate: toDate,
    );
  }

  bool get isFilterApplied {
    return fromDate != null || toDate != null || selectSite != null || selectGuard != null;
  }

  FutureOr<void> _onClearFilters(ClearVisitorFilters event, Emitter<PaginationListState<VisitorData>> emit) {
    fromDate = null;
    toDate = null;
    selectSite = null;
    selectGuard = null;

    add(const DebouncedSearchVisitorList());
  }

  Future<VisitorRunningScheduleData?> getRunningSchedule() async {
    try {
      final result = await processRequest(
        guardRepository.getRunningSchedule,
        loadingHandler: loadingHandler.handleLoading,
      );
      if (result != null) {
        return result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
    return null;
  }

  Future<void> _deleteVisitor(DeleteVisitor event, Emitter<PaginationListState<VisitorData>> emit) async {
    try {
      await processRequest(
        () => guardRepository.deleteVisitor(visitorId: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      deleteData(emit, event.id);
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<VisitorData> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  FutureOr<void> _onSearchVisitorList(SearchVisitorList event, Emitter<PaginationListState<VisitorData>> emit) {
    final searchQuery = event.query.trim().toLowerCase();
    search = searchQuery;
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const DebouncedSearchVisitorList());
    });
  }

  Future<void> _performSearch(DebouncedSearchVisitorList event, Emitter<PaginationListState<VisitorData>> emit) async {
    try {
      emit(state.copyWith(loading: true, error: null));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilterEvent(OnApplyFilterEvent event, Emitter<PaginationListState<VisitorData>> emit) {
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
    add(const DebouncedSearchVisitorList());
  }

  Future<void> _getGuardList(GetGuardList event, Emitter<PaginationListState<VisitorData>> emit) async {
    try {
      final result = await processRequest(guardRepository.getGuardList);
      if (result != null) {
        guardList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _getSiteList(GetSiteList event, Emitter<PaginationListState<VisitorData>> emit) async {
    try {
      final result = await processRequest(companyRepository.getSiteList);
      if (result != null) {
        siteList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }
}
