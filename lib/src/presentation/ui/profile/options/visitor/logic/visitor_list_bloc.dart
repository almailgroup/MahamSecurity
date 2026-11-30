import 'dart:async';

import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/user_repository.dart';
import 'package:security_saas/src/data/services/export_service.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_state.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../../../../../data/services/network/response/response.dart';

base class VisitorListBloc extends PaginationListBloc<VisitorData> with HydratedMixin {
  VisitorListBloc(
    super.initialState, {
    required this.guardRepository,
    required this.loadingHandler,
    required this.companyRepository,
    required this.userRepository,
    this.initialSite,
  }) {
    hydrate();
    on<DeleteVisitor>(_deleteVisitor);
    on<SearchVisitorList>(_onSearchVisitorList);
    on<DebouncedSearchVisitorList>(_performSearch);
    on<OnApplyFilterEvent>(_onApplyFilterEvent);
    on<GetSiteList>(_getSiteList);
    on<GetGuardList>(_getGuardList);
    on<ClearVisitorFilters>(_onClearFilters);
    on<ExportVisitorListEvent>(_exportVisitorList);
    selectSite = initialSite;
  }

  final GuardRepository guardRepository;
  final LoadingHandler loadingHandler;
  final CompanyRepository companyRepository;
  final UserRepository userRepository;
  final SiteData? initialSite;
  Timer? _debounce;
  String? search;
  List<SiteData>? siteList;
  SiteData? selectSite;
  List<GuardResponseData>? guardList;
  GuardResponseData? selectGuard;
  String? fromDate;
  String? toDate;
  bool _isScanSubmitting = false;

  @override
  Future<List<VisitorData>> fetchListData(int page) => _getList(page);

  Future<VisitorData?> scanVisitor({required String visitorId, required String location}) async {
    if (_isScanSubmitting) return null;
    _isScanSubmitting = true;
    try {
      final visitorData = await processRequest(
        () => guardRepository.scanVisitor(visitorId: visitorId, location: location.trim()),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      add(const RefreshPaginationList());
      return visitorData;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return null;
    } finally {
      _isScanSubmitting = false;
    }
  }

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
    return fromDate != null || toDate != null || (selectSite != null && selectSite?.id != initialSite?.id) || selectGuard != null;
  }

  FutureOr<void> _onClearFilters(ClearVisitorFilters event, Emitter<PaginationListState<VisitorData>> emit) {
    fromDate = null;
    toDate = null;
    selectSite = initialSite;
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
      emit(const PaginationListState.loading(loading: true));
      final result = await _getList(1);
      emit(PaginationListState(data: result, reachAtEnd: result.length < pageSize, loading: false));
    } catch (e, st) {
      handleError(e, st);
      emit(state.copyWith(loading: false, error: e));
    }
  }

  FutureOr<void> _onApplyFilterEvent(OnApplyFilterEvent event, Emitter<PaginationListState<VisitorData>> emit) {
    selectSite = event.selectSite;
    selectGuard = event.selectGuard;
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
      final result = await processRequest(() => guardRepository.getGuardList(page: 0));
      if (result != null) {
        guardList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _getSiteList(GetSiteList event, Emitter<PaginationListState<VisitorData>> emit) async {
    final userType = UserType.fromValue(userRepository.getCurrentUser()?.userType);
    if (!(userType?.showsSiteFilterInLists ?? false)) return;

    try {
      final result = await processRequest(() => companyRepository.getSiteList(page: 0, limit: 0));
      if (result != null) {
        siteList = result;
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  @override
  PaginationListState<VisitorData>? fromJson(Map<String, dynamic> json) {
    try {
      if (json['data'] != null) {
        final data = (json['data'] as List).map((e) => VisitorData.fromJson(e as Map<String, dynamic>)).toList();
        return VisitorListState(
          data: data,
          loading: false,
          reachAtEnd: data.length < pageSize,
        );
      }
    } catch (_) {}
    return null;
  }

  @override
  Map<String, dynamic>? toJson(PaginationListState<VisitorData> state) {
    final hasSearch = search != null && search!.isNotEmpty;
    if (hasSearch || isFilterApplied) {
      clear();
      return null;
    }
    return {'data': state.data.take(pageSize).map((e) => e.toJson()).toList()};
  }

  Future<void> _exportVisitorList(ExportVisitorListEvent event, Emitter<PaginationListState<VisitorData>> emit) async {
    try {
      event.onStart();
      
      final Map<String, dynamic> queryParams = {
        if (search?.isNotEmpty == true) 'search': search,
        if (selectGuard?.id != null) 'guardId': selectGuard!.id,
        if (selectSite?.id != null) 'siteId': selectSite!.id,
        if (fromDate != null) 'fromDate': fromDate,
        if (toDate != null) 'toDate': toDate,
        'exportType': event.exportType,
      };

      final exportService = DependencyHelper.instance<ExportService>();
      final type = event.exportType == 1 ? ExportType.excel : ExportType.pdf;
      
      final filePath = await exportService.downloadFile(
        endpoint: '/visitor/export',
        queryParameters: queryParams,
        fileNamePrefix: 'visitor-report',
        exportType: type,
      );
      event.onStop();
      event.onSuccess(filePath);
    } catch (error, stackTrace) {
      event.onStop();
      handleError(error, stackTrace);
    }
  }
}
